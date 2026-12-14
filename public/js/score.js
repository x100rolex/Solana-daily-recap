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
import { load, play, bed, context } from './sound.js';
import { hash, lerp, clamp } from './motion.js';

export const SCORES = ['switch', 'night', 'terminal', 'paper', 'felt', 'air', 'countdown', 'heist', 'thermal', 'foley', 'none'];
export const DEFAULT_SCORE = 'switch';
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

// --- soft palette: no noise, no clicks, every attack rounded ---------------------------------
function reverbIR(ac, secs = 2.6, seed = 5) {
  const n = Math.round(secs * ac.sampleRate), b = ac.createBuffer(2, n, ac.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c); let s = (seed + c * 977) >>> 0, lp = 0;
    for (let i = 0; i < n; i++) {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      lp += 0.22 * ((s / 2147483648 - 1) - lp);                       // darkened tail
      d[i] = lp * Math.exp(-i / ac.sampleRate * 6.9 / secs) * (i < 480 ? i / 480 : 1);
    }
  }
  return b;
}
const at0 = (g, t, peak, a, d) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setTargetAtTime(0, t + a, d / 4); };
function bell(ac, out, t, m, { gain = 0.07, dec = 1.5 } = {}) {   // music box / celesta: sine partials, soft attack
  [[1, 1, 1], [2, 0.22, 0.45], [3.01, 0.05, 0.25]].forEach(([r, a, dd]) => {
    const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = hz(m) * r;
    at0(g, t, gain * a, 0.006, dec * dd); o.connect(g).connect(out); o.start(t); o.stop(t + dec * dd + 0.3);
  });
}
function felt(ac, out, t, m, { gain = 0.09, dec = 2 } = {}) {      // felt piano: triangle through a low lowpass
  const o = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
  o.type = 'triangle'; o.frequency.value = hz(m); o2.frequency.value = hz(m) * 2; o2.detune.value = 3;
  const g2 = ac.createGain(); g2.gain.value = 0.12; o2.connect(g2).connect(f);
  f.type = 'lowpass'; f.frequency.setValueAtTime(Math.min(2400, hz(m) * 6), t); f.frequency.setTargetAtTime(hz(m) * 2, t, 0.25);
  at0(g, t, gain, 0.012, dec); o.connect(f); f.connect(g).connect(out); o.start(t); o2.start(t); o.stop(t + dec + 0.3); o2.stop(t + dec + 0.3);
}
function pad(ac, out, notes, t0, t1, { gain = 0.045, cut0 = 800, cut1 = 1400, attack = 0.9, release = 0.8, swell = 1 } = {}) {
  const f = ac.createBiquadFilter(), g = ac.createGain();
  f.type = 'lowpass'; f.Q.value = 0.5; f.frequency.setValueAtTime(cut0, t0); f.frequency.linearRampToValueAtTime(cut1, t1);
  g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(gain, t0 + attack); g.gain.linearRampToValueAtTime(gain * swell, t1);
  g.gain.setTargetAtTime(0, t1, release / 4);
  f.connect(g).connect(out);
  notes.forEach((m, i) => [-7, 7].forEach(det => {
    const o = ac.createOscillator(); o.type = i === 0 ? 'sine' : 'triangle'; o.frequency.value = hz(m); o.detune.value = det;
    const og = ac.createGain(); og.gain.value = i === 0 ? 0.9 : 0.5 / Math.sqrt(notes.length); o.connect(og).connect(f); o.start(t0); o.stop(t1 + release + 0.5);
  }));
}
function sub(ac, out, t, m, dur, gain = 0.12) {
  const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = hz(m);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.06); g.gain.setTargetAtTime(0, t + 0.06, dur / 3);
  o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.5);
}

