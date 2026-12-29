# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "scipy", "soundfile"]
# ///
"""FOLDED | foley for s01-s07 (frames 0-444). From films/folded:  uv run sound/foley_1/build.py

Cuts and shapes the recordings in raw/ into finished sounds, writes them dry as 48 kHz 24-bit stereo files, places them on
the film's frames (CUES below; edit a frame there and run again) and writes:
  pick_*.wav       one file per sound; `sync` in cues.json is the second inside the file that must land on `frame`
  cues.json        frame, level, pan and room send of every sound
  cues.toml        the same list in the format of sound/mix.py
  stem_dry.wav, stem_room.wav, stem.wav    everything in place, frames 0-444 (18.5 s): dry, only the room, both
Mouth sounds follow sound/voice_man/timing.json when it exists, else MORAE below."""
import json
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

sys.path.insert(0, str(Path(__file__).parent))
from lib import *

END = 444
SOUNDS = {}


def sound(f):
    SOUNDS[f.__name__] = f
    return f


# ------------------------------------------------------------------------------------------------ the brass bell
# The same bell that dings in s14. Partials, levels and decays as measured by sound/end/src/fit.py on foley_2's real desk bell take.
# (Hz, level dB, seconds to fall 60 dB, split between the two halves of the mode in Hz)
MODES = [(1050.4, 0, 5.78, .6), (2758.5, -1.7, 3.47, .8), (4929.7, 1, .93, 1.1), (5134.3, 5.5, 1.90, 1.0), (7694.3, -10.3, .55, 1.5), (8872.8, 6, .68, 1.6)]


def ring(hard, seconds, damp=1.0, key="ding"):
    """One touch of the clapper. hard 0-1 opens the upper modes; damp < 1 is a clapper that stays near the brass."""
    g = rng(key); t = np.arange(int(seconds * SR)) / SR; y = np.zeros((len(t), 2))
    for i, (f, a, d, sp) in enumerate(MODES):
        a = a - (1 - hard) * 8 * np.log2(f / 1050)
        for side, h in ((-1, 1.0), (1, .3)):
            w = np.sin(2 * np.pi * (f + side * sp / 2) * t + .4 * i) * 10 ** (-3 * t / (d * damp)) * h * lin(a)
            p = side * .18 * (1 + i * .3)
            y += np.stack([w * np.sqrt(.5 * (1 - p)), w * np.sqrt(.5 * (1 + p))], 1)
    n = int(.0012 * SR); y[:n] *= np.linspace(0, 1, n)[:, None]
    return y


def clicks():
    """The clapper's own small brass contacts, cut from the recorded tremble."""
    x = raw("bell_tremble_a"); at = [.755, .953, 1.051, 1.141, 1.344, 1.434, 1.524, 1.614, 1.704, 1.794, 2.133, 2.223]
    out = []
    for a in at:
        c = fade(x[int((a - .002) * SR):int((a + .055) * SR)], .001, .03); out.append(c / np.abs(c).max())
    return out


def tremble(seconds, env, rate, key, ringing=.10, click=-9, damp=.05):
    """Loose clapper chatter: uneven touches, `env` = [(s, dB)], `rate` = [(s, touches per second)]."""
    g = rng(key); C = clicks(); y = silence(seconds + .8); t = .012; k = 0
    while t < seconds:
        v = lin(np.interp(t, *zip(*env))) * g.uniform(.45, 1.0) * (1.25 if k % 3 == 0 else .8)
        hard = np.clip(.5 + .45 * v, 0, .9)
        y = put(y, ring(hard, .75, damp + ringing * v, f"{key}{k}") * v * .5, t)
        y = put(y, speed(C[int(g.integers(len(C)))], g.uniform(.86, 1.1)) * v, t, click)
        t += np.clip(g.normal(1, .24), .55, 1.6) / np.interp(t, *zip(*rate)); k += 1
    return y


@sound
def bell_tremble():
    """s01. The desk bell shivers while the packet swells: starts as one touch, thickens, thins out, stops."""
    y = tremble(1.62, [(0, -13), (.3, -5), (.68, 0), (1.05, -8), (1.62, -24)], [(0, 9), (.35, 15), (.75, 18), (1.2, 13), (1.62, 7)], "trem")
    return fade(hp(y, 500), .001, .35), .68


