# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "scipy", "librosa", "soundfile"]
# ///
"""FOLDED | score_b: no tune until the end.  Run from anywhere: uv run sound/score_b/score.py [--name pick_score_b]

One old song, folded in half. Bowed glass climbs its first half, one note at a time, over the whole film (A B C D E);
the radio in s14 plays the second half (E F, then down D C B G#). The title shuts on the beat where the last note, A,
should come. The A is the first sound of s01, so the film loops as the song.

Every fold is a straight edge in the sound: what was ringing is cut there, what follows starts there, and one low note
sits under it. In s13 the room halves nine times and the low note climbs E1 A1 E2 A2 E3 A3 E4 A4 E5, smaller each time,
until it is the very E the radio is holding.

Writes: <name>.wav (48 kHz, 24 bit, stereo, 1062 frames), stems/{glass,breath,sub,radio}.wav (they add up to it)."""
import argparse, json, warnings
from pathlib import Path
import librosa, numpy as np, soundfile as sf
from scipy import signal
warnings.filterwarnings("ignore")

HERE = Path(__file__).resolve().parent
SR, PF, FRAMES = 48000, 2000, 1062
N = PF * FRAMES
C = json.loads((HERE / "cues.json").read_text())
rng = np.random.default_rng(37)
dB = lambda x: 10 ** (x / 20)
HZ = {}
for o in range(0, 8):
    for i, n in enumerate("C C# D D# E F F# G G# A A# B".split()):
        HZ[f"{n}{o}"] = 440 * 2 ** ((i - 9) / 12 + o - 4) * 2 ** (-2 / 1200)   # the song's tuning, 2 cents flat


def filt(x, kind, f, order=2):
    return signal.sosfilt(signal.butter(order, f, kind, fs=SR, output="sos"), x, axis=0)


def load(name, a=None, b=None):
    y, _ = librosa.load(HERE / "raw" / f"{name}.mp3", sr=SR, mono=True)
    return y[int((a or 0) * SR): int(b * SR) if b else None]


