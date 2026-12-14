# Sound design for Solana Daily Recap, synthesised from scratch (no samples, no third-party audio).
#   python3 tools/sound.py   -> public/audio/*.mp3
# "Thermal": a warm lo-fi loop at 88 BPM in D major. FM electric-piano chords, round bass, brushed
# percussion and a quiet 16th-note "receipt tick" that sounds like a printer keeping time.
# Plus: printer line feeds, a rubber stamp, a paper tear, a finish chime and a UI tick.
import os, subprocess, numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

SR = 48000
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'audio')
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(2461)

BPM = 88; BEAT = 60 / BPM; BAR = 4 * BEAT; LOOP = 8 * BAR          # 21.818 s
def T(d): return np.arange(int(round(SR * d))) / SR
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def filt(x, kind, f, order=2):
    return sosfilt(butter(order, f, kind, fs=SR, output='sos'), x)
def add(buf, x, at):
    i = int(round(at * SR)) % len(buf)  # wraps: the loop is periodic
    n = len(x); end = i + n
    if end <= len(buf): buf[i:end] += x
    else: k = len(buf) - i; buf[i:] += x[:k]; buf[:n - k] += x[k:]
def env(d, a=0.005, decay=1.2, rel=0.05):
    t = T(d); e = np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / decay)
    r = int(rel * SR); e[-r:] *= np.linspace(1, 0, r); return e

# ---------------------------------------------------------------- instruments
def epiano(m, d=2.4, vel=1.0):
    # two-operator FM: a soft body plus a short tine transient, like a Rhodes
    t = T(d); f = hz(m)
    i1 = 1.4 * vel * np.exp(-t * 3.5) + 0.25
    body = np.sin(2 * np.pi * f * t + i1 * np.sin(2 * np.pi * f * t))
    tine = np.sin(2 * np.pi * f * t + 2.2 * vel * np.exp(-t * 28) * np.sin(2 * np.pi * 14 * f * t)) * np.exp(-t * 9)
    x = (body * 0.8 + tine * 0.25) * env(d, 0.004, 1.1 + 0.4 * (60 - min(m, 72)) / 30, 0.25)
    return x * vel * (0.9 if m < 55 else 1.0)
def kalimba(m, d=1.4, vel=1.0):
    t = T(d); f = hz(m)
    x = np.sin(2 * np.pi * f * t) + 0.18 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t * 18) + 0.06 * np.sin(2 * np.pi * f * 9.1 * t) * np.exp(-t * 30)
    return x * env(d, 0.002, 0.55, 0.2) * vel
def bass(m, d, vel=1.0):
    t = T(d); f = hz(m)
    x = np.sin(2 * np.pi * f * t) + 0.22 * np.sin(2 * np.pi * 2 * f * t) + 0.06 * np.sin(2 * np.pi * 3 * f * t)
    e = np.minimum(1, t / 0.012) * np.exp(-t / 1.6); r = int(0.05 * SR); e[-r:] *= np.linspace(1, 0, r)
    return np.tanh(1.3 * x) * e * vel
def kick(vel=1.0):
    t = T(0.42); f = 48 + 70 * np.exp(-t * 32)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9) * vel
def sidestick(vel=1.0):
    t = T(0.09)
    x = filt(rng.standard_normal(len(t)), 'bandpass', [1100, 3800]) * np.exp(-t * 70) + 0.5 * np.sin(2 * np.pi * 420 * t) * np.exp(-t * 90)
    return x * vel * 0.55
def shaker(vel=1.0):
    t = T(0.07); x = filt(rng.standard_normal(len(t)), 'highpass', 6500)
    e = np.sin(np.pi * np.minimum(1, t / 0.07)) ** 2
    return x * e * vel * 0.24
def ptick(vel=1.0):  # the receipt tick: a tiny dry click
    t = T(0.012); x = filt(rng.standard_normal(len(t)), 'bandpass', [3500, 9000])
    return x * np.exp(-t * 600) * vel * 0.19

def reverb(x, secs=1.9, damp=4500, seed=3):
    r = np.random.default_rng(seed); n = int(secs * SR)
    ir = r.standard_normal(n) * np.exp(-np.arange(n) / SR * (6.9 / secs))
    ir = filt(ir, 'lowpass', damp); ir[: int(0.012 * SR)] *= np.linspace(0, 1, int(0.012 * SR))
    ir /= np.sqrt(np.sum(ir ** 2)) * 1.4
    return fftconvolve(x, ir)[: len(x)]

