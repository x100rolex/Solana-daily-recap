// One place for the brand, shared by the page, the receipt, the video and the thread.

export const BRAND = {
  name: 'Solana Daily Recap',
  tagline: 'The Solana day, itemized.',
  emoji: '🧾', // the only emoji the brand uses
};

// Core colours. The room's tint and accent change with the market mood (mood.js); these never do.
export const COLORS = { night: '#0B0F1A', paper: '#FAF8F3', ink: '#1B1B1F', dim: '#6E6C72', stamp: '#B8322A', mark: '#F4E3A1' };

// The mark: a receipt with three printed lines, the last one voided. Drawn on a 32×32 grid.
export const MARK = {
  paper: 'M9 3H23a2 2 0 0 1 2 2V28l-2.25-1.5L20.5 28l-2.25-1.5L16 28l-2.25-1.5L11.5 28l-2.25-1.5L7 28V5a2 2 0 0 1 2-2Z',
  lines: [[10.5, 9, 11, 2.2], [10.5, 14, 7.5, 2.2]],
  void: [10.5, 19, 11, 2.2],
};

// Where the product lives. The video's call to action prints this address.
export const SITE = 'solana-daily-recap.444davidgomez.workers.dev';
export const siteLabel = () => {
  const h = typeof location !== 'undefined' ? location.host : '';
  return h && !/^(localhost|127\.|\[::1\])/.test(h) && !h.endsWith('.local') ? h : SITE;
};

// Issue number: days since Solana mainnet beta, set like a newspaper.
export const issue = n => `No. ${n.toLocaleString('en-US')}`;

// SVG markup. "printed" is the ink-only version used on paper.
export function markSVG({ size = 24, printed = false, title = '' } = {}) {
  const c = COLORS;
  const paper = printed ? `<path d="${MARK.paper}" fill="none" stroke="${c.ink}" stroke-width="1.6" stroke-linejoin="round"/>` : `<path d="${MARK.paper}" fill="${c.paper}"/>`;
  const r = ([x, y, w, h], fill) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${fill}"/>`;
  return `<svg class="mark" width="${size}" height="${size}" viewBox="0 0 32 32" ${title ? `role="img" aria-label="${title}"` : 'aria-hidden="true"'}>${paper}${MARK.lines.map(l => r(l, c.ink)).join('')}${r(MARK.void, c.stamp)}</svg>`;
}

// Canvas version for the video. (x, y) is the top-left corner, s the size in px.
export function drawMark(ctx, x, y, s, { printed = false } = {}) {
  const k = s / 32, c = COLORS;
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
  const p = new Path2D(MARK.paper);
  if (printed) { ctx.lineWidth = 1.6; ctx.lineJoin = 'round'; ctx.strokeStyle = c.ink; ctx.stroke(p); } else { ctx.fillStyle = c.paper; ctx.fill(p); }
  const bar = ([bx, by, w, h], fill) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(bx, by, w, h, h / 2); ctx.fill(); };
  MARK.lines.forEach(l => bar(l, c.ink)); bar(MARK.void, c.stamp);
  ctx.restore();
}