// Harmony in D: it never resolves while the receipt prints. The last bar before the result is
// always A7sus4 (the chord that asks for home); the result lands on Dmaj9 (home).
const CH = {
  D: [50, 57, 64, 66, 69], Bm: [47, 54, 62, 66, 69], G: [43, 50, 59, 62, 66], Em: [40, 47, 55, 59, 62, 66],
  A: [45, 52, 57, 62, 64, 67], HOME: [38, 50, 57, 61, 64, 66, 69],
};
const UP = { D: [74, 76, 78, 81, 83, 86], Bm: [71, 74, 78, 81, 83, 86], G: [71, 74, 78, 79, 83, 86], Em: [71, 74, 76, 79, 83, 86], A: [74, 76, 79, 81, 83, 86] };
function chordsBack(dropAt, bar) {   // [{name, t0, t1}] from 0 to dropAt, built backwards from the drop
  const order = ['Em', 'G', 'Bm', 'D'], out = [{ name: 'A', t0: Math.max(0, dropAt - bar), t1: dropAt }];
  for (let k = 0, t = dropAt - bar; t > 0.01; k++, t -= bar) out.unshift({ name: order[k % 4], t0: Math.max(0, t - bar), t1: t });
  return out;
}
const chordAt = (chords, t) => chords.find(c => t >= c.t0 && t < c.t1) || chords[chords.length - 1];

function softScore(ac, name, plan, { music, fx, wet }) {
  const { dropAt, revealAt, tearAt, outroAt } = plan, beat = 60 / (plan.bpm || 100), bar = beat * 4;
  const chords = chordsBack(dropAt, bar);
  // pad: the room. Brightens a little and swells on the last, unresolved chord.
  chords.forEach((c, i) => {
    const last = i === chords.length - 1, k0 = c.t0 / dropAt, k1 = c.t1 / dropAt;
    pad(ac, wet, CH[c.name], c.t0, c.t1 - (last ? 0.02 : 0), { gain: name === 'air' ? 0.06 : 0.042, cut0: lerp(650, 1500, k0), cut1: lerp(650, 1500, k1) + (last ? 500 : 0), attack: i ? 0.5 : 1.2, release: last ? 0.08 : 0.9, swell: last ? 1.9 : 1 });
    sub(ac, music, c.t0, CH[c.name][0] - 12 + (CH[c.name][0] < 44 ? 12 : 0), bar * 0.9, name === 'air' ? 0.1 : 0.07);
  });
  if (name === 'paper') {                    // a soft bell on every printed line, from the chord: the receipt plays the music
    let idx = 0, prev = null;
    plan.blocks.forEach((b, i) => {
      if (b.kind === 'gap' || b.t0 >= dropAt) return;
      const c = chordAt(chords, b.t0); if (c !== prev) { idx = 0; prev = c; }
      const up = UP[c.name], seq = [0, 2, 1, 3, 2, 4, 3, 5], m = up[seq[idx++ % seq.length] % up.length];
      const k = b.t0 / dropAt;
      bell(ac, wet, b.t0, m, { gain: lerp(0.028, 0.068, k * k) * (idx === 1 ? 1.25 : 1), dec: 1.2 });
    });
  }
  if (name === 'felt') {                     // quarter notes that become eighths: it moves forward, never busy
    let i = 0;
    for (let t = beat; t < dropAt - 0.05; i++) {
      const c = chordAt(chords, t), up = UP[c.name], k = t / dropAt;
      felt(ac, wet, t, up[[0, 2, 4, 1, 3, 5][i % 6]] - 12, { gain: lerp(0.06, 0.11, k * k) });
      t += k < 0.55 ? beat : beat / 2;
    }
  }
  if (name === 'air') {                      // a soft low pulse on the beat, getting closer, no melody
    for (let t = beat; t < dropAt - 0.05; t += beat) sub(ac, music, t, 38, 0.5, lerp(0.05, 0.1, t / dropAt));
  }
  // VOID stamps: a low muted note, felt more than heard
  plan.blocks.forEach(b => { if (b.stamp && b.t1 < dropAt) felt(ac, music, b.t1 + 0.05, 38, { gain: 0.07, dec: 0.5 }); });
  if (plan.hookStamp != null) { felt(ac, music, plan.hookStamp, 38, { gain: 0.09, dec: 0.8 }); bell(ac, wet, plan.hookStamp, 86, { gain: 0.04 }); }
  // the result: home
  pad(ac, wet, CH.HOME, revealAt, tearAt + 0.6, { gain: 0.06, cut0: 2600, cut1: 1600, attack: 0.03, release: 1.4 });
  sub(ac, music, revealAt, 38, 2.4, 0.16);
  [74, 78, 81, 85, 86].forEach((m, j) => bell(ac, wet, revealAt + j * 0.075, m, { gain: 0.06 - j * 0.006, dec: 2.2 }));
  play('tear', { at: tearAt, gain: 0.22, out: fx });
  play('outro', { at: outroAt - 0.1, gain: 0.55, out: wet });
}

