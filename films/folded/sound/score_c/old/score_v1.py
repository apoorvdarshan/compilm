# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "scipy", "soundfile", "praat-parselmouth", "pyloudnorm"]
# ///
"""FOLDED | score_c: a lullaby hummed by whoever is folding.   uv run sound/score_c/score.py   (from films/folded)

She hums the way people hum over laundry. At every fold the hum is cut dead on the frame of the crease and one piece of the
tune is gone; the bigger the fold, the longer the hole. All fold frames come from sound/mix_a/cues.toml ([shots], [events]),
so when a shot is retimed, run this again. Writes pick_score_c.wav (44.25 s, 48 kHz, 24 bit), stems/, notes.json.

The tune is its own mirror, in pitch and in rhythm:   S2 D1 R2 M1 D3 S3 | S3 D3 M1 R2 D1 S2   (an eighth = 6 frames, 80 bpm)
Its home note S is tuned to the desk bell (1691 Hz) three octaves down: in s14 she stops one note early and the bell sings it."""
import argparse, json, tomllib
from pathlib import Path
import numpy as np, soundfile as sf, pyloudnorm
from scipy import signal, ndimage
from singer import F, FPS, HERE, SR, level, load, render, splice, take

ap = argparse.ArgumentParser()
ap.add_argument("--events", default=str(HERE.parent / "mix_a" / "cues.toml"))
ap.add_argument("--bell", type=float, default=1691.0, help="pitch of the s14 desk bell in Hz")
ap.add_argument("--name", default="pick_score_c")
arg = ap.parse_args()
FRAMES = 1062
TOTAL = FRAMES * F

# ---- frames ----------------------------------------------------------------------------------------------------------
sheet = tomllib.loads(Path(arg.events).read_text())
E = dict(sheet["shots"])
def frame(v):
    if isinstance(v, (int, float)): return v
    for s in "+-":
        if s in v:
            a, b = v.split(s); return frame(a.strip()) + (1 if s == "+" else -1) * float(b)
    return E[v] if v in E else frame(sheet["events"][v])
for k, v in sheet["events"].items(): E[k] = frame(v)
DEFAULT = dict(flap=154, unfold1=188, unfold2=216, eye_open=256, eye_roll=406, fold_sea=488, fold_hills=512, person1=540, person2=549, person3=558,
               person4=567, person5=576, person6=592, wrong1=604, wrong2=614, wrong3=624, grip=638, wrist_line=678, wrist_tip=706, face_line=740,
               face_slip=762, tear=774, room1=802, room2=820, room3=834, room4=846, room5=856, room6=864, room7=870, room8=875, square=880,
               ding=936, wave=962, wave_end=1002, pinch=1012, title_shut=1048)
for k, v in DEFAULT.items():                                    # a name that left the sheet keeps its frame from STORY.md's timing
    if k not in E: print(f"  ({k} is not in the sheet: using {v})"); E[k] = v

S = 69 + 12 * np.log2(arg.bell / 8 / 440)                       # home note
D, R, M, DARK = S + 5, S + 7, S + 8, S + 1                      # the warm four, and the one that does not belong
rng = np.random.default_rng(76)
stems = {k: np.zeros((TOTAL + 4 * SR, 2)) for k in ("hum", "halves", "under", "choir")}
notes_out = []

# ---- small tools -----------------------------------------------------------------------------------------------------
def db(v): return 10 ** (v / 20)
def filt(x, kind, f, order=2): return signal.sosfilt(signal.butter(order, f, kind, fs=SR, output="sos"), x, axis=0)
def pan(x, p):
    a = (np.asarray(p) + 1) * np.pi / 4
    return np.stack([x * np.cos(a), x * np.sin(a)], 1) * np.sqrt(2) / 1.0
