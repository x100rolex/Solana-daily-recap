import { fmtUsd, fmtPct, fmtAge } from './recap.js';
import { BRAND, issue } from './brand.js';
import { dayNo } from './mood.js';

// X counts every character as 1 except emoji (2) and links (23).
export function xLength(text) {
  const t = text.replace(/https?:\/\/\S+/g, 'x'.repeat(23));
  let n = 0;
  for (const ch of t) n += /\p{Extended_Pictographic}/u.test(ch) ? 2 : 1;
  return n;
}

const sym = s => `$${String(s).replace(/\s+/g, '')}`;

export function buildThread(r, handle = '') {
  const tw = [];
  const fng = r.mood.fng ? ` · Fear & Greed ${r.mood.fng.value} (${r.mood.fng.label})` : '';
  tw.push(
`${BRAND.name} · ${issue(dayNo(r.date))} ${BRAND.emoji}
${r.dateLabel}

SOL ${fmtUsd(r.sol.price)} (${fmtPct(r.sol.change)})
Total crypto market cap ${fmtPct(r.mood.mcapChange)} in 24h${fng}

Today's lead: ${r.volume.count} of the ${r.volume.total} biggest Solana pools by volume look hollow.`);

  const row = c => `${sym(c.symbol)} ${fmtPct(c.change)}`;
  tw.push(
`Movers, Solana ecosystem (24h, market cap over $25M):

${r.gainers.map(row).join('\n') || 'none up'}

${r.losers.map(row).join('\n') || 'none down'}

${r.breadth.up} coins up, ${r.breadth.down} down.`);

  tw.push(
`Trending on-chain right now:

${r.trending.map((p, i) => `${i + 1}. ${sym(p.symbol)} ${fmtPct(p.ch.h24)} · ${fmtUsd(p.volume)} vol · ${p.dex}`).join('\n')}`);

  const h = r.volume.hollow.slice(0, 3).map(p => `VOID ${sym(p.symbol)}: ${p.reasons[0]}`).join('\n');
  tw.push(r.volume.count
    ? `Volume check:

${fmtUsd(r.volume.hollowVolume)} of the top ${r.volume.total} pools' volume (${Math.round(r.volume.share * 100)}%) sat in pools with almost no liquidity or traders:

${h}

Gross ${fmtUsd(r.volume.topVolumeSum)}, void ${fmtUsd(r.volume.hollowVolume)}, real ${fmtUsd(r.volume.topVolumeSum - r.volume.hollowVolume)}.`
    : `Volume check: all ${r.volume.total} of the biggest Solana pools had real liquidity behind their volume today. Healthy sign.`);

  const L = r.launch;
  if (L.count) tw.push(
`Launch survival:

Of the last ${L.count} pools launched on Solana (the oldest is ${fmtAge(L.windowMs)} old), ${L.dead} are already down 50%+ or drained.

Median launch: ${fmtPct(L.medianChange)} since it opened.${L.best && L.best.ch.h24 > 0 ? `\nBest so far: ${sym(L.best.symbol)} ${fmtPct(L.best.ch.h24)}` : ''}`);

  if (r.stocks.length) tw.push(
`Wall Street on Solana (tokenized stocks, 24h):

${r.stocks.map(s => `${sym(s.symbol)} ${fmtUsd(s.price)} (${fmtPct(s.change)})`).join('\n')}`);

  tw.push(
`That's the Solana day, itemized.

Every number comes from @coingecko API (prices, on-chain pools and launches) at ${r.timeLabel}.

Tomorrow: receipt ${issue(dayNo(r.date) + 1)}.${handle ? ` Follow ${handle}.` : ''}

Not financial advice.`);

  return tw.map(text => ({ text, length: xLength(text) }));
}
