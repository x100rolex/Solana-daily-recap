// Data layer. Every request goes through /api/cg/<coingecko path>, a Cloudflare Pages
// Function that adds the CoinGecko API key on the server (the key never reaches the browser).
// ?demo=1 loads a saved snapshot from /fixtures instead, so the app also runs with no key.

let DEMO = new URLSearchParams(location.search).has('demo');
// When the demo snapshot was taken, so ages and times match the saved data.
const DEMO_TIME = '2026-12-10T08:45:00Z';

const FIXTURES = {
  'simple/price': 'simple_price',
  'global': 'global',
  'coins/markets': 'markets',
  'onchain/networks/solana/trending_pools': 'trending',
  'onchain/networks/solana/pools': 'top_volume',
  'onchain/networks/solana/new_pools': 'new_pools',
};

export const isDemo = () => DEMO;
// Falls back to the saved snapshot when live data can't be reached (no key yet, or a preview with no server).
export const useSnapshot = () => { DEMO = true; };

export async function cg(path, params = {}) {
  if (DEMO) {
    const key = FIXTURES[path];
    if (!key) return null;
    if (path.endsWith('new_pools') && Number(params.page || 1) !== 1) return { data: [], included: [] };
    const r = await fetch(`fixtures/${key}.json`);
    return r.json();
  }
  const qs = new URLSearchParams(params).toString();
  const r = await fetch(`/api/cg/${path}${qs ? '?' + qs : ''}`);
  if (!r.ok) {
    let msg = `CoinGecko request failed (${r.status})`;
    try { const j = await r.json(); if (j.error) msg = j.error; } catch (_) {}
    throw new Error(msg);
  }
  return r.json();
}

// Merges JSON:API pages (data + included) from the onchain endpoints.
function mergePages(pages) {
  const data = [], seen = new Set(), included = new Map();
  for (const p of pages) {
    if (!p) continue;
    for (const d of p.data || []) if (!seen.has(d.id)) { seen.add(d.id); data.push(d); }
    for (const i of p.included || []) included.set(i.id, i);
  }
  return { data, included: [...included.values()] };
}

export async function loadAll(onStep = () => {}) {
  const fetchedAt = DEMO ? new Date(DEMO_TIME) : new Date();
  onStep('SOL price and market');
  const [price, global, markets] = await Promise.all([
    cg('simple/price', { ids: 'solana', vs_currencies: 'usd', include_24hr_change: 'true', include_24hr_vol: 'true', include_market_cap: 'true' }),
    cg('global'),
    cg('coins/markets', { vs_currency: 'usd', category: 'solana-ecosystem', order: 'market_cap_desc', per_page: '250', page: '1', price_change_percentage: '24h' }),
  ]);
  onStep('On-chain pools on Solana');
  const [trending, topVolume] = await Promise.all([
    cg('onchain/networks/solana/trending_pools', { include: 'base_token,dex', duration: '24h' }),
    cg('onchain/networks/solana/pools', { include: 'base_token,dex', sort: 'h24_volume_usd_desc' }),
  ]);
  onStep('Latest launches');
  const newPages = [];
  for (let page = 1; page <= 5; page++) {
    const p = await cg('onchain/networks/solana/new_pools', { include: 'base_token,dex', page: String(page) });
    if (!p || !p.data || !p.data.length) break;
    newPages.push(p);
  }
  return { price, global, markets, trending, topVolume, newPools: mergePages(newPages), fetchedAt, demo: DEMO };
}

// --- wallet mode ------------------------------------------------------------
export const WSOL = 'So11111111111111111111111111111111111111112';
const TOKEN_PROGRAMS = ['TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA', 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb'];
const JUPITER = ['https://api.jup.ag/ultra/v1/balances/', 'https://lite-api.jup.ag/ultra/v1/balances/'];

async function rpc(calls) {
  const body = JSON.stringify(calls.map((c, i) => ({ jsonrpc: '2.0', id: i, ...c })));
  const r = await fetch('/api/rpc', { method: 'POST', headers: { 'content-type': 'application/json' }, body });
  if (!r.ok) throw new Error(`Solana RPC ${r.status}`);
  const out = await r.json();
  return [].concat(out).sort((a, b) => a.id - b.id).map(x => { if (x.error) throw new Error(x.error.message || 'Solana RPC error'); return x.result; });
}

// Straight from Solana: SOL balance and every SPL / Token-2022 balance, merged by mint.
// Needs SOLANA_RPC_URL on the server (public mainnet RPC refuses cloud and browser traffic).
async function rpcHoldings(owner) {
  const [bal, ...lists] = await rpc([
    { method: 'getBalance', params: [owner] },
    ...TOKEN_PROGRAMS.map(programId => ({ method: 'getTokenAccountsByOwner', params: [owner, { programId }, { encoding: 'jsonParsed' }] })),
  ]);
  const byMint = new Map();
  for (const list of lists) for (const acc of list?.value || []) {
    const info = acc.account?.data?.parsed?.info;
    const amt = Number(info?.tokenAmount?.uiAmountString ?? info?.tokenAmount?.uiAmount ?? 0);
    if (info?.mint && amt > 0) byMint.set(info.mint, (byMint.get(info.mint) || 0) + amt);
  }
  return { sol: (bal?.value || 0) / 1e9, tokens: [...byMint].map(([mint, amount]) => ({ mint, amount })), source: 'Solana RPC' };
}

// Fallback with no key: Jupiter's public balances endpoint (same on-chain balances, already merged by mint).
async function jupiterHoldings(owner) {
  let last;
  for (const base of JUPITER) {
    try {
      const r = await fetch(base + owner);
      if (!r.ok) { last = new Error(`Jupiter ${r.status}`); continue; }
      const j = await r.json();
      const tokens = Object.entries(j).filter(([k, v]) => k !== 'SOL' && Number(v?.uiAmount) > 0).map(([mint, v]) => ({ mint, amount: Number(v.uiAmount) }));
      return { sol: Number(j.SOL?.uiAmount || 0), tokens, source: 'Jupiter' };
    } catch (e) { last = e; }
  }
  throw last || new Error('Could not read the wallet');
}

export async function walletHoldings(owner) {
  try { return await rpcHoldings(owner); } catch (_) { return jupiterHoldings(owner); }
}

const chunks = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

// Price and 24h change for up to 30 Solana tokens per call (CoinGecko onchain).
export async function tokenPrices(addresses) {
  const out = {};
  for (const chunk of chunks(addresses, 30)) {
    const j = await cg(`onchain/simple/networks/solana/token_price/${chunk.join(',')}`, { include_24hr_price_change: 'true' });
    const a = j?.data?.attributes;
    if (!a) continue;
    for (const [addr, p] of Object.entries(a.token_prices || {})) {
      const ch = a.h24_price_change_percentage?.[addr];
      out[addr] = { price: p == null ? null : Number(p), change: ch == null ? null : Number(ch) };
    }
  }
  return out;
}

// Name, symbol and total pool liquidity for up to 30 Solana tokens per call (CoinGecko onchain).
export async function tokenInfo(addresses) {
  const out = {};
  for (const chunk of chunks(addresses, 30)) {
    const j = await cg(`onchain/networks/solana/tokens/multi/${chunk.join(',')}`);
    for (const t of j?.data || []) {
      const a = t.attributes || {};
      out[a.address] = { symbol: a.symbol, name: a.name, image: a.image_url && !/missing/.test(a.image_url) ? a.image_url : null, liquidity: a.total_reserve_in_usd == null ? null : Number(a.total_reserve_in_usd), coinId: a.coingecko_coin_id || null };
    }
  }
  return out;
}
