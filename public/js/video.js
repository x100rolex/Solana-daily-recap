// "The receipt": a 1080x1920 video of a thermal printer printing the Solana day line by line,
// stamping VOID on hollow volume, then tearing the receipt off. Drawn on a canvas and recorded
// in the browser with MediaRecorder, with a soundtrack generated in Web Audio.
import { fmtUsd, fmtPct, fmtAge } from './recap.js';
import { moodFor, dayNo } from './mood.js';
import { BRAND, issue, drawMark } from './brand.js';

export const W = 1080, H = 1920;
const MONO = '"IBM Plex Mono", "DejaVu Sans Mono", ui-monospace, monospace';
const SERIF = '"Newsreader", Georgia, "Times New Roman", serif';
const INK = '#1B1B1F', DIM = '#76747A', RED = '#B8322A', PAPER = '#FAF8F3', LIGHT = '#F3F0E8';
const PX0 = 76, PX1 = 1004, IN0 = 126, IN1 = 954;    // paper and text column
const SLOT = 1580;                                    // paper comes out of the printer here
const INTRO = 2.8, LINE_FEED = 0.42;                  // seconds before printing; seconds per normal line

const hexA = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = x => 1 - Math.pow(1 - clamp(x), 3);
const easeIn = x => Math.pow(clamp(x), 2.4);
const f = (ctx, size, weight = 500, fam = MONO) => { ctx.font = `${weight} ${size}px ${fam}`; };

