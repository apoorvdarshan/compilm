"""The film's one sound: a dry, exact paper crease, at any size.

Every fold is the same gesture: AIR leaves -> a RUN of ticks races along a dead-straight line, tightening ->
one TELL tick -> the SET, one flat snap -> nothing. Size changes pitch, length, weight and width, never the gesture.
The SET always lands on an exact film frame (48 kHz / 24 fps = 2000 samples a frame)."""
from bones import *
FR = SR // 24
T, S = ticks(), snaps()
#       name          set  run  tail  pitch  n   thump  weight width peak  snaps used
SIZES = {
    1: ("fingernail",   4,   3,   6,  1.18,   6,  430,   .10,  .06, -16.0, ("card",)),
    2: ("letter",       8,   6,   8,  1.00,  10,  290,   .18,  .12, -13.0, ("sheet2",)),
    3: ("wrist",       10,   8,   8,  0.88,  13,  215,   .26,  .18, -11.0, ("card", "sheet2")),
    4: ("sheet",       12,  10,  10,  0.74,  17,  155,   .36,  .28,  -9.0, ("sheet2", "wall2")),
    5: ("person",      14,  11,  12,  0.60,  22,  108,   .50,  .38,  -7.0, ("wall2", "sheet1")),
    6: ("wall",        20,  16,  16,  0.47,  32,   76,   .66,  .55,  -5.0, ("wall1", "sheet1")),
    7: ("hillside",    30,  25,  24,  0.36, 48,   55,   .84,  .75,  -3.0, ("wall1", "wall2", "sheet1")),
    8: ("building",    36,  30,  36,  0.26, 60,   41,  1.00,  .92,  -1.5, ("wall1", "wall2", "sheet1", "card")),
}
G = lambda d: 10 ** (d / 20)

def put(buf, g, at, gain=1.0, pan=0.0):
    """pan -1..1, equal power, so it folds down to mono cleanly."""
    i = int(round(at)); a = (pan + 1) * np.pi / 4
    if i < 0: g = g[-i:]; i = 0
    g = g[:max(0, len(buf) - i)]
    buf[i:i + len(g), 0] += g * gain * np.cos(a) * 1.4142; buf[i:i + len(g), 1] += g * gain * np.sin(a) * 1.4142

def noise(n, rng): return rng.standard_normal(n)

def run_layer(n, t0, t1, count, r, width, rng, bright=.5):
    """a crease front moving at steady speed from left to right; tick spacing tightens towards the end, jitter stays small.
    Each tick is cut short enough to leave dry air before the next one: separate ticks, never a wash."""
    b = np.zeros((n, 2)); u = (np.arange(count) + .5) / count
    pos = 1 - (1 - u) ** 1.35
    pos = np.sort(np.clip(pos + rng.uniform(-.25, .25, count) / count, 0, 1)); gap = np.diff(np.append(pos, 1 + 1 / count)) * (t1 - t0)
    lo, hi = int(len(T) * max(0, bright - .4)), int(len(T) * min(1, bright + .4))
    big = rng.random(count) < .2
    for p, k, d in zip(pos, big, gap):
        g = pitch(T[rng.integers(lo, hi)]["x"], r * rng.uniform(.93, 1.07)); L = int(max(.004, min(.05, d * (1.5 if k else .8))) * SR)
        if len(g) > L: g = g[:L] * np.exp(-np.arange(L) / L * 3.2)
        put(b, fade(g, .0003, .002), (t0 + (t1 - t0) * p) * SR - .0016 * SR / r, G((-5 if k else -14) + rng.uniform(-4, 3) + 5 * p), width * (2 * p - 1))
    return b

