p = open('score.py').read()


def sub(a, b):
    global p
    assert p.count(a) == 1, (p.count(a), a[:90])
    p = p.replace(a, b)


# ---- frames: follow the take of each shot that the film uses, like sound/mix.py ----
sub('''import argparse, json, tomllib
''', '''import argparse, json, re, tomllib
''')
sub('''ap.add_argument("--name", default="pick_score_c")
''', '''ap.add_argument("--name", default="pick_score_c")
ap.add_argument("--take", action="append", default=[], metavar="sNN=x", help="fit another take of a shot (default: the one in the film)")
''')
a = p.index('if Path(arg.events).exists():'); b = p.index('rng = np.random.default_rng(76)')
p = p[:a] + '''ROOT = HERE.parents[1]; TAKES = {}
for f in sorted(ROOT.glob("shots/s*/*/pick.json"), reverse=True):   # the rule of tools/cut.py: src/picks.json, else the first with a pick
    if f.with_name("pick.mp4").exists() and len(f.parent.name) == 1: TAKES[f.parts[-3]] = f.parts[-2]
chosen = ROOT / "src" / "picks.json"
for k, v in (json.loads(chosen.read_text() or "{}") if chosen.exists() else {}).items():
    v = v[0] if isinstance(v, list) and v else v; v = v.get("take") if isinstance(v, dict) else v
    if isinstance(v, str) and re.fullmatch(r"s\\d\\d", k): TAKES[k] = v
TAKES |= dict(t.split("=") for t in arg.take)
if Path(arg.events).exists():
    sheet = tomllib.loads(Path(arg.events).read_text()); E |= sheet["shots"]; raw = dict(sheet["events"])
    for k, v in TAKES.items(): raw |= sheet.get("take", {}).get(k + v, {})
    def frame(v):
        """A film frame, or None for something that does not happen in the take the film uses."""
        if v is False or v is None: return None
        if isinstance(v, (int, float)): return v
        m = re.fullmatch(r"\\s*(\\w+)\\s*([+-]\\s*[\\d.]+)?\\s*", v); base = frame(raw[m[1]]) if m[1] in raw else E.get(m[1])
        return None if base is None else base + float((m[2] or "0").replace(" ", ""))
    E |= {k: frame(v) for k, v in raw.items()}

''' + p[b:]

# ---- s09: as many folds as the take has; whoever is left at the end keeps the last note until the edit or the line cuts it ----
a = p.index('people = [E[f"person{i}"]'); b = p.index('# ---- 5. he is folded wrong')
p = p[:a] + '''people = [E[f"person{i}"] for i in range(1, 7) if E.get(f"person{i}") is not None]
if len(people) < 6: people.append(E.get("last_line") or E["s10"] - 2)
six = ((4, FS), (4, A), (1, CS), (1, B), (2, A3), (4, A3))
for b, e, (k, j) in zip([E["s09"]] + [p + (3 if q - p > 7 else 2) for p, q in zip(people, people[1:])], people, six):
    if e - b >= 2.5: piece(b, k, j, e, attack=.03, tight=True, room="slot", send=-28.)

''' + p[b:]

# ---- s12: the slide belongs to the slip, not to the tear ----
sub('''[(tear - h0) / FPS, (r1 - 10 - h0) / FPS]''' if '[(tear - h0) / FPS, (r1 - 10 - h0) / FPS]' in p else '''[0, (tear - h0) / FPS, (r1 - 10 - h0) / FPS]''', '''[0, 6 / FPS, (r1 - 10 - h0) / FPS]''')
p = p.replace('d = (r1 - tear - 4) / FPS', 'sw = slip + 16; d = (r1 - sw) / FPS').replace('(tear + 4) * F - int(.05 * SR), -1, "hall"', 'sw * F - int(.05 * SR), -1, "hall"')