// --- dark palette (crypto night): minor key, plucks, a soft 808, trap hats ---------------------
function sat(ac, amount = 2.2) {            // gentle saturation: lets the 808 be heard on phone speakers
  const w = ac.createWaveShaper(), n = 1024, c = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(amount * x) / Math.tanh(amount); }
  w.curve = c; return w;
}
function p808(ac, out, t, m, { dur = 1.1, gain = 0.2, glide = 1.5 } = {}) {
  const o = ac.createOscillator(), g = ac.createGain(), sh = sat(ac), f = ac.createBiquadFilter();
  o.frequency.setValueAtTime(hz(m) * glide, t); o.frequency.exponentialRampToValueAtTime(hz(m), t + 0.05);
  f.type = 'lowpass'; f.frequency.value = 900;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.008); g.gain.setTargetAtTime(0, t + 0.02, dur / 3.5);
  o.connect(sh).connect(f).connect(g).connect(out); o.start(t); o.stop(t + dur + 0.4);
}
function darkPluck(ac, out, t, m, { gain = 0.06, dec = 0.4, bright = 2200 } = {}) {
  const f = ac.createBiquadFilter(), g = ac.createGain();
  f.type = 'lowpass'; f.Q.value = 3; f.frequency.setValueAtTime(bright, t); f.frequency.setTargetAtTime(320, t, 0.06);
  at0(g, t, gain, 0.003, dec); f.connect(g).connect(out);
  [[-6, 'sawtooth'], [6, 'sawtooth'], [0, 'square']].forEach(([det, type]) => {
    const o = ac.createOscillator(); o.type = type; o.frequency.value = hz(m); o.detune.value = det;
    const og = ac.createGain(); og.gain.value = type === 'square' ? 0.25 : 0.5; o.connect(og).connect(f); o.start(t); o.stop(t + dec + 0.3);
  });
}
function blip(ac, out, t, m, { gain = 0.05 } = {}) {   // a data blip: short, round, digital
  const o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain();
  o.frequency.value = hz(m); o2.frequency.value = hz(m) * 2.005;
  const g2 = ac.createGain(); g2.gain.value = 0.18; o2.connect(g2).connect(g);
  at0(g, t, gain, 0.002, 0.16); o.connect(g).connect(out); o.start(t); o2.start(t); o.stop(t + 0.3); o2.stop(t + 0.3);
}
function hat(ac, out, t, { gain = 0.02, nz, open = false } = {}) {
  const s = ac.createBufferSource(), hp = ac.createBiquadFilter(), lp = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = nz; hp.type = 'highpass'; hp.frequency.value = 6000; lp.type = 'lowpass'; lp.frequency.value = 8800;
  const d = open ? 0.16 : 0.035; at0(g, t, gain, 0.001, d);
  s.connect(hp).connect(lp).connect(g).connect(out); s.start(t, (t * 3.1) % 2); s.stop(t + d + 0.1);
}
function clap(ac, out, t, { gain = 0.05, nz } = {}) {
  const s = ac.createBufferSource(), bp = ac.createBiquadFilter(), lp = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = nz; bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = 0.8; lp.type = 'lowpass'; lp.frequency.value = 2600;
  g.gain.setValueAtTime(0, t);
  [0, 0.011, 0.022].forEach(o => { g.gain.linearRampToValueAtTime(gain, t + o + 0.001); g.gain.linearRampToValueAtTime(gain * 0.25, t + o + 0.009); });
  g.gain.setTargetAtTime(0, t + 0.03, 0.05);
  s.connect(bp).connect(lp).connect(g).connect(out); s.start(t, (t * 5.7) % 2); s.stop(t + 0.4);
}
function darkPad(ac, out, notes, t0, t1, { gain = 0.03, cut0 = 450, cut1 = 1000, attack = 0.6, release = 0.8, swell = 1, pump = 0 } = {}) {
  const f = ac.createBiquadFilter(), g = ac.createGain();
  f.type = 'lowpass'; f.Q.value = 0.7; f.frequency.setValueAtTime(cut0, t0); f.frequency.linearRampToValueAtTime(cut1, t1);
  g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(gain, t0 + attack); g.gain.linearRampToValueAtTime(gain * swell, t1); g.gain.setTargetAtTime(0, t1, release / 4);
  f.connect(g);
  if (pump) {                                // sidechain feel: ducks on every beat
    const d = ac.createGain(); g.connect(d).connect(out);
    for (let t = t0 + attack; t < t1; t += pump) { d.gain.setValueAtTime(0.35, t); d.gain.setTargetAtTime(1, t + 0.02, pump / 4); }
  } else g.connect(out);
  notes.forEach((m, i) => [-9, 9].forEach(det => {
    const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = det;
    const og = ac.createGain(); og.gain.value = 0.45 / Math.sqrt(notes.length); o.connect(og).connect(f); o.start(t0); o.stop(t1 + release + 0.5);
  }));
}
// D minor: i, VI, III, then the dominant held unresolved; the result lands on i (Dm9).
const DK = {
  Dm: [50, 57, 60, 64, 65], Bb: [46, 53, 57, 62, 65], F: [41, 53, 57, 60, 64], Gm: [43, 50, 58, 62, 65],
  A: [45, 52, 57, 62, 64, 67], HOME: [38, 50, 57, 60, 64, 65],
};
const DUP = { Dm: [74, 77, 81, 84, 86, 88], Bb: [74, 77, 81, 82, 86, 89], F: [72, 76, 77, 81, 84, 88], Gm: [74, 77, 79, 82, 86, 89], A: [74, 76, 79, 81, 86, 88] };
const DROOT = { Dm: 38, Bb: 34, F: 41, Gm: 43, A: 45, HOME: 38 };
function darkChords(dropAt, bar) {
  const order = ['Gm', 'F', 'Bb', 'Dm'], out = [{ name: 'A', t0: Math.max(0, dropAt - bar), t1: dropAt }];
  for (let k = 0, t = dropAt - bar; t > 0.01; k++, t -= bar) out.unshift({ name: order[k % 4], t0: Math.max(0, t - bar), t1: t });
  return out;
}

