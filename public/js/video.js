// "The receipt": a 1080x1920 video of the Solana day, built to be watched to the end.
//   0 s      the hook is already on screen (no fade from black): "6 of the 20 biggest Solana pools
//            are hollow", stamped VOID, then the open question "how much of $X was real?"
//   print    a pinned counter scrambles the answer and counts down to it while the receipt prints,
//            faster and faster, with the hollow pools stamped VOID last
//   result   half a second of silence, then the real volume, full screen
//   outro    the call to action: print your own wallet's receipt, on the site
// Every frame is a pure function of time t (D3 Motion): no Math.random, no clock reads. So the MP4
// is rendered frame by frame with WebCodecs, never recorded in real time: no dropped or frozen
// frames, any tab state, faster than real time. window.d3Motion exposes the same frames to d3motion.pro.
import { fmtUsd, fmtPct } from './recap.js';
import { moodFor, dayNo } from './mood.js';
import { BRAND, issue, drawMark, siteLabel } from './brand.js';
import { context, ready, isReady, play, printSound } from './sound.js';
import { renderScore, DEFAULT_SCORE, MUSIC } from './score.js';
import { spring, soft, easeIn, seg, clamp, lerp, hash, SPRINGS } from './motion.js';

export const W = 1080, H = 1920, FPS = 30;
const MONO = '"IBM Plex Mono", "DejaVu Sans Mono", ui-monospace, monospace';
const SERIF = '"Newsreader", Georgia, "Times New Roman", serif';
const INK = '#1B1B1F', DIM = '#76747A', RED = '#B8322A', PAPER = '#FAF8F3', LIGHT = '#F3F0E8', LDIM = 'rgba(243,240,232,.62)', RED_DARK = '#E5766B';
const PX0 = 76, PX1 = 1004, IN0 = 126, IN1 = 954;    // paper and text column
const SLOT = 1580;                                    // paper comes out of the printer here
const HOOK = 3.0, LINE_FEED = 0.36;                   // hook length; seconds per normal line at the start
const REVEAL_HOLD = 3.1, OUTRO = 5.0;
export const BPM = MUSIC.bpm; const STEP = 60 / BPM / 4;   // the music's tempo; the print is scheduled on its 16ths

const hexA = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
const f = (ctx, size, weight = 500, fam = MONO) => { ctx.font = `${weight} ${size}px ${fam}`; };
const ease = x => 1 - Math.pow(1 - clamp(x), 3); // paper feed: a motor, not a spring

function txt(ctx, s, x, y, { size = 34, weight = 500, color = INK, align = 'left', fam = MONO, tall = 1, max, track = 0 } = {}) {
  f(ctx, size, weight, fam); ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  const ls = 'letterSpacing' in ctx; if (ls) ctx.letterSpacing = `${track}px`;
  let str = String(s);
  if (max) while (ctx.measureText(str).width > max && str.length > 3) str = str.slice(0, -2) + '…';
  const w = ctx.measureText(str).width;
  if (tall === 1) ctx.fillText(str, x, y); else { ctx.save(); ctx.translate(x, y); ctx.scale(1, tall); ctx.fillText(str, 0, 0); ctx.restore(); }
  if (ls) ctx.letterSpacing = '0px';
  return w;
}
// Largest size <= size at which every line fits in maxW.
function fit(ctx, lines, maxW, size, weight, fam) {
  f(ctx, size, weight, fam);
  const w = Math.max(...lines.map(l => ctx.measureText(l).width));
  return w > maxW ? Math.floor(size * maxW / w) : size;
}
function dotted(ctx, x0, x1, y, color = '#C4C0B5') {
  if (x1 - x0 < 16) return;
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.setLineDash([3, 9]); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); ctx.restore();
}
function rowDraw(label, value, { size = 38, weight = 500, color = INK, vcolor } = {}) {
  return (ctx, y) => {
    f(ctx, size, weight); const vw = ctx.measureText(value).width;
    const lw = txt(ctx, label, IN0, y, { size, weight, color, max: IN1 - IN0 - vw - 40 });
    txt(ctx, value, IN1, y, { size, weight, color: vcolor || color, align: 'right' });
    dotted(ctx, IN0 + lw + 12, IN1 - vw - 12, y - 8);
  };
}
function stampBox(ctx, x, y, { scale = 1, rot = -0.14, alpha = 1, size = 40, text = 'VOID' } = {}) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(scale, scale); ctx.globalAlpha *= alpha;
  f(ctx, size, 700); const w = ctx.measureText(text).width + size * 0.95, h = size * 1.45;
  ctx.fillStyle = PAPER; ctx.strokeStyle = RED; ctx.lineWidth = size / 8;
  ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, size / 5); ctx.fill(); ctx.stroke();
  txt(ctx, text, 0, size * 0.36, { size, weight: 700, color: RED, align: 'center', track: size / 14 });
  ctx.restore();
}