# ---- a real crowd ----
sub('''# ---- 8. the room:''', '''VILLAGE = load(HERE / "raw" / "village_1.mp3", False); VILLAGE /= np.sqrt((VILLAGE ** 2).mean())
def village(at, seconds, semis):
    """A real crowd humming (it holds C major, and F major just before), as loud as rms 1, moved by `semis` with its own speed."""
    q = 2 ** (semis / 12); x = VILLAGE[int(at * SR):int((at + seconds * q) * SR) + 40]
    x = signal.resample_poly(x, 20000, int(round(20000 * q))); x = filt(x, "highpass", 90); return x + (db(5) - 1) * filt(x, "highpass", 420)

# ---- 8. the room:''')
sub('''crowd8 = [("man", 1., 0.), (0, .92, -.6), (0, 1.07, .6), ("man", .93, .3), (0, 1.12, -.35), ("man", 1.06, -.25), (0, .98, .2), (0, 1.2, -.1)]''',
    '''crowd8 = [(0, .92, -.6), (0, 1.07, .6), ("man", 1., .1), (0, 1.12, -.35)]
def chord(midi):
    """Where in the village take this note is the root, third or fifth of what they hold, moved as little as possible: (seconds, semitones)."""
    c = [((midi - pc + 6) % 12 - 6, i, t) for t, pcs in ((15.05, (48, 52, 55)), (13.55, (53, 57, 60))) for i, pc in enumerate(pcs)]
    s, _, t = min(c, key=lambda v: abs(v[0]) + .3 * v[1]); return t, s''')
sub('''    x = x[:len(y)] * edge(len(y), -SR, len(y), .01, .006)[:, None]
    mid = slice''', '''    x = x[:len(y)] * edge(len(y), -SR, len(y), .01, .006)[:, None]
    if k < 5:                                                    # a whole town in the first folds: every fold, another chord, fewer people
        t, s = chord(n_(ph, j)[2] + TRANS); v = village(t, (e - b) / FPS + .08, s); m = int(.03 * SR); v = v[:len(y) - m]
        v = np.vstack([np.zeros((m, 2)), v]) * edge(len(y), m, len(y), .025, .006)[:, None]; x = x + v * (.11, .10, .08, .055, .03)[k] * db(3)
    mid = slice''')
a = p.index('COUNT = 40'); b = p.index('# ---- 11. one breath in')
p = p[:a] + '''COUNT = 12
for i in range(1, COUNT):                                        # then a few we can tell apart, each from one pigeonhole
    r = np.random.default_rng(1000 + i); come = w0 + (w1 - w0) * .7 * i / COUNT + r.uniform(-1.5, 1.5) - 3; p = (-1) ** i * r.uniform(.3, 1.)
    if i % 4 == 2: y, a = man(r.uniform(.92, 1.08), r.normal(0, .08), r); g, who = -9., "men"
    else:
        th = (r.uniform(.88, .97), r.uniform(1.05, 1.14), r.uniform(1.18, 1.3))[i % 3]; y, a = woman(i % 6, th, 0, r.normal(0, .08), r); g, who = -8., "women"
    late = int(abs(r.normal(0, .03)) * SR); y = np.concatenate([np.zeros(late), y])[:len(y)]
    seat(paper(close(y, r.uniform(-2, 2) if who == "men" else r.uniform(7, 13)), arg.paper), a, p, g - r.uniform(0, 4), r.uniform(2400, 5000), come, r, who)
# then all of them: the village moves to its long chord exactly when she reaches the home note, which is the fifth of it
semis = HOME - 55 if HOME > 55 else 0.; q = 2 ** (semis / 12); lead_in = (starts[4] - w0) / FPS * q
x = village(15. - lead_in, (shut - w0) / FPS, semis); n = int((shut - w0) * F); x = x[:n]
t = w0 + np.arange(len(x)) / F
swell = np.interp(t, [w0, starts[3], starts[4], w1 + 8, E["s16"], shut], [-42, -26, -21, -14.5, -12, -11])
add("rows", x * db(swell)[:, None] * edge(len(x), 0, len(x), .2, .008)[:, None], w0 * F, 0)

''' + p[b:]
sub('''home_midi=HOME, notes=plan)''', '''home_midi=HOME, takes=TAKES, notes=plan)''')
open('score.py', 'w').write(p)
