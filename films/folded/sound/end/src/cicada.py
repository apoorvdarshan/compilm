"""The evening cicada and the valley it sings in: copied from the ambience job (sound/ambience/build.py) so that the insects at
the end are the same animals as the insects in the first frame. scipy + numpy."""
import numpy as np
from scipy import signal
SR = 48000
n = lambda sec: int(round(sec * SR))
g = lambda db: 10 ** (np.asarray(db, float) / 20)
def filt(x, kind, f, order=2): return signal.sosfiltfilt(signal.butter(order, f, kind, fs=SR, output='sos'), x, axis=0)
def pan(x, p):
    th = (p + 1) * np.pi / 4; x = x if x.ndim == 2 else np.stack([x, x], 1)
    return x * np.array([np.cos(th), np.sin(th)]) * np.sqrt(2)
def put(buf, x, at):
    i = n(at); j = max(0, -i); k = min(len(x), len(buf) - i)
    if k > j: buf[i + j:i + k] += x[j:k]

def space(rt, bright, echoes=(), seed=1, pre=0.02):
    """an outdoor space: diffuse tail whose top dies first, plus a few hillside echoes"""
    r = np.random.default_rng(seed)
    t = np.arange(n(rt * 1.2)) / SR
    ir = np.zeros((len(t), 2))
    for lo, hi, k in ((150, 700, 1.0), (700, 2200, .9), (2200, 5000, .65 * bright), (5000, 9000, .4 * bright)):
        ir += filt(r.standard_normal((len(t), 2)), 'bandpass', (lo, hi)) * np.exp(-6.9 * t / (rt * k))[:, None]
    ir *= (1 - np.exp(-t / 0.03))[:, None]
    ir /= np.sqrt((ir ** 2).sum(0)).mean()
    ir = np.vstack([np.zeros((n(pre), 2)), ir])
    for at, db, p in echoes:
        blur = filt(r.standard_normal((n(0.02), 1)), 'lowpass', 5000)[:, 0] * np.hanning(n(0.02))
        put(ir, pan(blur / np.sqrt((blur ** 2).sum()) * g(db), p), at)
    return ir



def higurashi(sec, f0, fast=8.6, slow=5.0, seed=0):
    """One evening-cicada call. Tymbal pulses, about 300 a second, each ringing a narrow body resonance. They come in
    'ka-na' syllables that begin quick and bright, then slow down, sink and fade."""
    r = np.random.default_rng(seed)
    out = np.zeros(n(sec + 0.2))
    tau = 0.0042
    tg = np.arange(n(0.026)) / SR
    decay = np.exp(-tg / tau) * (1 - np.exp(-tg / 0.0003))
    t, phase, last = 0.0, 0.0, 0.0
    while t < sec:
        u = t / sec
        d = 1 / (fast + (slow - fast) * u ** 1.4) * r.normal(1, .02)
        pitch = f0 * (0.93 + 0.10 * np.sin(np.pi * min(1, u / .5) / 2) - 0.15 * max(0, u - .45) ** 1.3)
        loud = min(1, (t + .05) / .35) ** 1.2 * (1 - .92 * max(0, (u - .5) / .5) ** 1.5)
        p = 0.0
        while p < d * .86:
            x = p / (d * .86)
            f = pitch * (1.035 - .07 * x)                                      # each syllable sinks a little
            env = min(1, p / .009) * (np.exp(-((x - .16) / .2) ** 2) + .8 * np.exp(-((x - .62) / .24) ** 2))   # ka-na
            now = t + p
            phase += 2 * np.pi * f * (now - last)
            last = now
            i = n(now)
            if i + len(tg) < len(out):
                amp = loud * env * r.normal(1, .1)
                out[i:i + len(tg)] += amp * decay * (np.sin(2 * np.pi * f * tg + phase) + .09 * np.sin(4 * np.pi * f * tg + 2 * phase))
            p += r.normal(1, .05) / 305
        t += d
    return out / (np.abs(out).max() + 1e-9)


