"""Sound kit for the endings: one bell, one insect, one music box, eyelids, a room. numpy only."""
import json, os, functools; from pathlib import Path; import sys
sys.path.insert(0, str(Path(__file__).parent)); from snd import *
HERE = Path(__file__).resolve().parent.parent
F = 2000                                   # samples in a film frame
g = lambda d: 10 ** (d / 20)
rng = lambda s: np.random.default_rng(s)

def filt(x, lo=0, hi=0, o=2):
    """zero-phase butterworth-shaped band, for stills and beds; 0 = open"""
    n = len(x); m = n + SR // 2; X = np.fft.rfft(x, m, axis=0); f = np.fft.rfftfreq(m, 1 / SR); h = np.ones(len(f))
    if lo: h *= 1 / np.sqrt(1 + (lo / np.maximum(f, 1e-3)) ** (2 * o))
    if hi: h *= 1 / np.sqrt(1 + (f / hi) ** (2 * o))
    return np.fft.irfft(X * (h[:, None] if x.ndim > 1 else h), m, axis=0)[:n]
def fades(x, a=1, b=5):
    x = x.copy(); i, o = max(1, int(a * SR / 1000)), max(1, int(b * SR / 1000)); w = lambda n: .5 - .5 * np.cos(np.pi * np.arange(n) / n)
    s = (slice(None), None) if x.ndim > 1 else slice(None)
    x[:i] *= w(i)[s]; x[-o:] *= w(o)[::-1][s]; return x
def pitch(x, semis):
    r = 2 ** (semis / 12); t = np.arange(int(len(x) / r)) * r
    if semis > 0: x = filt(x, hi=SR / 2 / r * .92, o=8)
    i = np.clip(t.astype(int), 1, len(x) - 3); a = t - i
    p0, p1, p2, p3 = x[i - 1], x[i], x[i + 1], x[i + 2]      # cubic
    return p1 + .5 * a * (p2 - p0 + a * (2 * p0 - 5 * p1 + 4 * p2 - p3 + a * (3 * (p1 - p2) + p3 - p0)))
def pan(x, p, width=.35):
    """-1..1, constant power, plus a hair of delay to the far ear (kept under 0.3 ms so mono stays clean)"""
    a = (p * .8 + 1) * np.pi / 4; L, R = x * np.cos(a) * 1.414, x * np.sin(a) * 1.414; d = int(abs(p) * width * .0008 * SR)
    if d: 
        if p > 0: L = np.r_[np.zeros(d), L[:-d]]
        else: R = np.r_[np.zeros(d), R[:-d]]
    return np.stack([L, R], 1)
def norm(x, peak_db): return x * g(peak_db) / np.abs(x).max()
def slices(x, thr=-30, pre=.004, n=.09, gap=.12):
    """cut every clear onset out of a foley take"""
    e = env(x, 1); d = db(e / e.max()); out = []; last = -1e9
    for i in np.where(d > thr)[0]:
        t = i * .001
        if t - last > gap:
            a = max(0, int((t - pre) * SR)); s = x[a:a + int(n * SR)]
            if len(s) == int(n * SR): out.append(fades(s, 1, n * 400) / np.abs(s).max())
        if d[i] > thr: last = t
    return out

_ir = {}
def room(x, rt=.45, size=.012, bright=5200, seed=5, dry=0.0, wet=1.0):
    """a small wooden office: sparse early knocks, soft tail that loses its top first. x stereo in, same length out"""
    k = (rt, size, bright, seed)
    if k not in _ir:
        r = rng(seed); n = int(rt * 1.3 * SR); t = np.arange(n) / SR; h = np.zeros((n, 2))
        for c in (0, 1):
            w = r.standard_normal(n)
            for lo, hi, q in ((120, 500, .9), (500, 1800, 1.0), (1800, bright, .72), (bright, 14000, .4)):
                h[:, c] += filt(w, lo, hi) * np.exp(-6.91 * t / (rt * q)) * (1 - np.exp(-t / size))
            for _ in range(9): h[int(r.uniform(.003, .03) * SR), c] += r.choice([-1, 1]) * r.uniform(.5, 1.4) * 2
        _ir[k] = h / np.sqrt((h ** 2).sum(0)).mean()
    h = _ir[k]; m = 1 << int(np.ceil(np.log2(len(x) + len(h))))
    y = np.fft.irfft(np.fft.rfft(x, m, axis=0) * np.fft.rfft(h, m, axis=0), m, axis=0)[:len(x)]
    return dry * x + wet * y