// --- the receipt as a list of printed blocks (the video edit: totals at the bottom) ------------
function buildPlan(r, handle) {
  const B = [];
  const add = (h, draw, o = {}) => B.push({ h, draw, feed: o.feed ?? LINE_FEED * h / 52, hold: o.hold || 0, kind: o.kind || 'line', stamp: o.stamp || null, real: !!o.real });
  const gap = h => add(h, () => {}, { feed: 0.06 * h / 20, kind: 'gap' });
  const rule = (solid = false) => add(34, (ctx, y) => {
    ctx.save(); ctx.strokeStyle = solid ? INK : '#BDB9AE'; ctx.lineWidth = solid ? 4 : 3; if (!solid) ctx.setLineDash([10, 9]);
    ctx.beginPath(); ctx.moveTo(IN0, y - 14); ctx.lineTo(IN1, y - 14); ctx.stroke(); ctx.restore();
  }, { feed: 0.16 });
  const center = (s, o = {}) => add(o.h || 50, (ctx, y) => txt(ctx, s, (IN0 + IN1) / 2, y, { size: o.size || 31, weight: o.weight || 500, color: o.color || DIM, align: 'center', fam: o.fam || MONO }), o);
  const sec = (a, b) => add(66, (ctx, y) => { txt(ctx, a, IN0, y, { size: 36, weight: 700 }); txt(ctx, b, IN1, y, { size: 28, color: DIM, align: 'right' }); });
  const row = (l, v, o = {}) => add(o.h || 58, rowDraw(l, v, o), o);
  const sub = (s, color = DIM) => add(44, (ctx, y) => txt(ctx, s, IN0 + 26, y - 4, { size: 28, color, max: IN1 - IN0 - 26 }), { feed: 0.2 });

  const v = r.volume, L = r.launch, day = dayNo(r.date), real = v.topVolumeSum - v.hollowVolume;
  gap(30);
  add(100, (ctx, y) => drawMark(ctx, (IN0 + IN1) / 2 - 38, y - 86, 76, { printed: true }), { feed: 0.3 });
  center(BRAND.name, { size: 62, weight: 600, color: INK, fam: SERIF, h: 88 });
  center(`RECEIPT ${issue(day).toUpperCase()} · ${r.dateLabel.toUpperCase()}`);
  center(`${r.timeLabel} · CASHIER: COINGECKO API`);
  rule();
  sec('MARKET', '24H');
  row('SOL', `${fmtUsd(r.sol.price, { compact: false })} ${fmtPct(r.sol.change)}`);
  row('MARKET CAP', `${fmtUsd(r.mood.mcap)} ${fmtPct(r.mood.mcapChange)}`);
  if (r.mood.fng) { row('FEAR & GREED', `${r.mood.fng.value} ${r.mood.fng.label.toUpperCase()}`); const n = Math.round(r.mood.fng.value / 10); sub('■'.repeat(n) + '□'.repeat(10 - n)); }
  rule();
  if (L.count) {
    sec('LAUNCH SURVIVAL', `LAST ${L.count} POOLS`);
    const dead = p => (p.ch.h24 != null && p.ch.h24 <= -50) || p.liquidity < 100;
    const perRow = 20, rows = Math.ceil(L.pools.length / perRow);
    for (let k = 0; k < rows; k++) {
      const part = L.pools.slice(k * perRow, (k + 1) * perRow);
      add(48, (ctx, y) => part.forEach((p, j) => {
        const x = IN0 + 20 + j * 41;
        if (dead(p)) txt(ctx, '✕', x, y, { size: 32, weight: 700, color: RED, align: 'center' });
        else { ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(x, y - 11, 10, 0, Math.PI * 2); ctx.fill(); }
      }), { feed: 0.24 });
    }
    row('STILL ALIVE', String(L.count - L.dead));
    row('DEAD OR DRAINED', String(L.dead), { color: RED });
    rule();
  }
  if (r.gainers.length || r.losers.length) {
    sec('MOVERS', 'SOLANA · 24H');
    r.gainers.slice(0, 2).forEach(c => row(`+ $${c.symbol}`, fmtPct(c.change)));
    r.losers.slice(0, 2).forEach(c => row(`− $${c.symbol}`, fmtPct(c.change)));
    rule();
  }
  const shown = v.pools.slice(0, 9), rest = v.pools.slice(9);
  sec('VOLUME CHECK', `TOP ${v.total} POOLS`);
  shown.forEach((p, i) => {
    const name = p.name.length > 18 ? p.symbol : p.name;
    if (p.hollow) { row(name, fmtUsd(p.volume), { stamp: { seed: i }, hold: 0.16 }); sub(p.reasons[0], RED); }
    else row(name, fmtUsd(p.volume));
  });
  if (rest.length) { const rv = rest.filter(p => p.hollow); row(`+ ${rest.length} MORE POOLS`, fmtUsd(rest.reduce((s, p) => s + p.volume, 0))); sub(`${rv.length} of them void`, rv.length ? RED : DIM); }
  rule();
  row('GROSS VOLUME', fmtUsd(v.topVolumeSum), { weight: 700 });
  row('VOID', `−${fmtUsd(v.hollowVolume)}`, { weight: 700, color: RED });
  rule(true);
  add(76, null, { real: true, kind: 'real' }); // REAL VOLUME: the value prints with the reveal
  gap(70);

  // schedule: the printer speeds up as it goes (×1 → ×2.1), so the rhythm itself builds
  const n = B.length, printStart = 0.35; // the header already prints under the hook: no empty screen at 3 s
  let t = printStart, y = 0;
  B.forEach((b, i) => { const sp = lerp(1, 2.1, Math.pow(i / (n - 1), 1.35)); b.feed /= sp; b.y = y; b.t0 = t; b.t1 = t + b.feed; t = b.t1 + b.hold; y += b.h; });
  // stretch or squeeze the print by a few % so the last line ends just before a bar line of the
  // music: the music stops on that bar line, one beat of silence, then the result
  const bar = STEP * 16, rb0 = B.find(b => b.real), kBars = Math.max(2, Math.round((rb0.t1 + 0.15) / bar));
  const sc = (kBars * bar - 0.15 - printStart) / (rb0.t1 - printStart);
  B.forEach(b => { b.t0 = printStart + (b.t0 - printStart) * sc; b.feed *= sc; });
  // lock every line to the music's 16th-note grid
  let k0 = -1;
  B.forEach(b => { let k = Math.round(b.t0 / STEP); if (k <= k0) k = k0 + 1; k0 = k; b.t0 = k * STEP; });
  B.forEach((b, i) => { const nx = B[i + 1]; b.t1 = b.t0 + Math.min(b.feed, nx ? nx.t0 - b.t0 : b.feed); b.feed = b.t1 - b.t0; });
  const realBlock = B.find(b => b.real), beat = STEP * 4;
  const revealAt = kBars * bar + beat;                                  // the music stops on the bar line; the result lands one beat later
  const tearAt = revealAt + REVEAL_HOLD, outroAt = tearAt + 0.22;      // outro overlaps the tear: no empty frame
  realBlock.draw = (ctx, yy, tt) => {
    const shownV = tt >= revealAt ? fmtUsd(real) : '$ ? ? ?';
    rowDraw('REAL VOLUME', shownV, { size: 48, weight: 700 })(ctx, yy);
  };
  return {
    blocks: B, length: y, printStart, hookEnd: HOOK, hookStamp: v.count ? 4 * STEP : null, bpm: BPM,
    dropAt: revealAt - beat /* one beat of silence before the result */, revealAt, tearAt, outroAt, duration: outroAt + OUTRO, locks: [],
    gross: v.topVolumeSum, hollow: v.hollowVolume, real, count: v.count, total: v.total,
  };
}

