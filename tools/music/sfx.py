"""Sound effects for Monster Match, synthesized from scratch. Run: python3 sfx.py  (needs numpy, scipy, ffmpeg)"""
import numpy as np, subprocess
from scipy.signal import lfilter, butter
SR = 44100
rng = np.random.default_rng(3)
t_ = lambda d: np.arange(int(d * SR)) / SR
def bp(x, lo, hi): b, a = butter(2, [lo / (SR / 2), hi / (SR / 2)], 'band'); return lfilter(b, a, x)
def lp(x, f): b, a = butter(2, f / (SR / 2), 'low'); return lfilter(b, a, x)
def hp(x, f): b, a = butter(2, f / (SR / 2), 'high'); return lfilter(b, a, x)
def noise(d): return rng.standard_normal(int(d * SR))
def phase(f): return 2 * np.pi * np.cumsum(f) / SR
def env(n, a, d):  # attack then exponential decay (seconds)
    t = np.arange(n) / SR; return np.minimum(t / max(a, 1e-4), 1) * np.exp(-np.maximum(t - a, 0) / d)
def fade(x, ms=8):
    k = int(ms * SR / 1000); x = x.copy(); x[-k:] *= np.linspace(1, 0, k); return x
def mix(*parts):
    n = max(len(p) + int(o * SR) for o, p in parts); out = np.zeros(n)
    for o, p in parts: a = int(o * SR); out[a:a + len(p)] += p
    return out
def sweep_lp(x, f0, f1):  # low-pass whose cutoff glides, done in 40 blocks
    out = np.zeros_like(x); n = len(x); blocks = 40; zi = None
    for k in range(blocks):
        a, b = k * n // blocks, (k + 1) * n // blocks; fc = f0 * (f1 / f0) ** (k / blocks)
        bb, aa = butter(2, min(fc, SR / 2.2) / (SR / 2), 'low')
        if zi is None: zi = np.zeros(max(len(aa), len(bb)) - 1)
        out[a:b], zi = lfilter(bb, aa, x[a:b], zi=zi)
    return out
def swish(d, f0, f1, width=0.35, n=36, shape=None):
    """airy whoosh: a cloud of sines whose centre glides f0 -> f1"""
    t = t_(d); c = f0 * (f1 / f0) ** (t / d) if shape is None else shape(t)
    out = np.zeros(len(t))
    for _ in range(n):
        r = 1 + (rng.random() - .5) * 2 * width
        out += np.sin(phase(c * r) + rng.random() * 6.28) * (0.5 + rng.random())
    return out / n
def echo(x, delays=((0.11, .35), (0.23, .18))):
    return mix((0, x), *[(d, x * g) for d, g in delays])

# ---------------- the sounds ----------------
def bomb():
    d = 1.2; t = t_(d)
    boom = np.sin(phase(38 + 110 * np.exp(-t / .07))) * env(len(t), .002, .35)
    rumble = sweep_lp(noise(d), 1800, 120) * env(len(t), .003, .3) * 1.4
    crack = hp(noise(.08), 1500) * env(int(.08 * SR), .0005, .015)
    crackle = np.zeros(len(t))
    for _ in range(40):
        p = int(rng.uniform(.05, .7) * SR); k = int(.006 * SR)
        crackle[p:p + k] += hp(noise(.006), 2500) * np.exp(-np.arange(k) / (k / 4)) * rng.uniform(.2, .6) * np.exp(-p / SR / .25)
    return mix((0, boom * 1.2), (0, rumble), (0, crack * .9), (0, crackle))

def bigboom():
    t = t_(1.8); b = bomb()
    sub = np.sin(phase(30 + 60 * np.exp(-t / .2))) * env(len(t), .01, .6)
    sparkle = swish(1.0, 6000, 2500, .5) * env(int(1.0 * SR), .01, .25) * .5
    return mix((0, b), (.06, bomb() * .7), (0, sub), (.05, sparkle))

def web():   # thwip! a silk line shoots out, then a sticky twang
    d = .18; t = t_(d)
    thwip = swish(d, 700, 5200, .25) * env(len(t), .01, .05) * 2.2
    z = .45; tz = t_(z)
    twang = np.sin(phase(180 * (1 + .06 * np.sin(2 * np.pi * 23 * tz) * np.exp(-tz / .15)))) * env(len(tz), .002, .12)
    twang += .4 * np.sin(2 * phase(180 * np.ones(len(tz)))) * env(len(tz), .002, .06)
    stick = bp(noise(.09), 300, 1500) * env(int(.09 * SR), .002, .02)
    return mix((0, thwip), (.15, twang * .8), (.15, stick * .9))