# ---------------------------------------------------------------- the loop
CHORDS = [[50, 57, 61, 64, 66], [47, 57, 62, 64, 66], [43, 50, 54, 57, 59, 61], [45, 55, 59, 62, 66]]  # Dmaj9 Bm11 Gmaj9#11 A13sus
ROOTS = [38, 35, 31, 33]
MOTIF = [(0, 78), (0.75, 81), (1.5, 83), (2.5, 81), (3.0, 78)]                                         # F#5 A5 B5 A5 F#5
MOTIF2 = [(0, 81), (0.75, 83), (1.5, 86), (2.75, 85)]

def render_loop():
    n = int(round(LOOP * SR))
    keys, kal, low, drums, ticks = (np.zeros(n) for _ in range(5))
    swing = lambda k: (k // 2) * BEAT + (0 if k % 2 == 0 else BEAT * 0.58)   # swung 8ths
    for bar in range(8):
        c = (bar // 2) % 4; t0 = bar * BAR
        # comping: beat 1 and the "and" of 2, softer on the second hit, slight strum
        for hit, vel in ((0.0, 0.9), (1.58, 0.55)) if bar % 2 == 0 else ((0.0, 0.7), (2.58, 0.5)):
            for j, m in enumerate(CHORDS[c]): add(keys, epiano(m, 2.6, vel * (0.85 + 0.05 * j)), t0 + hit * BEAT + j * 0.012)
        # bass: root on 1, a passing note before the next chord
        add(low, bass(ROOTS[c], BEAT * 2.2, 0.9), t0)
        add(low, bass(ROOTS[c] + 7, BEAT * 0.9, 0.55), t0 + 2.5 * BEAT)
        if bar % 2 == 1: add(low, bass(ROOTS[(c + 1) % 4] + (2 if c != 2 else -1), BEAT * 0.7, 0.5), t0 + 3.5 * BEAT)
        # drums
        add(drums, kick(0.6), t0); add(drums, kick(0.38), t0 + 2.5 * BEAT)
        if bar % 4 == 3: add(drums, kick(0.3), t0 + 3.5 * BEAT)
        for b in (1, 3): add(drums, sidestick(0.8 if b == 1 else 0.7), t0 + b * BEAT)
        for k in range(8): add(drums, shaker(0.9 if k % 2 else 0.6), t0 + swing(k))
        for k in range(16): add(ticks, ptick(1.0 if k % 4 == 0 else 0.45 + 0.25 * rng.random()), t0 + k * BEAT / 4 + rng.normal(0, 0.002))
        # kalimba motif every other bar, answered on the second half of the loop
        if bar % 2 == 1:
            for b, m in (MOTIF if bar < 4 else MOTIF2): add(kal, kalimba(m, 1.6, 0.55), t0 + b * BEAT)
    return keys, kal, low, drums, ticks

def mix_loop():
    keys, kal, low, drums, ticks = render_loop()
    # effects on three periods so tails wrap around, then keep the middle one
    def wrap3(x): return np.concatenate([x, x, x])
    k3, ka3 = wrap3(keys), wrap3(kal)
    k3 = filt(k3, 'lowpass', 5200) * (1 + 0.04 * np.sin(2 * np.pi * 4.2 * np.arange(len(k3)) / SR))   # gentle tremolo
    wet = reverb(k3 * 0.6 + ka3 * 0.9, 2.2)
    n = len(keys); mid = slice(n, 2 * n)
    L = (k3[mid] * 0.40 + ka3[mid] * 0.30 + wet[mid] * 0.30) + filt(low, 'lowpass', 900) * 0.26 + drums * 0.36 + ticks
    R = (k3[mid] * 0.36 + ka3[mid] * 0.34 + np.roll(wet[mid], int(0.017 * SR)) * 0.30) + filt(low, 'lowpass', 900) * 0.26 + drums * 0.34 + np.roll(ticks, int(0.004 * SR))
    L = filt(L, 'highpass', 32); R = filt(R, 'highpass', 32)
    L = L + 0.45 * filt(L, 'highpass', 2800); R = R + 0.45 * filt(R, 'highpass', 2800)   # a little air
    # tape warmth: soft saturation, a little hiss
    hiss = filt(rng.standard_normal(n), 'bandpass', [2000, 9000]) * 0.0025
    st = np.stack([np.tanh(1.25 * L) + hiss, np.tanh(1.25 * R) + hiss], 1)
    return st / np.max(np.abs(st)) * 0.7

def outro():
    d = 6.0; n = int(d * SR)
    buf = np.zeros(n)
    for j, m in enumerate([50, 57, 61, 64, 66, 69]):
        y = epiano(m, 5.0, 0.75); buf[int(j * 0.03 * SR): int(j * 0.03 * SR) + len(y)] += y
    for j, m in enumerate([74, 78, 81, 85, 86]):
        y = kalimba(m, 2.0, 0.5); i = int((0.35 + j * 0.16) * SR); buf[i:i + len(y)] += y
    b = bass(38, 4.0, 0.8); buf[: len(b)] += filt(b, 'lowpass', 800) * 0.9
    wet = reverb(buf, 2.6)
    L = buf * 0.55 + wet * 0.45; R = buf * 0.5 + np.roll(wet, int(0.017 * SR)) * 0.45
    st = np.stack([L, R], 1); st *= np.linspace(1, 0, n)[:, None] ** 0.6
    return st / np.max(np.abs(st)) * 0.85

# ---------------------------------------------------------------- effects
def printer(seed, d=0.15):
    r = np.random.default_rng(seed); t = T(d)
    step = 1050 + 120 * r.random()                                          # stepper motor rate
    pulses = (np.sin(2 * np.pi * step * t) > 0.6).astype(float)
    body = filt(pulses, 'bandpass', [600, 4200]) * 0.6 + filt(r.standard_normal(len(t)), 'bandpass', [1800, 5200]) * 0.35
    e = np.minimum(1, t / 0.006) * np.minimum(1, (d - t) / 0.02)
    clk = np.zeros(len(t)); c = filt(r.standard_normal(240), 'highpass', 2500) * np.exp(-np.arange(240) / 30); clk[:240] += c * 0.5
    x = filt(body * e + clk, 'lowpass', 7000)
    return x / np.max(np.abs(x)) * 0.5
def stamp():
    t = T(0.5)
    thump = np.sin(2 * np.pi * np.cumsum(55 + 70 * np.exp(-t * 40)) / SR) * np.exp(-t * 14)
    wood = np.sin(2 * np.pi * 230 * t) * np.exp(-t * 32) * 0.35
    slap = filt(rng.standard_normal(len(t)), 'bandpass', [500, 3200]) * np.exp(-t * 55) * 0.6
    x = thump + wood + slap; x = x + reverb(x, 0.35, 3000) * 0.25
    return x / np.max(np.abs(x)) * 0.8
def tear():
    d = 0.55; n = int(d * SR); x = np.zeros(n); r = np.random.default_rng(9)
    for _ in range(170):
        at = r.random() ** 0.7 * 0.42; g = int((0.004 + 0.012 * r.random()) * SR); i = int(at * SR)
        grain = r.standard_normal(g) * np.hanning(g) * (0.3 + 0.7 * at / 0.42)
        x[i:i + g] += grain[: max(0, min(g, n - i))]
    x = filt(x, 'bandpass', [900, 6500])
    x *= np.minimum(1, (d - T(d)) / 0.04)
    return x / np.max(np.abs(x)) * 0.55
def chime():
    d = 1.6; n = int(d * SR); x = np.zeros(n)
    for at, m in ((0, 81), (0.11, 88)):
        y = kalimba(m, 1.4, 0.8); i = int(at * SR); x[i:i + len(y)] += y[: n - i]
    x = x + reverb(x, 1.2) * 0.35
    return x / np.max(np.abs(x)) * 0.5
def uitick():
    t = T(0.03); x = filt(rng.standard_normal(len(t)), 'bandpass', [2500, 8000]) * np.exp(-t * 300) + 0.4 * np.sin(2 * np.pi * 2200 * t) * np.exp(-t * 400)
    return x / np.max(np.abs(x)) * 0.35

# ---------------------------------------------------------------- write
def write(name, x, kbps=128):
    if x.ndim == 1: x = np.stack([x, x], 1)
    raw = (np.clip(x, -1, 1) * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', os.path.join(OUT, name + '.mp3')], input=raw, check=True)

loop = mix_loop()
PRE = 2.0  # seconds of the loop's end before it and of its start after it, so a player can loop between PRE and PRE+LOOP
pre, post = loop[-int(PRE * SR):], loop[: int(PRE * SR)]
write('bed', np.concatenate([pre, loop, post]), 192)
write('outro', outro(), 160)
for i in range(3): write(f'print{i + 1}', printer(10 + i, 0.13 + 0.03 * i))
write('stamp', stamp()); write('tear', tear()); write('chime', chime()); write('tick', uitick())
print('loop', round(LOOP, 4), 'pre', PRE)
