# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "scipy", "soundfile", "praat-parselmouth", "pyloudnorm"]
# ///
"""FOLDED | score_c: a lullaby hummed by whoever is folding.      cd sound/score_c && uv run score.py

She hums the way people hum over laundry. At every fold she is cut dead on the frame of the crease, one piece of the tune is
missing, and she comes back where the tune would be by now. All frames come from ../mix_a/cues.toml ([shots], [events]): when
a shot is retimed, run this again. Writes pick_score_c.wav (44.25 s, 48 kHz, 24 bit), stems/ and notes.json.

The tune:  F# A C# B | A ........ | F# A, A ....     Its home note A is slowed 4 % onto the desk bell (1691 Hz), three octaves
down. Where that note falls is the plan of the whole score: on the cut to the sky (s08), on the bell (s14: she leaves it out
and the bell sings it) and on everyone who was ever folded (s15), until the title shuts on it.
Her part is one real take, only slowed and cut. Pitch tools are used only where the film itself goes wrong: the creeping note
on the wrist, the wrong third and the two halves of the voice at her face, the shrinking room, the crowd."""
import argparse, json, tomllib
from pathlib import Path
import numpy as np, soundfile as sf, pyloudnorm
from scipy import signal, ndimage
from singer import F, FPS, HERE, SR, level, load, render, splice, take

ap = argparse.ArgumentParser()
ap.add_argument("--events", default=str(HERE.parent / "mix_a" / "cues.toml"))
ap.add_argument("--bell", type=float, default=1691.0, help="pitch of the s14 desk bell in Hz")
ap.add_argument("--name", default="pick_score_c")
ap.add_argument("--paper", type=float, default=.35, help="how much the folded people's paper buzzes")
arg = ap.parse_args()
FRAMES = 1062
TOTAL = FRAMES * F

# ---- frames ----------------------------------------------------------------------------------------------------------
E = dict(s01=0, s02=60, s03=114, s04=174, s05=246, s06=282, s07=336, s08=444, s09=534, s10=600, s11=666, s12=732, s13=792, s14=888, s15=954, s16=1026,
         flap=154, unfold1=188, unfold2=216, eye_open=255, fold_sea=488, fold_hills=512, person1=540, person2=549, person3=558, person4=567,
         person5=576, person6=592, wrong1=604, wrong2=614, wrong3=624, grip=638, wrist_line=678, wrist_tip=706, face_line=740, face_slip=762,
         tear=774, room1=802, room2=820, room3=834, room4=846, room5=856, room6=864, room7=870, room8=875, square=880, ding=936, wave=962,
         wave_end=1002, title_shut=1048)
if Path(arg.events).exists():
    sheet = tomllib.loads(Path(arg.events).read_text()); raw = {**sheet["shots"], **sheet["events"]}
    def frame(v):
        if isinstance(v, (int, float)): return v
        for s in "+-":
            if s in v: a, b = v.split(s); return frame(a.strip()) + (1 if s == "+" else -1) * float(b)
        return frame(raw[v])
    E |= {k: frame(v) for k, v in raw.items()}

rng = np.random.default_rng(76)
stems = {k: np.zeros((TOTAL + 4 * SR, 2)) for k in ("hum", "halves", "under", "men", "women", "rows")}
plan = []                                                       # what should be heard, for check.py

# ---- small tools -----------------------------------------------------------------------------------------------------
def db(v): return 10 ** (np.asarray(v, float) / 20)
def filt(x, kind, f, order=2): return signal.sosfilt(signal.butter(order, f, kind, fs=SR, output="sos"), x, axis=0)
def pan(x, p):
    a = (np.asarray(p) + 1) * np.pi / 4
    return np.stack([x * np.cos(a), x * np.sin(a)], 1) * np.sqrt(2)
def edge(n, start, end, attack, release):
    """1 between two samples, with raised-cosine edges; silent from `end` on."""
    t = np.arange(n); up = np.clip((t - start) / max(1, attack * SR), 0, 1); dn = np.clip((end - t) / max(1, release * SR), 0, 1)
    return (.5 - .5 * np.cos(np.pi * up)) * (.5 - .5 * np.cos(np.pi * dn))
def add(stem, x, at, gain=0.):
    at = int(round(at)); a = max(0, at); x = x[a - at:]; n = min(len(x), len(stems[stem]) - a); stems[stem][a:a + n] += x[:n] * db(gain)
