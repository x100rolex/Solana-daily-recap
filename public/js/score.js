// The video's soundtrack, written against the video's own timeline (video.js `plan`), so the build
// always lands on the reveal whatever the length of the day's receipt. Rendered offline with an
// OfflineAudioContext: the same buffer plays in the preview and goes into the exported MP4.
//
// Scores (picked by comparing the loudness and density curves of each, see BUILDLOG.md):
//   countdown  a heartbeat and a clock that speed up with the printer, a rising drone and riser,
//              half a second of silence, then the hit on the result. Default.
//   heist      the same build as a minor pluck ostinato.
//   thermal    the original warm loop (flat energy, no build).
//   foley      printer, stamps and the hit only.
//   none       silent.
import { load, play, bed } from './sound.js';
import { hash, lerp, clamp } from './motion.js';

export const SCORES = ['countdown', 'heist', 'thermal', 'foley', 'none'];
export const DEFAULT_SCORE = 'countdown';
const SR = 48000;
const hz = m => 440 * Math.pow(2, (m - 69) / 12);

function noise(ac, secs, seed = 7) {
  const n = Math.max(1, Math.round(secs * ac.sampleRate)), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
  let s = seed >>> 0 || 1;
  for (let i = 0; i < n; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; d[i] = s / 2147483648 - 1; }
  return b;
}
const env = (g, t, peak, a, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };

// --- instruments --------------------------------------------------------------------------
function thump(ac, out, t, { gain = 0.8, f0 = 120, f1 = 46, dec = 0.32 } = {}) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + 0.09);
  env(g, t, gain, 0.004, dec); o.connect(g).connect(out); o.start(t); o.stop(t + dec + 0.05);
}
function tick(ac, out, t, { gain = 0.25, freq = 2600, nz } = {}) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = nz; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 7;
  env(g, t, gain, 0.001, 0.035); s.connect(f).connect(g).connect(out); s.start(t, (t * 7.3) % 1); s.stop(t + 0.05);
  const o = ac.createOscillator(), og = ac.createGain(); o.frequency.value = freq * 0.92;
  env(og, t, gain * 0.35, 0.001, 0.02); o.connect(og).connect(out); o.start(t); o.stop(t + 0.04);
}
function pluck(ac, out, t, m, { gain = 0.16, dec = 0.22, bright = 2600 } = {}) {
  const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
  o.type = 'sawtooth'; o.frequency.value = hz(m); f.type = 'lowpass'; f.frequency.setValueAtTime(bright, t); f.frequency.exponentialRampToValueAtTime(380, t + dec);
  env(g, t, gain, 0.003, dec); o.connect(f).connect(g).connect(out); o.start(t); o.stop(t + dec + 0.05);
}
function drone(ac, out, t0, t1, { gain = 0.11, m = 38, rise = 3 } = {}) {
  const f = ac.createBiquadFilter(), g = ac.createGain();
  f.type = 'lowpass'; f.Q.value = 3; f.frequency.setValueAtTime(180, t0); f.frequency.exponentialRampToValueAtTime(2400, t1);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(gain * 0.5, t0 + 1.2); g.gain.exponentialRampToValueAtTime(gain, t1 - 0.05); g.gain.linearRampToValueAtTime(0, t1);
  f.connect(g).connect(out);
  for (const [k, det] of [[0, -7], [0, 7], [12, 0], [7, 3]]) {
    const o = ac.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(hz(m + k), t0); o.frequency.exponentialRampToValueAtTime(hz(m + k + rise), t1); o.detune.value = det;
    const og = ac.createGain(); og.gain.value = k === 12 ? 0.5 : k === 7 ? 0.35 : 0.7; o.connect(og).connect(f); o.start(t0); o.stop(t1 + 0.02);
  }
}
function riser(ac, out, t0, t1, { gain = 0.22, nz } = {}) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = nz; s.loop = true; f.type = 'bandpass'; f.Q.value = 2.5;
  f.frequency.setValueAtTime(350, t0); f.frequency.exponentialRampToValueAtTime(7500, t1);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(gain, t1 - 0.02); g.gain.linearRampToValueAtTime(0, t1);
  s.connect(f).connect(g).connect(out); s.start(t0); s.stop(t1 + 0.02);
}
// The result: a sub drop, a noise burst, a bright resolving chord.
function hit(ac, out, t, nz) {
  thump(ac, out, t, { gain: 1.0, f0: 90, f1: 34, dec: 1.4 });
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = nz; f.type = 'lowpass'; f.frequency.setValueAtTime(9000, t); f.frequency.exponentialRampToValueAtTime(500, t + 0.6);
  env(g, t, 0.35, 0.002, 0.7); s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + 0.8);
  [62, 66, 69, 74, 78].forEach((m, i) => {
    const o = ac.createOscillator(), og = ac.createGain(); o.type = i < 2 ? 'triangle' : 'sine'; o.frequency.value = hz(m);
    env(og, t + 0.01 * i, 0.09, 0.01, 2.4); o.connect(og).connect(out); o.start(t); o.stop(t + 2.6);
  });
}

