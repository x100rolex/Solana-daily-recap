// Turns raw CoinGecko responses into the day's recap: the numbers plus what they mean.

export const num = v => (v == null || v === '' || isNaN(Number(v))) ? null : Number(v);

export function fmtUsd(v, { compact = true } = {}) {
  v = num(v);
  if (v == null) return '–';
  const a = Math.abs(v);
  if (compact && a >= 1e12) return `$${(v / 1e12).toFixed(2)}T`;
  if (compact && a >= 1e9) return `$${(v / 1e9).toFixed(a >= 1e10 ? 1 : 2)}B`;
  if (compact && a >= 1e6) return `$${(v / 1e6).toFixed(a >= 1e7 ? 1 : 2)}M`;
  if (compact && a >= 1e3) return `$${(v / 1e3).toFixed(a >= 1e4 ? 0 : 1)}K`;
  if (a >= 1) return `$${v.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
  if (a === 0) return '$0';
  if (a >= 0.01) return `$${v.toFixed(4)}`;
  const s = v.toPrecision(3);
  return `$${Number(s).toLocaleString('en-US', { maximumSignificantDigits: 3, maximumFractionDigits: 12 })}`;
}

export function fmtPct(v, digits = 2) {
  v = num(v);
  if (v == null) return '–';
  const a = Math.abs(v);
  const d = a >= 1000 ? 0 : a >= 100 ? 1 : digits;
  const s = a >= 10000 ? Math.round(v).toLocaleString('en-US') : v.toFixed(d);
  return `${v > 0 ? '+' : ''}${s}%`;
}

export function fmtAge(ms) {
  const m = Math.max(0, Math.round(ms / 60000));
  if (m < 60) return `${m} min`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h} h`;
  return `${Math.round(h / 24)} days`;
}

const median = arr => {
  const a = arr.filter(x => x != null && !isNaN(x)).sort((x, y) => x - y);
  if (!a.length) return null;
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
};

// Not "coins that move": stablecoins, wrapped / staked / bridged assets, funds and tokenized stocks.
const NOT_A_MOVER = /(usd|eur|chf|gbp|gold|wrapped|staked|bridged|bitcoin|\bbtc\b|xstock|fund|treasury|yield|vault|liquidity|reserve|token-usdc|stablecoin)/i;
const isMover = c => !NOT_A_MOVER.test(c.id) && !NOT_A_MOVER.test(c.name) &&
  !(c.current_price > 0.97 && c.current_price < 1.03 && Math.abs(c.price_change_percentage_24h || 0) < 1);

const poolUrl = addr => `https://www.geckoterminal.com/solana/pools/${addr}`;
const coinUrl = id => `https://www.coingecko.com/en/coins/${id}`;

function parsePools(res, now) {
  if (!res || !res.data) return [];
  const tokens = new Map((res.included || []).filter(i => i.type === 'token').map(i => [i.id, i.attributes]));
  return res.data.map(p => {
    const a = p.attributes;
    const baseId = p.relationships?.base_token?.data?.id;
    const tok = tokens.get(baseId) || {};
    const tx = a.transactions?.h24 || {};
    const created = a.pool_created_at ? new Date(a.pool_created_at) : null;
    return {
      name: a.name,
      address: a.address,
      symbol: tok.symbol || (a.name || '').split(' / ')[0],
      tokenName: tok.name || '',
      tokenAddress: tok.address || (baseId || '').replace(/^solana_/, ''),
      image: tok.image_url && !/missing/.test(tok.image_url) ? tok.image_url : null,
      dex: p.relationships?.dex?.data?.id || '',
      price: num(a.base_token_price_usd),
      fdv: num(a.fdv_usd),
      mcap: num(a.market_cap_usd),
      ch: {
        m5: num(a.price_change_percentage?.m5), h1: num(a.price_change_percentage?.h1),
        h6: num(a.price_change_percentage?.h6), h24: num(a.price_change_percentage?.h24),
      },
      buys: tx.buys || 0, sells: tx.sells || 0, buyers: tx.buyers || 0, sellers: tx.sellers || 0,
      volume: num(a.volume_usd?.h24) || 0,
      liquidity: num(a.reserve_in_usd) || 0,
      created,
      ageMs: created ? now - created : null,
      url: poolUrl(a.address),
    };
  });
}

// A pool's 24h volume is "hollow" when there is next to no liquidity behind it:
// under $1K in the pool, or volume over 1,000x its liquidity, or almost nobody selling.
function volumeFlags(p) {
  const reasons = [];
  const turnover = p.volume / Math.max(p.liquidity, 1);
  if (p.liquidity < 1000) reasons.push(`only ${fmtUsd(p.liquidity)} of liquidity`);
  else if (turnover > 1000) reasons.push(`volume ${Math.round(turnover).toLocaleString('en-US')}× its liquidity`);
  if (p.buyers > 200 && p.sellers < p.buyers * 0.05) reasons.push(`${p.buyers.toLocaleString('en-US')} buyers vs ${p.sellers} sellers`);
  const traders = p.buyers + p.sellers;
  const fewTraders = traders > 0 && traders < 150 && p.volume > 500000;
  if (fewTraders) reasons.push(`${fmtUsd(p.volume)} traded by only ${traders} wallets`);
  return { hollow: p.liquidity < 1000 || turnover > 1000 || fewTraders, reasons, turnover };
}