function txt(ctx, s, x, y, { size = 34, weight = 500, color = INK, align = 'left', fam = MONO, tall = 1, max } = {}) {
  f(ctx, size, weight, fam); ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  let str = String(s);
  if (max) while (ctx.measureText(str).width > max && str.length > 3) str = str.slice(0, -2) + '…';
  if (tall === 1) { ctx.fillText(str, x, y); return ctx.measureText(str).width; }
  ctx.save(); ctx.translate(x, y); ctx.scale(1, tall); ctx.fillText(str, 0, 0); ctx.restore();
  return ctx.measureText(str).width;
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

// --- the receipt as a list of printed blocks -------------------------------------
function buildBlocks(r, handle) {
  const B = [];
  const add = (h, draw, o = {}) => B.push({ h, draw, feed: o.feed ?? LINE_FEED * h / 52, hold: o.hold || 0, kind: o.kind || 'line', stamp: o.stamp || null });
  const gap = h => add(h, () => {}, { feed: 0.08 * h / 20, kind: 'gap' });
  const rule = (solid = false) => add(34, (ctx, y) => {
    ctx.save(); ctx.strokeStyle = solid ? INK : '#BDB9AE'; ctx.lineWidth = solid ? 4 : 3; if (!solid) ctx.setLineDash([10, 9]);
    ctx.beginPath(); ctx.moveTo(IN0, y - 14); ctx.lineTo(IN1, y - 14); ctx.stroke(); ctx.restore();
  }, { feed: 0.18 });
  const center = (s, o = {}) => add(o.h || 50, (ctx, y) => txt(ctx, s, (IN0 + IN1) / 2, y, { size: o.size || 31, weight: o.weight || 500, color: o.color || DIM, align: 'center', tall: o.tall || 1, fam: o.fam || MONO }), o);
  const sec = (a, b) => add(66, (ctx, y) => { txt(ctx, a, IN0, y, { size: 36, weight: 700 }); txt(ctx, b, IN1, y, { size: 28, color: DIM, align: 'right' }); });
  const row = (l, v, o = {}) => add(o.h || 58, rowDraw(l, v, o), o);
  const sub = (s, color = DIM) => add(44, (ctx, y) => txt(ctx, s, IN0 + 26, y - 4, { size: 28, color, max: IN1 - IN0 - 26 }), { feed: 0.22 });

  const v = r.volume, L = r.launch, day = dayNo(r.date);
  gap(40);
  add(112, (ctx, y) => drawMark(ctx, (IN0 + IN1) / 2 - 42, y - 96, 84, { printed: true }), { feed: 0.4 });
  center(BRAND.name, { size: 70, weight: 600, color: INK, fam: SERIF, h: 100 });
  center(BRAND.tagline, { size: 40, weight: 'italic 400', color: INK, fam: SERIF, h: 66 });
  center(`RECEIPT ${issue(day).toUpperCase()}`);
  center(`${r.dateLabel.toUpperCase()} · ${r.timeLabel}`);
  center('CASHIER: COINGECKO API');
  rule();
  center("TODAY'S LEAD", { h: 52 });
  const lead = v.count ? [`${v.count} of ${v.total} top pools`, 'are hollow.'] : [`All ${v.total} top pools`, 'are real.'];
  add(104, (ctx, y) => txt(ctx, lead[0], (IN0 + IN1) / 2, y, { size: 84, weight: 600, align: 'center', fam: SERIF }), { feed: 0.5 });
  add(118, (ctx, y) => txt(ctx, lead[1], (IN0 + IN1) / 2, y, { size: 84, weight: 600, align: 'center', fam: SERIF, color: v.count ? RED : INK }), { feed: 0.5, hold: 1.6 });
  rule();
  sec('MARKET', '24H');
  row('SOL', `${fmtUsd(r.sol.price, { compact: false })} ${fmtPct(r.sol.change)}`);
  row('MARKET CAP', `${fmtUsd(r.mood.mcap)} ${fmtPct(r.mood.mcapChange)}`);
  if (r.mood.fng) { row('FEAR & GREED', `${r.mood.fng.value} ${r.mood.fng.label.toUpperCase()}`); const n = Math.round(r.mood.fng.value / 10); sub('■'.repeat(n) + '□'.repeat(10 - n)); }
  rule();
  const shown = v.pools.slice(0, 9), rest = v.pools.slice(9);
  sec('VOLUME CHECK', `TOP ${v.total} POOLS`);
  shown.forEach((p, i) => {
    const name = p.name.length > 18 ? p.symbol : p.name;
    if (p.hollow) {
      row(name, fmtUsd(p.volume), { stamp: { seed: i }, hold: 0.25, kind: 'line' });
      sub(p.reasons[0], RED);
    } else { row(name, fmtUsd(p.volume)); }
  });
  if (rest.length) { const rv = rest.filter(p => p.hollow); row(`+ ${rest.length} MORE POOLS`, fmtUsd(rest.reduce((s, p) => s + p.volume, 0))); sub(`${rv.length} of them void`, rv.length ? RED : DIM); }
  rule();
  row('GROSS VOLUME', fmtUsd(v.topVolumeSum), { weight: 700 });
  row('VOID', `−${fmtUsd(v.hollowVolume)}`, { weight: 700, color: RED });
  rule(true);
  row('REAL VOLUME', fmtUsd(v.topVolumeSum - v.hollowVolume), { size: 48, weight: 700, h: 76, hold: 1.4 });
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
      }), { feed: 0.3 });
    }
    row('STILL ALIVE', String(L.count - L.dead));
    row('DEAD OR DRAINED', String(L.dead), { color: RED });
    row('MEDIAN SINCE OPENING', fmtPct(L.medianChange), { hold: 0.8 });
    rule();
  }
  if (r.gainers.length || r.losers.length) {
    sec('MOVERS', 'SOLANA · 24H');
    r.gainers.forEach(c => row(`+ $${c.symbol}`, fmtPct(c.change)));
    r.losers.forEach(c => row(`− $${c.symbol}`, fmtPct(c.change)));
    rule();
  }
  if (r.trending.length) {
    sec('TRENDING ON-CHAIN', '24H');
    r.trending.slice(0, 3).forEach((p, i) => row(`${i + 1} $${p.symbol}`, fmtPct(p.ch.h24)));
    rule();
  }
  if (r.stocks.length) {
    sec('WALL STREET ON SOLANA', 'TOKENIZED');
    r.stocks.slice(0, 3).forEach(s => row(s.symbol, `${fmtUsd(s.price, { compact: false })} ${fmtPct(s.change)}`));
    rule();
  }
  add(120, (ctx, y) => {
    let s = [...(r.dateLabel + v.count)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 2147483647, 7) || 7;
    const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
    ctx.fillStyle = INK; let x = IN0;
    while (x < IN1) { const w = 2 + Math.floor(rnd() * 7); if (rnd() > 0.42) ctx.fillRect(x, y - 100, w, 96); x += w + 2 + Math.floor(rnd() * 3); }
  }, { feed: 0.5 });
  center('THANK YOU FOR TRADING ON SOLANA', { size: 33, weight: 700, color: INK, h: 60 });
  center(handle ? `${handle} · DATA: COINGECKO API` : 'DATA: COINGECKO API');
  center('NOT FINANCIAL ADVICE', { hold: 1 });
  gap(60);

  // schedule
  let t = INTRO, y = 0;
  for (const b of B) { b.y = y; b.t0 = t; b.t1 = t + b.feed; t = b.t1 + b.hold; y += b.h; }
  return { blocks: B, length: y, printEnd: t };
}

