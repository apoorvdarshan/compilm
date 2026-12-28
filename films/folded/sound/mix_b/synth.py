"""Sounds made from nothing (numpy only), for mix_b.

Two uses: stand-ins for files that have not landed yet, and a few sounds that belong to this mix on purpose
(the hairline of light, the weight under a big fold, the station chime whose mirror image comes back at the end).
Every function returns float64 stereo, shape (n, 2), at 48 kHz, roughly peak 1. All seeded: same call, same sound.
"""
import numpy as np

SR = 48000


def _t(dur):
    return np.arange(int(round(dur * SR))) / SR


def _st(x):
    return np.stack([x, x], 1) if x.ndim == 1 else x


def _norm(x):
    return x / (np.abs(x).max() + 1e-12)


def band(x, lo=None, hi=None, order=2):
    """Zero-phase band filter with Butterworth-shaped slopes, by FFT (padded so nothing wraps round)."""
    n = len(x)
    pad = min(n, SR // 2) + 1024
    m = 1 << int(np.ceil(np.log2(n + pad)))
    f = np.fft.rfftfreq(m, 1 / SR)
    g = np.ones_like(f)
    if lo:
        g *= 1 / np.sqrt(1 + (lo / np.maximum(f, 1e-6)) ** (2 * order))
    if hi:
        g *= 1 / np.sqrt(1 + (f / hi) ** (2 * order))
    X = np.fft.rfft(x, m, axis=0)
    return np.fft.irfft(X * (g if x.ndim == 1 else g[:, None]), m, axis=0)[:n]


def crease(size=0.2, dur=None, seed=1, snap=0.75):
    """One dry, exact paper crease. size 0 = fingernail, 1 = building. A run of tiny breaks, then the edge goes home."""
    r = np.random.default_rng(seed)
    dur = dur or 0.10 + 0.55 * size
    n = int(dur * SR)
    tail = int((0.05 + 0.5 * size) * SR)
    out = np.zeros((n + tail, 2))
    hit = int(n * snap)
    centre = 5200 * (1 - size) ** 1.5 + 520
    count = int(60 + 380 * size)
    pos = (r.beta(2.2, 1.1, count) * hit).astype(int)
    for p in pos:
        g = int(SR * r.uniform(0.0006, 0.003 + 0.010 * size))
        grain = r.standard_normal(g) * np.exp(-np.linspace(0, 6, g))
        a = r.lognormal(-1.6, 0.8) * (0.25 + 0.75 * p / hit)
        pan = r.uniform(-0.5, 0.5) * (0.3 + size)
        e = min(g, len(out) - p)
        out[p:p + e, 0] += grain[:e] * a * (1 - pan)
        out[p:p + e, 1] += grain[:e] * a * (1 + pan)
    g = min(tail + n - hit, int(SR * (0.03 + 0.35 * size)))
    s = r.standard_normal((g, 2)) * np.exp(-np.linspace(0, 7, g))[:, None]
    s[0] += 2
    out[hit:hit + g] += s * 1.3
    return _norm(band(out, centre * 0.35, min(centre * 3.2, 15000)))


def breath(dur=1.5, seed=2):
    """Paper swelling and settling."""
    r = np.random.default_rng(seed)
    t = _t(dur)
    env = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 2 * (0.6 + 0.4 * np.cos(2 * np.pi * t / dur))
    x = band(r.standard_normal((len(t), 2)), 500, 3200) * env[:, None]
    ticks = np.zeros((len(t), 2))
    for p in r.integers(0, len(t) - 200, 40):
        ticks[p:p + 90] += (r.standard_normal((90, 2)) * np.exp(-np.linspace(0, 6, 90))[:, None]) * r.uniform(0.2, 1)
    return _norm(x + band(ticks, 1800, 9000) * 0.5 * (0.2 + env[:, None]))


def air(dur=1.0, seed=3):
    """Air pulled away: rises, then is simply gone."""
    r = np.random.default_rng(seed)
    t = _t(dur)
    env = (t / dur) ** 3
    env[-240:] *= np.linspace(1, 0, 240)
    return _norm(band(r.standard_normal((len(t), 2)), 250, 2600) * env[:, None])


def cicadas(dur=10.0, seed=4):
    r = np.random.default_rng(seed)
    t = _t(dur)
    out = np.zeros((len(t), 2))
    for k in range(5):
        f, rate, pan = r.uniform(4200, 6800), r.uniform(95, 170), r.uniform(0.15, 0.85)
        slow = 0.6 + 0.4 * np.sin(2 * np.pi * r.uniform(0.12, 0.35) * t + r.uniform(0, 6))
        x = band(r.standard_normal(len(t)), f * 0.9, f * 1.1, 3) * (0.5 + 0.5 * np.sin(2 * np.pi * rate * t)) ** 2 * slow
        out += np.stack([x * (1 - pan), x * pan], 1)
    return _norm(out)


def room(dur=10.0, seed=5):
    r = np.random.default_rng(seed)
    return _norm(band(r.standard_normal((int(dur * SR), 2)), 90, 700, 1))


def bell(f0=2349.32, dur=4.0, seed=6):
    """A small brass desk bell: one clean strike, slow beating between split partials."""
    r = np.random.default_rng(seed)
    t = _t(dur)
    out = np.zeros((len(t), 2))
    for ratio, a, d in [(1, 1, 1.25), (0.5, 0.10, 0.5), (2.71, 0.42, 0.55), (5.15, 0.20, 0.22), (7.9, 0.08, 0.09)]:
        f = f0 * ratio
        if f > 20000:
            continue
        for side in (0, 1):
            split = f * 0.0006 * (1 if side else -1)
            out[:, side] += a * np.sin(2 * np.pi * (f + split) * t + r.uniform(0, 1)) * np.exp(-t / d)
    c = 160
    out[:c] += r.standard_normal((c, 2)) * np.exp(-np.linspace(0, 6, c))[:, None] * 0.35
    out[:48] *= np.linspace(0, 1, 48)[:, None]
    return _norm(out)


def rattle(dur=0.9, f0=2349.32, seed=7):
    """The same bell only trembling: tiny quick touches of the striker."""
    r = np.random.default_rng(seed)
    out = np.zeros((int((dur + 0.6) * SR), 2))
    b = bell(f0, 0.6)
    p = 0.0
    while p < dur:
        i = int(p * SR)
        a = np.sin(np.pi * min(p / dur, 1)) * r.uniform(0.5, 1)
        out[i:i + len(b)] += b[:len(out) - i] * a
        p += r.uniform(0.038, 0.055)
    return _norm(out)


def note_chime(f, dur=1.6):
    """Old station loudspeaker chime: soft mallet on a tube."""
    t = _t(dur)
    x = sum(a * np.sin(2 * np.pi * f * k * t) * np.exp(-t / d)
            for k, a, d in [(1, 1, 0.7), (2, 0.35, 0.45), (3, 0.16, 0.25), (4.02, 0.07, 0.15)])
    return x * np.minimum(t / 0.004, 1)


def note_box(f, dur=1.8):
    """Music box tooth."""
    t = _t(dur)
    x = sum(a * np.sin(2 * np.pi * f * k * t) * np.exp(-t / d)
            for k, a, d in [(1, 1, 0.75), (2.0, 0.18, 0.4), (3.01, 0.10, 0.2), (6.27, 0.16, 0.07)])
    r = np.random.default_rng(int(f))
    c = 120
    x[:c] += r.standard_normal(c) * np.exp(-np.linspace(0, 6, c)) * 0.12
    return x * np.minimum(t / 0.0012, 1)


# The tune is a palindrome folded at the desk bell: four notes climb (C F G A), the bell (C) is the crease, the same four
# go back down. Tuned to the bell itself: foley_2's desk bell rings at 1051.8 Hz, nine cents above a C.
BELL = 1051.8
TUNE = [BELL * 2 ** (k / 12) for k in (-12, -7, -5, -3)]


def tune(kind="chime", gap=10, mirror=False, frames=None):
    """TUNE as a chime or music box. gap in film frames; mirror plays it back to front."""
    notes = TUNE[::-1] if mirror else TUNE
    fn = note_chime if kind == "chime" else note_box
    step = int(gap * 2000)
    out = np.zeros(step * (len(notes) - 1) + int(2.2 * SR))
    for i, f in enumerate(notes):
        x = fn(f * (1 if kind == "chime" else 2))
        p = i * step
        out[p:p + len(x)] += x[:len(out) - p]
    return _st(_norm(out))


def hairline(dur=1.0, seed=8):
    """The line of light: almost nothing, a thread of glass that gets surer as it travels."""
    r = np.random.default_rng(seed)
    t = _t(dur)
    f = 3520 + 9 * np.sin(2 * np.pi * 5 * t)
    ph = 2 * np.pi * np.cumsum(f) / SR
    env = (0.15 + 0.85 * (t / dur) ** 1.6) * np.minimum(t / 0.03, 1)
    env[-96:] *= np.linspace(1, 0, 96)
    x = (np.sin(ph) + 0.35 * np.sin(2.003 * ph)) * 0.5 + band(r.standard_normal(len(t)), 5500, 9500, 3) * 0.5
    return _st(_norm(x * env))


def weight(f=52.0, dur=0.9, seed=9):
    """What a very large fold weighs. Noise, not a note: a held low tone turns into a trombone. One short push of air,
    then a broad low rumble that is gone in a fifth of a second; enough of it sits at 150-450 Hz for a phone speaker to show."""
    r = np.random.default_rng(seed)
    t = _t(dur)
    push = np.sin(2 * np.pi * np.cumsum(f * (0.8 + 1.1 * np.exp(-t / 0.03))) / SR) * np.exp(-t / 0.05)
    lo = _norm(band(r.standard_normal(len(t)), 35, f * 3, 2)) * np.exp(-t / (dur * 0.09))
    mid = _norm(band(r.standard_normal(len(t)), 150, 450, 2)) * np.exp(-t / (dur * 0.05))
    x = np.tanh(1.8 * (0.9 * push + lo + 0.7 * mid))
    x[:96] *= np.linspace(0, 1, 96)
    x[-960:] *= np.linspace(1, 0, 960)
    return _st(_norm(x))


def slab(dur=0.9, seed=10):
    """A flat panel meeting another flat panel, seen from inside a building: broad, dry, no ring."""
    r = np.random.default_rng(seed)
    t = _t(dur)
    x = r.standard_normal((len(t), 2))
    lo = band(x, 90, 900) * np.exp(-t / 0.10)[:, None]
    hi = band(x, 900, 6000) * np.exp(-t / 0.035)[:, None]
    y = _norm(lo) + 0.7 * _norm(hi)
    y[:24] *= np.linspace(0, 1, 24)[:, None]
    return _norm(y)


def ticks(dur=2.0, count=90, seed=11):
    """Many paper eyelids: first one, then a few, then everywhere."""
    r = np.random.default_rng(seed)
    out = np.zeros((int((dur + 0.2) * SR), 2))
    when = np.sort(r.beta(2.4, 1.15, count)) * dur
    when[0] = 0
    for i, w in enumerate(when):
        c = crease(0.02, 0.022, seed=100 + i, snap=0.4)[:, 0]
        pan = r.uniform(-1, 1) * min(1, 0.15 + i / 25)
        a = r.uniform(0.35, 1) * (0.9 if i else 1.1)
        p = int(w * SR)
        e = min(len(c), len(out) - p)
        out[p:p + e, 0] += c[:e] * a * np.cos((pan + 1) * np.pi / 4)
        out[p:p + e, 1] += c[:e] * a * np.sin((pan + 1) * np.pi / 4)
    return _norm(out)


def cloth(dur=0.6, seed=12):
    r = np.random.default_rng(seed)
    t = _t(dur)
    env = np.interp(t, [0, dur * .15, dur * .5, dur * .7, dur], [0, 1, .3, .7, 0]) ** 1.5
    return _norm(band(r.standard_normal((len(t), 2)), 700, 5200) * env[:, None])


def murmur(dur=1.0, f=105.0, seed=13):
    """Where a voice will be: a whispered shape, clearly not words."""
    r = np.random.default_rng(seed)
    t = _t(dur)
    env = np.abs(np.sin(2 * np.pi * 2.2 * t)) ** 0.7 * np.sin(np.pi * t / dur) ** 0.4
    x = band(r.standard_normal(len(t)), 600, 2600) * 0.7 + 0.3 * np.sign(np.sin(2 * np.pi * f * t)) * 0.4
    return _st(_norm(band(x, 150, 3200) * env))


def drop(seed=14):
    t = _t(0.18)
    f = 1150 + 900 * (t / 0.18) ** 2
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.028) * np.minimum(t / 0.001, 1)
    return _st(_norm(x))


KINDS = {k: v for k, v in globals().items() if callable(v) and not k.startswith("_") and k not in ("band",)}


def make(spec):
    """spec = "kind" or {"kind": "crease", "size": 0.4, ...}"""
    spec = {"kind": spec} if isinstance(spec, str) else dict(spec)
    x = _st(np.asarray(KINDS[spec.pop("kind")](**spec), float))
    return _norm(x)