export class RecapVideo {
  constructor(canvas, recap, handle = '') {
    this.canvas = canvas; this.ctx = canvas.getContext('2d');
    canvas.width = W; canvas.height = H; this.playing = false; this.t = 0; this.rate = 1;
    this.scoreName = DEFAULT_SCORE; this.mix = null;
    this.setRecap(recap, handle);
  }
  setRecap(recap, handle = this.handle) {
    this.recap = recap; this.handle = handle;
    this.mood = moodFor(recap.mood.fng?.value);
    this.plan = buildPlan(recap, handle);
    this.duration = this.plan.duration;
    this.t = this.coverTime(); this.started = false; this.draw(this.t);
    this.mix = null; this.prepareSound();
  }
  setScore(name) { this.scoreName = name; this.mix = null; this.prepareSound(); }
  // The soundtrack is rendered once per recap (well under a second) and reused by preview and export.
  prepareSound() {
    const key = this.plan;
    return (this.mixing = renderScore(this.plan, this.scoreName).then(b => { if (this.plan === key) this.mix = b; return b; }).catch(e => { console.warn('soundtrack:', e); return null; }));
  }
  coverTime() { return 1.9; } // the hook, complete: the strongest still for a thumbnail
  get resultTime() { return this.plan.revealAt + 1.2; }
  get outroAt() { return this.plan.outroAt; }

  printed(t) { // length of paper out of the printer at time t
    let L = 0;
    for (const b of this.plan.blocks) {
      if (t >= b.t1) L = b.y + b.h;
      else if (t >= b.t0) { L = b.y + b.h * ease((t - b.t0) / b.feed); break; }
      else break;
    }
    return L;
  }

  sky(ctx, t) {
    const [a, b] = this.mood.bg;
    const g = ctx.createLinearGradient(0, 0, W * 0.5, H); g.addColorStop(0, a); g.addColorStop(1, b);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const x = W * (0.72 + 0.06 * Math.sin(t * 0.25)), y = H * (0.12 + 0.03 * Math.cos(t * 0.2));
    const r = ctx.createRadialGradient(x, y, 0, x, y, W * 1.05);
    r.addColorStop(0, hexA(this.mood.accent, 0.28)); r.addColorStop(1, hexA(this.mood.accent, 0));
    ctx.fillStyle = r; ctx.fillRect(0, 0, W, H);
  }

