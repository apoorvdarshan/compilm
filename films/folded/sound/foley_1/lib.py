"""Small sound tools for foley_1. Everything is float64 stereo at 48 kHz; one film frame is exactly 2000 samples."""
import subprocess
import zlib
from pathlib import Path

import numpy as np
from scipy import signal as s
from scipy.ndimage import maximum_filter1d, uniform_filter1d

HERE = Path(__file__).resolve().parent
SR, FPS, PF = 48000, 24, 2000


_KEPT = {}


def raw(name, a=0.0, b=None, mono=False):
    """A slice, in seconds, of a recording in raw/."""
    if name not in _KEPT:
        r = subprocess.run(["ffmpeg", "-v", "error", "-threads", "1", "-i", str(HERE / "raw" / f"{name}.mp3"), "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"], capture_output=True, check=True)
        _KEPT[name] = np.frombuffer(r.stdout, np.float32).reshape(-1, 2).astype(float)
    x = _KEPT[name][int(a * SR):None if b is None else int(b * SR)].copy()
    return np.repeat(x.mean(1, keepdims=True), 2, 1) if mono else x


def rng(key):
    return np.random.default_rng(zlib.crc32(str(key).encode()))


def lin(d):
    return 10 ** (np.asarray(d, float) / 20)


def dB(x):
    return 20 * np.log10(np.maximum(1e-9, np.abs(x)))


def silence(sec):
    return np.zeros((int(round(sec * SR)), 2))


def filt(x, kind, f, order=2):
    return s.sosfilt(s.butter(order, f, kind, fs=SR, output="sos"), x, axis=0)


def hp(x, f, order=2):
    return filt(x, "high", f, order)


def lp(x, f, order=2):
    return filt(x, "low", f, order)


def bell_eq(x, f, g, q=1.0):
    """Peaking filter: g dB at f."""
    A, w = 10 ** (g / 40), 2 * np.pi * f / SR
    al = np.sin(w) / (2 * q)
    b = [1 + al * A, -2 * np.cos(w), 1 - al * A]
    a = [1 + al / A, -2 * np.cos(w), 1 - al / A]
    return s.lfilter(np.array(b) / a[0], np.array(a) / a[0], x, axis=0)


def fade(x, i=.003, o=.01, power=1.0):
    x = x.copy()
    n, m = min(len(x), max(1, int(i * SR))), min(len(x), max(1, int(o * SR)))
    x[:n] *= (np.sin(np.linspace(0, np.pi / 2, n)) ** 2)[:, None] ** power
    x[-m:] *= (np.cos(np.linspace(0, np.pi / 2, m)) ** 2)[:, None] ** power
    return x


def shape(x, pts):
    """A fader ridden by hand: pts = [(second, dB), ...], straight lines in dB."""
    t = np.arange(len(x)) / SR
    return x * lin(np.interp(t, [p[0] for p in pts], [p[1] for p in pts]))[:, None]


def envelope(x, ms=5):
    m = np.abs(x).max(1) if x.ndim == 2 else np.abs(x)
    a = np.exp(-1 / (SR * ms / 1000))
    return s.filtfilt([1 - a], [1, -a], m)


def gate(x, floor_db, depth=30, ms=8):
    """Soft downward expander: what sits near the recording's own hiss sinks to nothing."""
    e = dB(envelope(x, ms))
    return x * lin(-depth * np.clip((floor_db + 6 - e) / 12, 0, 1))[:, None]


def speed(x, k):
    """1 = as recorded, 0.5 = an octave down and twice as long."""
    n = int(len(x) / k)
    if k > 1:
        x = s.sosfiltfilt(s.butter(8, min(.99, 1 / k) * .95, output="sos"), x, axis=0)
    t = np.arange(n) * k
    i = np.arange(len(x))
    return np.stack([np.interp(t, i, x[:, c]) for c in (0, 1)], 1)


def stretch(x, k, win=.05):
    """Longer (k > 1) or shorter at the same pitch: windowed grains, each slid to the best-fitting place."""
    n = int(win * SR); h = n // 2; w = s.windows.hann(n, sym=False)[:, None]
    N = int(len(x) * k); y = np.zeros((N + 2 * n, 2)); z = np.pad(x, ((n, 2 * n), (0, 0))); m = z.mean(1); sr = n // 4
    prev = None
    for o in range(0, N, h):
        c = int(o / k) + n
        if prev is not None:
            want = m[prev + h:prev + h + h]
            if len(want) == h:
                a = m[c - sr:c + sr + h]
                if len(a) == 2 * sr + h:
                    c = c - sr + int(np.argmax(s.correlate(a, want, "valid")))
        g = z[c:c + n]
        if len(g) < n:
            break
        y[o:o + n] += g * w; prev = c
    return y[:N]