@sound
def bell_shiver():
    """s06. The same bell: three or four uneven touches as the air goes past it."""
    y = tremble(.52, [(0, -9), (.16, 0), (.34, -6), (.52, -14)], [(0, 7), (.52, 6)], "shiv5")
    return fade(hp(y, 500), .001, .3), .16


# ------------------------------------------------------------------------------------------------ s01, the packet breathes
@sound
def cloth_breath():
    """s01. The wool swells for 0.75 s, then sinks and settles: one breath, taken from one unbroken recording."""
    x = speed(lp(hp(raw("cloth_rustle", 3.64, 5.4), 240), 5000, 1), .84); x /= np.abs(x).max()
    x = shape(x, [(0, -8), (.35, 0), (.73, 1), (1.05, 0), (1.6, 1), (2.05, -4)])
    y = put(silence(2.0), fade(x, .05, .3), 0)
    body = lp(hp(raw("finger_graze", .1, 2.05), 300), 1300, 1); body /= np.abs(body).max()     # the weight of the cloth
    y = put(y, fade(shape(body, [(0, -16), (.72, 0), (.95, -14), (1.45, -7), (1.9, -20)]), .05, .3), 0, -9)
    fib = raw("cloth_swell_c"); g = rng("fib")                                                   # single fibres giving way
    for t, a, v in ((.20, .693, -15), (.36, .783, -11), (.49, .902, -11), (.58, 1.012, -9), (.655, 1.119, -7), (.72, 1.249, -6), (.80, 1.894, -10), (1.30, 1.363, -14), (1.52, 1.746, -14)):
        c = fade(fib[int((a - .004) * SR):int((a + .07) * SR)], .002, .04); c = lp(speed(c / np.abs(c).max(), g.uniform(.55, .72)), 4200, 1)
        y = put(y, pan(width(c, .3), g.uniform(-.3, .3)), t, v)
    return fade(tame(y, -7, 3), .015, .2), .75


@sound
def tag_stir():
    """s01. The card tag turns a few millimetres on the wood."""
    x = hp(raw("tag_stir", 2.66, 3.32), 160); return fade(gate(x, -62), .02, .06), attack(x)


@sound
def tag_settle():
    """s01. The tag comes to rest: smaller, one edge."""
    x = hp(raw("tag_stir", 5.2, 5.5), 480, 4); return fade(gate(tame(x), -62), .003, .12), attack(x)


def ticks(name, at, times, key, k=1.0, tail=.05, low=600):
    x = raw(name); g = rng(key); y = silence(.01)
    for i, (t, v) in enumerate(times):
        a = at[i % len(at)]; c = fade(x[int((a - .003) * SR):int((a + tail) * SR)], .0015, tail * .6); c /= np.abs(c).max()
        y = put(y, speed(hp(c, low), k * g.uniform(.94, 1.06)), t, v)
    return y


@sound
def twine_tighten():
    """s01. Cotton string taking the strain of the swelling cloth: seven dry ticks that crowd together."""
    y = ticks("string_creak", [.57, .724, .814, .949, 1.093, 1.204, 1.361], [(0, -12), (.13, -9), (.235, -7), (.32, -4), (.385, -3), (.44, 0), (.485, -5)], "tight", .55)
    return fade(tame(lp(y, 4200, 1)), .001, .03), .44


# ------------------------------------------------------------------------------------------------ s02, she leans in
@sound
def uniform_lean():
    """s02. Heavy wool uniform leaning in."""
    r = speed(raw("cloth_rustle", .72, 1.62), .8); y = r / np.abs(r).max()                       # shoulder and sleeve
    r = speed(raw("cloth_rustle", 2.25, 2.95), .9); y = put(y, fade(r / np.abs(r).max(), .1, .2), .5, -5)
    x = hp(raw("uniform_lean", .02, .655), 420, 4); y = put(y, fade(x / np.abs(x).max(), .1, .15), .12, -7)
    return fade(tame(lp(hp(y, 240), 4800, 1), -8, 4), .08, .2), .66