  printer(ctx, t) {
    const y = SLOT - 4;
    ctx.save();
    ctx.shadowColor = 'rgba(8,10,30,.45)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 20;
    ctx.fillStyle = '#1C1D23'; ctx.beginPath(); ctx.roundRect(40, y, W - 80, H - y + 60, 56); ctx.fill();
    ctx.restore();
    const g = ctx.createLinearGradient(0, y, 0, y + 200); g.addColorStop(0, '#2C2E36'); g.addColorStop(1, '#1C1D23');
    ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(40, y, W - 80, 200, [56, 56, 0, 0]); ctx.fill();
    ctx.fillStyle = '#0B0B0E'; ctx.beginPath(); ctx.roundRect(PX0 - 16, SLOT - 2, PX1 - PX0 + 32, 20, 10); ctx.fill();
    const busy = this.plan.blocks.some(b => b.kind !== 'gap' && t >= b.t0 && t < b.t1);
    ctx.fillStyle = busy ? '#7CFFB2' : '#2E5A43'; ctx.beginPath(); ctx.arc(W - 120, y + 110, 12, 0, Math.PI * 2); ctx.fill();
    if (busy) { ctx.fillStyle = 'rgba(124,255,178,.25)'; ctx.beginPath(); ctx.arc(W - 120, y + 110, 26, 0, Math.PI * 2); ctx.fill(); }
    drawMark(ctx, 112, y + 78, 72);
    txt(ctx, 'SOLANA DAILY RECAP', 206, y + 122, { size: 30, weight: 700, color: '#8E909B' });
    txt(ctx, `${issue(dayNo(this.recap.date)).toUpperCase()} · DATA: COINGECKO API`, 206, y + 166, { size: 24, weight: 500, color: '#5E606B' });
  }

  paper(ctx, t, lift = 0, tilt = 0) {
    const L = this.printed(t), top = SLOT - L - lift;
    if (L <= 0) return;
    ctx.save();
    if (tilt) { ctx.translate(W / 2, SLOT - lift); ctx.rotate(tilt); ctx.translate(-W / 2, -(SLOT - lift)); }
    ctx.beginPath(); ctx.rect(0, 0, W, SLOT - lift); ctx.clip();
    ctx.shadowColor = 'rgba(8,10,40,.35)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 10;
    ctx.fillStyle = PAPER;
    ctx.beginPath();
    const zz = 22; ctx.moveTo(PX0, top + zz / 2);
    for (let x = PX0; x < PX1; x += zz) { ctx.lineTo(x + zz / 2, top); ctx.lineTo(x + zz, top + zz / 2); }
    if (lift > 0) { ctx.lineTo(PX1, SLOT - lift - zz / 2); for (let x = PX1; x > PX0; x -= zz) { ctx.lineTo(x - zz / 2, SLOT - lift); ctx.lineTo(x - zz, SLOT - lift - zz / 2); } }
    else { ctx.lineTo(PX1, SLOT + 40); ctx.lineTo(PX0, SLOT + 40); }
    ctx.closePath(); ctx.fill();
    ctx.shadowColor = 'transparent';
    const sh = ctx.createLinearGradient(PX0, 0, PX1, 0); sh.addColorStop(0, 'rgba(0,0,0,.05)'); sh.addColorStop(0.08, 'rgba(0,0,0,0)'); sh.addColorStop(0.92, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.06)');
    ctx.fillStyle = sh; ctx.fillRect(PX0, top, PX1 - PX0, L + 40);
    for (const b of this.plan.blocks) {
      if (t < b.t0) break;
      const baseY = top + b.y + b.h - 14;
      if (baseY < -120 || top + b.y > SLOT) continue;
      b.draw(ctx, baseY, t);
      if (b.stamp) this.stamp(ctx, baseY, t - b.t1, b.stamp.seed);
    }
    ctx.restore();
  }

  // VOID: strike-through, then the stamp lands with a spring (overshoots a little, like a real one)
  stamp(ctx, y, lt, seed) {
    if (lt < 0) return;
    const k = ease(lt / 0.22);
    ctx.save(); ctx.strokeStyle = INK; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(IN0, y - 11); ctx.lineTo(IN0 + (IN1 - IN0) * k, y - 11); ctx.stroke(); ctx.restore();
    const s = spring(lt - 0.05, SPRINGS.pop);
    if (lt < 0.05) return;
    stampBox(ctx, IN1 - 222 + (seed * 37) % 60, y - 17, { scale: 1 + 0.9 * (1 - s), rot: (-10 + (seed * 5) % 7) * Math.PI / 180, alpha: 0.9 * soft((lt - 0.05) / 0.08) });
  }