def space(seconds, lo, hi, pre, seed):
    r = np.random.default_rng(seed); n = int((pre + seconds * 1.4) * SR); t = np.arange(n) / SR
    h = r.standard_normal((n, 2)) * (np.exp(-6.9 * np.maximum(0, t - pre) / seconds) * (t >= pre))[:, None]
    h = filt(filt(h, "highpass", lo), "lowpass", hi); return h / np.sqrt((h ** 2).sum(0).mean())
ROOM = dict(wood=space(.28, 220, 5200, .003, 3), sky=space(2.6, 260, 2400, .05, 4), hall=space(1.1, 120, 3000, .012, 5), slot=space(.14, 300, 3600, .001, 6))
def wet(x2, room): return signal.fftconvolve(x2, ROOM[room], axes=0)
def close(x, lift=12.):
    """The microphone at her lips. A closed-mouth hum is almost a sine, which a phone cannot play: lift her own overtones."""
    return x + (db(lift) - 1) * filt(x, "highpass", 420) + .25 * filt(x, "lowpass", 240, 1)
def play(y, at, gain=0., room="wood", send=-25., p=0., stem="hum"):
    gain += 4.5; x = pan(y, p); add(stem, x, at, gain)
    if send > -90: add(stem, wet(x, room), at, gain + send)

# ---- her take, slowed so that its home note is the bell --------------------------------------------------------------
T = take("tune_1.mp3"); N = T.notes
FS, A, CS, B, LONG, FS2, A2, A3 = range(8)                       # places in a phrase; phrase k starts at note 8 k
HOME = 69 + 12 * np.log2(arg.bell / 8 / 440)
TRANS = HOME - np.median([N[8 * k + j][2] for k in range(6) for j in (LONG, A3)])
SLOW = 2 ** (-TRANS / 12)                                       # 1.04
HER = signal.resample_poly(T.x, int(round(20000 * SLOW)), 20000)
def n_(k, j): return N[8 * k + j]
def frames(k, j0, j1): return (n_(k, j1)[0] - n_(k, j0)[0]) * SLOW * FPS     # from one note's start to another's, in film frames

def note_plan(at, until, k, j, cut, own=None):
    f0 = n_(k, j)[0]
    for i in range(j, 8):
        a, b = at + (n_(k, i)[0] - f0) * SLOW * FPS, at + (n_(k, i)[1] - f0) * SLOW * FPS
        if a < until - 1: plan.append(dict(frame=round(a, 2), until=round(min(b, until), 2), midi=round(n_(k, i)[2] + TRANS, 2), cut=bool(cut and b >= until - .6)))

def piece(at, k, j, until, cut=True, gain=0., release=.12, attack=None, tight=False, **k2):
    """Her take from note j of phrase k, starting on film frame `at`, gone by film frame `until`."""
    a = n_(k, j)[0] * SLOW * SR; pre = int(.05 * SR); n = pre + int(round((until - at) * F))
    x = HER[int(a) - pre:int(a) - pre + n].copy(); quiet = level(HER, 20)[int(a - .03 * SR)] < .02
    at_ = attack or (.01 if quiet else .045)
    x *= edge(n, 0 if quiet and not tight else pre - int(at_ * .5 * SR), n, at_, .006 if cut else release)
    note_plan(at, until, k, j, cut); play(close(x), at * F - pre, gain, **k2)

def bent(at, k, js, until, shifts, secs=None, bend=None, throat=1., octave=0, cut=True, attack=.045):
    """The same take through Praat, for notes that have to go somewhere she never went. Returns (audio, first sample)."""
    pre = .05; groups = [[8 * k + j] for j in js]; own = [n_(k, j)[2] + TRANS + s + octave for j, s in zip(js, shifts)]
    secs = secs or [(n_(k, j)[1] - n_(k, j)[0]) * SLOW for j in js]; secs = list(secs); secs[-1] = max(.12, (until - at) / FPS - sum(secs[:-1]) + .05)
    y, _, worst = render(T, groups, own, secs, bend, throat, pre); n = int(round((until - at) / FPS * SR + pre * SR)); y = np.pad(y, (0, max(0, n - len(y))))[:n]
    y = signal.sosfiltfilt(signal.butter(2, 75 if octave < 0 else 120, "highpass", fs=SR, output="sos"), y)
    if worst > 1.6: print(f"  ! stretched x{worst:.1f} at frame {at:.0f}")
    quiet = N[groups[0][0]][3]
    return y * edge(n, 0 if quiet and attack > .03 else int((pre - attack / 2) * SR), n, .01 if quiet and attack > .03 else attack, .006 if cut else .12), at * F - int(pre * SR)