# ---- the bell -------------------------------------------------------------------------------------------------------------
# partials, levels and decay times measured with src/fit.py on a real desk bell take (raw/src_bell_foley2.mp3): 1 : 2.63 : 4.89 : 8.45
MODES = [(1050.44, 0.0, 5.78), (2758.47, -1.7, 3.47), (5134.26, 5.5, 1.90), (4929.72, 1.0, .93), (7694.3, -10.3, .55), (8872.83, 6.0, .68)]
def bell(dur, damp=1.0, hard=0.0, long=1.0, seed=3, split=.55):
    """one strike. damp < 1: something touches the dome; hard: dB tilt of the top; long: stretch the ring. A dome is never perfectly
    round, so each partial is two close ones that beat slowly, a little differently in each ear"""
    r = rng(seed); t = np.arange(int(dur * SR)) / SR; y = np.zeros((len(t), 2))
    for i, (f, l, T) in enumerate(MODES):
        a = g(l + hard * np.log2(f / 1050)); T = T * damp * (long if i < 3 else 1); d = split * (1 + .4 * i) * r.uniform(.8, 1.2)
        for s, b in ((-.5, 1.0), (.5, .42)):
            ph = r.uniform(0, 6.283)
            for c in (0, 1): y[:, c] += a * b * np.exp(-6.91 * t / T) * np.sin(2 * np.pi * (f + s * d) * t + ph + c * .5 * s)
    n = int(.0006 * SR); y[:n] *= (np.arange(n) / n)[:, None]
    return y / np.abs(y).max()
def bell_strike(dur, **k):
    """the modal ring with the real take's first 12 ms (metal on metal) on top"""
    y = bell(dur, **k); c = filt(read(HERE / "raw/src_bell_foley2.mp3")[:int(.012 * SR)], lo=3000); c = fades(c, .1, 8); c /= np.abs(c).max()
    y[:len(c)] += .35 * c[:, None]; return y / np.abs(y).max()
def bell_shiver(dur, rate=27, seed=8, hold=.5, decay=.32):
    """the same bell, its clapper chattering: many tiny strikes, each cut short by the next"""
    r = rng(seed); y = np.zeros((int((dur + .6) * SR), 2)); t = .0; one = bell(.55, damp=.22, hard=2)
    while t < dur:
        f = min(1, .25 + t / .05) * (1 if t < hold else np.exp(-(t - hold) / decay)) * r.uniform(.45, 1)
        i = int(t * SR); y[i:i + len(one)] += f * one; t += r.uniform(.75, 1.25) / (rate * (1 - .35 * t / dur))
    y = y[:int(dur * SR)]; return fades(y / np.abs(y).max(), .2, 60)

# ---- the insect -----------------------------------------------------------------------------------------------------------
def higurashi(dur, f0=4150, rate=8.6, slow=.35, fall=.05, seed=0, n0=0.0, rise=.35, die=.5):
    """one evening cicada: ka-na-ka-na. A drum skin clicking about 430 times a second inside a body that rings near 4 kHz; every
    syllable starts high and sinks, the whole call slows and falls. No recording service gave a pulsing one, so it is built"""
    r = rng(seed); n = int(dur * SR); t = np.arange(n) / SR; u = t / dur
    ph = np.cumsum(rate * (1 - slow * u) * (1 + .03 * np.sin(2 * np.pi * .7 * t + r.uniform(0, 6)))) / SR + n0; s = ph % 1; k = np.floor(ph).astype(int)
    lv = r.uniform(.8, 1, k.max() + 2)[k]
    e = np.minimum(1, s / .16) ** 1.5 * np.exp(-np.maximum(0, s - .16) * 4.2) * lv
    fc = f0 * (1 - fall * u) * (1.035 - .085 * s); y = np.zeros(n); ft = f0 / r.uniform(9.2, 10.2)
    for m in range(-4, 5):                                        # tymbal clicks = sidebands around the body's ring
        a = np.exp(-.5 * (m / 1.35) ** 2); y += a * np.sin(2 * np.pi * np.cumsum(fc + m * ft) / SR + r.uniform(0, 6.283) * (m != 0))
    y += .1 * np.sin(4 * np.pi * np.cumsum(fc) / SR)
    env_ = np.minimum(1, t / rise) ** 1.4 * np.minimum(1, np.maximum(0, dur - t) / die)
    return y * e * env_ / 3.2

# ---- the music box --------------------------------------------------------------------------------------------------------
_note = functools.lru_cache(None)(lambda src: read(HERE / f"raw/{src}.mp3"))
def tine(semi_from_c5, seed=0, dark=0.0):
    """one steel tooth, from the two recorded notes (F#5 and F6), moved to pitch, plus the tooth's own high bar mode and pluck"""
    want = 523.25 * 2 ** (semi_from_c5 / 12) * (1050.44 / 1046.5)        # the box is tuned to the desk bell
    src, f = ("mbox_note_a", 740.0) if want < 840 else ("mbox_note_b", 1399.5)
    x = _note(src); i = int(np.argmax(np.abs(x) > .2 * np.abs(x).max())); x = x[max(0, i - 40):i + int(3.2 * SR)]
    y = pitch(x, 12 * np.log2(want / f)); y /= np.abs(y).max(); t = np.arange(len(y)) / SR; r = rng(seed)
    y += .17 * np.sin(2 * np.pi * want * 6.27 * t) * np.exp(-t / .07) + .06 * np.sin(2 * np.pi * want * 2 * t + 1) * np.exp(-t / .5)
    y += .22 * filt(r.standard_normal(len(y)), 2500, 9000) * np.exp(-t / .004)
    y += .9 * filt(r.standard_normal(len(y)) * np.exp(-t / .009), 260, 900) + .25 * np.sin(2 * np.pi * 431 * t) * np.exp(-t / .03)      # the wooden case knocks with it
    if dark: y = filt(y, hi=want * (6 - 4 * dark), o=1)
    return fades(y / np.abs(y).max(), .3, 200)