def shape(n, start, end, attack=.012, release=.005):
    """1 between two samples; a raised-cosine edge that is over exactly at `end`."""
    t = np.arange(n); a, r = max(1, attack * SR), max(1, release * SR)
    up = np.clip((t - start + a) / a, 0, 1); dn = np.clip((end - t) / r, 0, 1)
    return (.5 - .5 * np.cos(np.pi * up)) * (.5 - .5 * np.cos(np.pi * dn))
def add(stem, x, at, gain=0.):
    at = int(round(at)); x = x if x.ndim == 2 else pan(x, 0) / np.sqrt(2) * np.sqrt(2)
    a = max(0, at); n = min(len(x) - (a - at), len(stems[stem]) - a)
    stems[stem][a:a + n] += x[a - at:a - at + n] * db(gain)

def space(seconds, lo, hi, pre=.004, seed=1, side=1.):
    """A quiet, decorrelated room tail."""
    r = np.random.default_rng(seed); n = int((pre + seconds * 1.4) * SR); t = np.arange(n) / SR
    h = r.standard_normal((n, 2)) * np.exp(-6.9 * np.maximum(0, t - pre) / seconds)[:, None] * (t >= pre)[:, None]
    mid = h.mean(1, keepdims=True); h = mid + (h - mid) * side
    h = filt(filt(h, "highpass", lo), "lowpass", hi)
    return h / np.sqrt((h ** 2).sum(0).mean())
ROOM = {"wood": space(.28, 220, 5200, .003, 3), "sky": space(2.6, 260, 2400, .05, 4), "hall": space(1.1, 120, 3000, .012, 5), "slot": space(.14, 300, 3600, .001, 6)}
def wet(x2, room): return signal.fftconvolve(x2, ROOM[room], axes=0)

# ---- one line of humming ---------------------------------------------------------------------------------------------
def line(at, segs, end, cut=True, dyn=(), throat=1., bend=None, release=.16, attack=.012):
    """segs: [(take, groups, [(note, frames), ...]), ...]; a later segment takes over inside the note the one before ends
    with, for that note's last `frames`.
    Returns (mono audio, first sample in the film)."""
    pre, y, pos = .05, None, 0.
    marks = []
    for k, (T, groups, ns) in enumerate(segs):
        start = pos - (ns[0][1] / FPS if k else 0)
        b = (lambda t, s=start: bend(t + s)) if bend else None
        secs = [f / FPS for _, f in ns]                         # render only what will be heard (and the splice)
        if k < len(segs) - 1: secs[-1] = max(.12, min(secs[-1], secs[-1] - segs[k + 1][2][0][1] / FPS + .22))
        else: secs[-1] = max(.12, min(secs[-1], (end - at) / FPS - start - sum(secs[:-1]) + .06))
        x, starts, worst = render(T, groups, [n for n, _ in ns], secs, b, throat, pre)
        x = np.concatenate([np.zeros(int(round(start * SR))), x])
        if y is None: y = x
        else:
            mid = int((start + pre + min(.13, ns[0][1] / FPS * .5)) * SR)
            y = splice(y, x, mid)
        for (n, f), s in zip(ns if not k else ns[1:], starts if not k else starts[1:]): marks.append([start + s, f / FPS, n])
        pos = start + sum(f for _, f in ns) / FPS
        if worst > 1.7: print(f"  ! stretched x{worst:.1f} at frame {at}")
    y = signal.sosfiltfilt(signal.butter(2, 70 if min(m[2] for m in marks) > 50 else 40, "highpass", fs=SR, output="sos"), y)
    # even out what the recording did, then shade the phrase
    lev = 20 * np.log10(level(y, 45)); dyn = list(dyn) + [0] * (len(marks) - len(dyn)); px, pg = [], []
    for (s, d, n), v in zip(marks, dyn):
        c0, c1 = int((pre + s + .03) * SR), int((pre + s + max(.06, d - .03)) * SR)
        px += [(c0 + c1) / 2]; pg += [np.clip(-20 + v - np.median(lev[c0:min(c1, len(lev))]), -12, 14)]
    g = np.interp(np.arange(len(y)), px, pg)
    for _ in range(3): g = ndimage.uniform_filter1d(g, int(.05 * SR))
    y = y * db(g)
    n_end = int(round((end - at) / FPS * SR + pre * SR))
    y = np.pad(y, (0, max(0, n_end - len(y))))[:n_end]
    tied = not segs[0][0].notes[segs[0][1][0][0]][3]
    y = y * shape(n_end, int(pre * SR) if tied else int(.02 * SR), n_end, .05 if tied else attack, .007 if cut else release)
    for s, d, n in marks:
        if at + s * FPS < end - .5: notes_out.append(dict(frame=round(at + s * FPS, 2), until=round(min(end, at + (s + d) * FPS), 2), midi=round(float(n), 2), cut=bool(cut and at + (s + d) * FPS >= end - .5)))
    return y, int(round(at * F - pre * SR))

