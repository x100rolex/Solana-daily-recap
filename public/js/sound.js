// Sound for the receipt and the video: an original loop and effects made by tools/sound.py,
// played with Web Audio. One AudioContext for the page, the preview and the recording.

const FILES = ['bed', 'outro', 'print1', 'print2', 'print3', 'stamp', 'tear', 'chime', 'tick', 'track-calm', 'track-hype'];
export const LOOP = { start: 2.0, len: 21.8182 }; // the seamless region inside bed.mp3

let ac = null, buffers = null, loading = null;

export function context() {
  if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
  return ac;
}

export function load() {
  if (buffers) return Promise.resolve(buffers);
  if (!loading) {
    const c = context();
    loading = Promise.all(FILES.map(async n => {
      const data = await fetch(`audio/${n}.mp3`).then(r => r.arrayBuffer());
      return [n, await c.decodeAudioData(data)];
    })).then(e => (buffers = Object.fromEntries(e))).catch(err => { loading = null; throw err; });
  }
  return loading;
}

// Resume the context (needs a user gesture the first time) and make sure the files are in.
export async function ready() {
  const c = context();
  if (c.state !== 'running') await c.resume();
  await load();
  return c.state === 'running';
}

export const isReady = () => !!buffers && ac && ac.state === 'running';
export const isLoaded = () => !!buffers;

export function play(name, { at, gain = 1, rate = 1, out } = {}) {
  if (!buffers || !buffers[name]) return null;
  const c = out ? out.context : context(), s = c.createBufferSource(), g = c.createGain(); // any context: live or offline
  s.buffer = buffers[name]; s.playbackRate.value = rate; g.gain.value = gain;
  s.connect(g).connect(out || c.destination);
  s.start(at ?? c.currentTime);
  return s;
}

const PRINTS = ['print1', 'print2', 'print3'];
let k = 0;
export const printSound = opts => play(PRINTS[k++ % 3], { ...opts, rate: (opts && opts.rate) || 0.94 + Math.random() * 0.12 });

// Music: plays buffer `name` from `offset` seconds in, looping [loopStart, loopEnd) when `loop` is set.
// Returns a handle that fades it out; `onEnd` runs if it reaches its end without being stopped.
export function music(name, { at, offset = 0, gain = 0.4, fadeIn = 0.8, loop = false, loopStart = 0, loopEnd, out, onEnd } = {}) {
  if (!buffers || !buffers[name]) return { stop() {} };
  const c = out ? out.context : context(), s = c.createBufferSource(), g = c.createGain();
  s.buffer = buffers[name];
  if (loop) { s.loop = true; s.loopStart = loopStart; s.loopEnd = loopEnd ?? s.buffer.duration; }
  const t = at ?? c.currentTime;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + fadeIn);
  s.connect(g).connect(out || c.destination);
  s.start(t, offset);
  let stopped = false;
  if (onEnd) s.onended = () => { if (!stopped) { stopped = true; onEnd(); } };
  return {
    stop(when, fade = 0.6) {
      if (stopped) return; stopped = true;
      const w = Math.max(when ?? c.currentTime, c.currentTime);
      g.gain.cancelScheduledValues(w); g.gain.setValueAtTime(w > c.currentTime + 0.01 ? gain : g.gain.value, w); g.gain.linearRampToValueAtTime(0, w + fade);
      s.stop(w + fade + 0.05);
    },
  };
}

// The Thermal loop (bed.mp3), used by the "thermal" video score: loops seamlessly from `offset` seconds in.
export const bed = ({ offset = 0, ...o } = {}) => music('bed', { ...o, loop: true, loopStart: LOOP.start, loopEnd: LOOP.start + LOOP.len, offset: LOOP.start + (offset % LOOP.len) });

// A produced track (track-calm / track-hype): loops between two bar lines, or plays once from an
// offset for `dur` seconds with a fade-out. Returns a handle that stops it.
export function track(name, { offset = 0, loop = null, gain = 0.5, fadeIn = 0.02, delay = 0, dur, fadeOut = 1.2 } = {}) {
  if (!buffers || !buffers[name]) return { stop() {} };
  const c = context(), s = c.createBufferSource(), g = c.createGain(), t = c.currentTime + delay;
  s.buffer = buffers[name];
  if (loop) { s.loop = true; s.loopStart = loop[0]; s.loopEnd = loop[1]; }
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + fadeIn);
  if (dur) { g.gain.setValueAtTime(gain, t + dur - fadeOut); g.gain.linearRampToValueAtTime(0, t + dur); }
  s.connect(g).connect(c.destination); s.start(t, offset);
  if (dur) s.stop(t + dur + 0.05);
  let stopped = false;
  return {
    stop(fade = 0.03) {
      if (stopped) return; stopped = true;
      const n = c.currentTime; g.gain.cancelScheduledValues(n); g.gain.setValueAtTime(g.gain.value, n); g.gain.linearRampToValueAtTime(0, n + fade);
      try { s.stop(n + fade + 0.05); } catch (_) {}
    },
  };
}
