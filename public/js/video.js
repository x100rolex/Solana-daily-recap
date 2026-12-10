// Draws the recap as a 1080x1920 vertical video on a canvas and records it with
// MediaRecorder (MP4 where the browser supports it, WebM otherwise), with a generated soundtrack.
import { fmtUsd, fmtPct, fmtAge } from './recap.js';

export const W = 1080, H = 1920;
const C = { bg: '#0A0B10', panel: '#141722', line: '#232838', ink: '#F2F4F8', mute: '#8A90A2', teal: '#14F195', violet: '#9945FF', red: '#FF5A6A', amber: '#FFB547' };
const SANS = '"Inter", "Segoe UI", system-ui, sans-serif';
const MONO = '"JetBrains Mono", "DejaVu Sans Mono", ui-monospace, monospace';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = x => 1 - Math.pow(1 - clamp(x), 3);
const lerp = (a, b, t) => a + (b - a) * t;
const pctColor = v => (v == null ? C.mute : v >= 0 ? C.teal : C.red);

function font(ctx, size, weight = 700, family = SANS) { ctx.font = `${weight} ${size}px ${family}`; }
function text(ctx, s, x, y, { size = 48, weight = 700, color = C.ink, align = 'left', family = SANS, maxWidth } = {}) {
  font(ctx, size, weight, family);
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  let str = String(s);
  if (maxWidth) while (ctx.measureText(str).width > maxWidth && str.length > 2) str = str.slice(0, -2) + '…';
  ctx.fillText(str, x, y);
  return ctx.measureText(str).width;
}
function wrap(ctx, s, x, y, maxW, { size = 48, weight = 600, color = C.ink, lh = 1.25, align = 'left' } = {}) {
  font(ctx, size, weight);
  const words = String(s).split(' '); let line = '', yy = y;
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) { text(ctx, line, x, yy, { size, weight, color, align }); line = w; yy += size * lh; }
    else line = test;
  }
  if (line) text(ctx, line, x, yy, { size, weight, color, align });
  return yy + size * lh;
}
function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function pill(ctx, s, x, y, color, { size = 40, align = 'left' } = {}) {
  font(ctx, size, 800); const w = ctx.measureText(s).width + size * 0.9, h = size * 1.45;
  const x0 = align === 'right' ? x - w : x;
  ctx.fillStyle = color + '22'; rrect(ctx, x0, y - h * 0.78, w, h, h / 2); ctx.fill();
  text(ctx, s, x0 + w / 2, y, { size, weight: 800, color, align: 'center' });
  return w;
}

function seeded(seed) { let s = seed % 2147483647 || 1; return () => (s = s * 16807 % 2147483647) / 2147483647; }
const STARS = (() => { const r = seeded(7); return Array.from({ length: 120 }, () => ({ x: r() * W, y: r() * H, s: r() * 2.2 + 0.4, a: r() * 0.5 + 0.1, v: r() * 6 + 2 })); })();