NASAL = (-12, -19, -26, -31, -37, -41)                          # H2..H7 below the fundamental
def grain(x, tone=NASAL):
    """A closed-mouth hum is almost a sine and a phone cannot play it. The phase of her own wave drives a few overtones at the
    levels asked for, so pitch, slides, swell and breath all stay hers."""
    n = len(x); z = signal.hilbert(signal.sosfiltfilt(signal.butter(3, 460, "lowpass", fs=SR, output="sos"), x), 2 ** int(np.ceil(np.log2(n))))[:n]
    e = ndimage.uniform_filter1d(ndimage.uniform_filter1d(abs(z), 480), 480); ph = np.angle(z)
    y = sum(db(v) * np.cos(k * ph) for k, v in enumerate(tone, 2)) * e
    return x + y * np.clip((e - 2e-3) / 8e-3, 0, 1)
def close(x, tone=NASAL):
    """The microphone almost at her lips: chest, a little air, nothing sticking out."""
    x = grain(x, tone)
    low = filt(x, "lowpass", 260, 1); air = filt(filt(x, "highpass", 3800), "lowpass", 11000)
    y = x + .35 * low + .55 * air
    g = np.minimum(1, (.16 / level(y, 60)) ** .35)
    return y * ndimage.uniform_filter1d(g, int(.03 * SR))

def hum(y_at, gain=0., room="wood", send=-24., p=0., stem="hum"):
    y, at = y_at; x = pan(close(y), p)
    add(stem, x, at, gain); add(stem, wet(x, room), at, gain + send)

L = take("mother_1.mp3")                                        # the one who folds
def breath(a, b, end, gain=-37., fade=.05):
    """A breath of hers from the take (seconds a..b), finished at film frame `end`."""
    x = filt(L.x[int(a * SR):int(b * SR)], "highpass", 180); n = len(x)
    x = x * shape(n, int(fade * SR), n, fade, fade); add("hum", pan(x / level(x, 60).max(), 0), end * F - n, gain)
one = lambda i, n, f: (L, [[i]], [(n, f)])

# ---- 1. she hums over her work ---------------------------------------------------------------------------------------
def first_half(at, end, cut, last=11, **k):                     # S D R M | D S
    return line(at, [(L, [[22], [23], [24]], [(S, 12), (D, 6), (R, 12)]),
                     (L, [[17], [18], [19, 20], [21]], [(R, 6), (M, 6), (D, 18), (S, last)])], end, cut, (-1.5, -1, 0, .5, -.5, -2.5), **k)
hum(first_half(0, 65, False))
breath(11.72, 12.10, 71.6, -38)
hum(line(72, [(L, [[42]], [(S, 18)]), (L, [[56], [57, 58], [59, 60], [61], [62], [63]], [(S, 9), (D, 18), (M, 6), (R, 12), (D, 6), (S, 22)])],
         E["flap"], True, (-1.5, -.5, .5, 0, -1, -2)))