  // 0 → 3 s: the hook. Composed from frame 0, so a muted autoplay or a thumbnail already reads.
  hook(ctx, t) {
    const out = soft(seg(t, HOOK - 0.5, 0.45));
    if (out >= 1) return;
    const r = this.recap, p = this.plan;
    ctx.save(); ctx.globalAlpha = 1 - out; ctx.translate(0, -70 * out);
    drawMark(ctx, 90, 196, 64);
    txt(ctx, BRAND.name, 172, 244, { size: 46, weight: 600, color: LIGHT, fam: SERIF });
    txt(ctx, `${issue(dayNo(r.date)).toUpperCase()} · ${r.dateLabel.toUpperCase()}`, 90, 322, { size: 28, color: LDIM, track: 1 });
    const lines = p.count ? [`${p.count} of the ${p.total}`, 'biggest Solana', 'pools are hollow.'] : ['Every big', 'Solana pool', 'is real today.'];
    const size = fit(ctx, lines, 900, 124, 600, SERIF), lh = size * 1.04, y0 = 560;
    const punch = 1 + 0.045 * (1 - spring(t, SPRINGS.pop));
    ctx.save(); ctx.translate(90, y0 - size * 0.4); ctx.scale(punch, punch); ctx.translate(-90, -(y0 - size * 0.4));
    lines.forEach((l, i) => txt(ctx, l, 90, y0 + i * lh, { size, weight: 600, color: LIGHT, fam: SERIF }));
    ctx.restore();
    if (p.hookStamp != null && t >= p.hookStamp) {   // VOID lands on "hollow."
      f(ctx, size, 600, SERIF);
      const pre = ctx.measureText('pools are ').width, word = ctx.measureText('hollow.').width;
      const s = spring(t - p.hookStamp, SPRINGS.pop);
      stampBox(ctx, 90 + pre + word * 0.62, y0 + 2 * lh + size * 0.42, { size: 52, scale: 1 + 1.1 * (1 - s), rot: -0.12, alpha: soft((t - p.hookStamp) / 0.07) }); // under the word, so it stays legible
    }
    const qy = y0 + 2 * lh + 190, q = spring(t - 1.05, SPRINGS.settle);
    if (t >= 1.05) {
      ctx.save(); ctx.globalAlpha *= soft((t - 1.05) / 0.25);
      const ql = p.count ? [`So how much of ${fmtUsd(p.gross)}`, 'was real?'] : [`All ${fmtUsd(p.gross)} checks out.`, "Here's the receipt."];
      ql.forEach((l, i) => txt(ctx, l, 90, qy + i * 84 + 40 * (1 - q), { size: 74, weight: 'italic 400', color: this.mood.accent, fam: SERIF }));
      ctx.restore();
    }
    ctx.restore();
  }

  // The open loop: pinned at the top while the receipt prints, the answer scrambling, a countdown to it.
  hud(ctx, t) {
    const p = this.plan, tin = t - (HOOK - 0.55);
    if (tin < 0) return;
    const out = soft(seg(t, p.revealAt - 0.02, 0.22));
    if (out >= 1) return;
    const y0 = lerp(-330, 60, spring(tin, SPRINGS.settle)), x0 = 54, w = W - 108, h = 270;
    ctx.save(); ctx.globalAlpha = 1 - out;
    ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 14;
    ctx.fillStyle = 'rgba(11,15,26,.9)'; ctx.beginPath(); ctx.roundRect(x0, y0, w, h, 40); ctx.fill();
    ctx.shadowColor = 'transparent'; ctx.strokeStyle = 'rgba(243,240,232,.14)'; ctx.lineWidth = 2; ctx.stroke();
    const pad = 42, L = x0 + pad, R = x0 + w - pad;
    txt(ctx, p.count ? `HOW MUCH OF ${fmtUsd(p.gross)} WAS REAL?` : `HOW MUCH OF ${fmtUsd(p.gross)} IS REAL?`, L, y0 + 66, { size: 27, weight: 600, color: LDIM, track: 1.5 });
    // the answer, scrambling (tabular mono: no layout shift); it freezes when the music drops
    const answer = fmtUsd(p.real), tick = Math.floor(Math.min(t, p.dropAt) * 15);
    let first = true;
    const shownA = [...answer].map((c, j) => { if (!/\d/.test(c)) return c; const d = first ? 1 + Math.floor(hash(tick, j + 1) * 9) : Math.floor(hash(tick, j + 1) * 10); first = false; return String(d); }).join('');
    txt(ctx, shownA, L, y0 + 184, { size: 104, weight: 600, color: t >= p.dropAt ? LIGHT : 'rgba(243,240,232,.78)' });
    const left = Math.max(0, p.revealAt - t);
    txt(ctx, 'RESULT IN', R, y0 + 66, { size: 22, weight: 600, color: LDIM, align: 'right', track: 2 });
    txt(ctx, `0:${String(Math.ceil(left)).padStart(2, '0')}`, R, y0 + 168, { size: 76, weight: 600, color: this.mood.accent, align: 'right' });
    const bx = L, by = y0 + h - 44, bw = R - L, prog = clamp((t - p.printStart) / (p.revealAt - p.printStart));
    ctx.fillStyle = 'rgba(243,240,232,.12)'; ctx.beginPath(); ctx.roundRect(bx, by, bw, 10, 5); ctx.fill();
    ctx.fillStyle = this.mood.accent; ctx.beginPath(); ctx.roundRect(bx, by, Math.max(10, bw * prog), 10, 5); ctx.fill();
    ctx.restore();
  }

