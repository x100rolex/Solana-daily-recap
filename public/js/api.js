// Data layer. Every request goes through /api/cg/<coingecko path>, a Cloudflare Pages
// Function that adds the CoinGecko API key on the server (the key never reaches the browser).
// ?demo=1 loads a saved snapshot from /fixtures instead, so the app also runs with no key.

const DEMO = new URLSearchParams(location.search).has('demo');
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

async function cg(path, params = {}) {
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

// Optional: live prices for the tokens in a connected wallet (CoinGecko onchain token price).
export async function tokenPrices(addresses) {
  const out = {};
  for (let i = 0; i < addresses.length; i += 30) {
    const chunk = addresses.slice(i, i + 30);
    const j = await cg(`onchain/simple/networks/solana/token_price/${chunk.join(',')}`, { include_24hr_price_change: 'true', include_market_cap: 'true' });
    const a = j && j.data && j.data.attributes;
    if (!a) continue;
    for (const [addr, p] of Object.entries(a.token_prices || {})) {
      out[addr] = { price: p == null ? null : Number(p), change24h: a.h24_price_change_percentage ? Number(a.h24_price_change_percentage[addr]) : null };
    }
  }
  return out;
}
