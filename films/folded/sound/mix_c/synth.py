"""Sounds made in code: stand-ins until the real files land, and a few low layers that recordings do not give (sub, air).
Everything is seeded, 48 kHz stereo, peak about 0.5."""
import numpy as np
from scipy import signal

SR = 48000


def _n(x, p=.5):
    return x / (np.abs(x).max() + 1e-9) * p


def _t(d):
    return np.arange(int(d * SR)) / SR


def _bp(x, a, b, n=2):
    return signal.sosfilt(signal.butter(n, [a, b], "bp", fs=SR, output="sos"), x, axis=0)


def _lp(x, f, n=2):
    return signal.sosfilt(signal.butter(n, f, "lp", fs=SR, output="sos"), x, axis=0)


def crease(size=2, seed=1):
    """One dry exact paper crease: crackle that gathers, a hard edge, a flat settle. size 0 fingernail .. 7 building."""
    r = np.random.default_rng(seed + size * 31)
    pre, post = .05 + .035 * size, .12 + .09 * size
    n = int((pre + post) * SR); k = int(pre * SR); x = np.zeros((n, 2))
    top = 9000 * .80 ** size; low = 1400 * .62 ** size
    for _ in range(50 + 22 * size):
        i = int(k - r.exponential(.4 * pre) * SR); j = min(n - 1, max(0, i)); m = min(n - j, int(r.uniform(.0008, .004) * SR * (1 + .35 * size)))
        g = r.uniform(.1, .5) * np.exp(-(k - j) / SR / (.5 * pre)); p = r.uniform(.3, .7)
        b = r.standard_normal(m) * np.exp(-np.arange(m) / m * 5) * g
        x[j:j + m, 0] += b * (1 - p); x[j:j + m, 1] += b * p
    t = _t(post)[:n - k]; e = r.standard_normal((len(t), 2)) * np.exp(-t / (.008 + .010 * size))[:, None]
    x[k:k + len(t)] += e * 1.2
    x = _bp(x, low, top)
    th = np.sin(2 * np.pi * (45 + 260 * .66 ** size) * t * (1 - .15 * t / post)) * np.exp(-t / (.02 + .035 * size)) * (.15 + .1 * size)
    x[k:k + len(t)] += _n(th, .12 + .045 * size)[:, None]
    return _n(x)


def swell(dur=1.6, seed=3):
    r = np.random.default_rng(seed); t = _t(dur); e = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.5
    x = _bp(r.standard_normal((len(t), 2)), 700, 5200) * (e * (.6 + .4 * _lp(np.abs(r.standard_normal(len(t))), 14)))[:, None] * .25
    for _ in range(90):
        j = int(r.beta(2, 2) * (len(t) - 400)); x[j:j + 200] += (r.standard_normal((200, 1)) * np.exp(-np.arange(200) / 40)[:, None]) * r.uniform(.05, .35)
    return _n(_bp(x, 350, 7500))


def bell(f=2093.0, dur=3.0, tremble=False, seed=5):
    t = _t(dur); x = sum(a * np.sin(2 * np.pi * f * p * t + i) * np.exp(-t * d) for i, (p, a, d) in enumerate(((1, 1, 1.6), (1.003, .6, 1.8), (2.76, .5, 3.6), (5.4, .28, 7), (8.9, .12, 12))))
    if tremble:
        x = x * 0
        r = np.random.default_rng(seed)
        for k in range(16):
            j = int((k * .055 + r.uniform(0, .012)) * SR); m = min(len(t) - j, int(.4 * SR)); g = np.sin(np.pi * (k + 1) / 17) ** 2
            x[j:j + m] += g * sum(a * np.sin(2 * np.pi * f * p * t[:m]) * np.exp(-t[:m] * d) for p, a, d in ((1, .5, 9), (2.76, .6, 14), (5.4, .4, 22)))
    return _n(np.stack([x, np.roll(x, 14)], 1))


def cicadas(dur=30.0, seed=7):
    r = np.random.default_rng(seed); t = _t(dur); x = np.zeros((len(t), 2))
    for v in range(5):
        f = r.uniform(3900, 4700); s = r.uniform(-.8, .8); p = r.uniform(0, 5)
        while p < dur - 1:
            d = r.uniform(3, 5); i = int(p * SR); m = min(len(t) - i, int(d * SR)); u = np.arange(m) / SR
            ph = 2 * np.pi * np.cumsum(9.5 - 4.5 * u / d) / SR
            c = np.sin(2 * np.pi * f * (1 - .015 * u / d) * u) * (.5 + .5 * np.sin(ph)) ** 2 * np.sin(np.pi * u / d) * r.uniform(.2, 1)
            x[i:i + m, 0] += c * np.sqrt((1 - s) / 2); x[i:i + m, 1] += c * np.sqrt((1 + s) / 2)
            p += d * r.uniform(.8, 1.6)
    return _n(x + _bp(r.standard_normal((len(t), 2)), 3500, 6000) * .05)


