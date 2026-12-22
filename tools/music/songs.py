import numpy as np, sys, subprocess
from synth import *

def mel(s, inst, start_bar, bars_notes, **kw):
    for i, notes in enumerate(bars_notes):
        for p, d, m in notes: s.note(inst, (start_bar + i) * 4 + p, d, m, **kw)

# ===================== 1. GRAVEYARD SHUFFLE (C minor, 112, swing) =====================
def graveyard():
    A_CH = ['Cm', 'Ab', 'Fm', 'G7'] * 2
    B_CH = ['Fm', 'Cm', 'Ab', 'G7', 'Eb', 'Bb', 'Cm', 'G7']
    A = [[(0,1,'G4'),(1,.5,'C5'),(1.5,.5,'Eb5'),(2,1,'G5'),(3,.5,'F5'),(3.5,.5,'Eb5')],
         [(0,1.5,'Eb5'),(1.5,.5,'C5'),(2,1,'Ab4'),(3,1,'C5')],
         [(0,.5,'F5'),(.5,.5,'Ab5'),(1,1,'G5'),(2,.5,'F5'),(2.5,.5,'Eb5'),(3,1,'D5')],
         [(0,1,'D5'),(1,.5,'B4'),(1.5,.5,'D5'),(2,2,'F5')],
         [(0,1,'G4'),(1,.5,'C5'),(1.5,.5,'Eb5'),(2,1,'G5'),(3,.5,'F5'),(3.5,.5,'Eb5')],
         [(0,1,'Eb5'),(1,1,'C5'),(2,.5,'Eb5'),(2.5,.5,'F5'),(3,1,'Ab5')],
         [(0,1,'G5'),(1,.5,'F5'),(1.5,.5,'Eb5'),(2,1,'C5'),(3,1,'F5')],
         [(0,1,'D5'),(1,1,'B4'),(2,2,'C5')]]
    B = [[(0,1.5,'C6'),(1.5,.5,'Ab5'),(2,1,'F5'),(3,1,'Ab5')],
         [(0,2,'G5'),(2,.5,'Eb5'),(2.5,.5,'F5'),(3,1,'G5')],
         [(0,1,'Ab5'),(1,1,'G5'),(2,1,'F5'),(3,1,'Eb5')],
         [(0,2,'D5'),(2,1,'B4'),(3,1,'D5')],
         [(0,1,'G5'),(1,.5,'Bb5'),(1.5,.5,'G5'),(2,1,'Eb5'),(3,1,'G5')],
         [(0,2,'F5'),(2,1,'D5'),(3,1,'Bb4')],
         [(0,1,'C5'),(1,1,'Eb5'),(2,1,'G5'),(3,1,'C6')],
         [(0,1,'B5'),(1,1,'G5'),(2,1,'F5'),(3,1,'D5')]]
    form = [('intro', A_CH[:4]), ('A', A_CH), ('A2', A_CH), ('B', B_CH), ('break', A_CH[:4]), ('A3', A_CH)]
    bars = sum(len(c) for _, c in form); s = Song(112, bars, swing=0.17)
    bar = 0
    for sec, chs in form:
        full = sec in ('A2', 'B', 'A3')
        for i, ch in enumerate(chs):
            b0 = (bar + i) * 4; r = root(ch)
            # walking bass: root, fifth, octave, approach to next root
            nxt = root(chs[(i + 1) % len(chs)]) if i + 1 < len(chs) else root(form[(form.index((sec, chs)) + 1) % len(form)][1][0])
            approach = nxt + (1 if nxt < r + 7 else -1)
            for k, m in enumerate([r, r + 7, r + 12, approach] if sec != 'break' else [r, None, r + 7, None]):
                if m is not None: s.note('upright', b0 + k, .9, m, v=.85, pan=-.05, rev=.08)
            # drums: brush shuffle, kick on 1 and 3
            if sec != 'break':
                for k in range(4):
                    s.drum('kick', b0 + k, .8 if k % 2 == 0 else .35, rev=.05)
                    s.drum('brush', b0 + k + .5, .55, pan=.3)
                    if k % 2: s.drum('snare' if full else 'brush', b0 + k, .55 if full else .9, pan=.1)
                s.drum('hat', b0 + 1.5, .5, pan=.4); s.drum('hat', b0 + 3.5, .5, pan=.4)
            # comping: organ offbeat stabs on full sections, glock chords in intro
            vo = chord(ch, 58)
            if sec == 'intro':
                for m in vo: s.note('glock', b0, 2, m + 12, v=.45, pan=.35, rev=.45)
            if full:
                for p in (1.5, 3.5):
                    for m in vo: s.note('organ', b0 + p, .4, m, v=.6, pan=-.35, rev=.25)
            if sec == 'break':
                for m in vo: s.note('pad', b0, 4, m, v=.7, pan=0, rev=.5)
        if sec in ('A', 'A2', 'A3'):
            mel(s, 'harp', bar, A, v=1, pan=.25, rev=.22)
            if sec in ('A2', 'A3'):
                for i, notes in enumerate(A):
                    for p, d, m in notes: s.note('glock', (bar + i) * 4 + p, d, midi(m) + 12, v=.35, pan=.4, rev=.4)
        if sec == 'B':
            mel(s, 'harp', bar, B, v=1, pan=.15, rev=.25)
            for i, ch in enumerate(chs):
                for m in chord(ch, 55): s.note('pad', (bar + i) * 4, 4, m, v=.5, rev=.5)
        if sec == 'break':
            st = s.sec(bar * 4); s.put(wind(s.sec((bar + 4) * 4) - st, .5), st, rev=.4)
            th = [(bar*4+0, 2, 'G5'), (bar*4+2, 2, 'Eb6'), (bar*4+4, 3, 'D6'), (bar*4+8, 2, 'C6'), (bar*4+10, 2, 'Ab5'), (bar*4+12, 4, 'B5')]
            s.put(theremin([(s.sec(b) - st, s.sec(b + d) - s.sec(b), midi(m)) for b, d, m in th], s.sec((bar + 4) * 4) - st + .3), st, pan=.2, rev=.45)
        bar += len(chs)
    # crash at section starts
    b = 0
    for sec, chs in form:
        if sec in ('A2', 'B', 'A3'): s.drum('crash', b * 4, .5, pan=-.3, rev=.3)
        b += len(chs)
    return s