@sound
def counter_creak():
    """s02. One old board of the counter takes her weight."""
    x = raw("uniform_lean"); y = silence(.01); g = rng("creak")
    for i, (a, t, v) in enumerate(((1.548, 0, -13), (2.25, .052, -9), (2.443, .097, -5), (2.646, .137, -1), (2.784, .176, 0), (2.908, .222, -4), (3.01, .28, -9), (3.302, .352, -15))):
        c = x[int((a - .003) * SR):int((a + .085) * SR)]; c = fade(c / np.abs(c).max(), .002, .06)
        y = put(y, speed(hp(c, 190), .84 + .03 * i), t, v)
    return fade(lp(y, 3800, 1), .001, .06), .16


@sound
def button_tick():
    """s02. A brass button touches the counter's edge."""
    x = raw("button_tick", 4.04, 4.2); x = hp(x, 500); x = put(x, ring(.5, .12, .05, "btn") * .05, attack(x)); return fade(x, .002, .06), attack(x)


@sound
def hair_strands():
    """s02. A few strands fall forward as her head tilts."""
    x = lp(hp(raw("hair_lift_b", 1.72, 2.62), 1500), 11000, 1)
    return fade(shape(width(x, .7), [(0, -14), (.42, 0), (.9, -20)]), .15, .3), .44


# ------------------------------------------------------------------------------------------------ s03, the string
@sound
def finger_wool():
    """s03. A fingertip crosses the wool."""
    x = lp(hp(raw("finger_graze", .35, 1.12), 350), 8000, 1); return fade(shape(x, [(0, -12), (.45, 0), (.75, -10)]), .06, .16), .45


@sound
def string_slip():
    """s03. The bow is drawn: woven cotton rubs through its own loop, faster, and is free (the end of the rub is the sync point)."""
    x = lp(hp(raw("lace_untie", 3.735, 4.52), 900), 7000, 1); x = speed(x / np.abs(x).max(), 1.1)
    x = shape(x, [(0, -11), (.25, -9), (.45, -5), (.6, 1), (.69, 5)]); y = fade(fibre(x, 38, 6, "slip"), .02, .008); e = len(y) / SR
    b = lp(hp(raw("cloth_rustle", 3.8, 4.5), 300), 2500, 1); y = put(y, fade(b / np.abs(b).max(), .1, .02), e - len(b) / SR, -6)
    y = put(y, ticks("string_creak", [3.509], [(0, 0)], "free", .5, .06, 400), e - .006, 0)
    return fade(tame(y, -6, 3), .005, .04), e - .003


@sound
def twine_fall():
    """s03. The loose string drops on the wood: soft, light, no weight."""
    b = lp(hp(raw("tag_stir", 4.78, 5.02), 400), 4500, 1); y = fade(b / np.abs(b).max(), .004, .14)
    y = put(y, ticks("button_tick", [3.54, 1.857, .189], [(0, -4), (.052, -10), (.088, -14), (.15, -18)], "fall", 1.1, .03, 700), 0)
    return fade(tame(lp(y, 3600, 1), -8, 4), .001, .06), .003


@sound
def tag_drop():
    """s03. The card tag lands: flat tap, the brass eyelet, one small bounce."""
    x = raw("tag_drop", .28, .9); a = attack(x)
    y = fade(x[int(max(0, a - .003) * SR):int((a + .15) * SR)], .002, .05) * .9                # tap
    y = put(y, fade(raw("tag_drop", .452, .56), .002, .05), .118, -11)                         # bounce
    y = put(y, fade(hp(raw("tag_drop", .69, .78), 1500), .001, .05), .205, -4)                 # eyelet rolling to rest
    y = put(y, fade(hp(raw("tag_drop", .89, .97), 1500), .001, .05), .262, -8)
    return fade(tame(lp(hp(y, 180), 9500, 1), -6, 4), .001, .08), .003


@sound
def flap_lift():
    """s03. The first flap comes up: five ticks at the stiff edge, then wool peeling off wool. The crease itself is folds'."""
    y = hp(raw("flap_lift", 1.55, 3.98), 260); y = gate(y, -58, 24)
    y = shape(y, [(0, 0), (.9, -1), (1.3, -3), (2.0, -6), (2.43, -16)]); y = lp(y, 9000, 1)
    y = np.concatenate([y[:int(.62 * SR)], y[int(1.0 * SR):int(1.75 * SR)]])
    j = int(.62 * SR); n = int(.012 * SR); y[j - n:j] *= np.linspace(1, 0, n)[:, None]; y[j:j + n] *= np.linspace(0, 1, n)[:, None]
    return fade(y, .003, .35), .02