// --- soundtrack --------------------------------------------------------------
function soundtrack(ac, out, plan, dur) {
  const t0 = ac.currentTime + 0.06;
  const master = ac.createGain(); master.connect(out);
  master.gain.setValueAtTime(0, t0); master.gain.linearRampToValueAtTime(0.9, t0 + 0.8);
  master.gain.setValueAtTime(0.9, t0 + dur - 1.6); master.gain.linearRampToValueAtTime(0, t0 + dur);
  const noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const burst = (t, d, f0, gain, q = 1.2) => {
    const s = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noise; bp.type = 'bandpass'; bp.frequency.value = f0; bp.Q.value = q;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + 0.01); g.gain.setValueAtTime(gain, t + Math.max(0.02, d - 0.03)); g.gain.linearRampToValueAtTime(0.0001, t + d);
    s.connect(bp).connect(g).connect(master); s.start(t, Math.random() * 0.5); s.stop(t + d + 0.02);
  };
  // music bed: soft kick, hats and a pad, 96 bpm
  const beat = 60 / 96, bed = ac.createGain(); bed.gain.value = 0.42; bed.connect(master);
  const chords = [[220, 261.63, 329.63], [174.61, 220, 261.63], [196, 246.94, 293.66], [164.81, 207.65, 246.94]];
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100; lp.connect(bed);
  for (let b = 0; b * beat < dur; b++) {
    const t = t0 + b * beat;
    const k = ac.createOscillator(), kg = ac.createGain();
    k.frequency.setValueAtTime(120, t); k.frequency.exponentialRampToValueAtTime(45, t + 0.16);
    kg.gain.setValueAtTime(b % 2 ? 0.35 : 0.7, t); kg.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    k.connect(kg).connect(bed); k.start(t); k.stop(t + 0.27);
    if (b % 4 === 0) chords[(b / 4) % 4].forEach(fr => [-5, 5].forEach(det => {
      const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = fr; o.detune.value = det;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.035, t + 0.5); g.gain.linearRampToValueAtTime(0.0001, t + beat * 4);
      o.connect(g).connect(lp); o.start(t); o.stop(t + beat * 4 + 0.05);
    }));
  }
  // printer and stamps
  for (const b of plan.blocks) {
    if (b.kind === 'gap') continue;
    burst(t0 + b.t0, Math.max(0.06, b.feed), 3200, 0.16, 2.5);
    if (b.stamp) {
      const t = t0 + b.t1 + 0.05, o = ac.createOscillator(), g = ac.createGain();
      o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
      g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      o.connect(g).connect(master); o.start(t); o.stop(t + 0.22);
      burst(t, 0.05, 1800, 0.5, 0.8);
    }
  }
  burst(t0 + plan.printEnd + 0.1, 0.45, 5000, 0.4, 0.7); // the tear
  return t0;
}

// --- drawing -------------------------------------------------------------------
function seeded(seed) { let s = seed || 1; return () => (s = s * 16807 % 2147483647) / 2147483647; }