# ===================== 2. THEREMIN TWIST (D minor, 128, surf) =====================
def theremin_twist():
    A_CH = ['Dm', 'Dm', 'Bb', 'A7', 'Dm', 'Gm', 'A7', 'Dm']
    B_CH = ['Bb', 'C', 'Dm', 'Dm', 'Bb', 'C', 'A7', 'A7']
    TH = [[(0,2,'A5'),(2,2,'D6')], [(0,1,'C6'),(1,1,'A5'),(2,2,'F5')], [(0,3,'F5'),(3,1,'D5')], [(0,2,'E5'),(2,1,'C#5'),(3,1,'E5')],
          [(0,2,'A5'),(2,1,'F5'),(3,1,'A5')], [(0,2,'Bb5'),(2,1,'A5'),(3,1,'G5')], [(0,1.5,'A5'),(1.5,.5,'G5'),(2,2,'E5')], [(0,4,'D5')]]
    form = [('intro', A_CH[:4]), ('A', A_CH), ('A2', A_CH), ('B', B_CH), ('A3', A_CH)]
    bars = sum(len(c) for _, c in form); s = Song(128, bars)
    bar = 0
    for sec, chs in form:
        for i, ch in enumerate(chs):
            b0 = (bar + i) * 4; r = root(ch)
            # surf bass: driving eighths root-root-fifth-octave pattern
            pat = [r, r, r + 7, r + 12, r + 10, r + 7, r + 3 if 'm' in ch else r + 4, r]
            for k, m in enumerate(pat): s.note('upright', b0 + k * .5, .45, m, v=.85 if k % 2 == 0 else .6, rev=.06)
            # drums: surf beat
            if sec != 'intro' or i >= 2:
                for k in range(8):
                    s.drum('hat', b0 + k * .5, .5 if k % 2 else .35, pan=.35)
                s.drum('kick', b0, 1, rev=.05); s.drum('kick', b0 + 2.5, .8, rev=.05)
                s.drum('snare', b0 + 1, .8, pan=.1); s.drum('snare', b0 + 3, .8, pan=.1)
            if (bar + i) % 8 == 7:
                for k, t in enumerate(['tom', 'tom', 'ltom', 'ltom']): s.drum(t, b0 + 2 + k * .5, .8, pan=-.3 + k * .2)
            # organ skank on the "and"s
            if sec in ('A2', 'B', 'A3'):
                for p in (.5, 1.5, 2.5, 3.5):
                    for m in chord(ch, 57): s.note('organ', b0 + p, .3, m, v=.55, pan=-.4, rev=.2)
            # B section: tremolo-picked surf riff (16ths over chord tones)
            if sec == 'B':
                tones = chord(ch, 62); seq = tones + [tones[0] + 12] + tones[::-1][1:] + [tones[0] + 12, tones[1] + 12]
                for k in range(16): s.note('surf', b0 + k * .25, .24, seq[k % len(seq)], v=.75, pan=.3, rev=.35)
        if sec in ('A', 'A2', 'A3'):
            st = s.sec(bar * 4); end = s.sec((bar + 8) * 4)
            th = [(s.sec((bar + i) * 4 + p) - st, s.sec((bar + i) * 4 + p + d) - s.sec((bar + i) * 4 + p), midi(m) + (12 if sec == 'A3' and i >= 4 else 0))
                  for i, notes in enumerate(TH) for p, d, m in notes]
            s.put(theremin(th, end - st + .3, vel=1.1), st, pan=.15, rev=.4)
            if sec == 'A3': mel(s, 'glock', bar, [[(p, d, midi(m) + 12) for p, d, m in b] for b in TH], v=.3, pan=-.3, rev=.45)
        if sec == 'intro':
            for i, ch in enumerate(chs):
                for m in chord(ch, 62): s.note('surf', (bar + i) * 4, 1.5, m, v=.7, pan=.3, rev=.5)
        bar += len(chs)
    b = 0
    for sec, chs in form:
        if sec != 'intro': s.drum('crash', b * 4, .55, pan=-.3, rev=.3)
        b += len(chs)
    return s