def room(dur=30.0, seed=9, lo=60, hi=420):
    r = np.random.default_rng(seed); return _n(_bp(r.standard_normal((int(dur * SR), 2)), lo, hi, 1), .3)


def sub(f=46.0, dur=1.6, attack=.01):
    """A low warm push with harmonics high enough that a phone still hints at it."""
    t = _t(dur); ph = 2 * np.pi * np.cumsum(f * (1 + .5 * np.exp(-t / .05))) / SR
    x = np.sin(ph) + .34 * np.sin(2 * ph) + .22 * np.sin(3 * ph) + .13 * np.sin(5 * ph)
    x *= np.exp(-t / (dur * .28)) * (1 - np.exp(-t / attack))
    x[-2400:] *= np.linspace(1, 0, 2400)
    return _n(np.stack([x, x], 1))


def air_in(dur=1.2, seed=11):
    """Air pulled away: noise that rises, narrows and stops."""
    r = np.random.default_rng(seed); t = _t(dur); u = t / dur
    a, b = _bp(r.standard_normal((len(t), 2)), 250, 900), _bp(r.standard_normal((len(t), 2)), 900, 4200)
    x = (a * (1 - u)[:, None] + b * u[:, None]) * (u ** 2.2)[:, None]
    x[-480:] *= np.linspace(1, 0, 480)[:, None]
    return _n(x)


def breath(dur=.7, inward=True, shake=0.0, seed=13):
    r = np.random.default_rng(seed); t = _t(dur); u = t / dur
    e = (u ** .7 * (1 - u) ** .35) if inward else ((1 - u) ** 1.2 * u ** .25)
    x = _bp(r.standard_normal(len(t)), 900, 5200) * .6 + _bp(r.standard_normal(len(t)), 1500, 2300) * .8
    x = x * e * (1 - shake * (.5 + .5 * np.sin(2 * np.pi * 8 * t)))
    return _n(np.stack([x, x], 1))


def voice(syl=3, dur=1.0, f=112.0, seed=17):
    r = np.random.default_rng(seed); t = _t(dur); src = signal.sawtooth(2 * np.pi * f * (1 - .12 * t / dur) * t) * .4 + r.standard_normal(len(t)) * .5
    e = np.clip(np.abs(np.sin(np.pi * syl * t / dur)) ** .6, 0, 1); x = sum(_bp(src, a, b) for a, b in ((420, 760), (1100, 1500), (2300, 2900)))
    return _n(np.stack([x * e] * 2, 1))


def tune(dur=8.0, seed=0, box=True):
    """Stand-in tune: a small original pentatonic station chime that reads the same backwards."""
    half = [659.3, 587.3, 493.9, 440.0, 493.9, 392.0]; notes = half + half[::-1][1:]
    step = dur / (len(notes) + 2); t = _t(dur); x = np.zeros(len(t))
    for i, f in enumerate(notes):
        j = int(i * step * SR); u = t[:len(t) - j]
        x[j:] += np.sin(2 * np.pi * f * u) * np.exp(-u * 2.2) + .35 * np.sin(2 * np.pi * f * 4.01 * u) * np.exp(-u * 7) + .2 * np.sin(2 * np.pi * f / 2 * u) * np.exp(-u * 1.5)
    return _n(np.stack([x, np.roll(x, 300)], 1))


def pad(dur=8.0, freqs=(196.0, 293.7, 392.0)):
    t = _t(dur); L = sum(np.sin(2 * np.pi * f * 1.0007 * t + .3 * np.sin(2 * np.pi * .21 * t + i)) / (i + 1) for i, f in enumerate(freqs)); R = sum(np.sin(2 * np.pi * f * .9993 * t + .3 * np.sin(2 * np.pi * .17 * t + 2 * i)) / (i + 1) for i, f in enumerate(freqs))
    e = np.sin(np.pi * t / dur) ** 1.2
    return _n(np.stack([L * e, R * e], 1))


def tick(seed=19, f=2600):
    r = np.random.default_rng(seed); t = _t(.12); x = r.standard_normal((len(t), 2)) * np.exp(-t / .004)[:, None] + (np.sin(2 * np.pi * f * t) * np.exp(-t / .012))[:, None] * .5 + (np.sin(2 * np.pi * 340 * t) * np.exp(-t / .02))[:, None] * .6
    return _n(x)