export class RecapVideo {
  constructor(canvas, recap, handle = '') {
    this.canvas = canvas; this.ctx = canvas.getContext('2d');
    canvas.width = W; canvas.height = H; this.playing = false; this.t = 0; this.rate = 1;
    this.setRecap(recap, handle);
  }
  setRecap(recap, handle = this.handle) {
    this.recap = recap; this.handle = handle;
    this.mood = moodFor(recap.mood.fng?.value);
    this.plan = buildBlocks(recap, handle);
    this.tearAt = this.plan.printEnd + 0.1;
    this.duration = this.tearAt + 1 + 4.2;
    this.t = this.coverTime(); this.started = false; this.draw(this.t);
  }
  coverTime() { const b = this.plan.blocks.find(x => x.hold >= 1.5); return b ? b.t1 + 0.6 : 6; }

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
    // one soft light in the mood's accent, drifting slowly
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
    txt(ctx, 'SOLANA DAILY RECAP', 206, y + 122, { size: 30, weight: 700, color: '#8E909B', fam: MONO });
    txt(ctx, `${issue(dayNo(this.recap.date)).toUpperCase()} · DATA: COINGECKO API`, 206, y + 166, { size: 24, weight: 500, color: '#5E606B', fam: MONO });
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
      b.draw(ctx, baseY);
      if (b.stamp) this.stamp(ctx, baseY, t - b.t1, b.stamp.seed);
    }
    ctx.restore();
  }

  stamp(ctx, y, lt, seed) {
    if (lt < 0) return;
    // strike-through
    const k = ease(lt / 0.25);
    ctx.save(); ctx.strokeStyle = INK; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(IN0, y - 11); ctx.lineTo(IN0 + (IN1 - IN0) * k, y - 11); ctx.stroke(); ctx.restore();
    const a = ease((lt - 0.05) / 0.16), sc = 1 + (1 - a) * 0.9;
    ctx.save();
    ctx.translate(IN1 - 300 + (seed * 37) % 60, y - 17); ctx.rotate((-10 + (seed * 5) % 7) * Math.PI / 180); ctx.scale(sc, sc);
    ctx.globalAlpha = 0.9 * a;
    ctx.fillStyle = PAPER; ctx.strokeStyle = RED; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.roundRect(-78, -30, 156, 58, 8); ctx.fill(); ctx.stroke();
    txt(ctx, 'VOID', 0, 16, { size: 40, weight: 700, color: RED, align: 'center' });
    ctx.restore();
  }

  intro(ctx, t) {
    const a = ease(t / 0.5) * (1 - ease((t - INTRO + 0.4) / 0.5)), r = this.recap, v = r.volume;
    if (a <= 0) return;
    ctx.save(); ctx.globalAlpha = a;
    const dark = LIGHT;
    drawMark(ctx, 90, 250, 76);
    txt(ctx, BRAND.name, 184, 306, { size: 50, weight: 600, color: dark, fam: SERIF });
    txt(ctx, `${issue(dayNo(r.date)).toUpperCase()} · ${r.dateLabel.toUpperCase()}`, 90, 398, { size: 30, weight: 500, color: 'rgba(243,240,232,.6)', fam: MONO });
    const lines = v.count ? [`${v.count} of the ${v.total}`, 'biggest Solana', 'pools are hollow.'] : ['Every big Solana', 'pool is real', 'today.'];
    lines.forEach((l, i) => txt(ctx, l, 90, 590 + i * 128, { size: 124, weight: 600, color: dark, fam: SERIF }));
    txt(ctx, "Here's the receipt.", 90, 590 + 3 * 128 + 40, { size: 64, weight: 'italic 400', color: this.mood.accent, fam: SERIF });
    ctx.restore();
  }

  outro(ctx, lt) {
    const a = ease((lt - 0.3) / 0.6), r = this.recap, dark = LIGHT;
    if (a <= 0) return;
    ctx.save(); ctx.globalAlpha = a;
    drawMark(ctx, 90, 300, 120);
    txt(ctx, "That's the", 90, 600, { size: 120, weight: 600, color: dark, fam: SERIF });
    txt(ctx, 'Solana day,', 90, 728, { size: 120, weight: 600, color: dark, fam: SERIF });
    txt(ctx, 'itemized.', 90, 856, { size: 128, weight: 'italic 400', color: this.mood.accent, fam: SERIF });
    txt(ctx, `Tomorrow: receipt ${issue(dayNo(r.date) + 1)}`, 90, 1010, { size: 48, weight: 500, color: dark, fam: SERIF });
    if (this.handle) txt(ctx, this.handle, 90, 1100, { size: 72, weight: 600, color: dark, fam: MONO });
    txt(ctx, `Data: CoinGecko API · ${r.timeLabel} · Not financial advice`, 90, this.handle ? 1210 : 1110, { size: 30, weight: 500, color: 'rgba(243,240,232,.6)', fam: MONO });
    ctx.restore();
  }

  draw(t) {
    const ctx = this.ctx;
    this.sky(ctx, t);
    this.intro(ctx, t);
    if (t < this.tearAt) { this.paper(ctx, t); }
    else {
      const lt = t - this.tearAt, k = easeIn(lt / 0.9);
      if (k < 1) this.paper(ctx, this.tearAt, k * (H + this.plan.length), -0.05 * k);
      this.outro(ctx, lt - 0.5);
    }
    this.printer(ctx, t);
  }

  // Playback for the on-page preview: a clock that can run at any speed, pause, seek and skip.
  get resultTime() { return this.tearAt - 0.05; } // the whole receipt printed, just before the tear
  stop() { this.playing = false; }
  play(onTime = () => {}) {
    if (this.playing) return;
    this.playing = true; this.onTime = onTime;
    if (!this.started || this.t >= this.duration - 0.01) this.t = 0;
    this.started = true;
    let last = performance.now();
    const tick = now => {
      if (!this.playing) return;
      this.t += ((now - last) / 1000) * this.rate; last = now;
      if (this.t >= this.duration) { this.t = this.duration; this.playing = false; }
      this.draw(Math.min(this.t, this.duration - 0.001)); onTime(this.t, this.duration, this.playing);
      if (this.playing) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  seek(t) { this.started = true; this.t = clamp(t, 0, this.duration); this.draw(Math.min(this.t, this.duration - 0.001)); this.onTime?.(this.t, this.duration, this.playing); }
  preview(onTime) { this.play(onTime); }
  async record(onProgress = () => {}) {
    this.stop();
    const mime = pickMime();
    if (!mime || !this.canvas.captureStream) throw new Error('This browser cannot record video. Use Chrome or Edge.');
    const stream = this.canvas.captureStream(30);
    const ac = new (window.AudioContext || window.webkitAudioContext)(); await ac.resume();
    const dest = ac.createMediaStreamDestination();
    const t0 = soundtrack(ac, dest, this.plan, this.duration);
    dest.stream.getAudioTracks().forEach(tr => stream.addTrack(tr));
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 9_000_000, audioBitsPerSecond: 160_000 });
    const chunks = []; rec.ondataavailable = e => e.data.size && chunks.push(e.data);
    const done = new Promise(res => { rec.onstop = res; });
    this.draw(0); rec.start(250);
    await new Promise(resolve => {
      const tick = () => {
        const t = Math.max(0, ac.currentTime - t0);
        this.draw(Math.min(t, this.duration - 0.001)); onProgress(t / this.duration);
        if (t >= this.duration) return resolve();
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    rec.stop(); await done; stream.getTracks().forEach(tr => tr.stop()); ac.close();
    return { blob: new Blob(chunks, { type: mime.split(';')[0] }), ext: mime.startsWith('video/mp4') ? 'mp4' : 'webm', mime };
  }
  cover() { this.draw(this.coverTime()); return new Promise(res => this.canvas.toBlob(res, 'image/png')); }
}

export function pickMime() {
  // X only takes H.264 + AAC in MP4, so a plain 'video/mp4' (which may hold VP9) is not used.
  const opts = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.4d002a,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  return opts.find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
}