  // The payoff: the room goes dark during the drop, then the number lands.
  reveal(ctx, t) {
    const p = this.plan;
    if (t < p.dropAt) return;
    const out = soft(seg(t, p.tearAt - 0.1, 0.4));
    const dim = 0.42 * soft(seg(t, p.dropAt, 0.4)) + 0.46 * soft(seg(t, p.revealAt, 0.2));
    ctx.save(); ctx.fillStyle = `rgba(7,9,16,${dim * (1 - out)})`; ctx.fillRect(0, 0, W, H); ctx.restore();
    if (t < p.revealAt || out >= 1) return;
    const lt = t - p.revealAt, a = 1 - out, cx = W / 2, push = 1 + 0.045 * soft(seg(lt, 0.5, REVEAL_HOLD)); // slow push-in: the hold never sits still
    ctx.save(); ctx.globalAlpha = a; ctx.translate(cx, 900); ctx.scale(push, push); ctx.translate(-cx, -900);
    txt(ctx, `REAL VOLUME · TOP ${p.total} SOLANA POOLS`, cx, 610, { size: 30, weight: 600, color: this.mood.accent, align: 'center', track: 2.5 });
    const num = fmtUsd(p.real), size = fit(ctx, [num], 900, 250, 600, SERIF), s = spring(lt, SPRINGS.pop);
    ctx.save(); ctx.translate(cx, 860); ctx.scale(0.55 + 0.45 * s, 0.55 + 0.45 * s);
    txt(ctx, num, 0, 0, { size, weight: 600, color: LIGHT, fam: SERIF, align: 'center' });
    ctx.restore();
    const w1 = spring(lt - 0.14, SPRINGS.settle);
    if (lt > 0.14) txt(ctx, p.count ? 'was real.' : 'all of it real.', cx, 990 + 40 * (1 - w1), { size: 96, weight: 'italic 400', color: this.mood.accent, fam: SERIF, align: 'center' });
    // the split: real vs void, as one bar
    const share = p.gross ? p.real / p.gross : 1, bx = 140, bw = W - 280, by = 1080;
    const fillK = spring(lt - 0.3, SPRINGS.settle);
    if (lt > 0.3) {
      ctx.save(); ctx.globalAlpha *= soft((lt - 0.3) / 0.2);
      ctx.fillStyle = hexA(RED_DARK, 0.85); ctx.beginPath(); ctx.roundRect(bx, by, bw, 30, 15); ctx.fill();
      ctx.fillStyle = this.mood.accent; ctx.beginPath(); ctx.roundRect(bx, by, Math.max(30, bw * share * fillK), 30, 15); ctx.fill();
      txt(ctx, `REAL ${Math.round(share * 100)}%`, bx, by + 82, { size: 32, weight: 600, color: this.mood.accent });
      if (p.count) txt(ctx, `VOID ${100 - Math.round(share * 100)}%`, bx + bw, by + 82, { size: 32, weight: 600, color: RED_DARK, align: 'right' });
      ctx.restore();
    }
    if (lt > 0.75 && p.count) {
      ctx.save(); ctx.globalAlpha *= soft((lt - 0.75) / 0.3);
      txt(ctx, `The other ${fmtUsd(p.hollow)} sat in`, cx, 1268, { size: 36, color: LDIM, align: 'center' });
      txt(ctx, `${p.count} pools with almost nothing behind them.`, cx, 1318, { size: 36, color: LDIM, align: 'center', max: 940 });
      ctx.restore();
    }
    ctx.restore();
  }

  // The call to action, staggered in with springs; the card nudges once to pull the eye.
  outro(ctx, t) {
    const lt = t - this.plan.outroAt, r = this.recap;
    if (lt < 0) return;
    const push = 1 + 0.035 * soft(seg(lt, 0.6, OUTRO));
    ctx.save(); ctx.translate(W / 2, 700); ctx.scale(push, push); ctx.translate(-W / 2, -700);
    const el = (delay, draw) => {
      if (lt < delay) return;
      const k = spring(lt - delay, SPRINGS.settle);
      ctx.save(); ctx.globalAlpha = soft((lt - delay) / 0.3); ctx.translate(0, 56 * (1 - k)); draw(); ctx.restore();
    };
    el(0, () => drawMark(ctx, 90, 150, 88));
    el(0.05, () => txt(ctx, "That's the Solana day,", 90, 380, { size: fit(ctx, ["That's the Solana day,"], 900, 92, 600, SERIF), weight: 600, color: LIGHT, fam: SERIF }));
    el(0.12, () => txt(ctx, 'itemized.', 90, 488, { size: 104, weight: 'italic 400', color: this.mood.accent, fam: SERIF }));
    el(0.35, () => {
      const nudge = 1 + 0.035 * (spring(lt - 2.2, SPRINGS.pop) - spring(lt - 2.42, SPRINGS.pop));
      const x = 60, y = 580, w = W - 120, h = 380, cx = x + w / 2, cy = y + h / 2;
      ctx.translate(cx, cy); ctx.scale(nudge, nudge); ctx.translate(-cx, -cy);
      ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 16;
      ctx.fillStyle = PAPER; ctx.beginPath(); ctx.roundRect(x, y, w, h, 44); ctx.fill(); ctx.shadowColor = 'transparent';
      const L = x + 56;
      txt(ctx, 'CUSTOMER COPY · FREE · READ-ONLY', L, y + 78, { size: 26, weight: 600, color: DIM, track: 2 });
      txt(ctx, "Print your wallet's", L, y + 168, { size: 74, weight: 600, color: INK, fam: SERIF });
      txt(ctx, 'receipt.', L, y + 248, { size: 74, weight: 'italic 400', color: INK, fam: SERIF });
      ctx.fillStyle = INK; ctx.beginPath(); ctx.roundRect(L, y + 284, w - 112, 66, 22); ctx.fill(); // concentric: 44 − 22 padding
      txt(ctx, `→ ${siteLabel()}`, L + 26, y + 328, { size: fit(ctx, [`→ ${siteLabel()}`], w - 164, 30, 500, MONO), weight: 500, color: PAPER });
    });
    el(0.6, () => txt(ctx, `Tomorrow: receipt ${issue(dayNo(r.date) + 1)}`, 90, 1080, { size: 54, weight: 500, color: LIGHT, fam: SERIF }));
    if (this.handle) el(0.7, () => { const w = txt(ctx, 'Follow ', 90, 1176, { size: 58, weight: 500, color: LDIM }); txt(ctx, this.handle, 90 + w, 1176, { size: 58, weight: 600, color: LIGHT }); });
    el(0.85, () => txt(ctx, `Data: CoinGecko API · ${r.timeLabel} · Not financial advice`, 90, this.handle ? 1270 : 1180, { size: 27, color: LDIM }));
    ctx.restore();
  }