def pan(x, p):
    a = (p + 1) * np.pi / 4
    return x * np.array([np.cos(a), np.sin(a)]) * np.sqrt(2)


def width(x, w):
    m, d = x.mean(1), (x[:, 0] - x[:, 1]) / 2 * w
    return np.stack([m + d, m - d], 1)


def put(bed, x, at, g=0.0):
    """Adds x (g dB) into bed at `at` seconds, growing the bed when needed."""
    i = int(round(at * SR))
    if i < 0:
        x, i = x[-i:], 0
    if len(bed) < i + len(x):
        bed = np.pad(bed, ((0, i + len(x) - len(bed)), (0, 0)))
    bed[i:i + len(x)] += x * lin(g)
    return bed


def kweight(x):
    x = s.lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1., -1.69065929318241, .73248077421585], x, axis=0)
    return s.lfilter([1., -2., 1.], [1., -1.99004745483398, .99007225036621], x, axis=0)


def loud(x, win=.2):
    """LUFS of the loudest 200 ms, the same measure sound/mix.py sets levels with."""
    n = int(win * SR); y = np.pad(kweight(np.pad(x, ((0, n), (0, 0)))), ((n, n), (0, 0)))
    c = np.cumsum((y ** 2).sum(1)); p = (c[n:] - c[:-n]) / n
    return -.691 + 10 * np.log10(p.max() + 1e-12)


def attack(x, part=.12):
    """Second at which the strongest transient begins."""
    e = np.abs(hp(x, 300)).max(1); i = int(e.argmax()); lo = max(0, i - int(.03 * SR))
    j = np.nonzero(e[lo:i + 1] > part * e[i])[0]
    return (lo + int(j[0])) / SR


def hits(x, gap=.09, down=24):
    """Every separate transient: [(second, peak dB, centroid Hz, ms to fall 20 dB)]."""
    e = np.abs(hp(x, 200)).max(1); k = 48; q = e[:len(e) // k * k].reshape(-1, k).max(1); th = q.max() * lin(-down); out = []; i = 0
    while i < len(q):
        if q[i] > th:
            j = i + int(q[i:i + 25].argmax()); p = q[j]; f = j
            while f < len(q) - 1 and q[f:f + 6].max() > p * .1:
                f += 1
            sg = x[j * k:j * k + 2400].mean(1); X = np.abs(np.fft.rfft(sg * s.windows.hann(2 * len(sg))[len(sg):])) ** 2
            out.append((round(i * k / SR, 3), round(float(dB(p)), 1), int((X * np.fft.rfftfreq(len(sg), 1 / SR)).sum() / X.sum()), f - j))
            i = max(f, i + int(gap * SR / k))
        else:
            i += 1
    return out


def room(x, wet=-14, seconds=.28, key="office"):
    """The office: a small wooden room. A few early reflections, then a short warm tail. Returns only the wet part."""
    g = rng(key); n = int(seconds * 1.6 * SR); t = np.arange(n) / SR
    ir = g.standard_normal((n, 2)) * (10 ** (-3 * t / seconds))[:, None] * np.clip(t / .012, 0, 1)[:, None] * .05
    for ms, a in ((4.1, .5), (6.7, .42), (9.8, -.36), (13.9, .3), (19.3, -.22), (26.1, .16)):
        for c in (0, 1):
            ir[int((ms + g.uniform(-.5, .5)) * SR / 1000), c] += a * g.uniform(.7, 1.1)
    ir = lp(hp(ir, 180), 5200, 1); ir /= np.sqrt((ir ** 2).sum(0).mean())
    return s.fftconvolve(np.pad(x, ((0, n), (0, 0))), ir, axes=0)[:len(x) + n] * lin(wet)


def tame(x, over=-9, ratio=5, ms=.6):
    """Rounds off spikes: whatever stands above peak+over dB is held back, so a dry tick stays a tick and not a coin."""
    n = max(3, int(ms * SR / 1000) | 1); e = maximum_filter1d(np.abs(x).max(1), 2 * n + 1); th = e.max() * lin(over)
    g = np.minimum(1., (th / np.maximum(e, 1e-12)) ** (1 - 1 / ratio)); return x * uniform_filter1d(g, 2 * n + 1)[:, None]


def fibre(x, rate, depth, key):
    """Friction is never smooth: uneven dips and bumps, about `rate` a second, up to `depth` dB."""
    g = rng(key); n = len(x); k = max(4, int(n / SR * rate)); at = np.sort(g.uniform(0, n, k)); v = -depth * g.beta(1.2, 1.6, k)
    e = np.interp(np.arange(n), np.r_[0, at, n], np.r_[-depth / 2, v, -depth / 2])
    return x * lin(e)[:, None]