function background(ctx, t) {
  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(W * 0.85, H * 0.12, 0, W * 0.85, H * 0.12, W * 0.9);
  g.addColorStop(0, 'rgba(153,69,255,0.22)'); g.addColorStop(1, 'rgba(153,69,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const g2 = ctx.createRadialGradient(W * 0.1, H * 0.92, 0, W * 0.1, H * 0.92, W * 0.8);
  g2.addColorStop(0, 'rgba(20,241,149,0.14)'); g2.addColorStop(1, 'rgba(20,241,149,0)');
  ctx.fillStyle = g2; ctx.fillRect(0, 0, W, H);
  for (const s of STARS) {
    ctx.globalAlpha = s.a; ctx.fillStyle = C.ink;
    ctx.beginPath(); ctx.arc(s.x, (s.y - t * s.v + H) % H, s.s, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function chrome(ctx, r, sceneIdx, sceneP, scenes, handle) {
  const pad = 70, top = 86, n = scenes.length, gap = 10, sw = (W - pad * 2 - gap * (n - 1)) / n;
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = 'rgba(242,244,248,0.18)'; rrect(ctx, pad + i * (sw + gap), top, sw, 8, 4); ctx.fill();
    const f = i < sceneIdx ? 1 : i === sceneIdx ? sceneP : 0;
    if (f > 0) { ctx.fillStyle = C.ink; rrect(ctx, pad + i * (sw + gap), top, sw * f, 8, 4); ctx.fill(); }
  }
  text(ctx, 'SOLANA DAILY RECAP', pad, 168, { size: 34, weight: 800, color: C.teal });
  text(ctx, r.dateLabel, W - pad, 168, { size: 34, weight: 600, color: C.mute, align: 'right' });
  text(ctx, `Data: CoinGecko API · ${r.timeLabel}`, pad, H - 80, { size: 30, weight: 500, color: C.mute });
  if (handle) text(ctx, handle, W - pad, H - 80, { size: 30, weight: 700, color: C.ink, align: 'right' });
}

// ---- scenes ---------------------------------------------------------------
const PAD = 90;

function sceneTitle(ctx, r, lt) {
  const a = ease(lt / 0.7), b = ease((lt - 0.25) / 0.7), c = ease((lt - 0.5) / 0.7);
  ctx.save(); ctx.translate(lerp(-60, 0, a), 0); ctx.globalAlpha *= a;
  text(ctx, 'SOLANA', PAD, 690, { size: 200, weight: 900, color: C.teal }); ctx.restore();
  ctx.save(); ctx.translate(lerp(-60, 0, b), 0); ctx.globalAlpha *= b;
  text(ctx, 'DAILY', PAD, 880, { size: 200, weight: 900 }); ctx.restore();
  ctx.save(); ctx.translate(lerp(-60, 0, c), 0); ctx.globalAlpha *= c;
  text(ctx, 'RECAP', PAD, 1070, { size: 200, weight: 900 }); ctx.restore();
  const d = ease((lt - 0.9) / 0.6);
  ctx.save(); ctx.globalAlpha *= d;
  text(ctx, r.dateLabel, PAD, 1200, { size: 64, weight: 700, color: C.ink });
  wrap(ctx, 'Prices, on-chain pools and launches in under a minute. Every number from CoinGecko API.', PAD, 1300, W - PAD * 2, { size: 44, weight: 500, color: C.mute });
  // rings
  for (let i = 0; i < 4; i++) {
    ctx.strokeStyle = i % 2 ? 'rgba(153,69,255,0.35)' : 'rgba(20,241,149,0.35)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(W - 120, 420, 60 + i * 46 + Math.sin(lt * 2 + i) * 6, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
  ctx.save(); ctx.globalAlpha *= ease((lt - 1.4) / 0.5);
  wrap(ctx, r.headline + '.', PAD, 1560, W - PAD * 2, { size: 44, weight: 800, color: C.amber });
  ctx.restore();
}

function sceneSol(ctx, r, lt) {
  text(ctx, 'SOL price', PAD, 430, { size: 48, weight: 600, color: C.mute });
  const p = ease(lt / 1.2), price = r.sol.price || 0;
  text(ctx, fmtUsd(lerp(price * 0.97, price, p), { compact: false }), PAD, 610, { size: 190, weight: 900, family: SANS });
  ctx.save(); ctx.globalAlpha *= ease((lt - 0.8) / 0.4);
  pill(ctx, `${fmtPct(r.sol.change)} 24h`, PAD, 720, pctColor(r.sol.change), { size: 52 });
  ctx.restore();
  ctx.save(); ctx.globalAlpha *= ease((lt - 1.3) / 0.5);
  ctx.fillStyle = C.panel; rrect(ctx, PAD, 820, W - PAD * 2, 210, 28); ctx.fill();
  text(ctx, 'Total crypto market cap', PAD + 44, 900, { size: 40, weight: 600, color: C.mute });
  text(ctx, fmtUsd(r.mood.mcap), PAD + 44, 985, { size: 72, weight: 800 });
  text(ctx, fmtPct(r.mood.mcapChange), W - PAD - 44, 985, { size: 72, weight: 800, color: pctColor(r.mood.mcapChange), align: 'right' });
  ctx.restore();
  if (r.mood.fng) {
    ctx.save(); ctx.globalAlpha *= ease((lt - 2) / 0.5);
    const cx = W / 2, cy = 1520, rad = 300;
    text(ctx, 'Fear & Greed', cx, 1140, { size: 44, weight: 600, color: C.mute, align: 'center' });
    const segs = [C.red, '#FF8A5A', C.amber, '#9BE37A', C.teal];
    segs.forEach((col, i) => { ctx.strokeStyle = col; ctx.lineWidth = 46; ctx.beginPath(); ctx.arc(cx, cy, rad, Math.PI + i * Math.PI / 5 + 0.02, Math.PI + (i + 1) * Math.PI / 5 - 0.02); ctx.stroke(); });
    const v = lerp(50, r.mood.fng.value, ease((lt - 2.2) / 1.2)), ang = Math.PI + (v / 100) * Math.PI;
    ctx.strokeStyle = C.ink; ctx.lineWidth = 12; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(ang) * (rad - 60), cy + Math.sin(ang) * (rad - 60)); ctx.stroke();
    ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(cx, cy, 22, 0, Math.PI * 2); ctx.fill();
    text(ctx, String(Math.round(v)), cx, cy + 150, { size: 110, weight: 900, align: 'center' });
    text(ctx, r.mood.fng.label, cx, cy + 215, { size: 46, weight: 700, color: pctColor(r.mood.fng.value - 50), align: 'center' });
    ctx.restore();
  }
}

function sceneMovers(ctx, r, lt, kind) {
  const list = kind === 'up' ? r.gainers : r.losers, col = kind === 'up' ? C.teal : C.red;
  text(ctx, kind === 'up' ? 'Top gainers' : 'Top losers', PAD, 460, { size: 110, weight: 900, color: col });
  text(ctx, 'Solana ecosystem · 24h · market cap over $25M', PAD, 540, { size: 38, weight: 500, color: C.mute });
  const max = Math.max(...list.map(c => Math.abs(c.change)), 1);
  list.forEach((c, i) => {
    const a = ease((lt - 0.3 - i * 0.35) / 0.5), y = 760 + i * 330;
    ctx.save(); ctx.globalAlpha *= a; ctx.translate(lerp(80, 0, a), 0);
    ctx.fillStyle = C.panel; rrect(ctx, PAD, y - 120, W - PAD * 2, 270, 30); ctx.fill();
    text(ctx, `$${c.symbol}`, PAD + 44, y - 20, { size: 84, weight: 900, maxWidth: 560 });
    text(ctx, c.name, PAD + 46, y + 40, { size: 36, weight: 500, color: C.mute, maxWidth: 520 });
    text(ctx, fmtPct(c.change), W - PAD - 44, y - 10, { size: 88, weight: 900, color: col, align: 'right' });
    text(ctx, fmtUsd(c.price), W - PAD - 44, y + 40, { size: 36, weight: 600, color: C.mute, align: 'right' });
    const bw = (W - PAD * 2 - 88) * (Math.abs(c.change) / max) * ease((lt - 0.6 - i * 0.35) / 0.8);
    ctx.fillStyle = col; rrect(ctx, PAD + 44, y + 80, Math.max(bw, 12), 22, 11); ctx.fill();
    ctx.restore();
  });
  if (!list.length) text(ctx, 'Nothing qualified today.', PAD, 800, { size: 56, color: C.mute });
  ctx.save(); ctx.globalAlpha *= ease((lt - 1.6) / 0.5);
  text(ctx, `${r.breadth.up} up · ${r.breadth.down} down`, PAD, 1760, { size: 44, weight: 700, color: C.mute });
  ctx.restore();
}

function sceneTrending(ctx, r, lt) {
  text(ctx, 'Trending', PAD, 440, { size: 110, weight: 900, color: C.violet });
  text(ctx, 'on-chain', PAD, 550, { size: 110, weight: 900 });
  text(ctx, 'Solana pools · CoinGecko on-chain data · 24h', PAD, 630, { size: 38, weight: 500, color: C.mute });
  r.trending.forEach((p, i) => {
    const a = ease((lt - 0.3 - i * 0.25) / 0.45), y = 800 + i * 190;
    ctx.save(); ctx.globalAlpha *= a; ctx.translate(lerp(80, 0, a), 0);
    ctx.fillStyle = C.panel; rrect(ctx, PAD, y - 80, W - PAD * 2, 160, 26); ctx.fill();
    text(ctx, String(i + 1), PAD + 40, y + 22, { size: 60, weight: 900, color: C.mute });
    text(ctx, `$${p.symbol}`, PAD + 120, y + 4, { size: 60, weight: 800, maxWidth: 430 });
    text(ctx, `${p.dex} · ${fmtUsd(p.volume)} vol`, PAD + 122, y + 52, { size: 32, weight: 500, color: C.mute, maxWidth: 460 });
    text(ctx, fmtPct(p.ch.h24), W - PAD - 40, y + 22, { size: 64, weight: 900, color: pctColor(p.ch.h24), align: 'right' });
    ctx.restore();
  });
}

function sceneHollow(ctx, r, lt) {
  const v = r.volume;
  text(ctx, 'Volume reality check', PAD, 430, { size: 54, weight: 800, color: C.amber });
  const k = Math.round(lerp(0, v.count, ease((lt - 0.2) / 1.2)));
  text(ctx, `${k}/${v.total}`, PAD, 680, { size: 240, weight: 900 });
  wrap(ctx, 'of the biggest Solana pools by 24h volume look hollow', PAD, 780, W - PAD * 2, { size: 56, weight: 700 });
  const cols = Math.min(v.total, 10), cell = 64, gap = 18, gx = PAD, gy = 980;
  v.pools.forEach((p, i) => {
    const a = ease((lt - 0.8 - i * 0.08) / 0.3);
    const x = gx + (i % cols) * (cell + gap), y = gy + Math.floor(i / cols) * (cell + gap);
    ctx.save(); ctx.globalAlpha *= a; ctx.fillStyle = p.hollow ? C.red : C.teal; rrect(ctx, x, y, cell, cell, 14); ctx.fill(); ctx.restore();
  });
  const rows = Math.ceil(v.total / cols), after = gy + rows * (cell + gap) + 60;
  ctx.save(); ctx.globalAlpha *= ease((lt - 2.4) / 0.5);
  text(ctx, fmtUsd(v.hollowVolume), PAD, after + 90, { size: 110, weight: 900, color: C.red });
  text(ctx, `of "volume" · ${Math.round(v.share * 100)}% of the total`, PAD, after + 160, { size: 44, weight: 600, color: C.mute });
  ctx.restore();
  const ex = v.hollow[0];
  if (ex) {
    ctx.save(); ctx.globalAlpha *= ease((lt - 3.6) / 0.5);
    ctx.fillStyle = C.panel; rrect(ctx, PAD, after + 230, W - PAD * 2, 220, 28); ctx.fill();
    text(ctx, `$${ex.symbol}`, PAD + 40, after + 310, { size: 56, weight: 800, maxWidth: 420 });
    text(ctx, `${fmtUsd(ex.volume)} traded`, W - PAD - 40, after + 310, { size: 48, weight: 800, align: 'right' });
    text(ctx, ex.reasons[0], PAD + 40, after + 390, { size: 40, weight: 600, color: C.red, maxWidth: W - PAD * 2 - 80 });
    ctx.restore();
  }
}

function sceneLaunch(ctx, r, lt) {
  const L = r.launch;
  text(ctx, 'Launch survival', PAD, 430, { size: 54, weight: 800, color: C.violet });
  const k = Math.round(lerp(0, L.dead, ease((lt - 0.2) / 1.2)));
  text(ctx, `${k} of ${L.count}`, PAD, 670, { size: 210, weight: 900 });
  wrap(ctx, `new Solana pools are already down 50%+ or drained. The oldest is ${fmtAge(L.windowMs)} old.`, PAD, 770, W - PAD * 2, { size: 52, weight: 700 });
  const n = L.pools.length, cols = Math.min(10, Math.max(5, Math.ceil(Math.sqrt(n * 1.6)))), cell = Math.min(70, (W - PAD * 2) / cols - 16);
  L.pools.forEach((p, i) => {
    const dead = (p.ch.h24 != null && p.ch.h24 <= -50) || p.liquidity < 100;
    const a = ease((lt - 1 - i * 0.04) / 0.3);
    const x = PAD + (i % cols) * (cell + 16) + cell / 2, y = 1010 + Math.floor(i / cols) * (cell + 16) + cell / 2;
    ctx.save(); ctx.globalAlpha *= a; ctx.fillStyle = dead ? C.red : C.teal;
    ctx.beginPath(); ctx.arc(x, y, cell / 2, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  });
  const rows = Math.ceil(n / cols), after = 1010 + rows * (cell + 16) + 40;
  ctx.save(); ctx.globalAlpha *= ease((lt - 2.6) / 0.5);
  text(ctx, `Median launch: ${fmtPct(L.medianChange)}`, PAD, after + 70, { size: 60, weight: 800, color: pctColor(L.medianChange) });
  if (L.best && L.best.ch.h24 > 0) text(ctx, `Best so far: $${L.best.symbol} ${fmtPct(L.best.ch.h24)}`, PAD, after + 150, { size: 46, weight: 600, color: C.mute, maxWidth: W - PAD * 2 });
  ctx.restore();
}

function sceneStocks(ctx, r, lt) {
  text(ctx, 'Wall Street', PAD, 440, { size: 120, weight: 900 });
  text(ctx, 'on Solana', PAD, 560, { size: 120, weight: 900, color: C.teal });
  text(ctx, 'Tokenized stocks · 24h', PAD, 640, { size: 40, weight: 500, color: C.mute });
  r.stocks.forEach((s, i) => {
    const a = ease((lt - 0.3 - i * 0.3) / 0.45), y = 820 + i * 230;
    ctx.save(); ctx.globalAlpha *= a; ctx.translate(lerp(80, 0, a), 0);
    ctx.fillStyle = C.panel; rrect(ctx, PAD, y - 100, W - PAD * 2, 200, 28); ctx.fill();
    text(ctx, s.symbol, PAD + 44, y, { size: 72, weight: 900 });
    text(ctx, s.name, PAD + 46, y + 56, { size: 34, weight: 500, color: C.mute, maxWidth: 520 });
    text(ctx, fmtUsd(s.price, { compact: false }), W - PAD - 44, y - 4, { size: 60, weight: 800, align: 'right' });
    text(ctx, fmtPct(s.change), W - PAD - 44, y + 56, { size: 42, weight: 800, color: pctColor(s.change), align: 'right' });
    ctx.restore();
  });
}

function sceneOutro(ctx, r, lt, handle) {
  const a = ease(lt / 0.6);
  ctx.save(); ctx.globalAlpha *= a;
  wrap(ctx, "That's your Solana day.", PAD, 760, W - PAD * 2, { size: 120, weight: 900, lh: 1.05 });
  ctx.restore();
  ctx.save(); ctx.globalAlpha *= ease((lt - 0.8) / 0.6);
  if (handle) { text(ctx, 'Follow for tomorrow\'s recap', PAD, 1130, { size: 50, weight: 600, color: C.mute }); text(ctx, handle, PAD, 1240, { size: 96, weight: 900, color: C.teal }); }
  text(ctx, 'Data: CoinGecko API', PAD, 1420, { size: 44, weight: 700 });
  text(ctx, `Prices, on-chain pools and launches at ${r.timeLabel}`, PAD, 1480, { size: 36, weight: 500, color: C.mute });
  text(ctx, 'Not financial advice.', PAD, 1600, { size: 36, weight: 500, color: C.mute });
  ctx.restore();
}

export function buildScenes(r) {
  const s = [
    { name: 'Intro', dur: 4.2, draw: sceneTitle },
    { name: 'SOL & mood', dur: 7, draw: sceneSol },
  ];
  if (r.gainers.length) s.push({ name: 'Gainers', dur: 5.5, draw: (c, rr, t) => sceneMovers(c, rr, t, 'up') });
  if (r.losers.length) s.push({ name: 'Losers', dur: 5.5, draw: (c, rr, t) => sceneMovers(c, rr, t, 'down') });
  if (r.trending.length) s.push({ name: 'Trending', dur: 6.5, draw: sceneTrending });
  if (r.volume.total) s.push({ name: 'Hollow volume', dur: 8, draw: sceneHollow });
  if (r.launch.count) s.push({ name: 'Launches', dur: 7, draw: sceneLaunch });
  if (r.stocks.length) s.push({ name: 'Stocks', dur: 5.5, draw: sceneStocks });
  s.push({ name: 'Outro', dur: 5, draw: sceneOutro });
  return s;
}

export function totalDuration(scenes) { return scenes.reduce((a, s) => a + s.dur, 0); }

export function drawFrame(ctx, r, scenes, t, handle) {
  background(ctx, t);
  let acc = 0, idx = scenes.length - 1;
  for (let i = 0; i < scenes.length; i++) { if (t < acc + scenes[i].dur) { idx = i; break; } acc += scenes[i].dur; }
  const sc = scenes[idx], lt = clamp(t - acc, 0, sc.dur);
  const fin = ease(lt / 0.35), fout = idx === scenes.length - 1 ? 1 : ease((sc.dur - lt) / 0.3);
  ctx.save(); ctx.globalAlpha = Math.min(fin, fout); ctx.translate(0, (1 - fin) * 40);
  sc.draw(ctx, r, lt, handle);
  ctx.restore();
  chrome(ctx, r, idx, lt / sc.dur, scenes, handle);
}

// --- soundtrack: a small synth loop (A minor, 100 bpm) -----------------------
function soundtrack(ac, out, dur) {
  const master = ac.createGain(); master.connect(out);
  const t0 = ac.currentTime + 0.05;
  master.gain.setValueAtTime(0, t0); master.gain.linearRampToValueAtTime(0.55, t0 + 1.2);
  master.gain.setValueAtTime(0.55, t0 + dur - 2.2); master.gain.linearRampToValueAtTime(0, t0 + dur);
  const beat = 60 / 100, beats = Math.ceil(dur / beat);
  const noise = ac.createBuffer(1, ac.sampleRate * 0.2, ac.sampleRate); const nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const roots = [110, 87.31, 130.81, 98]; // A2 F2 C3 G2
  const chords = [[220, 261.63, 329.63], [174.61, 220, 261.63], [261.63, 329.63, 392], [196, 246.94, 293.66]];
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400; lp.connect(master);
  for (let b = 0; b < beats; b++) {
    const t = t0 + b * beat, bar = Math.floor(b / 4) % 4;
    // kick
    const k = ac.createOscillator(), kg = ac.createGain();
    k.frequency.setValueAtTime(140, t); k.frequency.exponentialRampToValueAtTime(42, t + 0.18);
    kg.gain.setValueAtTime(0.9, t); kg.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    k.connect(kg).connect(master); k.start(t); k.stop(t + 0.32);
    // hat on the off-beat
    const h = ac.createBufferSource(), hf = ac.createBiquadFilter(), hg = ac.createGain();
    h.buffer = noise; hf.type = 'highpass'; hf.frequency.value = 7000;
    hg.gain.setValueAtTime(0.18, t + beat / 2); hg.gain.exponentialRampToValueAtTime(0.001, t + beat / 2 + 0.06);
    h.connect(hf).connect(hg).connect(master); h.start(t + beat / 2); h.stop(t + beat / 2 + 0.08);
    // bass
    const bs = ac.createOscillator(), bg = ac.createGain(); bs.type = 'triangle'; bs.frequency.value = roots[bar];
    bg.gain.setValueAtTime(0.32, t); bg.gain.exponentialRampToValueAtTime(0.001, t + beat * 0.9);
    bs.connect(bg).connect(master); bs.start(t); bs.stop(t + beat);
    // pad at the start of each bar
    if (b % 4 === 0) for (const f of chords[bar]) for (const det of [-6, 6]) {
      const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.03, t + 0.4); g.gain.linearRampToValueAtTime(0.0001, t + beat * 4);
      o.connect(g).connect(lp); o.start(t); o.stop(t + beat * 4 + 0.05);
    }
  }
  return t0;
}

export function pickMime() {
  // X only takes H.264 + AAC in MP4, so plain 'video/mp4' (which may hold VP9) is not accepted here.
  const opts = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.4d002a,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  return opts.find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
}

export class RecapVideo {
  constructor(canvas, recap, handle = '') {
    this.canvas = canvas; this.ctx = canvas.getContext('2d');
    canvas.width = W; canvas.height = H;
    this.setRecap(recap, handle);
    this.playing = false;
  }
  setRecap(recap, handle = this.handle) {
    this.recap = recap; this.handle = handle; this.scenes = buildScenes(recap); this.duration = totalDuration(this.scenes);
    this.draw(2.5);
  }
  draw(t) { drawFrame(this.ctx, this.recap, this.scenes, t, this.handle); }
  stop() { this.playing = false; }
  preview(onTime = () => {}) {
    this.playing = true; const start = performance.now();
    const tick = () => {
      if (!this.playing) return;
      const t = (performance.now() - start) / 1000;
      this.draw(t % this.duration); onTime(t % this.duration, this.duration);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  async record(onProgress = () => {}, { sound = true } = {}) {
    this.stop();
    const mime = pickMime();
    if (!mime || !this.canvas.captureStream) throw new Error('This browser cannot record video. Use Chrome or Edge.');
    const stream = this.canvas.captureStream(30);
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    await ac.resume();
    const dest = ac.createMediaStreamDestination();
    let t0 = ac.currentTime;
    if (sound) { t0 = soundtrack(ac, dest, this.duration); dest.stream.getAudioTracks().forEach(tr => stream.addTrack(tr)); }
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8_000_000, audioBitsPerSecond: 160_000 });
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
  cover() { this.draw(2.6); return new Promise(res => this.canvas.toBlob(res, 'image/png')); }
}
