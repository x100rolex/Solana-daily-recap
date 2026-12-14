// Motion language (D3 Motion): springs instead of generic easing.
// Two kinds of motion live here:
//  - time-driven: pure functions of time, used by the video so any frame can be drawn in any order
//    (no Math.random, no Date.now), which is what makes frame-by-frame export exact;
//  - interactive: a small spring integrator for the page (pointer light, tab indicator).

export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, k) => a + (b - a) * k;

// [stiffness, damping], mass 1
export const SPRINGS = {
  follow: [900, 50],  // tracks the pointer: no overshoot, no lag
  settle: [280, 22],  // lands on a value: one subtle overshoot
  soft: [260, 24],    // large panels and layout shifts
  lead: [620, 36],    // the leading edge of a stretchy pill
  trail: [190, 19],   // its trailing edge
  pop: [520, 16],     // a stamp or a badge landing
};

// Step response of a damped spring released from rest (zero initial velocity, so frame 1 never
// jerks). t in seconds since the motion started; 0 before it, settles on 1.
export function spring(t, [k, c] = SPRINGS.settle) {
  if (t <= 0) return 0;
  const w = Math.sqrt(k), z = c / (2 * w);
  if (z < 1) {
    const wd = w * Math.sqrt(1 - z * z);
    return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + (z * w / wd) * Math.sin(wd * t));
  }
  return 1 - Math.exp(-w * t) * (1 + w * t);
}

// Crossfades: smootherstep. Use it for opacity and colour, never expo on large areas (it flashes).
export const soft = p => { p = clamp(p); return p * p * p * (p * (p * 6 - 15) + 10); };
export const expo = p => { p = clamp(p); return p >= 1 ? 1 : 1 - Math.pow(2, -10 * p); };
export const easeIn = p => Math.pow(clamp(p), 2.4);
// Local progress of a segment that starts at t0 and lasts d seconds.
export const seg = (t, t0, d) => clamp((t - t0) / d);

// Deterministic noise: the same (a, b) always gives the same number in [0, 1).
export function hash(a, b = 0) {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

// Interactive spring: set a target, it moves there physically and calls onChange every frame.
export function createSpring(value, preset = SPRINGS.settle, onChange = () => {}) {
  let [k, c] = preset;
  let x = value, v = 0, target = value, raf = 0, last = 0;
  const step = now => {
    const dt = Math.min(0.032, (now - last) / 1000 || 0.016); last = now;
    for (let i = 0; i < 4; i++) { const h = dt / 4, a = -k * (x - target) - c * v; v += a * h; x += v * h; } // semi-implicit Euler, 4 substeps
    if (Math.abs(x - target) < 0.01 && Math.abs(v) < 0.01) { x = target; v = 0; raf = 0; onChange(x); return; }
    onChange(x); raf = requestAnimationFrame(step);
  };
  return {
    set(to, { jump = REDUCED, preset: pr } = {}) {
      target = to; if (pr) [k, c] = pr;
      if (jump) { x = to; v = 0; cancelAnimationFrame(raf); raf = 0; onChange(x); return; }
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); }
    },
    get value() { return x; },
  };
}