// Beat grid that speeds up from bpm0 to bpm1 between t0 and t1 (curve > 1: most of the rise is late).
function grid(t0, t1, bpm0, bpm1, curve = 1.5, div = 1) {
  const out = []; let t = t0, i = 0;
  while (t < t1 - 0.02) { out.push({ t, i }); const k = clamp((t - t0) / (t1 - t0)); t += 60 / lerp(bpm0, bpm1, Math.pow(k, curve)) / div; i++; }
  return out;
}

// --- the score ---------------------------------------------------------------------------
export async function renderScore(plan, name = DEFAULT_SCORE) {
  const dur = plan.duration;
  const ac = new OfflineAudioContext(2, Math.ceil(dur * SR), SR);
  if (name === 'none') return ac.startRendering();
  await load();
  // music + printer go through a glue compressor; the hit skips it so the result is the loudest
  // moment of the video; a limiter at the end keeps every peak under -1 dBFS
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -18; comp.knee.value = 8; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.18;
  const limiter = ac.createDynamicsCompressor();
  limiter.threshold.value = -4; limiter.knee.value = 0; limiter.ratio.value = 20; limiter.attack.value = 0.001; limiter.release.value = 0.12;
  const master = ac.createGain(); master.gain.setValueAtTime(0.72, 0); master.gain.setValueAtTime(0.72, dur - 0.8); master.gain.linearRampToValueAtTime(0, dur);
  const glue = ac.createGain(); glue.gain.value = 0.62;
  comp.connect(glue).connect(limiter); limiter.connect(master).connect(ac.destination);
  const music = ac.createGain(); music.gain.value = 0.8; music.connect(comp);
  const fx = ac.createGain(); fx.connect(comp);
  const impact = ac.createGain(); impact.gain.value = 1.15; impact.connect(limiter);
  const nz = noise(ac, 2.5);
  const { printStart, dropAt, revealAt, tearAt, outroAt } = plan;
  const g0 = Math.max(0.3, plan.hookStamp ?? printStart + 0.2); // the pulse starts on the hook's VOID stamp

  // foley: the printer is the rhythm section in every score
  plan.blocks.forEach((b, i) => {
    if (b.kind === 'gap') return;
    play(['print1', 'print2', 'print3'][i % 3], { at: b.t0, gain: 0.26, rate: 0.94 + hash(i, 11) * 0.12, out: fx });
    if (b.stamp) play('stamp', { at: b.t1 + 0.05, gain: 0.7, out: fx });
  });
  if (plan.hookStamp != null) play('stamp', { at: plan.hookStamp, gain: 0.85, out: fx });
  plan.locks.forEach((t, j) => tick(ac, fx, t, { gain: 0.3, freq: 3200 - j * 140, nz }));
  play('tear', { at: tearAt, gain: 0.7, out: fx });
  play('outro', { at: outroAt - 0.1, gain: 0.8, out: fx });

  if (name === 'thermal') {
    bed({ at: 0, gain: 0.5, fadeIn: 0.6, out: music }).stop(outroAt - 0.4, 1.2);
    hit(ac, impact, revealAt, nz);
  }
  if (name === 'foley') hit(ac, impact, revealAt, nz);

  if (name === 'countdown' || name === 'heist') {
    // 0 s: a downbeat so the first second already sounds like something is starting
    thump(ac, music, 0.02, { gain: 0.9, f0: 140, f1: 40, dec: 0.6 });
    const beats = grid(g0, dropAt, 78, 136, 1.6);
    if (name === 'countdown') {
      beats.forEach(({ t, i }) => {       // heartbeat: lub-dub on every beat, a little louder as it goes
        const k = (t - beats[0].t) / (dropAt - beats[0].t), g = lerp(0.42, 0.85, k);
        thump(ac, music, t, { gain: g, f0: 105, f1: 44, dec: 0.22 });
        thump(ac, music, t + 0.15 * 60 / lerp(78, 136, Math.pow(k, 1.6)), { gain: g * 0.6, f0: 95, f1: 42, dec: 0.18 });
      });
      grid(g0, dropAt, 78, 136, 1.6, 2).forEach(({ t, i }) =>   // the clock: tick / tock on the 8ths
        tick(ac, music, t, { gain: i % 2 ? 0.1 : 0.17, freq: i % 2 ? 2100 : 2900, nz }));
    } else {
      const arp = [62, 65, 69, 72, 74, 72, 69, 65];                          // D minor 7, up and down
      grid(g0, dropAt, 78, 136, 1.6, 4).forEach(({ t, i }) => pluck(ac, music, t, arp[i % 8] + (Math.floor(i / 32) % 2 ? 2 : 0), { gain: 0.11 + 0.05 * (i % 4 === 0) }));
      beats.forEach(({ t }) => thump(ac, music, t, { gain: 0.55, f0: 100, f1: 44, dec: 0.25 }));
    }
    drone(ac, music, printStart, dropAt, { gain: 0.085, m: 38, rise: 3 });
    riser(ac, music, Math.max(printStart, dropAt - 7), dropAt, { gain: 0.2, nz });
    hit(ac, impact, revealAt, nz);
  }
  return loud(await ac.startRendering());
}