g = 162                                                         # the tune goes on without her: she comes back where it is now
hum(line(g, [one(46, R, 12), (L, [[37], [38], [39, 40]], [(R, 6), (M, 6), (D, 18)])], E["unfold1"], True, (-.5, .5, 0)))
hum(line(198, [one(0, S, 18)], E["unfold2"], True, (-1,)))
breath(23.70, 24.02, 233.6, -37)
hum(line(234, [one(46, D, 24), (L, [[50]], [(D, 17)])], E["eye_open"], True, (0,)))     # the eye opens: she has heard it. She stops.

# ---- 2. outside, looking ---------------------------------------------------------------------------------------------
at = E["eye_roll"] - 10
y, a = line(at, [(L, [[22], [23], [24]], [(S, 12), (D, 6), (R, 12)]), (L, [[17], [18], [19, 20]], [(R, 6), (M, 6), (D, 18)])], E["s08"], True, (0,))
y = grain(y)
y = filt(filt(y, "highpass", 300), "lowpass", 1900); t = np.arange(len(y)) / len(y)
x = pan(y, -.55 + .35 * t) * db(-12 + 4 * t)[:, None]
far = wet(x, "sky") * db(-1); n = E["s08"] * F - a
far = far[:int(n)] * shape(int(n), 0, int(n), .3, .004)[:, None]
add("hum", x * .8, a); add("hum", far, a, -4)

# ---- 3. at your ear --------------------------------------------------------------------------------------------------
s8 = E["s08"]; sea, hills = E["fold_sea"], E["fold_hills"]
def sky(at, segs, end, dyn, bay):
    y, a = line(at, segs, end, True, dyn); hum((y, a), 1.5, "wood", -30)
    if bay:                                                     # the bay answers, until the hills are folded away
        e = np.zeros((int(hills * F) - a, 2)); v = filt(filt(y, "lowpass", 1500), "highpass", 250)
        for d, lv, p in ((.43, -19, -.7), (.71, -22, .75), (1.08, -27, -.3)):
            i = int(d * SR); q = pan(v, p) * db(lv); e[i:i + len(q)] += q[:max(0, len(e) - i)]
        e += wet(e, "sky")[:len(e)] * db(-10)
        add("hum", e * shape(len(e), 0, len(e), .01, .004)[:, None], a, 1.5)
def under(at, ns, end, dyn, throat=.84, gain=-7., cut=True, room="wood", send=-22., groups=None, octave=-12, stem="under", p=0.):
    n0 = len(notes_out)
    y = line(at, [(L, groups, [(n + octave, f) for n, f in ns])], end, cut, dyn, throat); del notes_out[n0:]
    hum(y, gain, room, send, p, stem)
up = [[22], [23], [24]]
sky(s8, [(L, up, [(S, 18), (D, 18), (M, 20)])], sea, (0, 1, 2.5), True)
under(s8, [(S, 18), (D, 18), (M, 20)], sea, (-6, -2, 2), groups=up)
sky(sea + 10, [one(46, D, 6), (L, [[62], [63]], [(D, 6), (S, 30)])], hills, (1, .5), False)

# ---- 4. six people, six notes ----------------------------------------------------------------------------------------
people = [E[f"person{i}"] for i in range(1, 7)]
begin = [E["s09"]] + [p + 3 for p in people[:-1]]
for i, (b, e, n) in enumerate(zip(begin, people, (S, D, R, M, D, S))):
    hum(line(b, [one((0, 46, 46, 46, 46, 22)[i], n, 24)], e, True, (.5,)), 0, "slot", -26)

# ---- 5. patiently, from the beginning again --------------------------------------------------------------------------
hum(line(E["wrong1"] + 3, [one(42, S, 24)], E["wrong2"], True, (0,)))
hum(line(E["wrong2"] + 3, [one(0, S, 24)], E["wrong3"], True, (0,)))
hum(line(E["wrong3"] + 3, [(L, [[22], [23]], [(S, 5), (D, 24)])], E["grip"], True, (0, .5)))