# ---- glass: real rubbed and bowed glass, evened out, retuned exactly -------------------------------------------------
class Glass:
    def __init__(self, name, a, b, f0, even=.6, hp=90):
        y = filt(load(name, a, b), "highpass", hp)
        env = np.sqrt(np.maximum(1e-9, signal.sosfiltfilt(signal.butter(2, 6, fs=SR, output="sos"), y ** 2)))
        self.y, self.f0 = y / np.maximum(env, env.max() * .05) ** even, f0
        self.y /= np.sqrt((self.y ** 2).mean())
        self.cache = {}

    def __call__(self, f, n):
        k = round(f, 2)
        if k not in self.cache:
            self.cache[k] = signal.resample(self.y, int(round(len(self.y) * self.f0 / f)))
        s, x = self.cache[k], int(.25 * SR)
        x = min(x, len(s) // 4)
        out = np.zeros(n + x)
        p, fade = 0, np.sin(np.linspace(0, np.pi / 2, x))
        while p < n:                                           # loop with equal-power joins at random places
            st = rng.integers(0, max(1, len(s) // 3)); seg = s[st: st + n + x - p].copy()
            if p: seg[:x] *= fade[:len(seg[:x])]
            if len(seg) > 2 * x and p + len(seg) < n: seg[-x:] *= fade[::-1]
            out[p:p + len(seg)] += seg[:len(out) - p]; p += max(1, len(seg) - x)
        return out[:n]


rim = Glass("glass_rim", 1.4, 9.2, 626.22)
bow = Glass("glass_bow", .9, 7.0, 776.00)
low = Glass("glass_low", .6, 5.0, 205.99, even=.8, hp=60)


def shape(n, a, r, curve=1.0):
    """attack a, release r in seconds; both are cosines, so an edge of 8 ms is an edge without a click."""
    e = np.ones(n); a, r = max(2, int(a * SR)), max(2, int(r * SR))
    a, r = min(a, n), min(r, n)
    e[:a] *= (.5 - .5 * np.cos(np.linspace(0, np.pi, a))) ** curve
    e[-r:] *= .5 + .5 * np.cos(np.linspace(0, np.pi, r))
    return e


EDGE = .008


def note(bus, src, nm, f0, f1, g, a=EDGE, r=EDGE, pan=0.0, width=.6, cents=0.0, curve=1.0, env=None):
    """One glass note from frame f0 to f1 at g dB. Centre voice plus two wide ones that shimmer on their own."""
    i, j = int(f0 * PF), min(N, int(f1 * PF)); n = j - i
    f = (HZ[nm] if isinstance(nm, str) else nm) * 2 ** (cents / 1200)
    m, s1, s2 = src(f, n), src(f, n), src(f, n)
    if src is low: r = max(r, .018)                            # a low note needs a cycle or two to end without a thump
    e = shape(n, a, r, curve) * dB(g)
    if env is not None: e = e * env(np.linspace(0, 1, n))
    p = np.asarray(pan(np.linspace(0, 1, n)) if callable(pan) else pan)
    gl, gr = np.cos((p + 1) * np.pi / 4), np.sin((p + 1) * np.pi / 4)
    k = width * .7
    bus[i:j, 0] += e * (m * gl * (1 - k * .5) + s1 * k * .7)
    bus[i:j, 1] += e * (m * gr * (1 - k * .5) + s2 * k * .7)


# ---- rooms -----------------------------------------------------------------------------------------------------------
def ir(rt, bright=5000, pre=.012, seed=1):
    r = np.random.default_rng(seed); n = int(rt * 1.1 * SR); t = np.arange(n) / SR; out = np.zeros((n, 2))
    for lo, hi, k in ((90, 400, 1.15), (400, 1500, 1.0), (1500, bright, .6)):
        x = r.standard_normal((n, 2)); x = filt(filt(x, "highpass", lo), "lowpass", hi)
        out += x * (10 ** (-3 * t / (rt * k)))[:, None]
    out = np.vstack([np.zeros((int(pre * SR), 2)), out]); return out / np.sqrt((out ** 2).sum(0)).mean()


HALL, ROOM, BOX = ir(3.6, 4500, .03, 1), ir(.55, 6000, .006, 2), ir(.16, 6000, .002, 3)


def wet(x, h, g):
    m = x[:, :1].repeat(2, 1) * .5 + x[:, ::-1] * .5
    return signal.fftconvolve(m, h, axes=0)[:len(x)] * dB(g)


def span(x, a, b, out=.012, into=0.0):
    """Keep only frames a..b of a bus, straight edges: a fold cuts the room's echo too."""
    i, j = int(a * PF), min(N, int(b * PF)); y = np.zeros_like(x); y[i:j] = x[i:j]
    k = int(out * SR); y[j - k:j] *= (.5 + .5 * np.cos(np.linspace(0, np.pi, k)))[:, None]
    if into: k = int(into * SR); y[i:i + k] *= (.5 - .5 * np.cos(np.linspace(0, np.pi, k)))[:, None]
    return y


new = lambda: np.zeros((N, 2))
glass, breath, sub, radio = new(), new(), new(), new()


def scene(a, b, h, g, fill, out=.012):
    """Glass drawn by fill(bus), in room h at g dB, cut dead at frame b."""
    global glass
    x = new(); fill(x); glass += span(x + wet(x, h, g), a, b, out)


# ---- the low note under every fold ------------------------------------------------------------------------------------
felt = load("low_drum"); felt = felt / np.abs(felt).max()


def low_note(fr, f, g, dur, soft=.006, drum=-8, dirt=1.0, pan=0.0, stop=None):
    """A sine with its first harmonics (so a phone speaker still tells you it happened), a felt hit, with only a big
    fold sagging in pitch for its first 40 ms. soft = attack in seconds, dur = time to fall 60 dB."""
    n = int(dur * SR); t = np.arange(n) / SR; i = int(fr * PF)
    ph = 2 * np.pi * np.cumsum(f * (1 + .16 * min(1, 55 / f) ** 1.6 * np.exp(-t / .018))) / SR
    x = np.sin(ph) * 10 ** (-3 * t / dur)
    for k, a, d in ((2, .50, .65), (3, .42, .5), (4, .34, .42), (5, .28, .36), (6, .22, .3), (7, .16, .26), (8, .12, .22)):
        if f * k < 900: x += dirt * a * np.sin(k * ph + k) * 10 ** (-3 * t / (dur * d))
    x *= shape(n, soft, min(.05, dur / 3))
    if drum is not None:
        d = signal.resample(felt[:int(2.5 * SR)], int(2.5 * SR * 48 / max(30, min(f, 200)))); d = filt(d, "lowpass", 900); d = d + 2.2 * filt(filt(d, "highpass", 180), "lowpass", 600)
        m = min(n, len(d)); x[:m] += d[:m] * dB(drum) * shape(m, .001, .1)
    j = min(N, i + n)
    if stop: j = min(j, int(stop * PF))
    x = x[:j - i] * dB(g); k = min(len(x), int(.012 * SR)); x[-k:] *= np.linspace(1, 0, k)
    sub[i:j, 0] += x * np.cos((pan + 1) * np.pi / 4) * 1.414; sub[i:j, 1] += x * np.sin((pan + 1) * np.pi / 4) * 1.414


# ---- breath: dry paper air, sung through glass-tuned resonances -------------------------------------------------------
air = filt(load("breath_paper", .1, 4.8), "highpass", 350)
air = air / np.sqrt(np.maximum(1e-9, signal.sosfiltfilt(signal.butter(2, 3, fs=SR, output="sos"), air ** 2)))


def breathe(fr, to, g, notes=(), up=.7, pan=0.0, curve=2.0, cut=False, hiss=-7):
    """In: swells towards `to`. up = where the top of the breath lies; cut = it stops there instead of falling."""
    i, j = int(fr * PF), int(to * PF); n = j - i
    def lay():
        s = rng.integers(0, len(air) - 1); x = np.tile(air, 3)[s:s + n]; y = filt(x, "lowpass", 5200) * dB(hiss)
        for nm in notes:
            b, a = signal.iirpeak(HZ[nm], 24, fs=SR); y = y + signal.lfilter(b, a, x) * 3.0
        return y
    t = np.linspace(0, 1, n)
    e = np.where(t < up, (t / up) ** curve, 1.0 if cut else np.cos(np.clip((t - up) / (1 - up), 0, 1) * np.pi / 2) ** 2)
    e *= shape(n, .01, .006 if cut else .03) * dB(g)
    a, b = lay(), lay()
    breath[i:j, 0] += e * (a + .5 * b) * np.cos((pan + 1) * np.pi / 4)
    breath[i:j, 1] += e * (a - .5 * b) * np.sin((pan + 1) * np.pi / 4)


# ======================================================================================================================
# s01 The song's missing last note. One breath, in and out, with the packet.
def s01(x):
    top = lambda t: .35 + .65 * np.exp(-((t - .33) / .24) ** 2)
    note(x, rim, "A4", 0, 88, -20.5, a=.08, r=.7, env=lambda t: .4 + .6 * np.exp(-((t - .24) / .2) ** 2))
    note(x, bow, "A5", 0, 60, -32, a=.25, r=.5, env=top, width=1)
    note(x, low, "A3", 0, 70, -30, a=.35, r=.8, width=.4)
scene(0, 188, HALL, -13, s01)
breathe(0, 30, -21, ("A4", "E5", "A5"), up=.8, curve=1.4)
breathe(28, 60, -25, ("A4", "E4"), up=.22, curve=1)

# s02 B rubs against A as she looks up. s03 C when the flap lets go.
def s02(x):
    note(x, rim, "A4", 60, 168, -30, a=.6, r=.02)
    note(x, rim, "B4", C["eyes_up"] - 6, 168, -27, a=.8, r=.01, pan=.25)
    note(x, rim, "C5", C["flap"], C["unfold"][0], -24, pan=-.1)
    note(x, low, "A3", 114, C["unfold"][0], -34, a=1.0)
scene(60, C["unfold"][0], HALL, -13, s02)
low_note(C["flap"], HZ["A2"], -31, .5, drum=-14)

# s04 two unfolds: D, then D with the whole song so far under it. All of it stops when the eye opens.
u1, u2 = C["unfold"]
def s04a(x):
    note(x, rim, "D5", u1, u2, -23, pan=-.15); note(x, rim, "A4", u1, u2, -28, pan=.3); note(x, low, "D3", u1, u2, -30)
def s04b(x):
    grow = lambda t: .7 + .9 * t ** 2
    for nm, g, p in (("D5", -22, .1), ("C5", -26, -.4), ("B4", -27, .4), ("A4", -27, -.2), ("D6", -36, 0)):
        note(x, bow if nm == "D6" else rim, nm, u2, C["eye_open"], g, pan=p, width=.8, env=grow)
    note(x, low, "A2", u2, C["eye_open"], -27, env=grow)
scene(u1, u2, HALL, -13, s04a); scene(u2, C["eye_open"], HALL, -11, s04b)
low_note(u1, HZ["D2"], -23, .9, stop=u2); low_note(u2, HZ["A1"], -19, 1.4, stop=C["eye_open"])

# s05 two frames of nothing, then a pin: the highest E, and only that.
scene(C["pupil"], 284, ROOM, -16, lambda x: (
    note(x, rim, "E7", C["pupil"], 282, -39, a=.002, r=.5, width=.1),
    note(x, rim, "E6", C["pupil"], 282, -33, a=.002, r=.6, width=.1)))

# s06 the air is pulled: a ringing chord played backwards into a dead stop. Then the gap where she says "e?".
def s06(x):
    pull = lambda t: 10 ** (-2.2 * (1 - t))
    for nm, src, g, p in (("E5", rim, -20, 0), ("E4", rim, -23, .4), ("B4", bow, -25, -.5), ("F5", bow, -30, .5), ("A2", low, -22, 0), ("E6", bow, -36, 0)):
        note(x, src, nm, C["air"] - 2, C["air_cut"], g, a=.05, env=pull, pan=p, width=.9)
scene(C["air"] - 2, C["air_cut"], HALL, -14, s06, out=.006)
breathe(C["air"], C["air_cut"], -15, ("E5", "B5", "E6"), up=1.0, curve=2.6, cut=True, hiss=-5)

# s07 he speaks: almost nothing, and nothing between 200 Hz and 4 kHz louder than his whisper. Out before the cicadas stop.
def s07(x):
    note(x, low, "A2", C["man_in"], C["man_out"], -33, a=1.0, r=.35, width=.5)
    note(x, low, "E3", C["man_in"] + 34, C["man_out"], -37, a=1.2, r=.35, width=.9)
    note(x, rim, "E5", 408, C["man_out"], -40, a=1.0, r=.05, width=.2)
scene(C["man_in"], C["man_out"] + 2, ROOM, -14, s07, out=.03)

# s08 a ruled line: one pitch, one level, crossing left to right. Then the sky and the hills, a chord on each side.
L0, (F1, F2) = C["sky_line"], C["sky_folds"]
scene(L0, F1, HALL, -20, lambda x: (
    note(x, rim, "E6", L0, F1, -29, a=.01, pan=lambda t: -1 + 2 * t, width=0),
    note(x, bow, "E5", L0, F1, -33, a=.01, pan=lambda t: -1 + 2 * t, width=0)))
def sky(x, a, b, tones):
    for nm, src, g, p in tones:
        note(x, src, nm, a, b, g, a=.008, pan=p, width=1, env=lambda t: 1.0 - .25 * t)
scene(F1, F2, HALL, -8, lambda x: sky(x, F1, F2, (("A2", low, -18, 0), ("E3", low, -21, .3), ("A3", low, -23, -.4), ("E4", rim, -21, .5),
    ("A4", rim, -21, -.5), ("B4", rim, -23, .7), ("C5", rim, -23, -.7), ("E5", rim, -20, 0), ("A5", bow, -29, .6), ("E6", bow, -34, -.6))))
scene(F2, 534, HALL, -7, lambda x: sky(x, F2, 534, (("F2", low, -17, 0), ("C3", low, -21, -.3), ("A3", low, -23, .4), ("E4", rim, -21, -.5),
    ("A4", rim, -21, .5), ("B4", rim, -22, -.7), ("C5", rim, -22, .7), ("E5", rim, -19, 0), ("B5", bow, -29, -.6), ("E6", bow, -32, .6))))
low_note(F1, HZ["A1"], -10.5, 2.2, drum=-5, dirt=1.3, stop=F2); low_note(F2, HZ["F1"], -9, 2.4, drum=-4, dirt=1.4, stop=534)

# s09 six people, six voices. Each fold takes one away; the last one looks at us, then goes too.
P = C["commuters"]
def s09(x):
    who = (("A3", low, -26, -.6), ("E4", rim, -26, .5), ("A4", rim, -26, -.35), ("B4", rim, -26, .35), ("C5", rim, -25, -.15), ("E5", rim, -23, 0))
    for (nm, src, g, p), end in zip(who, P): note(x, src, nm, 534, end, g, pan=p, width=.3)
scene(534, P[-1], ROOM, -14, s09)
for k, (fr, nm, p) in enumerate(zip(P, ("E2", "D2", "C2", "B1", "A1", "E1"), (-.4, .35, -.25, .2, -.1, 0))):
    low_note(fr, HZ[nm], (-24, -22.5, -21, -19.5, -18, -14)[k], (.38, .38, .38, .38, .6, .9)[k], pan=p, stop=(P + [600])[k + 1])

# s10 hurried, wrong: the glass is chopped by hand and goes off pitch at every fold, the low notes are out of tune.
W, G = C["wrong"], C["grip"]
def s10(x):
    edges = [600] + W + [G]
    for k, (a, b) in enumerate(zip(edges, edges[1:])):
        for nm, p in (("B4", -.5), ("C5", .5), ("E5", 0)):
            def chop(t, ph=rng.uniform(0, 6), hz=6.2 + 1.3 * k, d=(b - a) / 24): return .35 + .65 * np.abs(np.sin(np.pi * hz * t * d + ph)) ** .7
            note(x, bow, nm, a, b, (-31, -29, -27, -24)[k], pan=p, cents=(0, 22, -31, 47)[k] * (1 if p >= 0 else -.6), env=chop, width=.7)
scene(600, G, ROOM, -12, s10)
for fr, f, nx in zip(W, (58.8, 51.0, 63.4), W[1:] + [G]): low_note(fr, f, -20, .4, stop=nx, drum=-6)
low_note(G, HZ["E1"], -17, 1.1, soft=.03, drum=-12, stop=672)
breathe(G + 4, 672, -27, ("E4",), up=.5, curve=1)

# s11 the line again, one step quieter. The hand goes over on a note you feel more than hear. Then nothing at all.
T0, T1 = C["wrist_line"], C["wrist_tip"]
scene(T0, T1, ROOM, -18, lambda x: (
    note(x, rim, "E6", T0, T1, -34, a=.01, pan=lambda t: -.5 + t, width=0), note(x, low, "A3", 666, T1, -38, a=.8, width=.4)))
low_note(T1, HZ["A1"], -21, 1.1, soft=.035, drum=None, dirt=.8, stop=731)

# s12 one E, the most beautiful sound of the film; at the slip it becomes two halves, 11 cents apart, beating slowly.
S0, S1 = C["face_line"], C["face_slip"]
def s12(x):
    bloom = lambda t: .55 + .45 * t
    note(x, rim, "E5", 732, S1, -23, a=.12, width=.5, env=bloom); note(x, rim, "E4", 732, S1, -31, a=.3, width=.9)
    note(x, bow, "B5", S0, S1, -38, a=.5, width=.2)
def s12b(x):
    for c, p in ((5.5, -1), (-5.5, 1)):
        note(x, rim, "E5", S1, 802, -24, pan=p, cents=c, width=0); note(x, rim, "E4", S1, 802, -33, pan=-p, cents=c, width=0)
    note(x, low, "A3", S1, 802, -33, a=.6, width=.8)
scene(732, S1, HALL, -13, s12); scene(S1, C["room"][0], HALL, -13, s12b)
low_note(S1, HZ["E2"], -28, .8, soft=.02, drum=-16)
breathe(764, 800, -19, ("E5", "B5"), up=.9)

# s13 the room: all five notes of the song's climb at once, then nine folds. Each takes the outermost voices, half the
# width and half the echo, and the low note is smaller and higher, until both are one E, as thin as paper.
R = C["room"] + [C["radio_in"]]
VOICES = ("A2 E3 A3 D4 E4 A4 B4 C5 D5 E5 A5 B5 E6", "E3 A3 D4 E4 A4 B4 C5 D5 E5 A5 B5 E6", "A3 D4 E4 A4 B4 C5 D5 E5 A5 B5", "E4 A4 B4 C5 D5 E5 A5",
          "A4 B4 C5 D5 E5 A5", "B4 C5 D5 E5", "C5 D5 E5", "D5 E5", "E5")
STEPS = "E1 A1 E2 A2 E3 A3 E4 A4 E5".split()
scene(790, R[0], HALL, -12, lambda x: [note(x, rim, nm, 790, R[0], -27, a=.3, pan=p, width=.8, env=lambda t: t ** 1.5) for nm, p in (("A4", -.7), ("B4", .7), ("C5", -.4), ("D5", .4))])
for k, vs in enumerate(VOICES):
    a, b, q = R[k], R[k + 1], 1 - k / 8
    lvl = (-21, -20, -20, -20.5, -21, -22, -23.5, -25, -27)[k] - 10 * np.log10(len(vs.split()) / 8) * .6
    def seg(x):
        for i, nm in enumerate(vs.split()):
            o = int(nm[-1]); src = low if o < 4 and nm not in ("B3",) else bow if nm in ("A5", "B5", "E6") else rim
            tilt = -7 if src is bow else (2 if src is low else 0)
            note(x, src, nm, a, b, lvl + tilt, pan=q * (-1) ** i * (.3 + .6 * (i / 12)), width=q, env=lambda t: .75 + .45 * t if k < 8 else 1 - .35 * t)
    scene(a, b, HALL if k < 3 else ROOM if k < 6 else BOX, (-7, -8, -10, -10, -11, -13, -14, -15, -16)[k], seg)
    low_note(a, HZ[STEPS[k]], (-7, -8, -9, -10.5, -13, -15.5, -18, -20, -23)[k], (2.2, 1.8, 1.3, .9, .6, .4, .28, .2, .15)[k],
             drum=(-3, -4, -5, -7, -9, -12, None, None, None)[k], dirt=(1.2, 1.2, 1.1, .9, .7, .6, .5, .4, .3)[k], stop=b)

# s14-s16 the radio. Bar line of the denied last note = the frame where the title shuts.
IN, OUT = C["radio_in"], C["title_shut"]
SONG_A = 12.030                                               # seconds into tune_b.mp3 where the final A minor would begin
st, _ = librosa.load(HERE / "raw" / "tune_b.mp3", sr=SR, mono=False)
n = (OUT - IN) * PF; s0 = int(SONG_A * SR) - n; st = st[:, s0:s0 + n].T
t = np.arange(n) / SR
mono = st.mean(1)
wow = .0011 * np.sin(2 * np.pi * .55 * t + 1) / (2 * np.pi * .55) + .0004 * np.sin(2 * np.pi * 6.1 * t) / (2 * np.pi * 6.1)
old = np.interp(np.arange(n) + (wow - wow[0]) * SR, np.arange(n), mono)
old = filt(filt(old, "highpass", 300, 3), "lowpass", 3300, 4)
for f, q, g in ((820, 2.0, .5), (1900, 2.5, .45)):
    b_, a_ = signal.iirpeak(f, q, fs=SR); old = old + g * signal.lfilter(b_, a_, old)
old /= np.sqrt((old ** 2).mean()); old = np.tanh(old * .55) / .55
stat = load("radio_static"); stat = np.tile(stat / np.sqrt((stat ** 2).mean()), 2)[:n]; stat = filt(filt(stat, "highpass", 400), "lowpass", 4200)
small = (old * dB(-25) + stat * dB(-47))[:, None] * np.array([[.86, 1.0]])
small = small + wet(small, ROOM, -9)
# As the shelves come into view the song unfolds: from a small speaker on a shelf to the whole warm room.
full = st / np.sqrt((st ** 2).mean()) * dB(-23.5)
u = np.clip((np.arange(n) / PF + IN - 958) / (1026 - 958), 0, 1); u = u * u * (3 - 2 * u)
song = small * np.cos(u * np.pi / 2)[:, None] ** .8 + full * np.sin(u * np.pi / 2)[:, None] ** 1.3
song *= (shape(n, .02, .010) * dB(3.5 * np.clip((np.arange(n) / PF + IN - 978) / 60, 0, 1)))[:, None]
radio[IN * PF:OUT * PF] += song

# Her eye, one soft A. Then the shelves: a small glass note for each eye, in the song's own chord and time. When the
# hand touches the packet they all hold their breath; the chord stays under the title until it shuts.
E0, E1 = C["eyes"]
def s14(x):
    note(x, rim, "A5", C["navy_eye"] - 3, 948, -35, a=.18, r=.9, width=.3)
    grid = np.arange(906, E1, 4.5); grid = grid[grid >= E0]
    for k, fr in enumerate(grid):
        pool = ("D5", "F5", "A5", "D6") if fr < 978 else ("E5", "G#5", "B5", "E6", "D6")
        note(x, rim, pool[(k * 3 + k // 4) % len(pool)], fr, min(OUT, fr + 20), -37 + 6 * k / len(grid), a=.012, r=.6, pan=(-.9, .5, -.3, .85, -.6, .2)[k % 6], width=.2)
    for nm, g, p in (("E4", -33, 0), ("B4", -34, -.6), ("D5", -35, .6), ("G#5", -36, -.3), ("E6", -40, .3)):
        note(x, bow if nm in ("G#5", "E6") else rim, nm, 978, OUT, g, a=2.0, pan=p, width=1, env=lambda t: .5 + .9 * t ** 2)
    note(x, rim, "G#4", 1012, OUT, -23, a=.8, width=.7, env=lambda t: .5 + .5 * t); note(x, low, "E3", 1026, OUT, -29, a=.5, width=.5)
scene(C["navy_eye"] - 3, OUT, HALL, -10, s14, out=.010)
for a, p in ((960, -.7), (972, .6), (984, -.2), (992, .3)): breathe(a, E1, -22, ("E5", "B5"), up=1.0, curve=1.6, cut=True, pan=p)
low_note(OUT, HZ["A1"], -15, .42, soft=.004, drum=-4)          # shut. Half a second of nothing, and the A comes in s01.

# ---- out -------------------------------------------------------------------------------------------------------------
ap = argparse.ArgumentParser(); ap.add_argument("--name", default="pick_score_b"); ap.add_argument("--peak", type=float, default=-3.0)
ap.add_argument("--no-stems", action="store_true"); a = ap.parse_args()
sub = np.tanh(sub * 1.1) / 1.1
glass = filt(glass, "lowpass", 7500)                          # rubbed glass squeaks above this, and it bites on a phone
stems = dict(glass=glass, breath=breath, sub=sub, radio=radio)
for k in stems: stems[k] = filt(stems[k], "highpass", 24)
total = sum(stems.values())
g = dB(a.peak) / np.abs(signal.resample_poly(total, 2, 1, axis=0)).max()
(HERE / "stems").mkdir(exist_ok=True)
if not a.no_stems:
    for k, x in stems.items(): sf.write(HERE / "stems" / f"{k}.wav", x * g, SR, "PCM_24")
sf.write(HERE / f"{a.name}.wav", total * g, SR, "PCM_24")
print(f"{a.name}.wav {len(total) / SR:.4f} s, gain {20 * np.log10(g):+.1f} dB")