  draw(t, ctx = this.ctx) {
    const p = this.plan;
    ctx.save();
    this.sky(ctx, t);
    this.hook(ctx, t);
    if (t < p.tearAt) this.paper(ctx, t);
    else { const k = easeIn((t - p.tearAt) / 0.9); if (k < 1) this.paper(ctx, p.tearAt, k * (H + p.length), -0.05 * k); }
    this.printer(ctx, t);
    this.hud(ctx, t);
    this.reveal(ctx, t);
    this.outro(ctx, t);
    ctx.restore();
  }

  // --- preview: a clock that can run at any speed, pause, seek and skip ---------------------
  stop() { this.playing = false; this.stopMusic(0.25); }
  play(onTime = () => {}) {
    if (this.playing) return;
    this.playing = true; this.onTime = onTime;
    if (!this.started || this.t >= this.duration - 0.01) this.t = 0;
    this.started = true;
    let last = performance.now(), prevT = this.t;
    this.startMusic();
    const tickF = now => {
      if (!this.playing) return;
      this.t += ((now - last) / 1000) * this.rate; last = now;
      if (this.t >= this.duration) { this.t = this.duration; this.playing = false; this.stopMusic(0.4); }
      this.sfx(prevT, this.t); prevT = this.t;
      this.draw(Math.min(this.t, this.duration - 0.001)); onTime(this.t, this.duration, this.playing);
      if (this.playing) requestAnimationFrame(tickF);
    };
    requestAnimationFrame(tickF);
  }
  // At 1× the preview plays the exact soundtrack of the export; at other speeds only the effects.
  startMusic() {
    this.stopMusic(0.05);
    if (!this.sound || !isReady() || this.rate !== 1 || !this.mix || this.t >= this.duration - 0.05) return;
    const ac = context(), s = ac.createBufferSource(), g = ac.createGain();
    s.buffer = this.mix; g.gain.setValueAtTime(0, ac.currentTime); g.gain.linearRampToValueAtTime(1, ac.currentTime + 0.04);
    s.connect(g).connect(ac.destination); s.start(ac.currentTime, this.t);
    this.music = { stop: (fade = 0.2) => { const n = ac.currentTime; g.gain.cancelScheduledValues(n); g.gain.setValueAtTime(g.gain.value, n); g.gain.linearRampToValueAtTime(0, n + fade); s.stop(n + fade + 0.05); } };
  }
  stopMusic(fade = 0.3) { if (this.music) { this.music.stop(fade); this.music = null; } }
  sfx(a, b) {
    if (!this.sound || !isReady() || b <= a || this.rate === 1) return;
    const crossed = x => x > a && x <= b, p = this.plan;
    let n = 0;
    for (const blk of p.blocks) {
      if (blk.kind === 'gap') continue;
      if (blk.stamp && crossed(blk.t1 + 0.05)) play('stamp', { gain: 0.75 });
    }
    if (crossed(p.revealAt)) play('stamp', { gain: 0.9 });
    if (crossed(p.tearAt)) play('tear', { gain: 0.7 });
    if (crossed(p.outroAt - 0.1)) play('outro', { gain: 0.75 });
  }
  setSound(on) { this.sound = on; if (!on) this.stopMusic(0.2); else if (this.playing) this.startMusic(); }
  seek(t) { this.stopMusic(0.15); if (this.playing) setTimeout(() => this.playing && this.startMusic(), 0); this.started = true; this.t = clamp(t, 0, this.duration); this.draw(Math.min(this.t, this.duration - 0.001)); this.onTime?.(this.t, this.duration, this.playing); }
  preview(onTime) { this.play(onTime); }

  // --- export ----------------------------------------------------------------------------
  // Frame by frame: draw(t) for t = i / FPS into an off-screen canvas, encode H.264 + AAC with
  // WebCodecs (mediabunny muxes the MP4). Falls back to the real-time recorder only where the
  // browser has no H.264 encoder.
  async record(onProgress = () => {}, { fps = FPS } = {}) {
    this.stop();
    let mb = null;
    try { mb = await import('mediabunny'); } catch (e) { console.warn('mediabunny unavailable:', e); }
    if (mb && window.VideoEncoder && await mb.canEncodeVideo('avc', { width: W, height: H })) return this.renderMP4(mb, onProgress, fps);
    return this.recordRealtime(onProgress);
  }