MEN = take("man_1.mp3", 55, 330)
low = lambda n, d: [i for i, v in enumerate(MEN.notes) if abs(v[2] - n) < 1.2 and v[1] - v[0] > d]
def low_note(midi, secs, throat, r, attack=.05):
    """A man on one note (film pitch, midi) for `secs`; sample 0 is 50 ms before it."""
    near = min((44.9, 46.7, 48.7), key=lambda v: abs(v - (midi - TRANS))); src = low(near, min(.6, secs) if near > 45 else min(1.8, secs))
    y, _, _ = render(MEN, [[int(r.choice(src))]], [midi], [secs + .07], None, throat, .05); return y
BR = take("mother_1.mp3").x
def breath(a, b, end, peak):
    """A breath in, finished at film frame `end` (seconds a..b of another take of a woman; hers has none this close)."""
    x = filt(BR[int(a * SR):int(b * SR)], "highpass", 180); n = len(x); x = x * edge(n, 0, n, .06, .05); add("hum", pan(x / level(x, 60).max(), 0), end * F - n, peak)

# ---- 1. she hums over her work ---------------------------------------------------------------------------------------
piece(1.2, 0, FS, 144, False)                                   # the whole tune, once, so that we know it
piece(146, 1, FS, E["flap"])                                    # first note of the second time round; the flap lifts
piece(162, 1, CS, E["unfold1"])                                 # one note is missing
piece(198, 1, A3, E["unfold2"])
breath(23.70, 24.02, E["unfold2"] + 18.5, -40)
piece(E["unfold2"] + 20, 3, FS, E["eye_open"])                  # his eye opens: she has heard it. She stops.

# ---- 2. outside, looking. Four notes, far away; the fifth is at your ear ----------------------------------------------
c = E["s08"] * F; a0 = E["s08"] - frames(2, FS, LONG)
i0 = int(n_(2, FS)[0] * SLOW * SR); n = int(c - a0 * F); x = HER[i0:i0 + n].copy(); t = np.arange(n) / n
x = filt(filt(close(x, 8), "highpass", 150), "lowpass", 2400) * db(-9 + 3 * t); x = pan(x, -.6 + .4 * t)
far = np.concatenate([x, np.zeros((SR, 2))]); far = (far[:n] + wet(far, "sky")[:n] * db(-11)) * edge(n, 0, n, .02, .004)[:, None]
note_plan(a0, E["s08"], 2, FS, True); add("hum", far, c - n)

# ---- 3. the line crosses the sky while she holds the home note; the bay answers until the hills are folded away --------
sea, hills = E["fold_sea"], E["fold_hills"]
def bay(at, k, j, until):
    a = int(n_(k, j)[0] * SLOW * SR); n = int((until - at) * F); e = np.zeros((int((hills - at) * F), 2))
    v = filt(filt(HER[a:a + n] * edge(n, 0, n, .05, .006), "highpass", 260), "lowpass", 1700)
    for d, lv, p in ((.43, -17, -.7), (.71, -20, .75), (1.08, -25, -.3)):
        i = int(d * SR); q = pan(v, p)[:max(0, len(e) - i)]; e[i:i + len(q)] += q * db(lv)
    e += wet(e, "sky")[:len(e)] * db(-10); add("hum", e * edge(len(e), 0, len(e), .01, .004)[:, None], at * F, 2)
piece(E["s08"], 2, LONG, sea, attack=.02, gain=1.5, send=-32.); bay(E["s08"], 2, LONG, sea)
y, a = bent(E["s08"], 5, [LONG], sea, [0], octave=-12, throat=.86); t = np.linspace(0, 1, len(y)); play(close(y, 6) * db(-16 + 14 * t), a, 0, "sky", -26, 0, "under")
y, a = bent(E["s08"] + 8, 1, [LONG], sea, [0], octave=7, throat=1.05); t = np.linspace(0, 1, len(y)); play(close(y, 9) * db(-34 + 18 * t), a, 0, "sky", -16, .35, "under")
piece(sea + 10, 3, FS2, hills, gain=1.5, send=-32.)