# ------------------------------------------------------------------------------------------------ s04, two unfolds
def flop(a, b, hit, k, key):
    x = raw("unfold_flop_b", a, b); y = speed(hp(x, 60), k)
    air = lp(hp(raw("palm_press_b", 3.3, 4.6), 700), 5200, 1); air /= np.abs(air).max()          # paper body on top of the cloth
    h = hit / k; m = int(h * SR); up = air[:m] if m <= len(air) else air
    up = shape(up, [(0, -26), (h * .7, -10), (h, -3)])
    y = y / np.abs(y).max(); y = put(y, fade(up, .03, .02), h - len(up) / SR, -7)
    slap = raw("eye_snap_a", 3.96, 4.05); slap = fade(speed(slap / np.abs(slap).max(), .62), .001, .06)
    y = put(y, slap, h - .004, -2)
    y = put(y, fade(bell_eq(hp(raw("unfold_flop_a", 4.55, 4.85), 250), 1400, 3), .004, .22), h - .002, -2)
    return width(bell_eq(hp(y, 90), 1800, 3, .7), .7)


def land(name, lo, hi):
    """Second at which the panel lands: the loudest 10 ms of a recording between lo and hi."""
    e = envelope(raw(name, lo, hi), 4); return lo + int(e.argmax()) / SR


@sound
def unfold_1():
    """s04. First panel swings over and lands flat."""
    h = land("unfold_flop_b", 2.3, 2.6); return fade(flop(2.02, 2.95, h - 2.02, 1.12, "u1"), .02, .25), (h - 2.02) / 1.12


@sound
def unfold_2():
    """s04. Second panel: larger, lower, his whole width."""
    h = land("unfold_flop_b", 4.3, 4.7); return fade(flop(3.98, 4.95, h - 3.98, .88, "u2"), .02, .3), (h - 3.98) / .88


@sound
def palm_press():
    """s04. Her palm smooths the sheet: mostly the paper giving in small dry crumples, a little skin."""
    y = silence(.8)
    for a, b, t, v in ((1.33, 1.62, .0, -7), (2.66, 3.02, .16, -2), (3.06, 3.42, .34, 0), (4.70, 4.98, .54, -8)):
        c = lp(hp(raw("mouth_a", a, b), 350), 5500, 1); y = put(y, fade(c / np.sqrt((c ** 2).mean()), .05, .12), t, v)
    y /= np.abs(y).max(); x = lp(hp(raw("palm_press_b", 1.72, 2.5), 420), 3600, 1); x = fibre(x / np.abs(x).max(), 26, 10, "palm")
    return fade(tame(put(y, x, 0, -10), -8, 4), .05, .2), .40


@sound
def lens_tick():
    """s04. The flat spectacles touch the counter: two glassy ticks."""
    y = ticks("lens_tick", [2.391, 3.243], [(0, 0), (.071, -9)], "lens", .74, .045, 1500); return fade(y, .001, .03), .004


# ------------------------------------------------------------------------------------------------ s05, the eye
@sound
def eye_snap():
    """s05. The flat eye snaps open: two dry paper clicks 21 ms apart (lid leaves the cheek, lid strikes the crease)."""
    x = raw("eye_snap_b"); a = attack(x[int(.9 * SR):int(.97 * SR)]) + .9
    main = fade(x[int((a - .002) * SR):int((a + .12) * SR)], .0008, .09); main /= np.abs(main).max()
    y = put(silence(.05), main, .021)
    c = raw("eye_snap_a", 5.483, 5.53); c = fade(c / np.abs(c).max(), .0008, .03); y = put(y, speed(c, 1.15), 0, -7)
    low = raw("eye_snap_a", 3.965, 4.07); low = fade(low / np.abs(low).max(), .001, .07); y = put(y, speed(low, .8), .021, -5)
    y = put(y, fade(hp(raw("lens_tick", 2.388, 2.43), 2500), .0005, .03), .034, 0)              # the lens in front of it
    return fade(tame(bell_eq(y, 2600, 3), -8, 8, .3), .0005, .05), .023