  async renderMP4(mb, onProgress, fps) {
    const { Output, Mp4OutputFormat, BufferTarget, CanvasSource, AudioBufferSource, canEncodeAudio } = mb;
    const audio = this.scoreName === 'none' ? null : (this.mix || await this.prepareSound());
    const aacOk = () => canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: 48000 });
    if (audio && !(await aacOk())) {
      // no native AAC encoder (Firefox, Linux): a WASM one, loaded only when needed
      const ext = await import('./vendor/mediabunny-aac-encoder.min.mjs'); ext.registerAacEncoder();
      if (!(await aacOk())) throw new Error('This browser cannot encode AAC audio. Use Chrome or Edge.');
    }
    const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
    const vsrc = new CanvasSource(canvas, { codec: 'avc', bitrate: 10_000_000, keyFrameInterval: 1 });
    output.addVideoTrack(vsrc, { frameRate: fps });
    let asrc = null;
    if (audio) { asrc = new AudioBufferSource({ codec: 'aac', bitrate: 192_000 }); output.addAudioTrack(asrc); }
    await output.start();
    const n = Math.round(this.duration * fps), sr = audio?.sampleRate, chunk = sr;
    let aPos = 0;
    const pushAudio = async until => { // audio goes in one-second slices, just ahead of the video
      while (audio && aPos < Math.min(audio.length, until)) {
        const len = Math.min(chunk, audio.length - aPos), b = new AudioBuffer({ length: len, numberOfChannels: 2, sampleRate: sr });
        for (let c = 0; c < 2; c++) b.copyToChannel(audio.getChannelData(Math.min(c, audio.numberOfChannels - 1)).subarray(aPos, aPos + len), c);
        await asrc.add(b); aPos += len;
      }
    };
    for (let i = 0; i < n; i++) {
      const t = i / fps;
      if (audio && i % fps === 0) await pushAudio(Math.round((t + 1.5) * sr));
      this.draw(t, ctx);
      await vsrc.add(t, 1 / fps);
      if (i % 6 === 0) { onProgress(i / n); await yieldTask(); }
    }
    await pushAudio(Infinity);
    vsrc.close(); asrc?.close();
    await output.finalize(); onProgress(1);
    return { blob: new Blob([output.target.buffer], { type: 'video/mp4' }), ext: 'mp4', mime: 'video/mp4' };
  }

  // Old path: real-time capture. Only for browsers without WebCodecs H.264.
  async recordRealtime(onProgress) {
    const mime = pickMime();
    if (!mime || !this.canvas.captureStream) throw new Error('This browser cannot make video. Use Chrome or Edge.');
    const stream = this.canvas.captureStream(30);
    await ready().catch(() => {});
    const mix = this.mix || await this.prepareSound();
    const ac = context(), dest = ac.createMediaStreamDestination();
    const t0 = ac.currentTime + 0.1;
    if (mix) { const s = ac.createBufferSource(); s.buffer = mix; s.connect(dest); s.start(t0); }
    dest.stream.getAudioTracks().forEach(tr => stream.addTrack(tr));
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 9_000_000, audioBitsPerSecond: 160_000 });
    const chunks = []; rec.ondataavailable = e => e.data.size && chunks.push(e.data);
    const done = new Promise(res => { rec.onstop = res; });
    this.draw(0); rec.start(250);
    await new Promise(resolve => {
      const tickF = () => {
        const t = Math.max(0, ac.currentTime - t0);
        this.draw(Math.min(t, this.duration - 0.001)); onProgress(t / this.duration);
        if (t >= this.duration) return resolve();
        requestAnimationFrame(tickF);
      };
      requestAnimationFrame(tickF);
    });
    rec.stop(); await done; stream.getTracks().forEach(tr => tr.stop()); dest.disconnect();
    return { blob: new Blob(chunks, { type: mime.split(';')[0] }), ext: mime.startsWith('video/mp4') ? 'mp4' : 'webm', mime };
  }
  cover() { this.draw(this.coverTime()); return new Promise(res => this.canvas.toBlob(b => { this.draw(Math.min(this.t, this.duration - 0.001)); res(b); }, 'image/png')); }
}

// Yield to the page between frames without setTimeout (throttled in background tabs).
const yieldTask = () => new Promise(r => { const ch = new MessageChannel(); ch.port1.onmessage = () => r(); ch.port2.postMessage(0); });

// D3 Motion Tier-1 hook: d3motion.pro calls renderAt(t) for every frame and records at 60/120 FPS.
export function attachD3Motion(video, { fps = 60 } = {}) {
  window.d3Motion = {
    duration: video.duration, fps, width: W, height: H,
    renderAt(t, canvas) {
      t = clamp(t, 0, video.duration - 1e-3);
      if (canvas && canvas !== video.canvas && canvas.getContext) {
        const c = canvas.getContext('2d'); c.save(); c.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0); video.draw(t, c); c.restore();
        return true;
      }
      video.draw(t); return false;
    },
  };
  return window.d3Motion;
}

export function pickMime() {
  // X only takes H.264 + AAC in MP4, so a plain 'video/mp4' (which may hold VP9) is not used.
  const opts = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.4d002a,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  return opts.find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
}