// Social feeds play at about -14 LUFS: bring the mix there, rounding peaks off (soft clip) under -1 dBFS.
function loud(buf, target = -16.4) {
  const ch = [...Array(buf.numberOfChannels)].map((_, c) => buf.getChannelData(c)), n = buf.length, win = Math.round(buf.sampleRate * 0.4);
  let sum = 0, cnt = 0;
  for (let i = 0; i + win <= n; i += win) {        // gated RMS over 400 ms blocks, like LUFS (no K-weighting)
    let e = 0; for (let j = i; j < i + win; j++) for (const d of ch) e += d[j] * d[j];
    e /= win * ch.length; if (e > 1e-5) { sum += e; cnt++; }
  }
  if (!cnt) return buf;
  const g = Math.min(4, Math.pow(10, (target - 10 * Math.log10(sum / cnt)) / 20)), T = 0.55, C = 0.88;
  for (const d of ch) for (let i = 0; i < n; i++) {
    const x = d[i] * g, a = Math.abs(x);
    d[i] = a <= T ? x : Math.sign(x) * (T + (C - T) * Math.tanh((a - T) / (C - T)));
  }
  return buf;
}

// For the comparison: loudness (RMS dB) per window, to see which score builds toward the result.
export function energyCurve(buffer, win = 1) {
  const d = buffer.getChannelData(0), n = Math.round(win * buffer.sampleRate), out = [];
  for (let i = 0; i + n <= d.length; i += n) { let s = 0; for (let j = i; j < i + n; j++) s += d[j] * d[j]; out.push(+(10 * Math.log10(s / n + 1e-10)).toFixed(1)); }
  return out;
}