def air_layer(n, t0, t1, size, rng):
    """the air pushed out from under the sheet: rises, stops dead when the fold is shut."""
    m = int((t1 - t0) * SR); e = np.linspace(0, 1, m) ** 2.6; e[-int(.004 * SR):] *= np.linspace(1, 0, int(.004 * SR))
    f = SIZES[size][6]; x = noise(m + SR // 4, rng)
    x = filt(x, ("hp", f * 1.1), ("lp", f * 9, .6), ("lp", f * 14))[SR // 4:]
    x = x / np.abs(x).max() * e; b = np.zeros((n, 2)); put(b, x, t0 * SR); return b

def slap(f0, w, rng):
    """the body of a flat panel meeting a flat panel: a burst of low air with no pitch in it, shut fast."""
    m = int((.05 + .42 * w * w) * SR); t = np.arange(m) / SR; tau = .0045 + .040 * w ** 2.2
    x = filt(noise(m + SR // 4, rng), ("hp", f0 * .8), ("lp", f0 * 4.5, .6), ("pk", f0 * 6, .7, 5 * w))[SR // 4:]
    x = np.tanh(2.2 * x / np.abs(x).max()) * np.minimum(1, t / .0006) * np.exp(-t / tau)
    return fade(x / np.abs(x).max(), .0004, .02)

def set_layer(n, ts, size, rng):
    name, _, _, tail, r, _, f0, w, width, _, use = SIZES[size]; b = np.zeros((n, 2)); at = ts * SR
    rs = r ** .58                                                 # the snap falls slower than the ticks: it stays paper
    for i, u in enumerate(use):                                   # big sheets close in one piece but arrive from far and near
        d = 0 if i == 0 else i * (.0016 + .011 * w * w) * SR; g = pitch(S[u], rs * (1, .84, .7, 1.1)[i] * rng.uniform(.97, 1.03))
        put(b, g, at - .0015 * SR / rs + d, (1, .72, .62, .45)[i], (0, -.5, .55, .2)[i] * width)
    put(b, S["sheet2"], at - .0015 * SR, .42 + .3 * w)            # unpitched paper on top at every size
    put(b, slap(f0, w, rng), at, .42 + .42 * w)
    if w > .45:                                                   # weight you feel, not a note: two cycles and gone
        m = int(.16 * SR); t = np.arange(m) / SR; x = np.sin(2 * np.pi * f0 * 1.15 * t) * np.exp(-t * f0 / 1.5)
        put(b, fade(x, .002, .03), at, .5 * (w - .3))
        for i, d in enumerate((.021, .047, .083)[:int(1 + 3 * (w - .45))]):     # the same crack arriving from further along the line
            put(b, filt(pitch(S["wall1"], rs * (.95, .82, .74)[i]), ("lp", 5200 / (1 + i))), at + d * w * SR, G(-7 - 4 * i) * w, (.7, -.8, .9)[i] * width)
    return b

def fold(size, seed=0, run=None):
    """-> dict of stereo layers (air, run, tell, set), set time in seconds. run = frames, to stretch the line to the picture."""
    name, fs, fr, tail, r, cnt, f0, w, width, peak, use = SIZES[size]; rng = np.random.default_rng(1000 * size + seed)
    if run: cnt = int(cnt * (run / fr) ** .85); fs += run - fr; fr = run
    n = (fs + tail) * FR; ts = fs / 24; t0 = ts - fr / 24; t1 = ts - (.8 + 1.0 * w) / 24
    L = {"air": air_layer(n, max(0, ts - (fr + 1) / 24), ts - .3 / 24, size, rng) * G(-22 + 10 * w)}
    a = run_layer(n, t0, t1, cnt, r, width, rng, .45) + run_layer(n, t0, t1, int(cnt * .6), min(1.15, r * 2), width, rng, .55) * G(-5)
    a += run_layer(n, t0, t1, int(cnt * .5), 1.1, width, rng, .7) * G(-9 - 3 * w)      # the paper you hear up close
    L["run"] = a * G(-4)
    t = np.zeros((n, 2)); g = T[int(len(T) * .3)]["x"]; put(t, pitch(g, max(.42, r)), (ts - (.45 + .6 * w) / 24) * SR, G(-10), width * .8); L["tell"] = t
    L["set"] = set_layer(n, ts, size, rng)
    for q in L: L[q] = filt(L[q], ("hp", f0 * .5))
    s = sum(L.values()); k = G(peak) / np.abs(s).max()
    for q in L: L[q] = L[q] * k; L[q][-int(.03 * SR):] *= np.linspace(1, 0, int(.03 * SR))[:, None]
    return L, ts

def mix(L): return sum(L.values())