@sound
def thump_eye():
    """s05. Under the snap: a fingertip on a very large sheet of paper. Felt, not heard, on a phone only its paper edge."""
    x = raw("drum_paper", 3.82, 4.4); a = attack(x); x = speed(x[int(max(0, a - .004) * SR):], .9)
    skin = lp(hp(raw("eye_snap_a", 3.965, 4.07), 180), 900, 1); x = x / np.abs(x).max()
    x = put(x, fade(speed(skin / np.abs(skin).max(), .55), .002, .1), 0, -7)
    return fade(hp(x, 38), .002, .25), .005


@sound
def pupil_shrink():
    """s05. The pupil tightens to a point: paper ticks, closer, higher and smaller until there is no room left."""
    at = [2.015, 2.145, 2.268, 2.428, 2.905, 3.023, 3.303, 3.578]; x = raw("pupil_shrink"); y = silence(.01); t = 0.; i = 0; T = .74
    while t < T:
        u = t / T; a = at[i % len(at)]; c = fade(x[int((a - .002) * SR):int((a + .03) * SR)], .001, .02); c = hp(c / np.abs(c).max(), 700)
        y = put(y, pan(speed(c, .5 * 3.2 ** u), .25 * (-1) ** i * (1 - u)), t, -1 - 15 * u ** 1.6 - (3 if i % 2 else 0))
        t += .062 * (.17 ** u); i += 1
    return fade(y, .001, .012), 0.


# ------------------------------------------------------------------------------------------------ s06, the air is pulled
@sound
def air_pull():
    """s06. All the air in the room goes to the counter, and is shut off."""
    x = raw("air_pull_b", .92, 2.36); e = envelope(x, 3); i = int(np.nonzero(e > e.max() * .5)[0][-1]) + 1; x = x[:i]
    x = lp(hp(x, 170), 3400, 2); x = bell_eq(x, 700, 4, .8); x = shape(x / np.abs(x).max(), [(0, -12), (len(x) / SR - .35, -4), (len(x) / SR, 0)])
    g = rng("air"); n = g.standard_normal((len(x), 2)); u = np.linspace(0, 1, len(x)); y = np.zeros_like(x)         # plain air under it, opening upwards
    for f, a, b in ((420, 1., .8), (900, .5, 1.), (1800, .15, .9), (3400, .02, .6)):
        y += filt(n, "band", [f * .7, f * 1.45], 1) * (a + (b - a) * u)[:, None]
    y = width(y, .8) * (u ** 2.2)[:, None]; x = x / np.abs(x).max() + y / np.abs(y).max() * .75
    return fade(tame(x, -5, 3), .3, .006), len(x) / SR


@sound
def hair_lift():
    """s06. Her hair rises: dry, silky, strand by strand, from both sides."""
    x = lp(hp(raw("hair_lift_b", .25, 2.34), 900), 7000, 1); x = speed(x, 1.35); x = np.stack([fibre(x, 30, 12, "hl")[:, 0], fibre(x, 30, 12, "hr")[:, 1]], 1)
    return fade(shape(x, [(0, -16), (.9, -6), (1.36, 0), (1.54, -14)]), .3, .12), 1.36


@sound
def notices_lift():
    """s06. The notices on the wall and the tags on their strings lift, one after another across the room, and hang still."""
    x = raw("sheet_lift"); y = silence(1.7); takes = [(1.30, 1.72), (2.08, 2.45), (2.50, 2.88), (3.68, 3.92), (3.92, 4.38), (4.68, 4.98), (5.02, 5.35)]
    for i, (t, p, k, v) in enumerate(((.05, -.7, 1.15, -8), (.17, .5, 1.3, -7), (.27, -.35, .95, -3), (.36, .75, 1.1, -4), (.44, .1, 1.25, 0), (.55, -.8, 1.4, -5), (.66, .4, 1.0, -6), (.80, -.2, 1.5, -10), (.97, .65, 1.35, -13))):
        a, b = takes[(i * 3) % len(takes)]; c = lp(hp(x[int(a * SR):int(b * SR)], 380), 6500, 1); c = tame(fade(speed(c / np.abs(c).max(), k), .03, .1), -8, 3)
        y = put(y, pan(c, p), t, v)
    return fade(y, .02, .3), .55