# ===================== 3. BOSS BATTLE (E minor, 144, driving) =====================
def boss_battle():
    A_CH = ['Em', 'C', 'Am', 'B7', 'Em', 'C', 'D', 'B7']
    B_CH = ['Am', 'Em', 'C', 'B7'] * 2
    A = [[(0,1.5,'E5'),(1.5,1.5,'G5'),(3,1,'B5')], [(0,1.5,'C6'),(1.5,1.5,'B5'),(3,1,'G5')],
         [(0,1.5,'A5'),(1.5,1.5,'E5'),(3,1,'C6')], [(0,1.5,'B5'),(1.5,1.5,'A5'),(3,1,'F#5')],
         [(0,1.5,'G5'),(1.5,1.5,'B5'),(3,1,'E6')], [(0,1.5,'E6'),(1.5,1.5,'D6'),(3,1,'C6')],
         [(0,1.5,'D6'),(1.5,1.5,'A5'),(3,1,'F#5')], [(0,2,'D#5'),(2,1,'F#5'),(3,1,'B5')]]
    BELL = [[(0,2,'C6'),(2,2,'E6')], [(0,4,'B5')], [(0,2,'G5'),(2,2,'E6')], [(0,4,'D#6')]] * 2
    form = [('intro', A_CH[:4]), ('A', A_CH), ('A2', A_CH), ('B', B_CH), ('A3', A_CH)]
    bars = sum(len(c) for _, c in form); s = Song(144, bars)
    bar = 0
    for sec, chs in form:
        for i, ch in enumerate(chs):
            b0 = (bar + i) * 4; r = root(ch) + (12 if root(ch) < 40 else 0)
            # 16th octave bass
            for k in range(16): s.note('sbass', b0 + k * .25, .22, r + (12 if k % 2 else 0), v=.8 if k % 4 == 0 else .55, rev=.04)
            half = sec == 'B'
            for k in range(4):
                if not half or k % 2 == 0: s.drum('kick', b0 + k, .85, rev=.04)
                if k % 2: s.drum('snare' if not half else 'clap', b0 + k + (1 if half else 0) * 0, .9, pan=.05, rev=.15)
            if sec != 'intro':
                for k in range(16): s.drum('hat', b0 + k * .25, .45 if k % 2 else .3, pan=.35)
            else:
                for k in range(8): s.drum('hat', b0 + k * .5, .3 + .05 * i, pan=.35)
                if i == 3:
                    for k in range(8): s.drum('snare', b0 + k * .5, .3 + k * .08, pan=.05)
            for m in chord(ch, 52): s.note('choir' if sec in ('A2', 'B', 'A3') else 'pad', b0, 4, m, v=.9, rev=.45)
        if sec in ('A', 'A2', 'A3'):
            mel(s, 'lead', bar, A, v=1, pan=.1, rev=.25)
            if sec in ('A2', 'A3'): mel(s, 'lead', bar, [[(p, d, midi(m) - 12) for p, d, m in b] for b in A], v=.6, pan=-.2, rev=.2)
        if sec == 'B':
            mel(s, 'glock', bar, BELL, v=.7, pan=.3, rev=.5)
            mel(s, 'organ', bar, [[(p, d, midi(m) - 12) for p, d, m in b] for b in BELL], v=.6, pan=-.3, rev=.3)
        if sec != 'intro': s.drum('crash', bar * 4, .6, pan=-.3, rev=.3)
        bar += len(chs)
    return s

if __name__ == '__main__':
    for name, fn in [('graveyard-shuffle', graveyard), ('theremin-twist', theremin_twist), ('boss-battle', boss_battle)]:
        if len(sys.argv) > 1 and name not in sys.argv[1:]: continue
        s = fn(); out = s.mixdown()
        pcm = (np.clip(out.T, -1, 1) * 32767).astype('<i2').tobytes()
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-',
                        '-codec:a', 'libmp3lame', '-b:a', '192k', '-metadata', f'title={name}', f'{name}.mp3'], input=pcm, check=True)
        print(name, f'{s.length:.0f}s', 'rms dB', round(20 * np.log10(np.sqrt((out ** 2).mean())), 1))