# ---- 4. six people, six notes ----------------------------------------------------------------------------------------
people = [E[f"person{i}"] for i in range(1, 7)]
for b, e, (k, j) in zip([E["s09"]] + [p + 3 for p in people[:-1]], people, ((4, FS), (4, A), (1, CS), (1, B), (2, A3), (4, A3))):
    piece(b, k, j, e, attack=.03, tight=True, room="slot", send=-28.)

# ---- 5. he is folded wrong; patiently, she starts again, and again -----------------------------------------------------
for b, e, k in ((E["wrong1"] + 3, E["wrong2"], 1), (E["wrong2"] + 3, E["wrong3"], 5), (E["wrong3"] + 3, E["grip"], 4)): piece(b, k, FS, e)

# ---- 6. her wrist: the home note creeps up half a step with the line --------------------------------------------------
tip = E["wrist_tip"]; sb = (n_(2, B)[1] - n_(2, B)[0]) * SLOW; w0 = tip - 46 - sb * FPS
creep = lambda t: np.interp(t, [(E["wrist_line"] - w0) / FPS, (tip - 6 - w0) / FPS], [0, 1.])
y, a = bent(w0, 2, [B, LONG], tip, [0, 0], bend=creep); play(close(y), a, 0, "slot", -30)
plan += [dict(frame=round(w0, 2), until=round(w0 + sb * FPS, 2), midi=round(HOME + 2, 2), cut=False), dict(frame=round(w0 + sb * FPS, 2), until=tip, midi=round(HOME, 2), cut=True, glide=True)]

# ---- 7. her face: the third is a half step too low; then one voice becomes two halves, a hair apart --------------------
f0, slip, tear, r1 = E["s12"], E["face_slip"], E["tear"], E["room1"]
y, a = bent(f0, 3, [FS, A, CS], slip, [0, 0, -1]); play(close(y), a, 0, "slot", -30)
at = f0
for j, s in ((FS, 0), (A, 0), (CS, -1)):
    d = (n_(3, j)[1] - n_(3, j)[0]) * SLOW * FPS; plan.append(dict(frame=round(at, 2), until=round(min(slip, at + d) if j != CS else slip, 2), midi=round(n_(3, j)[2] + TRANS + s, 2), cut=j == CS)); at += d
h0 = slip + 6
plan.append(dict(frame=h0, until=r1, midi=round(HOME, 2), cut=True, stem="halves"))
for side, late, fall in ((-1, 0., lambda t: 0 * t + .06), (1, .031, lambda t: np.interp(t, [0, (tear - h0) / FPS, (r1 - 10 - h0) / FPS], [-.24, -.24, -1.06]))):
    y, a = bent(h0, 3, [LONG], r1, [0], bend=fall); y = np.concatenate([np.zeros(int(late * SR)), y])[:len(y)] * edge(len(y), -SR, len(y), .01, .006)
    play(close(y), a, -1.5, "slot", -30, .8 * side, "halves")

# ---- 8. the room: a hundred of her, then fewer, and smaller, down to one square ----------------------------------------
rooms = [E[f"room{i}"] for i in range(1, 9)] + [E["square"]]
d = (r1 - tear - 4) / FPS
for th, pn, det in ((1., -.2, 0.), (.93, .25, .07)):
    y = low_note(HOME - 12 + det, d, th, rng); n = int((d + .05) * SR); y = y[:n] * edge(n, 0, n, .05, .006) * np.linspace(.03, 1, n) ** 1.5
    play(close(y, 0), (tear + 4) * F - int(.05 * SR), -1, "hall", -16, pn, "under")