function darkScore(ac, name, plan, { music, fx, wet, nz }) {
  const { dropAt, revealAt, tearAt, duration } = plan, beat = 60 / (plan.bpm || 100), s16 = beat / 4, bar = beat * 4;
  const chords = darkChords(dropAt, bar), at = t => chords.find(c => t >= c.t0 && t < c.t1) || chords[chords.length - 1];
  const drumsIn = Math.min(bar, dropAt - bar);   // the beat comes in after the hook
  chords.forEach((c, i) => {
    const last = i === chords.length - 1, k0 = c.t0 / dropAt, k1 = c.t1 / dropAt;
    darkPad(ac, wet, DK[c.name], c.t0, c.t1 - (last ? 0.02 : 0), { gain: 0.03, cut0: lerp(420, 1100, k0), cut1: lerp(420, 1100, k1) + (last ? 700 : 0), attack: i ? 0.25 : 0.9, release: last ? 0.08 : 0.6, swell: last ? 1.8 : 1, pump: name === 'terminal' ? beat : 0 });
  });
  // the printed lines: a dark pluck (night) or a data blip (terminal) on every line, from the chord
  let idx = 0, prev = null;
  plan.blocks.forEach(b => {
    if (b.kind === 'gap' || b.t0 >= dropAt) return;
    const c = at(b.t0); if (c !== prev) { idx = 0; prev = c; }
    const up = DUP[c.name], seq = name === 'night' ? [0, 0, 2, 1, 0, 3, 2, 4] : [0, 3, 1, 4, 2, 5, 3, 1], m = up[seq[idx++ % 8]] - (name === 'night' ? 12 : 0);
    const k = b.t0 / dropAt;
    if (name === 'night') darkPluck(ac, wet, b.t0, m, { gain: lerp(0.035, 0.06, k * k), bright: lerp(1400, 2600, k) });
    else blip(ac, wet, b.t0, m, { gain: lerp(0.03, 0.055, k * k) });
  });
  // drums: half-time trap at 100 BPM. 808 on 1 and the "and" of 2, clap on 3, hats on the 8ths,
  // 16ths in the last two bars, a roll into the drop
  for (let t = drumsIn; t < dropAt - 0.01; t += s16) {
    const step = Math.round((t - drumsIn) / s16) % 16, toDrop = dropAt - t, k = t / dropAt, c = at(t);
    if (step === 0 || step === 6 || (step === 11 && k > 0.5)) p808(ac, music, t, DROOT[c.name], { gain: 0.2, dur: step === 0 ? 1.0 : 0.6 });
    if (name === 'night' && step === 8) clap(ac, fx, t, { gain: lerp(0.035, 0.055, k), nz });
    if (name === 'terminal' && step % 4 === 0) p808(ac, music, t, 26, { gain: 0.12, dur: 0.25, glide: 3 }); // soft kick on the beat
    const sixteenths = toDrop < bar * 2, roll = toDrop < beat;
    if (step % 2 === 0 || sixteenths) hat(ac, fx, t, { gain: (step % 4 === 2 ? 0.014 : 0.009) * lerp(0.8, 1.2, k), nz, open: name === 'terminal' && step % 4 === 2 });
    if (roll) { hat(ac, fx, t + s16 / 3, { gain: 0.012, nz }); hat(ac, fx, t + 2 * s16 / 3, { gain: 0.014, nz }); }
  }
  plan.blocks.forEach(b => { if (b.stamp && b.t1 < dropAt) p808(ac, music, b.t1 + 0.05, 26, { gain: 0.1, dur: 0.3, glide: 2.5 }); });
  if (plan.hookStamp != null) { p808(ac, music, plan.hookStamp, 38, { gain: 0.18, dur: 0.9 }); darkPluck(ac, wet, plan.hookStamp, 74, { gain: 0.05 }); }
  // the result: home (Dm9), a long 808, the motif once; then the groove settles until the end
  darkPad(ac, wet, DK.HOME, revealAt, duration, { gain: 0.035, cut0: 1800, cut1: 700, attack: 0.03, release: 1.2 });
  p808(ac, music, revealAt, 26, { gain: 0.26, dur: 2.6, glide: 2 });
  [74, 77, 81, 84, 86].forEach((m, j) => darkPluck(ac, wet, revealAt + j * s16, m, { gain: 0.05 - j * 0.005, bright: 2000 }));
  for (let t = tearAt + beat * 0.5, j = 0; t < duration - 0.4; t += beat, j++) {
    if (j % 4 === 0) p808(ac, music, t, 38, { gain: 0.12, dur: 1.2 });
    darkPluck(ac, wet, t, [74, 77, 81, 77][j % 4] - 12, { gain: 0.03, bright: 1200 });
    hat(ac, fx, t + beat / 2, { gain: 0.008, nz });
  }
  play('tear', { at: tearAt, gain: 0.18, out: fx });
}

