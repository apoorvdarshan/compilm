p = open('score.py').read()


def sub(a, b):
    global p
    assert p.count(a) == 1, (p.count(a), a[:90])
    p = p.replace(a, b)


# levels: her voice up, rumble out
sub('''def play(y, at, gain=0., room="wood", send=-25., p=0., stem="hum"):
    x = pan(y, p); add(stem, x, at, gain)''', '''def play(y, at, gain=0., room="wood", send=-25., p=0., stem="hum"):
    gain += 4.5; x = pan(y, p); add(stem, x, at, gain)''')
sub('''    if worst > 1.6: print''', '''    y = signal.sosfiltfilt(signal.butter(2, 75 if octave < 0 else 120, "highpass", fs=SR, output="sos"), y)
    if worst > 1.6: print''')
# short holes stay empty: no pre-roll in front of a note that comes 2 or 3 frames after a fold
sub('''def piece(at, k, j, until, cut=True, gain=0., release=.12, attack=None, **k2):''', '''def piece(at, k, j, until, cut=True, gain=0., release=.12, attack=None, tight=False, **k2):''')
sub('''    x *= edge(n, 0 if quiet else pre - int(at_ * .5 * SR), n, at_, .006 if cut else release)''', '''    x *= edge(n, 0 if quiet and not tight else pre - int(at_ * .5 * SR), n, at_, .006 if cut else release)''')
sub('''    return y * edge(n, 0 if quiet else int((pre - attack / 2) * SR), n, .01 if quiet else attack, .006 if cut else .12), at * F - int(pre * SR)''',
    '''    return y * edge(n, 0 if quiet and attack > .03 else int((pre - attack / 2) * SR), n, .01 if quiet and attack > .03 else attack, .006 if cut else .12), at * F - int(pre * SR)''')
sub('''piece(b, k, j, e, attack=.03, room="slot", send=-28.)''', '''piece(b, k, j, e, attack=.03, tight=True, room="slot", send=-28.)''')
sub('''piece(0, 0, FS, 143.5, False)  ''', '''piece(1.2, 0, FS, 144, False)  ''')
# far away: quieter and duller, still a person
sub('''"highpass", 260), "lowpass", 2100) * db(-13 + 4 * t); x = pan(x, -.6 + .4 * t)''', '''"highpass", 150), "lowpass", 2400) * db(-9 + 3 * t); x = pan(x, -.6 + .4 * t)''')
sub('''(far[:n] * .75 + wet(far, "sky")[:n] * db(-3))''', '''(far[:n] + wet(far, "sky")[:n] * db(-11))''')
sub('''crowd8 = [(-12, .84, 0.), (0, .93, -.7), (0, 1.08, .7), (-12, .9, -.4), (-12, .8, .4), (12, 1.16, .15), (0, 1.02, -.2)]''',
    '''crowd8 = [(-12, .86, 0.), (0, .91, -.6), (0, 1.07, .6), (0, .98, .35), (0, 1.13, -.35), (-12, .8, .2), (12, 1.18, 0.)]''')
# the crowd: whole natural phrases, nobody stretched
a = p.index('def woman('); b = p.index('MEN = take(')
p = p[:a] + '''def woman(k, throat, octave, det, r):
    """One of the six times she hummed it, whole and in its own timing, in another throat: another woman, or a child."""
    js = [FS, A, CS, B, LONG, FS2, A2]; wob = np.cumsum(r.normal(0, 1, 60)); wob = (wob - np.linspace(wob[0], wob[-1], 60)) * .012
    return bent(s15, k, js, shut, [det + r.normal(0, .05) for _ in js], bend=lambda t: np.interp(t, np.linspace(0, 4.2, 60), wob), throat=throat, octave=octave)
''' + p[b:]
sub('''starts = [s15 + frames(1, FS, j) for j in range(5)] + [shut]''', '''starts = [s15 + frames(1, FS, j) for j in range(6)]''')
sub('''y, a = bent(s15, 1, [FS, A, CS, B, LONG], shut, [0] * 5, [(starts[i + 1] - starts[i]) / FPS for i in range(5)]); play(close(y), a, -1, "wood", -26)
plan += [dict(frame=round(starts[i], 2), until=round(starts[i + 1], 2), midi=round(N[8 + i][2] + TRANS, 2), cut=i == 4) for i in range(5)]
''', '''piece(s15, 1, FS, shut, gain=-1)
''')
sub('''n = int((shut - s15) * F) + 2400; out = np.zeros(n)''', '''n = int((shut - s15) * F) + 2400; out = np.zeros(n + SR)''')
sub('''out[b:b + len(y)] += y[:n - b]
    return out * edge''', '''out[b:b + len(y)] += y
    return out[:n] * edge''')
sub('''seat(paper(close(y, 5), .5), a + 2400 - 2400, -.3, -2., 6000, s15 - 9, r)''', '''seat(paper(close(y, 5), .5), a, -.3, 1., 6000, s15 - 9, r, "men")''')
sub('''def seat(x, a, p, gain, dull, come, r):''', '''def seat(x, a, p, gain, dull, come, r, who):''')
sub('''add("choir", s[:n], a, gain); add("choir", w, a, gain - 12)''', '''add(who, s[:n], a, gain); add(who, w, a, gain - 12)''')
sub('''r.normal(0, .1), r); g = -11.''', '''r.normal(0, .1), r); g, who = -8., "men"''')
sub('''r.normal(0, .11), r); g = -10.5''', '''r.normal(0, .11), r); g, who = -6.5, "women"''')
sub('''r.uniform(2000, 5000), come, r)''', '''r.uniform(2000, 5000), come, r, who)''')
sub('''add("choir", c, shut * F - n, 0)''', '''add("rows", c, shut * F - n, 0)''')
sub('''("hum", "halves", "under", "choir")}''', '''("hum", "halves", "under", "men", "women", "rows")}''')
sub('''* db({"hum": 0., "halves": 0., "under": 0., "choir": 0.}[k])''', '''* db({"rows": 0.}.get(k, 0.))''')
open('score.py', 'w').write(p)