line = ((0, FS, 0), (0, A, 0), (1, CS, 0), (1, B, 0), (0, LONG, 0), (0, FS2, 0), (1, A3, 0), (4, A3, 12))
crowd8 = [("man", 1., 0.), (0, .92, -.6), (0, 1.07, .6), ("man", .93, .3), (0, 1.12, -.35), ("man", 1.06, -.25), (0, .98, .2), (0, 1.2, -.1)]
for k, (ph, j, up) in enumerate(line):
    b, e = rooms[k] + (4 if k < 2 else 3 if k < 4 else 2), rooms[k + 1]; u = k / 7
    y, a = bent(b, ph, [j], e, [0], octave=up, throat=1 + .42 * u ** 1.2, attack=.02); y = pan(close(y, 12 - 3 * u), 0)
    keep = int(round(len(crowd8) * (1 - u) ** 1.1)); x = np.zeros((len(y) + SR // 20, 2))
    for i, (o, th, p) in enumerate(crowd8[:keep]):
        if o == "man":
            v = low_note(n_(ph, j)[2] + TRANS + up - 12 * (1 + (up > 0)) + rng.uniform(-.1, .1), (e - b) / FPS, th, rng); v = np.pad(v, (0, max(0, len(y) - len(v))))[:len(y)] * edge(len(y), int(.04 * SR), len(y), .025, .006)
        else: v, _ = bent(b, (i + ph + 1) % 6, [j], e, [rng.uniform(-.1, .1)], octave=o, throat=th, attack=.02)
        v = pan(close(v, 0 if o == "man" else rng.uniform(8, 14)), p); q = int(rng.uniform(0, .012) * SR); x[q:q + len(v)] += v
    x = x[:len(y)] * edge(len(y), -SR, len(y), .01, .006)[:, None]
    mid = slice(len(y) // 3, len(y) - 300); rms = lambda v: np.percentile(level(v[mid].mean(1), 30), 90) + 1e-9
    y *= db((-4.5, -4, -3, -2, 0, 0, 0, 0)[k]) / rms(y); x = x / rms(x) if keep else x
    g = db((-13, -13.5, -14.5, -16, -17.5, -19.5, -22, -25)[k]) / rms(x + y); room, send = ("hall", -19 - 3 * k) if k < 3 else ("slot", -24 - 2 * k)
    for stem, v in (("hum", y * g), ("under", x * g)): add(stem, v, a, 0); add(stem, wet(v, room), a, send)
    plan.append(dict(frame=b, until=e, midi=round(n_(ph, j)[2] + TRANS + up, 2), cut=True))

# ---- 9. evening again: the same take as frame 0. She leaves the last note to the bell ----------------------------------
s14 = E["ding"] - frames(0, FS, LONG)
piece(s14, 0, FS, E["ding"] - 1.5, False, release=.11)

# ---- 10. everyone who was ever folded hums it back, and holds the home note until the title shuts ----------------------
s15, shut = E["s15"], E["title_shut"]; w0, w1 = E["wave"], E["wave_end"]
starts = [s15 + frames(1, FS, j) for j in range(6)]
def paper(x, amount):
    """A hum behind folded paper: the sheet buzzes a little on every wave, like a comb and tissue."""
    e = level(x, 40); z = np.maximum(0, x / (e * 1.3) - .55) * e
    return filt(x, "lowpass", 3600, 1) + amount * filt(filt(z, "highpass", 900), "lowpass", 5200)
def woman(k, throat, octave, det, r):
    """One of the six times she hummed it, whole and in its own timing, in another throat: another woman, or a child."""
    js = [FS, A, CS, B, LONG, FS2, A2]; wob = np.cumsum(r.normal(0, 1, 60)); wob = (wob - np.linspace(wob[0], wob[-1], 60)) * .012
    return bent(s15, k, js, shut, [det + r.normal(0, .05) for _ in js], bend=lambda t: np.interp(t, np.linspace(0, 4.2, 60), wob), throat=throat, octave=octave)
def man(throat, det, r):
    """A man, one octave down, note by note: he starts every note a little late, like someone following."""
    n = int((shut - s15) * F) + 2400; out = np.zeros(n + SR)
    want = [N[8][2] + .0, N[9][2], N[10][2], N[11][2], HOME - TRANS]
    for i, w in enumerate(want):
        d = (starts[i + 1] - starts[i]) / FPS; near = {0: 44.9, 1: 44.9, 2: 48.7, 3: 46.7, 4: 44.7}[i]
        src = r.choice(low(near, min(.45, d))) if i < 4 else r.choice(low(near, 1.8)); L = min(MEN.notes[src][1] - MEN.notes[src][0], 9)
        y, _, worst = render(MEN, [[int(src)]], [w + TRANS - 12 + det + r.normal(0, .05)], [d + .07], None, throat, .05)
        late = 0 if i == 0 else abs(r.normal(0, .015)); b = int(((starts[i] - s15) / FPS + late) * SR); m = int((d + .10) * SR); y = y[:m] * edge(min(m, len(y)), 0, min(m, len(y)), .05, .06)
        out[b:b + len(y)] += y
    return out[:n] * edge(n, 0, n, .02, .006), s15 * F - 2400
def seat(x, a, p, gain, dull, come, r, who):
    """Put one hummer into one pigeonhole; he or she joins, with an eye, at film frame `come`."""
    q = np.arange(len(x)) / F + a / F; x = x * np.clip((q - come) / 5, 0, 1) ** 1.5
    x = filt(x, "lowpass", dull, 1); s = pan(x, p); o = 0 if p > 0 else 1; s[:, o] = filt(s[:, o], "lowpass", 5000 - 2800 * abs(p), 1)
    n = int(round(shut * F - a)); w = wet(s, "slot")[:n] * edge(n, -SR, n, .01, .006)[:, None]; add(who, s[:n], a, gain); add(who, w, a, gain - 12)
piece(s15, 1, FS, shut, gain=-1)
r = np.random.default_rng(1); y, a = man(1., 0., r); seat(paper(close(y, 0), 1.4 * arg.paper), a, -.3, 1., 6000, s15 - 9, r, "men")     # first, the man in the mustard coat
COUNT = 40
for i in range(1, COUNT):
    r = np.random.default_rng(1000 + i); come = w0 + (w1 - w0) * np.log(1 + i) / np.log(COUNT) + r.uniform(-2, 2) - 3; p = (-1) ** i * r.uniform(.15, 1.)
    if i % 5 in (0, 2): y, a = man(r.uniform(.9, 1.1), r.normal(0, .1), r); g, who = -8., "men"
    else:
        kind = r.choice(3, p=[.5, .3, .2]); th = (r.uniform(.86, 1.0), r.uniform(1.0, 1.14), r.uniform(1.18, 1.3))[kind]
        y, a = woman(int(r.integers(6)), th, 12 if kind == 2 and r.random() < .5 else 0, r.normal(0, .11), r); g, who = -6.5, "women"
    late = int(abs(r.normal(0, .03)) * SR); y = np.concatenate([np.zeros(late), y])[:len(y)]
    seat(paper(close(y, r.uniform(-2, 2) if who == "men" else r.uniform(7, 14)), arg.paper), a, p, g - r.uniform(0, 5), r.uniform(2000, 5000), come, r, who)
# the far rows: a real crowd holding one note, tuned to hers
c = load(HERE / "raw" / "crowd_1.mp3", False)[int(.02 * SR):int(7.2 * SR)]; up = HOME - 57.2
c = signal.resample_poly(c, 20000, int(round(20000 * 2 ** (up / 12)))); n = int((shut - starts[4] + 6) * F); c = c[:n]; c = c + (db(8) - 1) * filt(c, "highpass", 420)
c = c / np.sqrt((c[n // 2:] ** 2).mean()) * db(-25) * (np.clip(np.linspace(0, 1.6, n), 0, 1) ** 1.2 * edge(n, 0, n, .1, .006))[:, None]; add("rows", c, shut * F - n, 0)

# ---- 11. one breath in, and the film begins again --------------------------------------------------------------------
breath(5.70, 6.02, FRAMES - .4, -35)

# ---- out -------------------------------------------------------------------------------------------------------------
out = {k: x[:TOTAL] * db({"rows": 0.}.get(k, 0.)) for k, x in stems.items()}
mix = sum(out.values()); peak = abs(signal.resample_poly(mix, 4, 1, axis=0)).max(); g = min(db(3), db(-3) / peak)
(HERE / "stems").mkdir(exist_ok=True)
for k, x in out.items(): sf.write(HERE / "stems" / f"{k}.wav", x * g, SR, "PCM_24")
sf.write(HERE / f"{arg.name}.wav", mix * g, SR, "PCM_24")
plan.sort(key=lambda v: v["frame"]); (HERE / "notes.json").write_text(json.dumps(dict(home_hz=arg.bell / 8, home_midi=HOME, notes=plan), indent=0))
m = pyloudnorm.Meter(SR, block_size=.4)
print(f"home note {arg.bell/8:.1f} Hz, take slowed x{SLOW:.4f}; peak {20*np.log10(peak*g):.1f} dBTP, gain {20*np.log10(g):+.1f} dB, integrated {m.integrated_loudness(mix*g):.1f} LUFS, {len(mix)/SR:.3f} s")