# ------------------------------------------------------------------------------------------------ s07, the paper mouth
# (seconds after the start of s07, mora, strength dB). Replaced by sound/voice_man/timing.json when it lands.
MORAE = [(.30, "ta", 0), (.52, "no", -3), (.74, "mu", -5), (1.55, "ta", -1), (1.74, "ta", -2), (1.92, "n", -6), (2.08, "de", -2), (2.30, "ku", -3),
         (2.50, "re", -5), (3.42, "mi", -3), (3.60, "tsu", -2), (3.78, "ka", -1), (3.98, "ru", -6)]
VOWEL = {"a": .92, "i": 1.28, "u": .74, "e": 1.1, "o": .8, "n": .7, "m": .7, "k": 1.0, "s": 1.2, "r": .95, "t": .9}
FLEX = [("paper_grip", q) for q in (.5, .62, 1.05, 1.55, 3.3, 3.48, 3.62, 3.8)]
SNAPS = [("mouth_unstick", t) for t in (.843, 1.076, 1.376, 1.668, 2.018, 2.413, 2.582, 2.976, 3.281, 3.55, 4.102)]


def morae():
    """[(second after the start of s07, sound, strength dB)] from the voice's own mouth list; sounds under 48 ms apart become one."""
    p = HERE.parent / "voice_man" / "timing.json"
    if not p.exists():
        return MORAE
    out = []
    for m in json.loads(p.read_text())["mouth"]:
        w = m["sound"]
        if not w:
            continue
        if w[0] == "(":
            w, v = "hu", -16                                                       # air: the lips only just part
        else:
            v = float(np.clip(12 * np.log10(max(m["open"], .1) / .6), -7, 0))
        if out and m["t"] - out[-1][0] < .048:
            a = out[-1]; w = a[1] + w if len(a[1] + w) == 2 else max(a[1], w, key=len); out[-1] = (a[0], w, max(a[2], v)); continue
        out.append((m["t"], w, v))
    return out


def line(name):
    """The sounds of one spoken line, first syllable first: a breath before the line is left out, so the file can hang on the voice."""
    p = HERE.parent / "voice_man" / "timing.json"; span = {"tanomu": (0, 1.2), "tatande": (1.2, 3.0), "mitsukaru": (3.0, 9)}[name]
    if p.exists():
        span = next((q["start"] - .05, q["end"] + .02) for q in json.loads(p.read_text())["lines"] if q["id"] == name)
    return [q for q in morae() if span[0] <= q[0] <= span[1]]


def mouth(seq, key):
    """Lips of creased paper: each mora flexes the sheet (vowel sets its size), hard consonants part it with a tick, m and n press it."""
    g = rng(key); t0 = seq[0][0]; y = silence(seq[-1][0] - t0 + .45); lead = .06
    for i, (t, m, v) in enumerate(seq):
        t = t - t0 + lead; nxt = seq[i + 1][0] - t0 + lead if i + 1 < len(seq) else t + .3
        d = float(np.clip(nxt - t, .10, .3)); n, a = FLEX[int(g.integers(len(FLEX)))]; k = VOWEL[m[-1]]
        c = hp(raw(n, a, a + d * k + .03), 350); c = tame(c / np.sqrt((c ** 2).mean()) * .10, -7, 4); c = speed(c, k)
        soft = m[0] in "mnhr"
        c = shape(c, [(0, -15 if soft else -3), (.02 if not soft else .06, 0), (d * .45, -8), (d * .9, -24)])
        y = put(y, pan(width(fade(c, .008, .05), .5), g.uniform(-.12, .12)), t - .012, v)
        if not soft:
            for j in range(2 if m[0] in "tdk" else 1):
                n, a = SNAPS[int(g.integers(len(SNAPS)))]; c = fade(raw(n, a - .003, a + .045), .001, .03); c = tame(lp(hp(c / np.abs(c).max(), 450), 3600, 2), -8, 6)
                y = put(y, speed(c, k * g.uniform(.7, .85)), t - .004 + j * g.uniform(.028, .05), v - 12 - 7 * j)
        else:
            c = raw("mouth_d", 2.365, 2.47); c = fade(lp(hp(c / np.abs(c).max(), 250), 2600, 1), .012, .07); y = put(y, speed(c, .9 + .3 * k), t, v - 13)
    return fade(lp(tame(y, -8, 4), 6500, 1), .004, .12), lead