export function buildRecap(raw) {
  const now = raw.fetchedAt.getTime();
  const sp = raw.price?.solana || {};
  const g = raw.global?.data || {};
  const markets = Array.isArray(raw.markets) ? raw.markets : [];

  const sol = { price: num(sp.usd), change: num(sp.usd_24h_change), volume: num(sp.usd_24h_vol), mcap: num(sp.usd_market_cap), url: coinUrl('solana'), image: markets.find(c => c.id === 'solana')?.image || null };
  const mood = {
    mcap: num(g.total_market_cap?.usd), mcapChange: num(g.market_cap_change_percentage_24h_usd),
    volume: num(g.total_volume?.usd), solDominance: num(g.market_cap_percentage?.sol),
    fng: g.fear_and_greed_index ? { value: num(g.fear_and_greed_index.value), label: String(g.fear_and_greed_index.sentiment || '').replace(/_/g, ' ') } : null,
  };

  const MIN_MCAP = 25e6, MIN_VOL = 1e6;
  const movers = markets.filter(c => isMover(c) && (c.market_cap || 0) >= MIN_MCAP && (c.total_volume || 0) >= MIN_VOL && c.price_change_percentage_24h != null)
    .map(c => ({ id: c.id, symbol: (c.symbol || '').toUpperCase(), name: c.name, price: c.current_price, change: c.price_change_percentage_24h, mcap: c.market_cap, volume: c.total_volume, image: c.image, url: coinUrl(c.id) }));
  const gainers = [...movers].filter(c => c.change > 0).sort((a, b) => b.change - a.change).slice(0, 3);
  const losers = [...movers].filter(c => c.change < 0).sort((a, b) => a.change - b.change).slice(0, 3);
  const breadth = { up: movers.filter(c => c.change > 0).length, down: movers.filter(c => c.change < 0).length, total: movers.length };

  const stocks = markets.filter(c => /xstock/i.test(c.id) || /xstock/i.test(c.name))
    .sort((a, b) => (b.total_volume || 0) - (a.total_volume || 0)).slice(0, 4)
    .map(c => ({ id: c.id, symbol: (c.symbol || '').toUpperCase().replace(/X$/, 'x'), name: c.name.replace(/\s*xStock$/i, ''), image: c.image || null, price: c.current_price, change: c.price_change_percentage_24h, volume: c.total_volume, url: coinUrl(c.id) }));

  const trending = parsePools(raw.trending, now).slice(0, 5);

  const top = parsePools(raw.topVolume, now).slice(0, 20).map(p => ({ ...p, ...volumeFlags(p) }));
  const hollow = top.filter(p => p.hollow);
  const topVolumeSum = top.reduce((s, p) => s + p.volume, 0);
  const hollowVolume = hollow.reduce((s, p) => s + p.volume, 0);
  const volume = {
    pools: top, hollow, count: hollow.length, total: top.length,
    hollowVolume, topVolumeSum, share: topVolumeSum ? hollowVolume / topVolumeSum : 0,
  };

  const launches = parsePools(raw.newPools, now).filter(p => p.ageMs != null);
  const dead = launches.filter(p => (p.ch.h24 != null && p.ch.h24 <= -50) || p.liquidity < 100);
  const best = [...launches].sort((a, b) => (b.ch.h24 ?? -1e9) - (a.ch.h24 ?? -1e9))[0] || null;
  const launch = {
    pools: launches, count: launches.length, dead: dead.length, deadTokens: dead.map(p => p.tokenAddress),
    deadShare: launches.length ? dead.length / launches.length : 0,
    medianAgeMs: median(launches.map(p => p.ageMs)),
    medianChange: median(launches.map(p => p.ch.h24)),
    medianLiquidity: median(launches.map(p => p.liquidity)),
    best,
    windowMs: launches.length ? Math.max(...launches.map(p => p.ageMs)) : 0,
  };

  const date = raw.fetchedAt;
  const headline = volume.count
    ? `${volume.count} of the ${volume.total} biggest Solana pools by 24h volume look hollow`
    : `All ${volume.total} of the biggest Solana pools have real liquidity today`;
  const dek = volume.count
    ? `${fmtUsd(hollowVolume)} of "volume" (${Math.round(volume.share * 100)}% of the top ${volume.total} pools) sits in pools with almost no liquidity or traders behind it. Big volume is not the same as real demand.`
    : `No hollow volume among the top ${volume.total} pools: every one of them has real liquidity and traders behind its volume.`;

  return {
    date, dateLabel: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
    timeLabel: date.toISOString().slice(11, 16) + ' UTC',
    demo: raw.demo, sol, mood, gainers, losers, breadth, stocks, trending, volume, launch, headline, dek,
    filters: { minMcap: MIN_MCAP, minVol: MIN_VOL },
  };
}