def bite():  # chomp chomp + bat screech
    def chomp():
        c = bp(noise(.05), 1800, 6000) * env(int(.05 * SR), .0005, .008)
        th = np.sin(phase(np.full(int(.06 * SR), 140.))) * env(int(.06 * SR), .001, .02)
        return mix((0, c), (0, th * .8))
    d = .38; t = t_(d)
    f = 3400 + 900 * np.sin(2 * np.pi * 34 * t) + 1500 * np.exp(-t / .1)
    screech = (np.sin(phase(f)) + .3 * np.sin(phase(f * 1.5))) * env(len(t), .01, .12)
    return mix((0, chomp()), (.09, chomp()), (.2, screech * .45))

def ghost():  # wooOOOooo
    d = 1.3; t = t_(d)
    f = 330 + 260 * np.sin(np.pi * t / d) ** 2 + 18 * np.sin(2 * np.pi * 5.5 * t)
    a = np.sin(np.pi * t / d) ** 1.5
    v = (np.sin(phase(f)) + .35 * np.sin(phase(2 * f)) + .12 * np.sin(phase(3 * f))) * a
    air = swish(d, 900, 1400, .5) * a * .5
    return echo(mix((0, v * .7), (0, air)), ((.16, .4), (.33, .2)))

def heal():   # magic shimmer rising
    notes = [72, 76, 79, 84, 88]; parts = []
    for k, m in enumerate(notes):
        f = 440 * 2 ** ((m - 69) / 12); d = .7; t = t_(d)
        bell = sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t / dd) for a, r, dd in ((1, 1, .4), (.4, 2.76, .15), (.2, 5.4, .07)))
        parts.append((k * .07, bell * env(len(t), .002, 1) * .35))
    sparkle = swish(.9, 4000, 9000, .4) * env(int(.9 * SR), .2, .25) * .35
    return mix(*parts, (0, sparkle))

def groan():  # zombie "uuurrgh"
    d = 1.0; t = t_(d)
    f0 = 95 + 25 * np.sin(np.pi * t / d) + 6 * rng.standard_normal(len(t)).cumsum() / np.sqrt(SR) * 20
    f0 = lp(f0, 30)
    saw = sum(np.sin(k * phase(f0)) / k for k in range(1, 40))
    a = np.sin(np.pi * t / d) ** .7 * (1 + .25 * np.sin(2 * np.pi * 11 * t))
    v = bp(saw, 250, 900) * .8 + bp(saw, 1000, 1500) * .35
    gurgle = lp(noise(d), 400) * (np.sin(2 * np.pi * 7 * t) > .3) * .5
    return (v + gurgle) * a

def hiss():   # cat: mrrow + hiss + claw swipe
    d = .45; t = t_(d)
    f = 520 + 330 * np.sin(np.pi * t / d * 1.2) ** 2
    mrow = sum(np.sin(k * phase(f)) / k ** 1.3 for k in range(1, 12))
    mrow = (bp(mrow, 600, 1800) + .4 * bp(mrow, 2200, 3200)) * np.sin(np.pi * t / d) ** .8
    hs = hp(noise(.5), 3500) * env(int(.5 * SR), .03, .18)
    claw = swish(.16, 6000, 1500, .3) * env(int(.16 * SR), .005, .05) * 1.4
    return mix((0, mrow * .9), (.35, hs * .7), (.55, claw))

def stone():  # tombstone thud + gravel
    d = .8; t = t_(d)
    thud = np.sin(phase(55 + 70 * np.exp(-t / .03))) * env(len(t), .001, .16)
    grind = lp(noise(d), 900) * env(len(t), .01, .2) * .9
    gravel = np.zeros(len(t))
    for _ in range(70):
        p = int(rng.uniform(0, .45) * SR); k = int(.004 * SR)
        gravel[p:p + k] += bp(noise(.004), 800, 4000) * rng.uniform(.1, .5) * np.exp(-p / SR / .2)
    return thud * 1.3 + grind + gravel

def squelch():  # wet blob
    d = .3; t = t_(d)
    blob = np.sin(phase(230 * np.exp(-t / .08) + 70)) * env(len(t), .003, .07)
    wet = bp(noise(d), 300, 1400) * env(len(t), .005, .05) * (1 + np.sin(2 * np.pi * 40 * t)) * .5
    pops = [(rng.uniform(.03, .2), np.sin(phase(np.linspace(350, 1100, int(.03 * SR)))) * np.hanning(int(.03 * SR)) * .4) for _ in range(3)]
    return mix((0, blob), (0, wet), *pops)

def spit():   # slime king: "ptoo" + splat
    pt = mix((0, bp(noise(.04), 1500, 5000) * env(int(.04 * SR), .001, .01)), (.01, np.sin(phase(np.linspace(500, 180, int(.08 * SR)))) * env(int(.08 * SR), .002, .03)))
    fly = swish(.25, 1200, 400, .3) * env(int(.25 * SR), .02, .1) * .8
    return mix((0, pt), (.05, fly), (.28, squelch() * 1.2))