@sound
def mouth_tanomu():
    """s07. "tanomu......" """
    return mouth(line("tanomu"), "tanomu")


@sound
def mouth_tatande():
    """s07. "tatande kure." """
    return mouth(line("tatande"), "tatande")


@sound
def mouth_mitsukaru():
    """s07. "mitsukaru." """
    return mouth(line("mitsukaru"), "mitsukaru")


@sound
def mouth_unstick():
    """s07. Before the first word his lips have to come apart."""
    x = hp(raw("mouth_unstick", 2.0, 2.62), 500); x = lp(x, 7500, 1); x = tame(speed(x, .78), -10, 5)
    return fade(shape(x, [(0, -4), (.1, -6), (.5, -3), (.7, -12)]), .002, .15), .02


@sound
def mouth_close():
    """s07. Lips laid back flat."""
    x = raw("mouth_d", 2.33, 2.62); x = lp(hp(x, 260), 4200, 1); return fade(x, .01, .16), attack(x)


@sound
def paper_throat():
    """s07. Breath in a paper throat; sits under the words (duck it with his voice or leave it out)."""
    x = raw("paper_throat", .5, 2.6); x = lp(hp(x, 700), 6000, 1); x = width(x, .35); g = rng("flap"); t = np.arange(len(x)) / SR
    f = np.cumsum(23 + 6 * np.interp(t, np.linspace(0, t[-1], 24), g.standard_normal(24))) / SR                    # the slit's edges flutter
    x *= (.62 + .38 * np.sin(2 * np.pi * f) ** 3)[:, None]
    return fade(x, .4, .7), 1.0


@sound
def roll_eye():
    """s07. The flat eye slides round behind the lens to the window, and stops."""
    x = raw("eye_roll", 2.0, 2.66); e = attack(x[int(.55 * SR):]) + .55; x = lp(hp(x, 330), 7500, 1)
    y = shape(x, [(0, -12), (.3, -3), (e - .02, 0), (e - .002, 0), (e, -9), (.66, -14)]); return fade(tame(y, -6, 4), .06, .04), e


# ------------------------------------------------------------------------------------------------ guest for s10
@sound
def grip():
    """s10 (extra, asked for by mix_a). His flat paper hand claps round her wrist and tightens. Not in the stem."""
    x = raw("paper_grip"); a = attack(x[int(.9 * SR):int(1.0 * SR)]) + .9
    y = fade(x[int((a - .003) * SR):int((a + .17) * SR)], .001, .08); y /= np.abs(y).max()
    c = hp(x[int(3.24 * SR):int(4.19 * SR)], 200); c = shape(speed(c / np.abs(c).max(), 1.35), [(0, -2), (.3, -3), (.69, -9)]); y = put(y, fade(c, .04, .02), .05, -4)
    e = raw("mouth_c"); g = rng("grip")                                                         # the old paper creaks as it holds
    for i, (t, q) in enumerate(((.30, 3.942), (.375, 4.286), (.44, 4.377), (.50, 4.575), (.555, 4.665), (.62, 4.8))):
        k = e[int((q - .003) * SR):int((q + .05) * SR)]; y = put(y, speed(fade(k / np.abs(k).max(), .001, .03), .9 - .04 * i), t, -8 - i)
    return fade(y, .001, .08), .003