# ---- 6. the line on her wrist: the note creeps up with it, one half step ---------------------------------------------
w0 = E["grip"] + 10; a0, a1 = (E["wrist_line"] - w0) / FPS, (E["wrist_tip"] - 8 - w0) / FPS
creep = lambda t: np.interp(t, [a0, a1], [0, DARK - S]) 
hum(line(w0, [one(22, S, 80), (L, [[63]], [(S, 80)])], E["wrist_tip"], True, (0,), bend=creep), 0, "slot", -28)

# ---- 7. her face: one voice, then two halves of it a hair apart ------------------------------------------------------
f0, slip, tear, r1 = E["s12"], E["face_slip"], E["tear"], E["room1"]
hum(line(f0, [(L, [[22], [23], [24]], [(S, 12), (DARK, 6), (R, 40)])], slip, True, (-.5, .5, 1)), 0, "slot", -28)
h0 = slip + 6; fall = lambda t, k: np.interp(t, [(tear - h0) / FPS, (r1 - 10 - h0) / FPS], [0, DARK - M]) * k
for side, det, late in ((-1, -.13, 0), (1, .16, .031)):
    n0 = len(notes_out)
    y, a = line(h0, [one(46, M + det, 80), (L, [[63]], [(M + det, 80)])], r1, True, (0,), bend=lambda t: fall(t, 1))
    if side > 0: del notes_out[n0:]
    y = np.concatenate([np.zeros(int(late * SR)), y])[:len(y)]; y[-240:] *= np.linspace(1, 0, 240)
    hum((y, a), -2.5, "slot", -26, .78 * side, "halves")