def key():   # jingle + unlock click
    parts = []
    for k in range(3):
        f = rng.uniform(2300, 3400); d = .35; t = t_(d)
        ring = sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t / dd) for a, r, dd in ((1, 1, .12), (.6, 2.41, .06), (.3, 3.9, .03)))
        parts.append((k * .06, ring * .4))
    click = mix((0, hp(noise(.01), 2000) * env(int(.01 * SR), .0005, .002)), (.05, bp(noise(.02), 500, 3000) * env(int(.02 * SR), .0005, .004) * 1.3))
    up = [(.28 + k * .07, np.sin(2 * np.pi * f * t_(.25)) * np.exp(-t_(.25) / .1) * .35) for k, f in enumerate((1568, 2093))]
    return mix(*parts, (.22, click), *up)

def hammer():  # whoosh then crack
    wh = swish(.18, 400, 1600, .3) * env(int(.18 * SR), .1, .05) * .8
    thud = np.sin(phase(70 + 90 * np.exp(-t_(.35) / .02))) * env(int(.35 * SR), .001, .08)
    crack = bp(noise(.12), 1200, 7000) * env(int(.12 * SR), .0005, .025)
    tink = [(rng.uniform(.0, .12), np.sin(2 * np.pi * rng.uniform(3500, 6000) * t_(.15)) * np.exp(-t_(.15) / .03) * .25) for _ in range(5)]
    return mix((0, wh), (.17, thud * 1.2), (.17, crack), *[(.18 + o, x) for o, x in tink])

def shuffle():  # swirling whoosh
    d = .95; t = t_(d)
    sh = lambda tt: 700 + 1600 * np.sin(np.pi * tt / d) ** 2 + 300 * np.sin(2 * np.pi * 6 * tt)
    return swish(d, 0, 0, .4, shape=sh) * np.sin(np.pi * t / d) ** 1.2 * 1.6

def star():   # bright ding
    d = 1.0; t = t_(d); f = 1318.5
    return sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t / dd) for a, r, dd in ((1, 1, .5), (.5, 2, .25), (.3, 3, .12), (.15, 4.2, .06))) * env(len(t), .001, 2) * .6

def powerup():  # quick rising arpeggio
    parts = []
    for k, m in enumerate((60, 64, 67, 72, 76, 79, 84)):
        f = 440 * 2 ** ((m - 69) / 12); d = .12; t = t_(d)
        sq = np.sign(np.sin(2 * np.pi * f * t)) * .25 + np.sin(2 * np.pi * f * t) * .5
        parts.append((k * .045, lp(sq, 5000) * env(len(t), .002, .05)))
    return mix(*parts, (.32, star() * .6))

def lose():   # wah wah wah wahhhh
    parts = []; notes = (55, 54, 53, 52); o = 0
    for k, m in enumerate(notes):
        d = .32 if k < 3 else 1.1; t = t_(d); f = 440 * 2 ** ((m - 69) / 12)
        if k == 3: f = f * (1 + .02 * np.sin(2 * np.pi * 5.5 * t) * np.minimum(t / .3, 1))
        saw = sum(np.sin(j * phase(np.full(len(t), 1.0) * f)) / j for j in range(1, 30))
        a = np.minimum(t / .03, 1) * (np.exp(-np.maximum(t - d + .12, 0) / .05))
        wah = sweep_lp(saw * a, 400, 2200) if k < 3 else sweep_lp(saw * a, 2200, 300)
        parts.append((o, wah * .5)); o += d - .02
    return mix(*parts)

def roar():   # boss growl
    d = 1.1; t = t_(d)
    f0 = 75 + 40 * np.sin(np.pi * t / d) ** 2
    saw = sum(np.sin(k * phase(f0) + k) / k for k in range(1, 50))
    grit = lp(noise(d), 1800) * .6
    a = np.sin(np.pi * np.minimum(t / d, 1)) ** .5 * (1 + .45 * np.sin(2 * np.pi * 28 * t))
    v = (bp(saw, 150, 1200) + .5 * bp(saw, 1400, 2600) + grit) * a
    return np.tanh(v * 2.2) * .8

SOUNDS = dict(bomb=bomb, bigboom=bigboom, web=web, bite=bite, ghost=ghost, heal=heal, groan=groan, hiss=hiss,
              stone=stone, squelch=squelch, spit=spit, key=key, hammer=hammer, shuffle=shuffle, star=star,
              powerup=powerup, lose=lose, roar=roar)

if __name__ == '__main__':
    import sys
    for name, fn in SOUNDS.items():
        x = fade(np.asarray(fn(), float)); x -= x.mean()
        x = np.tanh(x / np.abs(x).max() * 1.2) ; x = x / np.abs(x).max() * 0.9
        r = np.sqrt((x ** 2).mean()); x *= min(1, 10 ** (-14 / 20) / r)   # no sound louder than the rest
        pcm = (x * 32767).astype('<i2').tobytes()
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-',
                        '-codec:a', 'libmp3lame', '-b:a', '128k', f'sfx/{name}.mp3'], input=pcm, check=True)
        print(f'{name:8s} {len(x) / SR:.2f}s  rms dB {20 * np.log10(np.sqrt((x ** 2).mean())):.1f}')