// --- "switch": two produced tracks, cut together like an edit ------------------------------
// The receipt prints over a calm dark-trap beat; the music stops on a bar line, one beat of silence,
// and a phonk track comes in on its drop exactly when the result appears.
//   track-calm.mp3  "Dark Trap Beat Atmosphere" by echoes_of_lumen (Pixabay), bars 5-28
//   track-hype.mp3  "Drift Phonk" by Sub_Clair (Pixabay), from its drop
// Both under the Pixabay Content License. Beat grid and bar loudness measured offline (see BUILDLOG).
export const MUSIC = {
  calm: 'track-calm', hype: 'track-hype', bpm: 89.349, beat: 0.67153,
  downs: [0.0, 2.6861, 5.3722, 8.0583, 10.7444, 13.4305, 16.1166, 18.8028, 21.4889, 24.175, 26.8611, 29.5472, 32.2333, 34.9194, 37.6055, 40.2916, 42.9777, 45.6638, 48.3499, 51.036, 53.7222, 56.4083, 59.0944, 61.7805],
  barDb: [-9.4, -12.6, -7.9, -12.2, -8.0, -7.0, -12.4, -9.5, -9.1, -16.6, -9.6, -10.3, -8.5, -6.7, -11.1, -19.8, -5.6, -7.5, -8.7, -6.6, -21.4, -7.7, -9.9, -11.6],
  hypeDrop: 0.06, calmGain: 0.62, hypeGain: 0.6,
};
const trackCache = {};
const loadTrack = name => (trackCache[name] ||= fetch(`audio/${name}.mp3`).then(r => r.arrayBuffer()).then(d => context().decodeAudioData(d)));
// Which bars of the calm track play: the window of the right length with no quiet bar in it,
// preferably one that ends where the song itself takes a breath, so the cut sounds intended.
function calmWindow(dropAt) {
  const bar = 4 * MUSIC.beat, k = Math.max(1, Math.round(dropAt / bar)), D = MUSIC.downs, E = MUSIC.barDb;
  let best = 0, top = -1e9;
  for (let s = 0; s + k < D.length; s++) {
    const sc = Math.min(...E.slice(s, s + k)) + (E[s + k] < -15 ? 3 : 0) + (E[s] > -10 ? 1 : 0);
    if (sc > top) { top = sc; best = s; }
  }
  return D[best] + (k * bar - dropAt);   // offset into the file so that its bar line meets dropAt
}
async function switchScore(ac, plan, out) {
  const [calm, hype] = await Promise.all([loadTrack(MUSIC.calm), loadTrack(MUSIC.hype)]);
  const { dropAt, revealAt, duration } = plan;
  const a = ac.createBufferSource(), ga = ac.createGain(); a.buffer = calm;
  ga.gain.setValueAtTime(0, 0); ga.gain.linearRampToValueAtTime(MUSIC.calmGain, 0.012);
  ga.gain.setValueAtTime(MUSIC.calmGain, dropAt - 0.03); ga.gain.linearRampToValueAtTime(0, dropAt);
  a.connect(ga).connect(out); a.start(0, Math.max(0, calmWindow(dropAt))); a.stop(dropAt + 0.05);
  const h = ac.createBufferSource(), gh = ac.createGain(); h.buffer = hype;
  gh.gain.setValueAtTime(0, revealAt - 0.004); gh.gain.linearRampToValueAtTime(MUSIC.hypeGain, revealAt);
  gh.gain.setValueAtTime(MUSIC.hypeGain, duration - 1.6); gh.gain.linearRampToValueAtTime(0, duration - 0.05);
  h.connect(gh).connect(out); h.start(revealAt - 0.004, MUSIC.hypeDrop - 0.004);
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

  if (name === 'switch') {           // produced music: no glue compression, only the limiter for peaks
    const bus = ac.createGain(); bus.connect(limiter);
    await switchScore(ac, plan, bus);
    return ac.startRendering();
  }
  if (['paper', 'felt', 'air'].includes(name)) {
    const verb = ac.createConvolver(); verb.buffer = reverbIR(ac);
    const wet = ac.createGain(), dry = ac.createGain(), send = ac.createGain();
    // a breath before the result: everything, reverb tail included, closes for one beat, then opens on home
    const gate = ac.createGain(); gate.connect(comp);
    gate.gain.setValueAtTime(1, 0); gate.gain.setValueAtTime(1, plan.dropAt); gate.gain.linearRampToValueAtTime(0.0001, plan.dropAt + 0.14);
    gate.gain.setValueAtTime(0.0001, plan.revealAt - 0.004); gate.gain.linearRampToValueAtTime(1, plan.revealAt);
    music.disconnect(); music.connect(gate);
    dry.gain.value = 0.75; send.gain.value = 0.45; wet.connect(dry).connect(gate); wet.connect(send).connect(verb).connect(gate);
    softScore(ac, name, plan, { music, fx, wet });
    return loud(await ac.startRendering(), -19.5);    // subtle: about -17 LUFS
  }
  if (name === 'night' || name === 'terminal') {
    const verb = ac.createConvolver(); verb.buffer = reverbIR(ac, 2.2, 11);
    const gate = ac.createGain(); gate.connect(comp);
    gate.gain.setValueAtTime(1, 0); gate.gain.setValueAtTime(1, plan.dropAt); gate.gain.linearRampToValueAtTime(0.0001, plan.dropAt + 0.12);
    gate.gain.setValueAtTime(0.0001, plan.revealAt - 0.004); gate.gain.linearRampToValueAtTime(1, plan.revealAt);
    music.disconnect(); music.connect(gate); fx.disconnect(); fx.connect(gate);
    const wet = ac.createGain(), dry = ac.createGain(), send = ac.createGain();
    dry.gain.value = 0.8; send.gain.value = 0.35; wet.connect(dry).connect(gate); wet.connect(send).connect(verb).connect(gate);
    darkScore(ac, name, plan, { music, fx, wet, nz: noise(ac, 2.5, 23) });
    return loud(await ac.startRendering(), -18);       // about -16.5 LUFS: the 808 weighs little in LUFS
  }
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