# ------------------------------------------------------------------------------------------------ where everything goes
# sound: [(frame, level in LUFS of its loudest 200 ms, pan, room send dB)]
CUES = [
    ("cloth_breath", 18, -26, .05, -16), ("bell_tremble", 18, -26, -.45, -12), ("twine_tighten", 17, -32, .15, -16), ("tag_stir", 21, -31, .25, -16), ("tag_settle", 43, -34, .25, -16),
    ("uniform_lean", 75, -33, 0, -14), ("counter_creak", 80, -34, -.15, -10), ("button_tick", 88, -37, .1, -12), ("hair_strands", 100, -41, .1, -20),
    ("finger_wool", 122, -34, 0, -20), ("string_slip", 135, -29, .05, -18), ("twine_fall", 138, -36, .15, -14), ("tag_drop", 142, -28, .25, -12), ("flap_lift", 154, -31, -.05, -16),
    ("unfold_1", 192, -23, -.15, -11), ("palm_press", 204, -35, -.1, -16), ("unfold_2", 221, -21, .1, -10), ("lens_tick", 225, -38, .05, -12), ("palm_press", 236, -38, .1, -16),
    ("eye_snap", 255, -19, 0, -15), ("thump_eye", 255, -27, 0, -12), ("pupil_shrink", 259, -31, 0, -22),
    ("air_pull", 314, -25, 0, -18), ("hair_lift", 311, -34, 0, -24), ("notices_lift", 299, -35, -.1, -12), ("bell_shiver", 303, -33, -.45, -12),
    ("mouth_unstick", 339, -32, 0, -24), ("mouth_tanomu", None, -28, 0, -24), ("mouth_tatande", None, -27, 0, -24), ("roll_eye", 413, -31, 0, -22), ("mouth_mitsukaru", None, -27, 0, -24), ("mouth_close", 441, -34, 0, -20),
    ("paper_throat", 362, -40, 0, -24)]
S07 = 336


def main():
    rows, seen = [], {}
    dry = silence(END / FPS + 1.0); wet = dry.copy()
    def write(name, x):                                                                    # whole files only: a mixer may be reading
        q = HERE / "work" / f"{name}.tmp.wav"; q.parent.mkdir(exist_ok=True); sf.write(q, x, SR, subtype="PCM_24"); q.replace(HERE / f"{name}.wav")
    for name, fn in SOUNDS.items():
        x, sync = fn(); L = loud(x); pk = np.abs(x).max(); g = lin(-3) / pk                      # files: peak at -3 dBFS
        x = x * g; seen[name] = (x, sync); write(f"pick_{name}", x)
    first = {f"mouth_{q}": line(q) for q in ("tanomu", "tatande", "mitsukaru")}
    for name, frame, level, p, send in CUES:
        frame = frame if frame is not None else round(S07 + first[name][0][0] * FPS, 2)
        x, sync = seen[name]; g = level - loud(x); y = pan(x, p) * lin(g); at = frame / FPS - sync
        dry = put(dry, y, at); wet = put(wet, room(y, send), at)
        shot = 1 + sum(frame >= c for c in (60, 114, 174, 246, 282, 336))
        rows.append(dict(file=f"pick_{name}.wav", shot=f"s{shot:02d}", frame=frame, sync=round(sync, 4), start_frame=round(frame - sync * FPS, 2), gain_db=round(g, 1), lufs=level, pan=p, room_db=send, len=round(len(x) / SR, 3), note=" ".join(SOUNDS[name].__doc__.split())))
    n = END * PF; m = int(.02 * SR)
    for name, x in (("stem_dry", dry), ("stem_room", wet), ("stem", dry[:n] + wet[:n])):
        x = x[:n].copy(); x[-m:] *= np.linspace(1, 0, m)[:, None]; write(name, x)
    (HERE / "cues.json").write_text(json.dumps(dict(fps=FPS, rate=SR, note="start_frame = frame - sync*24. gain_db turns the file (peak -3 dBFS) into its film level; lufs is the loudest 200 ms after that gain.", extras={"pick_grip.wav": "s10"}, cues=rows), indent=1))
    T = ["# foley_1, s01-s07, in the format of sound/mix.py. Written by build.py.\n"]
    for r in rows:
        T.append(f"[[cue]]  # {r['note']}\nat = {r['frame']}\nfile = \"sound/foley_1/{r['file']}\"\nsync = {r['sync']}\nloud = {r['lufs']}\nbus = \"foley\"\npan = {r['pan']}\nsend = {r['room_db']}\n")
    (HERE / "cues.toml").write_text("\n".join(T))
    print(f"{len(SOUNDS)} sounds, {len(rows)} cues; stem peak {dB(np.abs(dry[:n] + wet[:n]).max()):.1f} dBFS")


if __name__ == "__main__":
    main()