# ---- 8. the room: everyone she has ever been, then fewer, and smaller ------------------------------------------------
rooms = [E[f"room{i}"] for i in range(1, 9)] + [E["square"]]
swell0 = tear + 4; y, a = line(swell0, [one(22, S - 12, 80), (L, [[63]], [(S - 12, 80)])], r1, True, (0,), .82); del notes_out[-1]
hum((y * np.linspace(.05, 1, len(y)) ** 1.6, a), -3, "hall", -12, 0, "under")
tune = [S, D, R, M, D, S, S + 12, S + 12]
voices = [(-12, .80, 0), (0, .92, -.7), (0, 1.09, .7), (-12, .9, -.4), (-12, .74, .4), (12, 1.18, .15), (0, 1.0, -.2)]
for k, n in enumerate(tune):
    b, e = rooms[k] + (4 if k < 2 else 3 if k < 4 else 2), rooms[k + 1]
    u = k / 7; small = 1 + .5 * u ** 1.2                        # 0 a building .. 1 one square; a smaller and smaller throat
    y, a = line(b, [one(22 if n < D else 46, n, 24)], e, True, (0,), small)
    n0 = len(notes_out); x = np.zeros((len(y) + SR // 20, 2)); keep = int(round(len(voices) * (1 - u) ** 1.1))
    for j, (o, th, pn) in enumerate(voices[:keep]):
        v, _ = line(b, [one((0, 22, 42)[j % 3] if n < D else 46, n + o + rng.uniform(-.09, .09), 24)], e, True, (0,), th)
        v = pan(close(v, tuple(t + rng.uniform(-4, 5) for t in NASAL)), pn); i = int(rng.uniform(0, .012) * SR); x[i:i + len(v)] += v
    del notes_out[n0:]
    x = x[:len(y)]; x[-240:] *= np.linspace(1, 0, 240)[:, None]
    y = pan(close(y, tuple(t + 1.5 * k for t in NASAL)), 0); a_, b_ = len(y) // 3, len(y) - 260
    rms = lambda v: np.sqrt((v[a_:b_] ** 2).mean()) + 1e-9
    lead_, all_ = (-4.5, -4, -3, -2, 0, 0, 0, 0)[k], (-12.5, -13, -14, -15.5, -17, -19, -21.5, -24.5)[k]
    y = y / rms(y) * db(lead_); x = x / rms(x) * keep ** .1 if keep else x
    g = db(all_) / rms(x + y); x, y = x * g, y * g
    room, send = ("hall", -17 - 3 * k) if k < 3 else ("slot", -22 - 2 * k)
    add("hum", y, a); add("under", x, a, 3); add("hum", wet(y, room), a, send); add("under", wet(x, room), a, 3 + send)

# ---- 9. evening again. She leaves the last note to the bell ----------------------------------------------------------
hum(first_half(E["s14"], E["ding"], False, release=.11))

# ---- 10. everyone who was ever folded hums it back -------------------------------------------------------------------
def paper(x, amount):
    """A hum behind folded paper: the sheet buzzes a little on every wave, like a comb and tissue."""
    e = level(x, 40); z = np.maximum(0, x / (e * 1.3) - .55) * e
    return filt(x, "lowpass", 3400, 1) + amount * filt(filt(z, "highpass", 900), "lowpass", 5200)
CHOIR = {"mother_1.mp3": (90, 600, 0), "hum_b.mp3": (90, 600, 0), "tune_2.mp3": (90, 600, 0), "mother_2.mp3": (90, 600, 0),
         "tune_1.mp3": (90, 600, 0), "hum_a.mp3": (90, 600, 0), "man_1.mp3": (55, 330, -12)}   # take: pitch range, octave
back = [(S, 18), (D, 18), (M, 6), (R, 12), (D, 6), (S, None)]
s15, shut = E["s15"], E["title_shut"]
onsets = np.array([s15 + sum(f for _, f in back[:k]) for k in range(6)])
def best(T, n, d, r):
    """A note of the take near the wanted pitch, long enough, started by a breath when there is one."""
    c = [(abs(N[2] - n) * .5 + 14 * max(0, d / 1.4 - (N[1] - N[0])) + (0 if N[3] else .8) + r.uniform(0, 1.6), i) for i, N in enumerate(T.notes) if N[4] > -28]
    return min(c)[1]
def singer(T, come, octave, throat, det, lag, r):
    """One person: joins on the first note after `come`, sings every note to the end, holds the last until the title shuts."""
    out = np.zeros((int(shut - s15) + 2) * F); n0 = len(notes_out)
    for k in range(6):
        b = onsets[k]; e = onsets[k + 1] if k < 5 else shut
        if b + 5 < come and k < 5:
            if e - come < 5: continue
            b = come
        n = back[k][0] + octave + det + r.normal(0, .05); f = e - b
        b2 = b + lag * FPS if b > s15 else b; last = k == 5
        y, a = line(b2, [(T, [[best(T, n, f / FPS, r)]], [(n, f + 1.2)])], shut if last else e + lag * FPS + 1.2, last, (0,), throat, release=.07, attack=.04)
        i = a - int(s15 * F); j = max(0, -i); m = min(len(y) - j, len(out) - max(0, i))
        out[max(0, i):max(0, i) + m] += y[j:j + m]
    del notes_out[n0:]
    out[int((shut - s15) * F):] = 0; e = int((shut - s15) * F); out[e - 240:e] *= np.linspace(1, 0, 240)
    return out
lead = [(L, [[42]], [(S, 18)]), (L, [[56], [57, 58], [59, 60], [61], [62], [63]], [(S, 9), (D, 18), (M, 6), (R, 12), (D, 6), (S, 34)])]
hum(line(s15, lead, shut, True, (0, -.5, 0, 0, 0, 1)), -1.5)
w0, w1 = E["wave"], E["wave_end"]
names = ["man_1.mp3", "hum_b.mp3", "man_1.mp3", "tune_2.mp3", "mother_2.mp3", "man_1.mp3", "tune_1.mp3", "hum_a.mp3", "man_1.mp3", "hum_b.mp3", "mother_1.mp3"]
COUNT = 44
for k in range(COUNT):
    r = np.random.default_rng(1000 + k); nm = names[k % len(names)]; lo, hi, octave = CHOIR[nm]; T = take(nm, lo, hi)
    if k == 0: come, thr, det, lag, p, lv = s15, 1., 0., 0., -.28, -2.5       # the man in the mustard coat is first
    else:
        u = np.log(1 + k) / np.log(COUNT); come = w0 + (w1 - w0) * u + r.uniform(-2, 2)
        thr = r.uniform(.88, 1.1) if octave else r.choice([r.uniform(.84, 1.04), r.uniform(1.04, 1.16), r.uniform(1.2, 1.34)], p=[.45, .35, .2])
        if thr > 1.19: octave = 12 if r.random() < .5 else 0
        det, lag = r.normal(0, .11), abs(r.normal(0, .028)); p = (-1) ** k * r.uniform(.15, 1); lv = -10.5 - r.uniform(0, 5)
    x = singer(T, come, octave, thr, det, lag, r)
    if octave >= 0: x = grain(x, tuple(t + r.uniform(-6, 7) for t in NASAL))
    x = paper(x, .55 if k == 0 else .35)
    x = filt(x, "lowpass", 5200 if k == 0 else r.uniform(1800, 4200), 1)
    q = pan(x, p); q[1:, 0 if p > 0 else 1] = filt(q[1:, 0 if p > 0 else 1], "lowpass", 4200 - 2200 * abs(p), 1)
    add("choir", q, s15 * F, lv); w = wet(q, "slot"); w = w[:int((shut - s15) * F)] * 1.; w[-240:] *= np.linspace(1, 0, 240)[:, None]
    add("choir", w, s15 * F, lv - 13)
# the far rows: a real crowd on the home note, tuned to it, that only fills in behind the last long note
c = load(HERE / "raw" / "choir_a.mp3", False)
for semis, lv, side in ((S - 57.03, -7.5, 1), (S - 57.03 - 12, -10, -1)):
    up_, dn = 1000, int(round(1000 * 2 ** (semis / 12))); z = signal.resample_poly(c[int(1.6 * SR):int(7 * SR)], up_, dn)
    n = int((shut - onsets[4]) * F); z = z[:n, ::side] * (np.linspace(0, 1, n) ** 1.3)[:, None]; z[-240:] *= np.linspace(1, 0, 240)[:, None]
    z = z / np.sqrt((z[n // 2:] ** 2).mean()) * db(-20); add("choir", z, onsets[4] * F, lv)

# ---- 11. she breathes in, and the film begins again ------------------------------------------------------------------
breath(5.70, 6.02, FRAMES - .4, -33, .04)

# ---- out -------------------------------------------------------------------------------------------------------------
level_db = {"hum": -1., "halves": -1., "under": -3., "choir": 1.}
out = {}
for k, x in stems.items():
    out[k] = x[:TOTAL] * db(level_db[k])
mix = sum(out.values()); peak = abs(signal.resample_poly(mix, 4, 1, axis=0)).max(); g = min(1., db(-3) / peak)
(HERE / "stems").mkdir(exist_ok=True)
for k, x in out.items(): sf.write(HERE / "stems" / f"{k}.wav", x * g, SR, "PCM_24")
sf.write(HERE / f"{arg.name}.wav", mix * g, SR, "PCM_24")
notes_out.sort(key=lambda n: n["frame"])
(HERE / "notes.json").write_text(json.dumps(dict(home_hz=arg.bell / 8, notes=notes_out), indent=0))
m = pyloudnorm.Meter(SR, block_size=.4)
print(f"peak {20*np.log10(peak*g):.1f} dBTP, gain {20*np.log10(g):+.1f} dB, integrated {m.integrated_loudness(mix*g):.1f} LUFS, {len(mix)} samples = {len(mix)/SR:.3f} s")
