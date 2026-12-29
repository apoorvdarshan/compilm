p = open('score.py').read()


def sub(a, b):
    global p
    assert p.count(a) == 1, (p.count(a), a[:90])
    p = p.replace(a, b)


# the men are needed earlier: real low voices in the room instead of her voice pulled down
a = p.index('MEN = take('); b = p.index('def man(')
men = p[a:b]
p = p[:a] + p[b:]
sub('''BR = take("mother_1.mp3").x''', men + '''def low_note(midi, secs, throat, r, attack=.05):
    """A man on one note (film pitch, midi) for `secs`; sample 0 is 50 ms before it."""
    near = min((44.9, 46.7, 48.7), key=lambda v: abs(v - (midi - TRANS))); src = low(near, min(.6, secs) if near > 45 else min(1.8, secs))
    y, _, _ = render(MEN, [[int(r.choice(src))]], [midi], [secs + .07], None, throat, .05); return y
BR = take("mother_1.mp3").x''')
sub('''crowd8 = [(-12, .86, 0.), (0, .91, -.6), (0, 1.07, .6), (0, .98, .35), (0, 1.13, -.35), (-12, .8, .2), (12, 1.18, 0.)]''',
    '''crowd8 = [("man", 1., 0.), (0, .92, -.6), (0, 1.07, .6), ("man", .93, .3), (0, 1.12, -.35), ("man", 1.06, -.25), (0, .98, .2), (0, 1.2, -.1)]''')
sub('''        v, _ = bent(b, (i + ph + 1) % 6, [j], e, [rng.uniform(-.1, .1)], octave=o, throat=th, attack=.02)
''', '''        if o == "man":
            v = low_note(n_(ph, j)[2] + TRANS + up - 12 * (1 + (up > 0)) + rng.uniform(-.1, .1), (e - b) / FPS, th, rng); v = np.pad(v, (0, max(0, len(y) - len(v))))[:len(y)] * edge(len(y), int(.04 * SR), len(y), .025, .006)
        else: v, _ = bent(b, (i + ph + 1) % 6, [j], e, [rng.uniform(-.1, .1)], octave=o, throat=th, attack=.02)
''')
sub('''rms = lambda v: np.sqrt((v[mid] ** 2).mean()) + 1e-9''', '''rms = lambda v: np.percentile(level(v[mid].mean(1), 30), 90) + 1e-9''')
sub('''y, a = bent(tear + 4, 5, [LONG], r1, [0], octave=-12, throat=.84); play(close(y, 6) * np.linspace(.03, 1, len(y)) ** 1.5, a, -1, "hall", -14, 0, "under")''',
    '''d = (r1 - tear - 4) / FPS
for th, pn, det in ((1., -.2, 0.), (.93, .25, .07)):
    y = low_note(HOME - 12 + det, d, th, rng); n = int((d + .05) * SR); y = y[:n] * edge(n, 0, n, .05, .006) * np.linspace(.03, 1, n) ** 1.5
    play(close(y, 4), (tear + 4) * F - int(.05 * SR), -1, "hall", -16, pn, "under")''')
sub('''db(-21) * (np.clip(np.linspace(0, 1.6, n)''', '''db(-25) * (np.clip(np.linspace(0, 1.6, n)''')
open('score.py', 'w').write(p)
