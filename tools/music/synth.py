"""Tiny music engine: additive instruments, drums, reverb, mastering. Everything vectorized with numpy."""
import numpy as np
from scipy.signal import butter, lfilter, fftconvolve
SR = 44100
rng = np.random.default_rng(7)
NAMES = {'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}
def midi(n):
    if isinstance(n, (int, float)): return n
    acc = n[1:-1] if len(n) > 2 else ''
    return 12 * (int(n[-1]) + 1) + NAMES[n[0]] + acc.count('#') - acc.count('b')
hz = lambda m: 440.0 * 2 ** ((m - 69) / 12)
T = lambda d: np.arange(int(d * SR)) / SR

def env(n, a, rel, total):
    """attack a sec, hold, release rel at the end of total samples"""
    e = np.ones(n); A = max(1, int(a * SR)); R = max(1, int(rel * SR))
    e[:A] = np.linspace(0, 1, A)
    if R < n: e[-R:] *= np.linspace(1, 0, R) ** 2
    return e

def additive(f0, t, amps, ratios, decays=None, fm=None):
    out = np.zeros(len(t))
    ph = 2 * np.pi * f0 * t if fm is None else fm
    for a, r, d in zip(amps, ratios, decays if decays is not None else [None] * len(amps)):
        if f0 * r > 17000 or a == 0: continue
        w = a * np.sin(ph * r)
        if d: w *= np.exp(-t / d)
        out += w
    return out

# ---------- instruments: (freq, dur sec, vel) -> mono ----------
def harpsichord(f, d, v):
    t = T(d + 0.25); k = np.arange(1, 24)
    amps = (1 / k ** 0.7) * np.abs(np.sin(np.pi * k * 0.13)) * 1.6
    s = additive(f, t, amps, k, 1.6 / (1 + 0.45 * k) * (220 / max(f, 110)) ** 0.3)
    e = np.ones(len(t)); n = int(d * SR); e[n:] = np.exp(-np.arange(len(t) - n) / (0.04 * SR))
    e[:30] = np.linspace(0, 1, 30)
    return 0.32 * v * s * e

def surf(f, d, v):   # bright reverby twang
    t = T(d + 0.35); k = np.arange(1, 18)
    amps = (1 / k ** 0.9) * np.abs(np.sin(np.pi * k * 0.2)) * 1.8
    s = additive(f, t, amps, k * (1 + 0.0004 * k), 0.9 / (1 + 0.3 * k))
    return 0.3 * v * s * env(len(t), 0.002, 0.12, len(t)) * (1 + 0.25 * np.sin(2 * np.pi * 7 * t))

def organ(f, d, v):
    t = T(d + 0.08)
    s = additive(f, t, [0.5, 1, .6, .45, .3, .2, .15], [0.5, 1, 2, 3, 4, 6, 8])
    perc = additive(f, t, [.5, .35], [2, 3], [.12, .12])
    return 0.14 * v * (s * (1 + 0.12 * np.sin(2 * np.pi * 6.2 * t)) + perc) * env(len(t), 0.008, 0.07, len(t))

def glock(f, d, v):
    t = T(min(d, 1.0) + 1.2)
    return 0.22 * v * additive(f, t, [1, .45, .22, .1], [1, 2.76, 5.40, 8.93], [1.3, .45, .2, .1]) * env(len(t), .001, .05, len(t))

def upright(f, d, v):
    t = T(d + 0.12)
    bend = 2 * np.pi * np.cumsum(f * 2 ** (0.25 * np.exp(-t / 0.015) / 12)) / SR
    s = additive(f, t, [1, .45, .2, .08], [1, 2, 3, 4], [.5, .3, .18, .1], fm=bend)
    return 0.55 * v * s * env(len(t), .004, .08, len(t))

def sawstack(f, t, fc, nh=40, detune=(0,), ph=None):
    out = np.zeros(len(t))
    for dt in detune:
        ff = f * 2 ** (dt / 1200)
        base = 2 * np.pi * ff * t if ph is None else ph * (ff / f)
        for k in range(1, nh + 1):
            if ff * k > 16000: break
            g = (1 / k) / (1 + (ff * k / fc) ** 4)
            out += g * np.sin(base * k)
    return out / len(detune)

def synthbass(f, d, v):
    t = T(d + 0.05); fc = 300 + 2200 * np.exp(-t / 0.06)
    return 0.5 * v * sawstack(f, t, fc, 30) * env(len(t), .003, .04, len(t))

def sawlead(f, d, v):
    t = T(d + 0.15); vib = 1 + 0.004 * np.sin(2 * np.pi * 5.8 * t) * np.clip((t - 0.15) * 4, 0, 1)
    ph = 2 * np.pi * np.cumsum(f * vib) / SR
    return 0.22 * v * sawstack(f, t, 3200, 30, (-7, 7), ph) * env(len(t), .01, .12, len(t))

def choir(f, d, v):
    t = T(d + 0.6); out = np.zeros(len(t))
    for dt in (-9, 0, 9):
        ff = f * 2 ** (dt / 1200)
        for k in range(1, 30):
            fk = ff * k
            if fk > 6000: break
            g = (1 / k ** 0.5) * (np.exp(-((fk - 750) / 250) ** 2) + 0.6 * np.exp(-((fk - 1150) / 300) ** 2) + 0.25)
            out += g * np.sin(2 * np.pi * fk * t + rng.random() * 6.28)
    return 0.05 * v * out * env(len(t), .35, .55, len(t))

def pad(f, d, v):
    t = T(d + 0.5)
    return 0.07 * v * sawstack(f, t, 900, 20, (-10, 0, 10)) * env(len(t), .4, .5, len(t))

INST = dict(harp=harpsichord, surf=surf, organ=organ, glock=glock, upright=upright, sbass=synthbass, lead=sawlead, choir=choir, pad=pad)

def theremin(notes, total, glide=0.09, vel=1.0):
    """one continuous gliding voice. notes: (start s, dur s, midi)"""
    n = int(total * SR); target = np.full(n, np.nan); amp = np.zeros(n)
    for s, d, m in notes:
        a, b = int(s * SR), min(n, int((s + d) * SR)); target[a:b] = m
        e = np.ones(b - a); A = int(.05 * SR); R = int(.08 * SR)
        e[:A] = np.linspace(0, 1, A); e[-R:] *= np.linspace(1, 0, R); amp[a:b] = np.maximum(amp[a:b], e)
    idx = np.where(~np.isnan(target), np.arange(n), 0); np.maximum.accumulate(idx, out=idx)
    m = target[idx]; m[np.isnan(m)] = 60
    a = np.exp(-1 / (glide * SR / 3))
    m = lfilter([1 - a], [1, -a], m, zi=[m[0] * a])[0]          # glide
    t = np.arange(n) / SR
    m = m + 0.28 * np.sin(2 * np.pi * 5.4 * t)                  # vibrato
    ph = 2 * np.pi * np.cumsum(hz(m)) / SR
    amp = lfilter([0.01], [1, -0.99], amp)
    return 0.2 * vel * amp * (np.sin(ph) + 0.22 * np.sin(2 * ph) + 0.07 * np.sin(3 * ph))

# ---------- drums ----------
def bp(x, lo, hi): b, a = butter(2, [lo / (SR / 2), hi / (SR / 2)], 'band'); return lfilter(b, a, x)
def hp(x, f): b, a = butter(2, f / (SR / 2), 'high'); return lfilter(b, a, x)
def lp(x, f): b, a = butter(2, f / (SR / 2), 'low'); return lfilter(b, a, x)
def kick(v=1):
    t = T(.45); f = 46 + 120 * np.exp(-t / .028); ph = 2 * np.pi * np.cumsum(f) / SR
    return v * (np.sin(ph) * np.exp(-t / .22) + 0.3 * lp(rng.standard_normal(len(t)), 3000) * np.exp(-t / .004))
def snare(v=1):
    t = T(.3)
    return v * (0.55 * bp(rng.standard_normal(len(t)), 1200, 8000) * np.exp(-t / .09) + 0.5 * np.sin(2 * np.pi * 185 * t) * np.exp(-t / .05))
def brush(v=1):
    t = T(.22); return v * 0.35 * bp(rng.standard_normal(len(t)), 2000, 9000) * np.minimum(t / .03, 1) * np.exp(-t / .07)
def hat(v=1, open_=False):
    t = T(.35 if open_ else .08)
    return v * 0.28 * hp(rng.standard_normal(len(t)), 7000) * np.exp(-t / (.12 if open_ else .022))
def tom(v=1, f0=110):
    t = T(.4); ph = 2 * np.pi * np.cumsum(f0 * (1 + .6 * np.exp(-t / .03))) / SR
    return v * 0.8 * np.sin(ph) * np.exp(-t / .18)
def crash(v=1):
    t = T(1.8); n = hp(rng.standard_normal(len(t)), 5000)
    return v * 0.3 * n * np.exp(-t / .6)
def clap(v=1):
    t = T(.25); n = bp(rng.standard_normal(len(t)), 900, 5000); e = np.zeros(len(t))
    for o in (0, .011, .022): e += (t >= o) * np.exp(-np.clip(t - o, 0, None) / (.008 if o < .02 else .1))
    return v * 0.45 * n * e
def wind(d, v=1):
    t = T(d); n = rng.standard_normal(len(t)); out = np.zeros(len(t))
    for c in (400, 700, 1100):
        out += bp(n, c * .9, c * 1.1) * (0.5 + 0.5 * np.sin(2 * np.pi * (0.13 + c / 9000) * t + c))
    return v * 0.6 * out * env(len(t), d / 3, d / 3, len(t))
DRUM = dict(kick=kick, snare=snare, brush=brush, hat=hat, ohat=lambda v=1: hat(v, True), tom=tom, ltom=lambda v=1: tom(v, 80),
            crash=crash, clap=clap)

# ---------- song ----------
class Song:
    def __init__(s, bpm, bars, swing=0.0):
        s.bpm, s.bars, s.swing = bpm, bars, swing; s.length = bars * 4 * 60 / bpm
        s.dry = np.zeros((2, int((s.length + 6) * SR))); s.wet = np.zeros_like(s.dry)
    def sec(s, beat):
        b = np.floor(beat + 1e-9); f = beat - b
        if s.swing and abs(f - .5) < 1e-6: f = .5 + s.swing
        return (b + f) * 60 / s.bpm
    WIDE = {'organ': 9, 'pad': 13, 'choir': 15, 'glock': 7, 'surf': 6, 'harp': 2, 'lead': 5}
    def put(s, x, at, pan=0.0, rev=0.2, gain=1.0, haas=0):
        a = int(at * SR); x = x * gain
        l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
        for ch, g, off in ((0, l, 0), (1, r, int(haas * SR / 1000))):   # small delay on one side widens the sound
            aa = a + off; bb = min(s.dry.shape[1], aa + len(x)); y = x[:bb - aa]
            s.dry[ch, aa:bb] += y * g * (1 - rev * .5); s.wet[ch, aa:bb] += y * g * rev
    def note(s, inst, beat, dur, m, v=1, pan=0, rev=.2, gain=1):
        d = s.sec(beat + dur) - s.sec(beat)
        s.put(INST[inst](hz(midi(m)), d * .95, v), s.sec(beat), pan, rev, gain, s.WIDE.get(inst, 0))
    def drum(s, name, beat, v=1, pan=0, rev=.12, gain=1):
        s.put(DRUM[name](v), s.sec(beat), pan, rev, gain)
    def mixdown(s, rt=1.6, lufs_rms=-14.0, wrap=True):
        n = int(rt * SR); t = np.arange(n) / SR
        ir = np.stack([lp(rng.standard_normal(n), 6000) * np.exp(-t * 6.9 / rt) for _ in range(2)]); ir[:, :int(.02 * SR)] = 0
        ir /= np.sqrt((ir ** 2).sum(1, keepdims=True)) * 3
        mix = s.dry + np.stack([fftconvolve(s.wet[c], ir[c])[:s.dry.shape[1]] for c in range(2)])
        mix -= mix.mean(1, keepdims=True); L = int(s.length * SR)
        mix = np.stack([hp(c, 35) for c in mix])                                   # clean sub rumble
        mix = mix - 0.18 * np.stack([lp(c, 110) for c in mix]) + 0.45 * np.stack([bp(c, 900, 4500) for c in mix]) - 0.25 * np.stack([hp(c, 7500) for c in mix])   # brighter, like the original
        if wrap: out = mix[:, :L].copy(); tail = mix[:, L:]; out[:, :tail.shape[1]] += tail[:, :L]  # seamless loop
        else: out = mix
        # gentle bus compression + soft limit
        e = lfilter([0.0005], [1, -0.9995], np.abs(out).max(0))
        g = np.minimum(1, (0.25 / np.maximum(e, 1e-6)) ** 0.35); out *= g
        rms = np.sqrt((out ** 2).mean()); out *= 10 ** (lufs_rms / 20) / rms
        out = np.tanh(out * 1.1) / 1.1
        return out * (10 ** (-1 / 20) / max(1e-9, np.abs(out).max()))

def chord(name, low=53):
    """'Cm', 'Ab', 'G7', 'A7', 'Bb', 'Fm' -> midi list voiced from `low` up"""
    root = name[0] + (name[1] if len(name) > 1 and name[1] in '#b' else ''); q = name[len(root):]
    r = midi(root + '4') % 12
    iv = {'': [0, 4, 7], 'm': [0, 3, 7], '7': [0, 4, 7, 10], 'm7': [0, 3, 7, 10], 'dim': [0, 3, 6]}[q]
    out = []
    for i in iv:
        p = (r + i) % 12
        while p < low: p += 12
        out.append(p)
    return sorted(out)
def root(name, octave=2):
    r = name[0] + (name[1] if len(name) > 1 and name[1] in '#b' else ''); return midi(r + str(octave))
