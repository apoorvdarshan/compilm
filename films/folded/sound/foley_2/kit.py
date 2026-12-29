"""foley_2 tools: reading, cutting, pitching, filtering, placing, rooms, and the bank of single paper ticks."""
from functools import cache
from pathlib import Path
import shutil
import numpy as np, soundfile as sf
from scipy import signal as s
HERE = Path(__file__).resolve().parent; SR = 48000; FR = SR // 24
G = lambda d: 10 ** (np.asarray(d, float) / 20)
db = lambda x: 20 * np.log10(np.maximum(1e-10, x))

@cache
def raw(name):
    x, r = sf.read(HERE / "raw" / f"{name}.mp3", always_2d=True)
    return s.resample_poly(x, SR, r, axis=0) if r != SR else x

def fade(x, a=.001, b=.008):
    x = np.array(x, float); i, j = min(len(x) // 2, max(1, int(a * SR))), min(len(x) // 2, max(1, int(b * SR)))
    f = np.ones(len(x)); f[:i] = np.sin(np.linspace(0, np.pi / 2, i)) ** 2; f[-j:] *= np.cos(np.linspace(0, np.pi / 2, j)) ** 2
    return x * (f if x.ndim == 1 else f[:, None])

def cut(name, a, b, fi=.001, fo=.01, st=False):
    x = raw(name)[int(a * SR):int(b * SR)]; return fade(x if st else x.mean(1), fi, fo)

def F(x, *st):
    """filter chain: ("hp", hz), ("lp", hz), ("bp", lo, hi), ("pk", hz, q, dB)"""
    for q in st:
        if q[0] == "pk":
            A = 10 ** (q[3] / 40); w = 2 * np.pi * q[1] / SR; al = np.sin(w) / 2 / q[2]
            b = [1 + al * A, -2 * np.cos(w), 1 - al * A]; a = [1 + al / A, -2 * np.cos(w), 1 - al / A]; x = s.lfilter(b, a, x, axis=0)
        else:
            kind = {"hp": "highpass", "lp": "lowpass", "bp": "bandpass"}[q[0]]; w = [q[1], q[2]] if q[0] == "bp" else q[1]
            x = s.sosfilt(s.butter(2, w, kind, fs=SR, output="sos"), x, axis=0)
    return x

def rs(x, r):
    """band-limited varispeed: r < 1 is lower and longer."""
    if abs(r - 1) < 1e-3: return x
    p = 512; y = np.pad(x, (p, p) if x.ndim == 1 else ((p, p), (0, 0))); n = len(y); m = int(round(n / r))
    y = s.resample(y, m, axis=0); q = int(p / r); return y[q:q + int(len(x) / r)]

def nrm(x, pk=1.0): return x * (pk / (np.abs(x).max() + 1e-12))

def attack(x, thr=.4):
    """sample where the strongest transient arrives"""
    m = np.abs(x) if x.ndim == 1 else np.abs(x).max(1); return int(np.argmax(m > thr * m.max()))

def put(buf, x, t, g=0.0, pan=0.0, hit=False):
    """t seconds; hit=True puts the attack there instead of the start. pan -1..1 (number or [from, to]), equal power."""
    i = int(round(t * SR)) - (attack(x) if hit else 0)
    p = np.linspace(pan[0], pan[1], len(x)) if isinstance(pan, (list, tuple)) else np.full(len(x), float(pan))
    a = (np.clip(p, -1, 1) + 1) * np.pi / 4; L, R = np.cos(a) * 2 ** .5, np.sin(a) * 2 ** .5
    y = np.stack([x * L, x * R], 1) if x.ndim == 1 else x * np.stack([L, R], 1); y = y * G(g)
    if i < 0: y = y[-i:]; i = 0
    y = y[:max(0, len(buf) - i)]; buf[i:i + len(y)] += y; return buf

def buf(sec): return np.zeros((int(round(sec * SR)), 2))
def noise(n, rng): return rng.standard_normal(int(n))

def arch(n, peak=.7, a=2.0, b=1.0):
    u = np.linspace(0, 1, int(n)); return np.where(u < peak, (u / peak) ** a, np.clip((1 - u) / (1 - peak), 0, 1) ** b)

def air(sec, lo, hi, rng, peak=.8, a=2.2, b=.7):
    """air pushed by a flat thing: soft noise, no whistle, both ears different"""
    n = int(sec * SR); return np.stack([nrm(F(noise(n + 4800, rng), ("hp", lo), ("lp", hi), ("lp", hi * 1.6))[4800:]) * arch(n, peak, a, b) for _ in "lr"], 1)

def thump(f, tau, rng, dur=None):
    """weight without a note: a burst of low noise, shut fast"""
    n = int((dur or tau * 7) * SR); t = np.arange(n) / SR
    x = nrm(F(noise(n + 9600, rng), ("hp", f * .7), ("lp", f * 1.9), ("lp", f * 3))[9600:]); y = np.sin(2 * np.pi * f * (t + .025 * (1 - np.exp(-t / .02))))
    return fade((.9 * x + .4 * y) * np.exp(-t / tau) * np.minimum(1, t / .0015), .0003, .02)

@cache
def room(rt, lp=6000, seed=1, pre=.004):
    """impulse response of a plain wooden space: a few early boards, then a soft tail. Unit energy."""
    rng = np.random.default_rng(seed); n = int(min(4, rt * 1.3 + .05) * SR); t = np.arange(n) / SR; o = []
    for c in range(2):
        x = F(noise(n, rng), ("hp", 240), ("lp", lp)) * 10 ** (-3 * t / rt); x[:int((pre + .008) * SR)] = 0
        for k in range(7): i = int((pre + rng.uniform(.001, min(.05, rt * .12))) * SR); x[min(i, n - 1)] += rng.choice([-1, 1]) * 2.2 * .8 ** k
        o.append(x)
    x = F(np.stack(o, 1), ("lp", lp)); return x / np.sqrt((x ** 2).sum(0).mean())

@cache
def bay(seed=5):
    """open water with hills round it: a soft wash that swells up after the sound and sinks. No separate echoes: a crack with echoes is a rifle."""
    rng = np.random.default_rng(seed); n = int(2.6 * SR); t = np.arange(n) / SR
    d = np.stack([F(noise(n, rng), ("hp", 260), ("lp", 2300), ("lp", 4200)) * 10 ** (-3 * t / 1.7) * np.minimum(1, t / .16) ** 1.5 for _ in "lr"], 1); return d / np.sqrt((d ** 2).sum(0).mean())

def wet(x, ir, g, dry=0.0, tail=None):
    """x plus its room at g dB"""
    y = s.fftconvolve(x, ir, axes=0)[:len(x) if tail is None else len(x) + int(tail * SR)]
    out = y * G(g); out[:len(x)] += x * G(dry); return out

@cache
def ticks():
    """single real paper ticks cut out of the recordings, low to high"""
    T = []
    for name in ("eyelids", "eyes_wave", "map_fold", "pinch", "c2_farmer", "crease_b"):
        x = F(raw(name).mean(1), ("hp", 250)); h = SR // 1000; e = np.array([np.abs(x[i:i + h]).max() for i in range(0, len(x) - h, h)]); last = -99
        for i in range(4, len(e) - 24):
            if e[i] == e[max(0, i - 8):i + 12].max() and e[i] > 3.2 * np.median(e[max(0, i - 40):i + 40]) and i - last > 14:
                g = fade(x[max(0, (i - 1) * h):(i + 16) * h], .0008, .008); g = nrm(g); P = np.abs(np.fft.rfft(g, 4096)) ** 2
                T.append(((np.fft.rfftfreq(4096, 1 / SR) * P).sum() / P.sum(), g)); last = i
    return [g for _, g in sorted(T, key=lambda q: q[0])]

def pick(q, rng, spread=.12):
    T = ticks(); return T[int(np.clip(q + rng.uniform(-spread, spread), 0, .999) * len(T))]

@cache
def slap(name):
    """one flat slap, attack at the very start"""
    a, b, src = dict(board=(.725, 1.02, "title_shut"), card=(.545, .66, "crease_a"), slam=(.10, .75, "panel_thud"), cloth=(.88, .98, "c4_dress"),
                     cloth2=(1.395, 1.50, "c4_dress"), tick=(1.085, 1.16, "paper_grip"), latch=(1.40, 1.62, "c5_suit"), starch=(.405, .50, "c1_cook"),
                     pat=(.74, .84, "packet_land"), map=(.535, .70, "map_fold"), buckle=(.325, .42, "c3_postman"))[name]
    x = nrm(F(cut(src, a, b, .001, .03), ("hp", 60))); return x[max(0, attack(x, .25) - 48):]

def snap(name, tau=None):
    """slap(name) shut after tau seconds: dry paper is over almost before it starts"""
    x = slap(name); t = np.arange(len(x)) / SR; tau = tau or dict(slam=.09, latch=.03).get(name, .014)
    return fade(x * np.where(t < .004, 1, np.exp(-(t - .004) / tau)), .0006, .01)

SIGN = {1: ("fingernail", 4), 2: ("letter", 8), 3: ("wrist", 10), 4: ("sheet", 12), 5: ("person", 14), 6: ("wall", 20), 7: ("hillside", 30), 8: ("building", 36)}
def crease(n, lead, take=0, pan=0.0, g=0.0, tail=.6, width=1.0, r=1.0):
    """the film's one fold (made by sound/folds, copied into crease/ so this folder stands alone), its snap at `lead` seconds, peak at g dB.
    A run longer than `lead` is simply entered late: it tightens towards the snap anyway."""
    name, sync = SIGN[n]; f = HERE / "crease" / f"{n}_{name}_{'abcdefg'[take]}.wav"
    if not f.exists():
        f.parent.mkdir(exist_ok=True); src = HERE.parent / "folds"; shutil.copy(src / f"pick_{n}_{name}.wav" if take == 0 else src / "takes" / f"{n}_{name}_{'abcdefg'[take]}.wav", f)
    x = nrm(sf.read(f, always_2d=True)[0]); m = x.mean(1, keepdims=True); x = m + (x - m) * width; i = int(sync * FR / r) - int(lead * SR)
    if r != 1: x = rs(x, r)
    x = fade(x[max(0, i):], .02 if i > 0 else .001, .01); b = buf(lead + tail); put(b, x, max(0, -i) / SR, g, pan); return b

def settle(b, rng, t0, d, n, g, w=.8, r=.6):
    """a very big stiff sheet relaxing after it is shut: ticks that thin out. This, not an echo, is what makes it paper and not a shot"""
    for i in range(n):
        q = (i + rng.uniform(0, 1)) / n; put(b, F(rs(pick(.45, rng, .45), r * rng.uniform(.8, 1.5)), ("hp", 220)), t0 + d * q ** 1.6, g - 17 * q + rng.uniform(-6, 3), rng.uniform(-w, w))

def line(which, d, g=0.0):
    """the signature crease drawing itself (sound/folds/lines), stretched to d seconds; ends exactly at d"""
    name, fr = dict(sky=("line_sky_34f", 34), wrist=("line_wrist_26f", 26), face=("line_face_20f", 20))[which]; f = HERE / "crease" / f"{name}.wav"
    if not f.exists(): shutil.copy(HERE.parent / "folds" / "lines" / f"{name}.wav", f)
    x = sf.read(f, always_2d=True)[0][:fr * FR]; r = fr / 24 / d; x = rs(x, r) if abs(r - 1) > .01 else x; return fade(nrm(x)[:int(d * SR)], .001, .002) * G(g)

def thread(rng, d, lo, hi, rise=0.0):
    """the smooth part of a drawn line: a soft thread of friction with no pitch and no flutter, rising or sinking by `rise` octaves"""
    n = int(d * SR); u = np.linspace(0, 1, n)[:, None]; w = np.stack([noise(n + 4800, rng) for _ in "lr"], 1); w = .75 * w.mean(1, keepdims=True) * 2 ** .5 + .45 * w
    a, z = (nrm(F(w, ("hp", lo * q), ("lp", hi * q), ("lp", hi * 1.5 * q))[4800:]) for q in (1, 2 ** rise)); return a * np.cos(u * np.pi / 2) + z * np.sin(u * np.pi / 2)

def sat(x, d=1.5):
    """gentle rounding of the tallest peaks, so a big fold is dense instead of spiky"""
    m = np.abs(x).max(); return np.tanh(d * x / m) / np.tanh(d) * m
