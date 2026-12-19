# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy==2.5.5", "scipy==1.18.1", "soundfile==0.14.0", "pyloudnorm==0.2.0"]
# ///
"""EYES | the effects stem. Run `uv run sound/foley.py` from the film folder. No playback.

Writes out/sfx.wav: 48 kHz stereo, 46 s from film time 0. Every time comes from the
film's clock (tools/beats.mjs). Levels are dB for the loudest 40 ms of each sound,
before the master gain. Everything is synthesized except the five Compilm recordings
in sound/src (gasp, buzz, flicker, hum, relay).
"""
import json
import subprocess
import zlib
from functools import cache
from pathlib import Path

import numpy as np
import pyloudnorm as loud
import soundfile as sf
from scipy import ndimage, signal as s
from scipy.interpolate import PchipInterpolator

ROOT = Path(__file__).resolve().parents[1]
SR = 48000
TAU = 2 * np.pi
CLOCK = json.loads(subprocess.run(['node', 'tools/beats.mjs'], capture_output=True,
                                  text=True, check=True, cwd=ROOT).stdout)
B, HEART, DUR = CLOCK['beats'], CLOCK['heartbeats'], CLOCK['duration']
CUT = {shot['name']: shot['t0'] for shot in CLOCK['shots']}      # where each shot starts
N = round(DUR * SR)
TARGET, CEILING = -17.0, -2.0          # stem loudness (LUFS) and true peak (dBTP)

dry = np.zeros((N, 2))
sends = {name: np.zeros((N, 2)) for name in ('room', 'hall', 'city', 'sky')}


# ---------------------------------------------------------------- small tools

def R(key):
    """A generator per sound, so changing one sound never reshuffles another."""
    return np.random.default_rng(zlib.crc32(str(key).encode()))


def clock(d):
    return np.arange(max(2, round(d * SR))) / SR


def curve(t, values):
    return PchipInterpolator(np.linspace(0, t[-1], len(values)), values)(t)


def gain(db):
    return 10 ** (db / 20)


def db(x):
    return 20 * np.log10(np.maximum(1e-10, x))


@cache
def _sos(kind, lo, hi):
    top = SR * .49
    if kind == 'band':
        return s.butter(2, [min(lo, top * .9), min(hi, top)], 'bandpass', fs=SR, output='sos')
    return s.butter(2, min(lo, top), kind, fs=SR, output='sos')


def bp(x, lo, hi):
    return s.sosfilt(_sos('band', float(lo), float(hi)), x, axis=0)


def lp(x, f):
    return s.sosfilt(_sos('lowpass', float(f), 0.), x, axis=0)


def hp(x, f):
    return s.sosfilt(_sos('highpass', float(f), 0.), x, axis=0)


def noise(n, lo, hi, r):
    x = bp(r.standard_normal(n), lo, hi)
    return x / (x.std() + 1e-12)


def sway(n, hz, r):
    """A slow random wobble, about `hz` turns a second."""
    k = max(4, int(n / SR * hz) + 3)
    return PchipInterpolator(np.linspace(0, n - 1, k), r.normal(size=k))(np.arange(n))


def env(n, attack, release):
    t = np.arange(n) / SR
    edge = np.minimum(t / max(attack, 1e-6), (n / SR - t) / max(release, 1e-6))
    return np.sin(np.clip(edge, 0, 1) * np.pi / 2) ** 2


def phase(freq, n=None):
    return np.cumsum(np.broadcast_to(freq, n or np.shape(freq))) * (TAU / SR)


def swept(n, freq, width, r):
    """Noise in a band `width` wide whose centre follows `freq` (a number or a curve)."""
    base = lp(r.standard_normal(n), width / 2)
    return 1.414 * base / (base.std() + 1e-12) * np.sin(phase(freq, n) + r.uniform(0, TAU))


def wide(x, r, amount=.5, lo=300):
    """A mono sound spread to stereo with a decorrelated side copy."""
    side = hp(np.convolve(x, r.standard_normal(96) / 9.8)[:len(x)], lo) * amount
    return np.stack([x + side, x - side], 1)


def fit(x, n):
    """Pad with silence, or trim, to n samples."""
    return np.r_[x, np.zeros(max(0, n - len(x)))][:n]


def pan2(x, pan):
    a = (1 + (np.linspace(*pan, len(x)) if isinstance(pan, tuple) else pan)) * np.pi / 4
    return np.stack([x * np.cos(a), x * np.sin(a)], 1)


def put(at, x, level, pan=0., wet=None, whole=False):
    """Place a sound. Mono is panned (-1 left, 1 right, or a (from, to) sweep); stereo is
    kept. `level` is the loudest 40 ms, or the whole sound's RMS for beds. `wet` sends a
    share of it to the named rooms."""
    x = np.asarray(x, float)
    x = pan2(x, pan) if x.ndim == 1 else x
    power = np.cumsum(np.r_[0., (x * x).sum(1)])
    w = len(x) if whole else min(len(x), 1920)
    rms = np.sqrt(np.max(power[w:] - power[:-w]) / w)
    x = x * (gain(level) / max(rms, 1e-9))
    i = round(at * SR)
    x = x[:max(0, N - i)]
    dry[i:i + len(x)] += x
    for name, amount in (wet or {}).items():
        sends[name][i:i + len(x)] += x * amount


def dip(t0, t1):
    """Suck the air out before a hit: everything so far fades to nothing by t1."""
    i, j = round(t0 * SR), round(t1 * SR)
    fade = np.cos(np.linspace(0, np.pi / 2, j - i))[:, None] ** 2
    for buf in (dry, *sends.values()):
        buf[i:j] *= fade


@cache
def sample(name):
    x, rate = sf.read(ROOT / 'sound' / 'src' / f'{name}.mp3', always_2d=True)
    return s.resample_poly(x.mean(1), SR, rate)


# ---------------------------------------------------------------- wet things

def pop(r, f, cycles=8., rise=1.5, grit=.25):
    """One sticky click: a tiny cavity that rings and tightens as it lets go."""
    n = max(24, round(cycles / f * SR))
    u = np.arange(n) / n
    y = np.sin(phase(np.minimum(f * (1 + (rise - 1) * u), SR * .45))) * np.exp(-5 * u)
    y[2:] += grit * np.convolve(r.standard_normal(n), [.25, .5, .25], 'same')[2:] * np.exp(-14 * u[2:])
    return y


def tick(r, f, cycles=3.):
    """A dry little click: an eye jumping to a new place."""
    n = max(12, round(cycles / f * SR))
    u = np.arange(n) / n
    return np.sin(TAU * f * u * n / SR) * np.exp(-4 * u) + .3 * r.standard_normal(n) * np.exp(-9 * u)


def squelch(r, d, f0, f1, width=None, flutter=70):
    n = max(64, round(d * SR))
    u = np.arange(n) / n
    y = swept(n, f0 * (f1 / f0) ** u, width or f0 * .7, r) * (.3 + .7 * np.abs(sway(n, flutter, r)))
    return y * np.exp(-3 * u) * env(n, .002, d * .3)


def peel(r, d, f, snaps=3, dens=150, slurp=.6):
    """A lid coming unstuck: a first sticky release, a crackle of small let-gos that
    thins out as the gap widens, a wet slurp under it, and strands snapping at the end."""
    n = max(96, round(d * SR))
    y = np.zeros(n + round(16 / f * SR) + 64)

    def add(i, g, a):
        y[i:i + len(g)] += a * g[:len(y) - i]
    add(0, pop(r, f * 1.2, 9), 1.5)
    for u in r.beta(1., 1.7, size=max(2, int(dens * d))):
        add(int(u * n), pop(r, f * r.uniform(.6, 1.9) * (1 + .7 * u), r.uniform(4, 14)),
            r.uniform(.15, .7) * (1 - .5 * u))
    u = np.arange(n) / n
    y[:n] += slurp * .5 * swept(n, f * (.7 + 1.2 * u), f * .9, r) \
        * (.35 + .65 * np.abs(sway(n, 55, r))) * curve(u, [.4, 1, .7, .45, .25, 0])
    for u in r.uniform(.45, .95, size=snaps):
        add(int(u * n), pop(r, f * r.uniform(2.4, 4.2), 7, rise=.8), .8)
    return y


@cache
def bank(key, count, flo, fhi, stretch=1., whisper=0.):
    """A box of small wet sounds to scatter: peels, clicks, squelches, and for the sky
    a share of breathy whispers."""
    r, out = R(key), []
    for _ in range(count):
        f, k = np.exp(r.uniform(np.log(flo), np.log(fhi))), r.uniform()
        if k < whisper:
            g = squelch(r, r.uniform(.09, .26), f * 1.4, f * r.uniform(.8, 2.2), f * 1.5, 22)
        elif k < whisper + .45 * (1 - whisper):
            g = peel(r, r.uniform(.03, .11) * stretch, f, int(r.integers(0, 3)), 220)
        elif k < whisper + .75 * (1 - whisper):
            g = pop(r, f, r.uniform(5, 16))
        else:
            g = squelch(r, r.uniform(.03, .07) * stretch, f * .7, f * 1.6)
        out.append(g / abs(g).max())
    return out


@cache
def ticks(key, count, flo, fhi):
    r = R(key)
    return [tick(r, np.exp(r.uniform(np.log(flo), np.log(fhi))), r.uniform(2, 5)) for _ in range(count)]


def swarm(key, t0, t1, d0, d1, grains, level, pan0=0., w0=.1, w1=1., big=.04, shape=None,
          lowpass=None, wet=None, gains=(0, 0)):
    """A cloud of small sounds whose rate grows from d0 to d1 a second, spreading from
    pan0 across the field. A few are huge, most are tiny. The first lands exactly on t0.
    `gains` (dB, first to last) keeps the early ones close and distinct before the mass."""
    r, d = R(key), t1 - t0
    g = d1 / d0
    count = int((d1 - d0) / np.log(g) * d) if abs(g - 1) > 1e-6 else int(d0 * d)
    x = np.log1p(np.sort(r.uniform(size=count)) * (g - 1)) / np.log(g) if abs(g - 1) > 1e-6 \
        else np.sort(r.uniform(size=count))
    x[0] = 0
    n = round(d * SR)
    buf = np.zeros((n + max(map(len, grains)), 2))
    which = r.integers(len(grains), size=count)
    amp = r.lognormal(0, .6, count) * np.where(r.uniform(size=count) < big, 4, 1)
    amp *= gain(gains[0] + (gains[1] - gains[0]) * x)
    amp[0] = max(amp[0], 2.5)
    pans = np.clip(pan0 * (1 - x) + (w0 + (w1 - w0) * x) * r.uniform(-1, 1, count), -1, 1)
    left, right = np.cos((1 + pans) * np.pi / 4) * amp, np.sin((1 + pans) * np.pi / 4) * amp
    for i, k, a, b in zip((x * n).astype(int), which, left, right):
        grain = grains[k]
        buf[i:i + len(grain), 0] += a * grain
        buf[i:i + len(grain), 1] += b * grain
    buf = buf[:n] * env(n, 1e-4, .004)[:, None]
    if lowpass:
        buf = lp(buf, lowpass)
    if shape:
        buf *= curve(np.arange(n) / SR, shape)[:, None]
    put(t0, buf, level, wet=wet)


# ---------------------------------------------------------------- body sounds

def thud(f0, f1, d, tau, body=.5, attack=.003):
    """A low thump that drops in pitch, with enough overtone to survive a phone speaker."""
    t = clock(d)
    p = phase(f1 + (f0 - f1) * np.exp(-t / (tau * .5)))
    y = np.sin(p) + body * np.sin(2 * p) * np.exp(-t / (tau * .6)) + .3 * body * np.sin(3.1 * p) * np.exp(-t / (tau * .35))
    return y * np.exp(-t / tau) * (1 - np.exp(-t / attack)) * env(len(t), 1e-4, min(.02, d / 4))


def breath(r, d, kind, shaky=0.):
    """Air through a throat: three noisy formants. In is higher and swells; out falls away."""
    n = round(d * SR)
    t = np.arange(n) / SR
    bands, shape = {
        'in': ([(1500, 900, 1.), (2900, 1300, .6), (5200, 2600, .25)], [0, .25, .6, 1, .8, 0]),
        'out': ([(750, 600, 1.), (1900, 1000, .55), (4200, 2600, .2)], [0, 1, .8, .5, .25, 0]),
        'nose': ([(450, 350, 1.), (2200, 900, .35), (5600, 2400, .2)], [0, .8, 1, .7, .35, 0]),
    }[kind]
    y = sum(a * noise(n, f - w / 2, f + w / 2, r) for f, w, a in bands)
    y *= curve(t, shape) * (1 + .2 * sway(n, 30, r))
    if shaky:      # a tremble that catches
        y *= np.clip(1 + shaky * np.sin(TAU * (9 + 2 * sway(n, 2, r)) * t + r.uniform(0, TAU)) + .4 * shaky * sway(n, 14, r), .05, None)
    return y * env(n, .004, .02)


def voice(r, d, pitches, formants, breathy=.2, shake=.03):
    """A voiced sound: a buzzing throat through a few resonances."""
    n = round(d * SR)
    t = np.arange(n) / SR
    f0 = curve(t, pitches) * (1 + shake * sway(n, 9, r) + .01 * sway(n, 60, r))
    p = phase(f0)
    src = sum(np.sin(h * p) / h for h in range(1, 26) if h * f0.max() < SR * .4)
    src = src + breathy * 2 * noise(n, 500, 6000, r)
    return sum(a * bp(src, f - w / 2, f + w / 2) for f, w, a in formants)


def stroke(r, d, f, grit):
    """A fingernail dragged over skin: bright dry hiss broken up by the skin's ridges,
    the nail landing first with a tiny tick."""
    n = round(d * SR)
    t = np.arange(n) / SR
    ridges = np.abs(noise(n, 90, grit, r)) ** 1.5
    y = (noise(n, f * .5, f * 2.2, r) + .5 * noise(n, 500, 1600, r)) * ridges / ridges.mean()
    y *= curve(t, [.75, .9, 1, .85, .6, .25, 0]) * (1 + .15 * sway(n, 12, r)) * env(n, .002, .03)
    land = pop(r, 2600, 7, rise=.9)
    y[:len(land)] += 1.6 * land
    return y


def squeak(r, d=.11, notes=(2300, 3500, 3900, 3300)):
    """Something wet tightening: a short rising stick-slip squeal."""
    n = round(d * SR)
    t = np.arange(n) / SR
    f = curve(t, notes) * (1 + .012 * sway(n, 70, r))
    p = phase(f)
    y = (np.sin(p) + .45 * np.sin(2 * p) + .2 * np.sin(3 * p)) * (.72 + .28 * np.sign(np.sin(phase(f / 9))))
    return y * curve(t, [.8, 1, .85, .5, .15]) * env(n, .003, .03)


def snap(key, clicks=1, sub=(75, 38), d=.28, spread=0., bright=1.):
    """Eyes locking on: sharp clicks all inside 4 ms, and a thump under them."""
    r, n = R(key), round(d * SR)
    out = np.zeros((n, 2))
    for c in range(clicks):
        f, i = r.uniform(1700, 5200) * bright, int(r.uniform(0, .004) * SR) if c else 0
        m = round(r.uniform(.008, .022) * SR)
        u = np.arange(m) / m
        g = np.sin(TAU * f * u * m / SR) * np.exp(-6 * u) + hp(r.standard_normal(m), 1200) * np.exp(-28 * u)
        out[i:i + m] += pan2(g, r.uniform(-spread, spread) if c else 0.) * (1. if c == 0 else r.uniform(.3, 1))
    out /= np.sqrt(clicks) ** .6
    t = clock(d)
    low = 1.5 * thud(sub[0], sub[1], d, d / 4, body=.7, attack=.0015) + .5 * noise(n, 120, 520, r) * np.exp(-t / .03)
    return out + low[:n, None] * .707


def thup(key, f=150, d=.2, count=260, top=3500):
    """Thousands of lids meeting at once: a soft wet thump with no hard edge."""
    r, n = R(key), round(d * SR)
    out = np.stack([thud(f, f * .55, d, d / 4, body=.4, attack=.006)[:n]] * 2, 1) * 2.2
    box = bank('room', 150, 800, 3400)
    for at in np.abs(r.normal(0, .018, count)):
        g = box[r.integers(len(box))][:n // 3]
        i = int(min(at, d * .6) * SR)
        out[i:i + len(g)] += pan2(g, r.uniform(-1, 1)) * r.uniform(.05, .25)
    return lp(out, top) * env(n, .001, .05)[:, None]


def step(r, kind):
    """One footfall: soft on the rug, a slap on hard floor, a splash on wet road."""
    t = clock(.3 if kind == 'wet' else .12)
    n = len(t)
    if kind == 'rug':
        return thud(110, 70, .12, .022, .5)[:n] + .12 * noise(n, 600, 2500, r) * np.exp(-t / .02)
    y = np.zeros(n)
    y[:round(.12 * SR)] = thud(190, 115, .12, .014, .6)[:round(.12 * SR)]
    y += .55 * noise(n, 1500, 6500, r) * np.exp(-t / .005)
    if kind == 'wet':
        y += .7 * noise(n, 900, 8000, r) * (1 - np.exp(-t / .004)) * np.exp(-t / .055) * (.5 + .5 * np.abs(sway(n, 90, r)))
        for at in r.exponential(.05, 7):       # spray landing after the foot
            g = pop(r, r.uniform(1500, 4600), r.uniform(5, 12))
            i = int(min(at, .22) * SR)
            y[i:i + len(g)] += g[:n - i] * r.uniform(.1, .35)
    return y


def hum(r, d, f=100., buzz=1.):
    """Mains hum with an arc's flicker: neon, ballast, a vending machine's compressor."""
    n = round(d * SR)
    t = np.arange(n) / SR
    y = sum(np.sin(TAU * f * h * t + r.uniform(0, TAU)) / h ** .8 for h in (1, 2, 3, 5, 7, 9, 11, 13, 17, 23))
    y = bp(y, 90, 3200) * (1 + .25 * np.sign(np.sin(TAU * f * t))) * (1 + .2 * sway(n, 25, r))
    return y / y.std() + buzz * .35 * noise(n, 2000, 7000, r) * (.5 + .5 * np.sin(TAU * f * t)) ** 4


def air(key, d, low=1., city=1., hiss=.05, width=1., mains=50.):
    """Room tone: a low breath of air, a far city, a trace of mains."""
    r, n = R(key), round(d * SR)
    t = np.arange(n) / SR
    out = np.zeros((n, 2))
    for ch in range(2):
        brown = lp(r.standard_normal(n), 140)
        out[:, ch] = low * brown / brown.std() + hiss * noise(n, 400, 3000, r) \
            + city * .6 * noise(n, 90, 420, r) * (1 + .5 * np.tanh(sway(n, .4, r)))
    out += (city * (.25 * np.sin(TAU * mains * t) + .12 * np.sin(TAU * 2 * mains * t + 1) + .05 * np.sin(TAU * 3 * mains * t + 2)))[:, None]
    mid = out.mean(1, keepdims=True)
    return (mid + (out - mid) * width) * env(n, .003, .003)[:, None]


def rain(key, d):
    r, n = R(key), round(d * SR)
    out = np.zeros((n, 2))
    for ch in range(2):
        out[:, ch] = noise(n, 2200, 11000, r) * (1 + .2 * np.tanh(sway(n, 3, r))) \
            + .5 * noise(n, 450, 1800, r) * (1 + .3 * np.tanh(sway(n, 1.5, r)))
    for at in r.uniform(0, d - .02, int(70 * d)):      # close drops on the road
        g = pop(r, r.uniform(1400, 5200), r.uniform(4, 11), rise=r.uniform(.8, 1.6))
        i = int(at * SR)
        out[i:i + len(g)] += pan2(g, r.uniform(-1, 1))[:n - i] * .9 * r.lognormal(0, .6)
    return out * env(n, .003, .003)[:, None]


def say(at, d, kind, level, shaky=0., pan=0., wet=None):
    put(at, breath(R(f'breath{at}'), d, kind, shaky), level, pan, wet)


# ---------------------------------------------------------------- the film

NAIL = [stroke(R('nail one'), .34, 3600, 420), stroke(R('nail two'), .26, 4300, 520)]


def palm():
    """0-7.4. Her room, the itch, and the eye opening in macro."""
    cut = B['macroCut']
    put(0, air('her room', cut), -38, whole=True)
    say(.12, 1.05, 'in', -33)
    say(1.9, 1.3, 'out', -34)
    put(B['scratch1'], NAIL[0], -15, (-.25, .2), {'room': .05})
    put(B['scratch2'], NAIL[1], -16, (.2, -.15), {'room': .05})
    # The macro: the same air, closer and drier, nearly mono.
    put(cut, air('her palm', CUT['her'] - cut, low=.4, city=0, hiss=.16, width=.2), -37, whole=True)
    say(cut + .15, .7, 'nose', -35)
    r = R('macro')
    m = round(.06 * SR)       # something small and wet moving under the skin
    put(B['twitch'], lp(fit(pop(r, 820, 10), m), 1900) + .6 * fit(thud(140, 90, .05, .012), m), -19)
    put(B['twitch'] + .09, lp(pop(r, 1100, 8), 2400), -25, .05)
    put(B['opens'], peel(r, .45, 1300, snaps=4, dens=170), -12, (-.1, .1), {'room': .03})
    n = round(.3 * SR)
    roll = swept(n, curve(clock(.3), [520, 1350, 1100, 640]), 620, r) * (.6 + .4 * np.abs(sway(n, 38, r)))
    put(B['irisIn'], roll * curve(clock(.3), [.9, 1, .8, .45, 0]) * env(n, .004, .05), -17, (.0, -.08))
    for at, side in ((B['dartL'], -.6), (B['dartR'], .6)):
        dart = squelch(r, .055, 1500, 2700)
        click = pop(r, 3100, 6)
        dart[:len(click)] += 1.3 * click
        put(at, dart, -15, side, {'room': .04})
    put(B['pin'], squeak(r), -14, 0, {'room': .06})
    put(B['pin'] + .22, breath(r, .55, 'out', .5), -30)


def her():
    """7.4-10. Her eyes. The gasp, then small fast breaths, and something behind her."""
    put(CUT['her'], air('her face', CUT['first'] - CUT['her'], low=.3, city=0, hiss=.2, width=.3), -43, whole=True)
    x = sample('gasp')
    rms = np.sqrt(ndimage.uniform_filter1d(x * x, 96))
    start = int(np.argmax(rms > rms.max() * gain(-26))) - 96      # the breath's first edge
    g = bp(x[start:start + round(.62 * SR)], 250, 7500) * env(round(.62 * SR), .004, .12)
    put(B['gasp'], g, -12, 0, {'room': .08})
    say(B['gasp'], .33, 'in', -20)
    for at, d, kind, level in ((.62, .34, 'out', -27), (1.05, .3, 'in', -28), (1.48, .36, 'out', -27), (2.28, .2, 'in', -29)):
        say(B['gasp'] + at, d, kind, level, .5)
    # The blink behind her: dulled, off to one side, mostly the room answering.
    r = R('behind')
    m = round(.12 * SR)
    put(B['glance'], lp(fit(thud(170, 100, .07, .02), m) + .6 * fit(squelch(r, .05, 900, 600), m), 3400), -19, .55, {'room': 1.6})
    put(B['glance'] + .11, lp(peel(r, .12, 1000, snaps=1), 3400), -20, .6, {'room': 1.6})


def first():
    """10-13. Three eyes open on the wall behind her. She turns."""
    a, lock = CUT['first'], B['roomLock']
    bed = air('her room wide', CUT['door'] - a)
    t = np.arange(len(bed)) / SR + a
    # Dead quiet after the lock at 16.9; the room creeps back toward the door.
    bed *= gain(np.interp(t, [a, lock, lock + .005, lock + 1, CUT['door']], [0, 0, -16, -12, -5]))[:, None]
    put(a, bed, -41, whole=True)
    r = R('wall')
    for at, d, f, side, level, far in ((B['wallEye'], .56, 760, -.45, -12, .5), (B['wallEye2'], .38, 1060, .5, -14, .55),
                                       (B['wallEye3'], .36, 1500, .78, -16, .9)):
        put(at, peel(r, d, f, snaps=3, dens=140), level, side, {'room': far})
    one, two, three = B['wallEye'], B['wallEye2'], B['wallEye3']
    for at, side, f in ((one + .42, -.45, 1900), (one + .66, -.4, 2300), (two + .23, .5, 2600), (three + .22, .78, 3000), (three + .3, -.45, 2100)):
        put(at, squelch(r, .04, f, f * 1.5), -27, side, {'room': .5})      # them looking about
    for at, d, kind, level, shaky in ((a + .18, .4, 'out', -28, .4), (a + .62, .3, 'in', -29, .3), (one + .4, .42, 'out', -28, .7),
                                     (three + .06, .22, 'in', -25, .2), (B['turn'] + .45, .4, 'out', -28, .6)):
        say(at, d, kind, level, shaky)
    # Hair and hood whipping round, then three small clicks as the eyes find her.
    n = round(.26 * SR)
    t = np.arange(n) / SR
    whip = swept(n, curve(t, [700, 3200, 2400, 1200]), 1500, r) + .5 * noise(n, 300, 1500, r) * (.5 + .5 * np.sin(TAU * 34 * t))
    whip = whip * curve(t, [.85, 1, .7, .3, 0]) * env(n, .003, .05)
    whip += 1.6 * noise(n, 1500, 7000, r) * np.exp(-t / .007)                 # the hood snapping taut
    put(B['turn'], whip, -13, (-.4, .5), {'room': .2})
    for at, side, f in ((.115, -.45, 1.), (.15, .5, 1.25), (.18, .78, 1.5)):
        put(B['turn'] + at, snap(f'three{at}', 1, (150, 90), .06, bright=f).sum(1), -17, side, {'room': .5})


def room():
    """13-19. The swarm, the lock, the blink, the stumble to the door."""
    a, b, lock = B['waveStart'], B['waveEnd'], B['roomLock']
    box = bank('room', 150, 800, 3400)
    put(a, peel(R('first of many'), .3, 1100, 3), -16, -.45, {'room': .4})
    swarm('room wave', a, b, 12, 3500, box, -12, pan0=-.45, w0=.08, w1=1., big=.06, wet={'room': .35}, gains=(14, 0))
    swarm('room search', b, lock, 300, 300, box, -20, w0=1, w1=1, wet={'room': .35})
    dots = ticks('chitter', 90, 3200, 9500)
    swarm('room chitter', a + .25, b, 25, 2600, dots, -18, pan0=-.45, w0=.1, w1=1, big=0, wet={'room': .15})
    swarm('room chitter on', b, lock, 2600, 2600, dots, -17.5, w0=1, w1=1, big=0, wet={'room': .15})
    n = round((lock - a) * SR)
    press = np.stack([noise(n, 55, 170, R('press l')), noise(n, 55, 170, R('press r'))], 1)
    put(a, press * (np.linspace(0, 1, n) ** 2 * env(n, .01, .004))[:, None], -22)
    for i in range(7):       # her breath quickening under it
        say(a - .1 + i * .52, .26, 'in' if i % 2 else 'out', -28, .5)
    back = B['stepBack']
    for at, d, kind, level in ((lock + .16, .46, 'in', -23), (lock + .62, .27, 'out', -25), (B['roomBlink'] + .06, .2, 'in', -23),
                               (back + .06, .24, 'out', -25), (back + .32, .22, 'in', -25), (back + .6, .2, 'out', -26)):
        say(at, d, kind, level, .8, wet={'room': .1})
    put(B['roomBlink'], thup('blink shut', 150), -10, wet={'room': .3})
    again = thup('blink open', 190, top=5200)
    again[:round(.09 * SR)] += wide(peel(R('reopen'), .085, 1500, 2, 400)[:round(.09 * SR)], R('reopen w')) * .35
    put(B['roomBlink'] + .19, again, -12, wet={'room': .3})
    r = R('stumble')
    for at, kind, level, side in ((back, 'rug', -17, 0.), (back + .21, 'rug', -17, .1), (back + .37, 'hard', -18, .16)):
        put(at, step(r, kind), level, side, {'room': .4})
    t = clock(.3)
    bump = thud(95, 60, .3, .06, .8) + .5 * np.sin(TAU * 243 * t) * np.exp(-t / .03) \
        + .25 * np.sin(TAU * 2890 * t) * np.exp(-t / .02) * np.sign(np.sin(TAU * 47 * t))
    put(back + .54, bump, -11, .2, {'room': .5})
    swarm('room follows', back + .05, CUT['door'], 20, 500, dots, -24, w0=.6, w1=1, big=0, wet={'room': .2})


def door():
    """19-20.8. The corridor: the slam, her feet going away, and the peepholes."""
    a = B['doorBurst']
    d = CUT['street'] - a
    n = round(d * SR)
    r = R('corridor')
    tube = np.stack([sample('buzz')[SR * k:SR * k + n] for k in (1, 4)], 1)
    put(a, tube * env(n, .002, .003)[:, None], -31, whole=True, wet={'hall': .2})
    gate = (np.repeat(r.uniform(size=n // 960 + 1), 960)[:n] > .62).astype(float)     # a tube failing in fits
    gate = ndimage.uniform_filter1d(gate, 96) * env(n, .002, .003)
    put(a, sample('flicker')[2000:2000 + n] * gate, -27, .5, {'hall': .3})
    put(a, hum(r, d, 100, .4) * env(n, .002, .003), -34, -.2, whole=True)
    t = clock(.75)
    body = sum(g * np.sin(TAU * f * t) * np.exp(-t / tau) for f, tau, g in
               ((68, .09, 1), (112, .07, .8), (171, .05, .6), (246, .04, .45), (390, .025, .3), (610, .018, .2)))
    crack = noise(len(t), 1200, 9000, r) * np.exp(-t / .006) + .6 * noise(len(t), 300, 2500, r) * np.exp(-t / .03)
    slam = body + 1.2 * crack
    k = round(.095 * SR)                      # it bounces off the wall and the handle chatters
    slam[k:] += .55 * (sum(g * np.sin(TAU * f * t) * np.exp(-t / tau) for f, tau, g in ((140, .04, 1), (330, .03, .7), (820, .015, .4))))[:len(t) - k]
    slam[k:] += .35 * (sum(np.sin(TAU * f * t) for f in (1730, 2890, 4410)) * np.exp(-t / .06) * (.5 + .5 * np.sign(np.sin(TAU * 43 * t))))[:len(t) - k]
    put(a, slam * env(len(t), 5e-4, .1), -6, -.25, {'hall': .7})
    # Trainers on hard floor: past us left to right, then down the corridor.
    for i, at in enumerate(a + .1 + np.cumsum([0, .2, .2, .19, .19, .2, .2, .2, .2])):
        away = max(0, i - 2)
        foot = lp(step(r, 'hard'), 9000 - 950 * away)
        put(at, foot, -13 - 2.6 * away, np.interp(i, [0, 2, 8], [-.7, .45, .15]), {'hall': .35 + .2 * away})
        if i in (1, 4):
            put(at + .02, squeak(r, .05, (1500, 2100, 1800)), -27 - 3 * away, .2, {'hall': .6})
    say(a + .2, .2, 'out', -27, .3, -.3, {'hall': .5})
    say(a + .62, .2, 'in', -31, .3, .4, {'hall': .9})
    # The peephole: a glassy wet tick, right in front of us. Then the others, down the hall.
    def glass(f, ring):
        t = clock(.12)
        return fit(pop(r, f, 9, rise=1.2), len(t)) + ring * (np.sin(TAU * f * 1.31 * t) + .6 * np.sin(TAU * f * 2.07 * t)) * np.exp(-t / .03) \
            + .5 * fit(np.r_[np.zeros(300), squelch(r, .05, 1700, 2600)], len(t))
    put(B['peephole'], glass(3200, .5), -12, 0, {'hall': .12})
    for i, at in enumerate((.17, .29, .39, .47, .54, .6)):
        put(B['peephole'] + at, glass(3000 + 260 * i, .35), -22 - 2 * i, (-1) ** i * (.6 - .08 * i), {'hall': .8 + .3 * i})


def street():
    """20.8-26.8. Running in the rain under neon, eyes opening ahead of her; the stop."""
    a, lock, end = CUT['street'], B['streetLock'], CUT['inserts']
    put(a, rain('street rain', end - a), -25, whole=True, wet={'city': .1})
    r = R('street')
    n = round((lock - a) * SR)
    put(a, np.stack([sample('hum')[SR * k:SR * k + n] for k in (1, 6)], 1) * env(n, .003, .002)[:, None], -34, whole=True)
    for i, at in enumerate(a + np.array([.15, 1., 1.8, 2.6, 3.35])):      # signs sliding past as she runs
        m = round(.85 * SR)
        t = np.arange(m) / SR
        sign = hum(r, .85, 100 * (1, 1.498, .749, 1.26, 1)[i]) * curve(t, [0, .06, .2, .55, 1, .1, 0])
        side = (-1) ** i
        put(at, sign, -22, (side * .1, side * .95), {'city': .25})
    at, gap, i = a + .06, .3, 0
    while at < lock - .32:                    # her feet, quickening, a little left and right
        put(at, step(r, 'wet'), -15 + r.uniform(-1, 1), (-1) ** i * .16, {'city': .3})
        at, gap, i = at + gap, max(.262, gap * .985), i + 1
    for i, at in enumerate(np.arange(a + .2, lock - .4, .56)):     # out of breath, more as it goes
        say(at, .25, 'out', -30 + 5 * i / 7, .3 + .05 * i, wet={'city': .1})
        say(at + .29, .22, 'in', -31 + 5 * i / 7, .3 + .05 * i, wet={'city': .1})
    box = bank('street', 120, 600, 2800)
    put(B['streetWave'], peel(R('first sign'), .3, 900, 3), -17, .35, {'city': .8})
    swarm('street wave', B['streetWave'], B['streetWaveEnd'], 6, 420, box, -15, w0=.15, w1=1,
          wet={'city': .7}, gains=(7, 0), lowpass=7000)
    swarm('street search', B['streetWaveEnd'], lock, 180, 180, box, -21, w0=1, w1=1, wet={'city': .7}, lowpass=7000)
    swarm('street chitter', B['streetWave'] + .4, lock, 20, 1500, ticks('chitter', 90, 3200, 9500), -21, w0=.2, w1=1, big=0, wet={'city': .3})
    # Skid on the wet road, both feet planted just before the lock.
    m = round(.27 * SR)
    t = np.arange(m) / SR
    skid = swept(m, curve(t, [900, 1500, 1250, 800]), 1500, r) + .5 * np.sin(phase(curve(t, [700, 1080, 950, 620]))) * np.sign(np.sin(TAU * 61 * t)) \
        + .5 * noise(m, 2500, 9000, r)
    put(lock - .29, skid * curve(t, [.3, .8, 1, .9, .5]) * env(m, .01, .012), -14, (-.1, .1), {'city': .3})
    put(lock - .05, step(r, 'wet'), -13, 0, {'city': .3})
    for at, d, kind, level in ((.14, .4, 'in', -24), (.62, .36, 'out', -25), (1.04, .3, 'in', -26), (1.36, .23, 'out', -27)):
        say(lock + at, d, kind, level, .7, wet={'city': .15})


def inserts():
    """26.8-29.2. Four pictures, four sounds, each cut dead by the next."""
    n = round((B['insert2'] - B['insert1']) * SR)        # .6 s each
    t = np.arange(n) / SR
    edge = env(n, .001, .002)[:, None]

    def lay(at, x, level):
        put(at, x[:n] * edge, level)

    # 1. A traffic light: transformer hum, three relay clacks, lamp by lamp.
    r = R('relay')
    pic = pan2(hum(r, .6, 50, .2), 0) * .12
    rec = sample('relay')
    rec = rec[int(np.argmax(np.abs(rec[SR // 5:]) > .5 * np.abs(rec[SR // 5:]).max())) + SR // 5 - 30:][:round(.05 * SR)]
    rec = rec / abs(rec).max()
    for i in range(3):
        m = round(.1 * SR)
        u = np.arange(m) / SR
        f = (1., 1.12, .9)[i]
        clack = sum(g * np.sin(TAU * q * f * u) * np.exp(-u / tau) for q, tau, g in ((1100, .007, 1), (2700, .005, .7), (4300, .004, .5), (185, .028, 1.2)))
        clack[:len(rec)] += 1.4 * rec
        clack[:64] += 2 * r.standard_normal(64) * np.linspace(1, 0, 64)
        k = round(i * .2 * SR)
        pic[k:k + m] += pan2(clack, (-.25, 0, .25)[i])
    lay(B['insert1'], pic, -11)

    # 2. Birds on a wire: a burst of small wings, and a chirp the cut bites off.
    r = R('birds')
    pic = np.stack([noise(n, 700, 3000, r), noise(n, 700, 3000, r)], 1) * .05
    for bird in range(5):
        rate, off, side = r.uniform(24, 31), r.uniform(0, .03) * (bird > 0), r.uniform(-.8, .8)
        beat = np.clip(np.cos(TAU * rate * (t - off)), 0, None) ** 3 * (t >= off)
        flap = (noise(n, 350, 3200, r) + .7 * noise(n, 120, 420, r)) * beat * curve(t, [1, .9, .7, .5, .25, .1]) * r.uniform(.6, 1)
        pic += pan2(flap, side)
    u = t[:round(.16 * SR)]
    f = curve(u, [3100, 4700, 5600, 4300, 5200])
    chirp = (np.sin(phase(f)) + .3 * np.sin(2 * phase(f))) * (.6 + .4 * np.sin(TAU * 38 * u)) * env(len(u), .004, 1e-4)
    pic[n - len(u):] += pan2(chirp, .3) * 1.4
    lay(B['insert2'], pic, -12)

    # 3. A vending machine: its compressor, and a coin going down.
    r = R('vending')
    pic = np.stack([hum(r, .6, 100, .15) + .5 * sample('hum')[SR * (2 + 3 * ch):][:n] / sample('hum').std() for ch in range(2)], 1) * .3
    pic[:round(.12 * SR)] += (1.1 * thud(120, 75, .12, .025, .9, .001))[:, None]
    for at, f, g in ((.2, 3150, .6), (.245, 3620, .7), (.285, 2890, .8)):
        m = round(.08 * SR)
        u = np.arange(m) / SR
        ting = sum(np.sin(TAU * f * q * u) * np.exp(-u / .014) for q in (1, 1.52, 2.31)) * g
        pic[round(at * SR):][:m] += pan2(ting, .15)
    m = round(.2 * SR)
    u = np.arange(m) / SR
    clunk = 1.6 * thud(165, 110, .2, .03, .8)[:m] + np.sin(TAU * 905 * u) * np.exp(-u / .012) + .8 * np.sin(TAU * 2140 * u) * np.exp(-u / .02)
    pic[round(.34 * SR):][:m] += pan2(clunk, .1)
    lay(B['insert3'], pic, -11)

    # 4. A cat: a yawn that becomes a hiss, and the hiss turns wet.
    r = R('cat')
    yawn = voice(r, .6, [520, 610, 560, 430, 380], [(900, 500, 1), (1900, 800, .7), (3300, 1200, .4)], .5, .05) * curve(t, [.6, 1, .7, .35, .15, .05])
    hiss = (noise(n, 2600, 9500, r) + .5 * swept(n, curve(t, [3800, 3000, 2200]), 1600, r)) * curve(t, [.35, .7, 1, .9, .8, .9])
    pic = wide(.5 * yawn / yawn.std() + .6 * hiss, r, .4)
    for at in np.sort(r.uniform(.3, .58, 46)):
        g = (pop(r, r.uniform(500, 1900), r.uniform(6, 14)) if r.uniform() < .6 else squelch(r, .04, 700, 1500)) * (.25 + 3.5 * (at - .3))
        i = round(at * SR)
        pic[i:i + len(g)] += pan2(g, r.uniform(-.5, .5))[:n - i]
    lay(B['insert4'], pic, -10)


def sky():
    """29.2-36.2. Up to the sky: the tear, the dome, the moon."""
    a, tear, pin = B['lookUp'], B['tear'], B['moonPin']
    r = R('sky')
    falling = rain('sky rain', 3.9)
    falling *= gain(np.interp(np.arange(len(falling)) / SR, [0, .5, 1.6, 3.9], [0, -4, -14, -40]))[:, None]
    put(a, falling, -27, whole=True, wet={'sky': .1})
    n = round((pin - a) * SR)
    high = np.stack([noise(n, 140, 900, R(f'high{ch}')) * (1 + .4 * np.tanh(sway(n, .7, R(f'highs{ch}')))) for ch in range(2)], 1)
    put(a, high * (gain(np.interp(np.arange(n) / SR + a, [a, tear, B['domeEnd'], pin - .15, pin], [-8, 0, -3, -9, -40])) * env(n, .003, .002))[:, None], -35, whole=True)
    # The camera swings up: a rush of air that opens out.
    m = round(.8 * SR)
    t = np.arange(m) / SR
    rush = [swept(m, curve(t, [260, 900, 1900, 1300, 700]), 1300, R(f'rush{ch}')) + .6 * noise(m, 80, 260, R(f'rushl{ch}')) for ch in range(2)]
    mid = (rush[0] + rush[1]) / 2
    spread = np.linspace(.15, 1, m)
    put(a, np.stack([mid + (x - mid) * spread for x in rush], 1) * (curve(t, [.9, 1, .9, .55, .25, 0]) * env(m, .003, .1))[:, None], -12, wet={'sky': .15})
    say(a + .1, .4, 'in', -27, .6)
    # The sky tears, left to right: stick-slip pulses under a rip of cloth, then thunder.
    d = .54
    m = round(d * SR)
    rip = np.zeros((m + SR // 4, 2))
    bits = [noise(round(.05 * SR), 500, 4500, r) * np.exp(-clock(.05) / r.uniform(.004, .015)) for _ in range(12)]
    at = 0.
    while at < d:
        u = at / d
        t = clock(.2)
        pulse = 1.2 * np.sin(TAU * r.uniform(50, 150) * t) * np.exp(-t / .035)
        pulse[:len(bits[0])] += bits[r.integers(12)] * 1.1
        i = round(at * SR)
        rip[i:i + len(pulse)] += pan2(pulse, np.clip(-.9 + 1.8 * u + r.uniform(-.15, .15), -1, 1)) * (1 - .3 * u) * r.uniform(.5, 1)
        rate = 55 + 60 * (1 - u) ** 2
        at += r.exponential(1 / rate) * .6 + .4 / rate
    t = np.arange(m) / SR
    cloth = swept(m, curve(t, [1700, 1300, 900, 700]), 1900, r) * curve(t, [1, .8, .5, .25, 0]) * (.5 + .5 * np.abs(sway(m, 60, r)))
    rip[:m] += pan2(cloth, (-.9, .9)) * .8
    put(tear, rip[:m + SR // 20] * env(m + SR // 20, 1e-4, .05)[:, None], -10, wet={'sky': .4})
    m = round(3.2 * SR)
    t = np.arange(m) / SR
    roll = np.stack([hp(lp(lp(R(f'thunder{ch}').standard_normal(m), 110), 110), 28) for ch in range(2)], 1)
    put(tear + .02, roll * (curve(t, [1, .5, .8, .35, .5, .2, .25, .1, .05, 0]) * env(m, .01, .3))[:, None], -13, wet={'sky': .15})
    # The dome: the swarm again, vast and far, half of it whispers.
    box = bank('dome', 170, 450, 2400, 1.6, .5)
    for i, (at, f, side) in enumerate(((0, 1500, -.2), (.09, 1100, .3), (.17, 1900, -.5))):      # the first stars, by the tear
        put(B['domeStart'] + at, peel(R(f'first star{i}'), .4, f, 3), -11 - 2 * i, side, {'sky': .8})
    swarm('dome wave', B['domeStart'], B['domeEnd'], 14, 5000, box, -16, w0=.25, w1=1, big=.02,
          lowpass=5200, wet={'sky': 1.}, gains=(9, 0))
    swarm('dome search', B['domeEnd'], B['moonOpens'], 500, 500, box, -25, w0=1, w1=1, big=0, lowpass=4200, wet={'sky': 1.})
    swarm('dome chitter', B['domeStart'] + .5, B['domeEnd'], 30, 1800, ticks('far chitter', 90, 2400, 6500), -26, w0=.3, w1=1, big=0, wet={'sky': .8})
    say(B['domeStart'] + .7, .3, 'out', -30, .7)
    say(B['domeStart'] + 1.7, .3, 'in', -30, .7)
    # The moon opens: a peel the size of a continent.
    d = 1.05
    m = round(d * SR)
    t = np.arange(m) / SR
    moon = np.stack([fit(peel(R(f'moon{ch}'), d, 85, snaps=5, dens=110, slurp=.9), m) for ch in range(2)], 1)
    moon += pan2(fit(peel(R('moon mid'), d, 270, snaps=5, dens=90, slurp=.7), m), (-.3, .3)) * .55
    # Wet enough to hear on a phone: a slow sticky layer in the middle of the band.
    moon += lp(wide(fit(peel(R('moon wet'), d, 620, snaps=6, dens=70, slurp=1.3), m), R('moon wet w'), .6), 4200) * .6
    moon += (.9 * (np.sin(TAU * 31 * t) + np.sin(TAU * 37 * t)) * curve(t, [.3, .8, 1, .8, .4, 0]))[:, None]
    moon += pan2(swept(m, curve(t, [150, 120, 95, 70]), 90, R('moon groan')) * curve(t, [.4, 1, .9, .6, 0]), (.2, -.2)) * 1.2
    crack = 2.5 * thud(125, 50, .3, .07, .9, .001)
    moon[:len(crack)] += crack[:, None]
    put(B['moonOpens'], moon * env(m, 5e-4, .15)[:, None], -5, wet={'sky': .3})
    say(B['moonOpens'] + .25, .3, 'in', -24, .5)
    # It rolls down to her: deep, slick, falling in pitch.
    d = .58
    m = round(d * SR)
    t = np.arange(m) / SR
    roll = 1.3 * swept(m, curve(t, [175, 120, 75, 48]), 110, r) + np.sin(phase(curve(t, [86, 62, 45, 35]))) \
        + .8 * swept(m, curve(t, [900, 620, 420, 310]), 520, r) * (.3 + .7 * np.abs(sway(m, 42, r)))
    roll = roll * curve(t, [.8, 1, .9, .6, 0]) * env(m, .003, .08)
    roll[:round(.2 * SR)] += 1.8 * thud(110, 60, .2, .04, .9, .0015)        # it comes unstuck first
    put(B['moonFinds'], wide(roll, r, .35, 200), -7, wet={'sky': .3})


def shut():
    """36.2-39. Her eyes. Heart and shaking breath; the squeeze; the heart stops."""
    r = R('shut')
    a = CUT['shut']
    put(a, air('shut', B['silence'] - a - .02, low=.3, city=0, hiss=.25, width=.3), -48, whole=True)
    say(a + .08, .5, 'in', -21, .9)
    say(a + .64, .15, 'out', -24, .5)
    # Lids forced together: skin creaking, and a sob caught in the breath.
    d = .3
    m = round(d * SR)
    t = np.arange(m) / SR
    rate = curve(t, [70, 150, 210, 120, 60])
    creak = bp(np.sign(np.sin(phase(rate))) * (.6 + .4 * np.abs(sway(m, 45, r))), 420, 1700) + .3 * noise(m, 1500, 5000, r) * np.abs(np.sin(phase(rate)))
    put(B['squeeze'], creak * curve(t, [.7, 1, .8, .5, .2, 0]) * env(m, .003, .05), -16, 0)
    sob = voice(r, .26, [330, 410, 365, 300], [(700, 400, 1), (1500, 600, .5), (2900, 900, .2)], .7, .08)
    put(B['squeeze'] + .13, lp(sob, 3000) * curve(clock(.26), [.4, 1, .6, .8, .2, 0])[:len(sob)] * env(len(sob), .01, .05), -20)
    say(B['squeeze'] + .52, .8, 'nose', -26, 1.)
    say(B['black'] - .24, .2, 'nose', -31, 1.)


def inside():
    """39.6-46. Black; her eye opens in someone else's palm; the nail comes back."""
    a, pull, end = B['herEyeOpens'], B['pullBack'], B['end']
    r = R('inside')
    one = peel(r, .44, 1700, snaps=3, dens=170)
    one = one + .35 * lp(one, 600)                  # close enough to feel
    put(a, one, -12, 0)                             # dead centre, no room: inside your head
    say(a + .5, .32, 'in', -27, .7)
    say(a + .88, .28, 'out', -28, .7)
    for at in (.62, .84):
        put(a + at, squelch(r, .04, 1700, 2600), -25, 0)
    # We pull back: air drawn away, and another room arriving around us.
    m = round((B['reveal'] - pull) * SR)
    t = np.arange(m) / SR
    pair = [swept(m, curve(t, [1900, 1200, 600, 300]), 900, R(f'pull{ch}')) + .5 * noise(m, 90, 300, R(f'pulll{ch}')) for ch in range(2)]
    mid = (pair[0] + pair[1]) / 2
    spread = np.linspace(0, 1, m)
    put(pull, np.stack([mid + (x - mid) * spread for x in pair], 1) * (curve(t, [.4, .8, 1, .6, .25, 0]) * env(m, .012, .2))[:, None], -21)
    for at, kind in ((.5, 'in'), (1.1, 'out'), (1.8, 'in')):
        say(pull + at, .3, kind, -31, .8, wet={'room': .3})
    n = round((end - pull) * SR)
    t = np.arange(n) / SR
    other = air('other room', end - pull, low=.7, city=.5, hiss=.1, mains=60.)
    fan = np.stack([noise(n, 180, 900, R(f'fan{ch}')) for ch in range(2)], 1) * (.6 + .4 * np.sin(TAU * 1.9 * t))[:, None]
    other = (other / other.std() + .8 * fan + .25 * hum(r, end - pull, 120, .1)[:, None]) * np.interp(t, [0, 1.6, n / SR], [0, .8, 1])[:, None] ** 2
    put(pull, other, -35, whole=True)
    # The same two strokes as the opening, slowed and deepened until they fill the head,
    # with her cry under each, heard through the skin.
    for at, nail, notes, level in ((B['nail1'], NAIL[0], [390, 520, 470, 350], -8), (B['nail2'], NAIL[1], [450, 640, 560, 380], -7)):
        k = 1.45
        big = np.interp(np.arange(0, len(nail) - 1, 1 / k), np.arange(len(nail)), nail)
        m = len(big)
        t = np.arange(m) / SR
        follow = np.sqrt(ndimage.uniform_filter1d(big * big, 480))
        body = (noise(m, 60, 420, r) * 2.2 + noise(m, 420, 1400, r) * .9) * follow / follow.max() * abs(big).max()
        put(at, wide(big + body, r, .7, 500), level, wet={'room': .12})
        cry = lp(voice(r, m / SR + .12, notes, [(520, 300, 1), (1100, 500, .5)], .1, .06), 750)
        put(at + .03, cry * curve(clock(len(cry) / SR), [.5, 1, .9, .6, .2, 0])[:len(cry)] * env(len(cry), .015, .08), level - 9, wet={'room': .2})
        put(at + .13, squelch(r, .06, 1300, 2300), level - 16, 0)       # the eye flinching


def impacts():
    """The four moments every eye locks on. Added after the air is sucked out before them."""
    put(B['lock'], snap('lock'), -8, wet={'room': .12})
    put(B['roomLock'], snap('room lock', 70, (62, 30), .62, .95), -5, wet={'room': .55})
    put(B['streetLock'], snap('street lock', 90, (58, 29), .62, 1., .9), -5.5, wet={'city': .9})
    # The moon's pupil: a crack, a drop into the floor, and the ears left ringing.
    d = 1.15
    n = round(d * SR)
    t = np.arange(n) / SR
    out = np.zeros((n, 2))
    for ch in range(2):
        r = R(f'pin{ch}')
        x = np.tanh(4 * hp(r.standard_normal(n), 300)) * np.exp(-t / .016) + .8 * np.tanh(2 * noise(n, 500, 3200, r)) * np.exp(-t / .09)
        k = round(.006 * SR) * ch
        out[k:, ch] = x[:n - k]
    out += ((np.sin(TAU * 8200 * t) + .7 * np.sin(TAU * 9130 * t)) * np.exp(-t / .03) * .25)[:, None]
    fall = phase(26 + 78 * np.exp(-t / .22))
    out += (1.5 * np.tanh(2.6 * np.sin(fall)) * np.exp(-t / .38) + .7 * np.tanh(2 * noise(n, 110, 480, R('pin body'))) * np.exp(-t / .12))[:, None]
    put(B['moonPin'], out * env(n, 2e-4, .12)[:, None], 0, wet={'sky': .5})
    n = round(3.5 * SR)
    t = np.arange(n) / SR
    ring = np.stack([np.sin(TAU * f * t) + .3 * np.sin(TAU * g * t) + .12 * np.sin(TAU * 2 * f * t) for f, g in ((6100, 6137), (6137, 6100))], 1)
    put(B['moonPin'] + .03, ring * (np.interp(t, [0, .25, 1.17, 3.4, 3.5], [0, 1, .8, .03, 0]))[:, None], -27)
    n = round(1.05 * SR)
    tremble = noise(n, 28, 75, R('tremble')) * (.6 + .4 * np.sin(TAU * 9 * np.arange(n) / SR)) * env(n, .2, .05)
    put(B['moonPin'] + .13, tremble, -24)
    say(B['moonPin'] + .28, .5, 'out', -24, 1.)


def heart():
    """Lub-dub on every beat of the clock: louder and tighter as it speeds, bare once
    we are back on her eyes, and the last beat never gets its second half."""
    for i, at in enumerate(HEART):
        last = i == len(HEART) - 1
        k = float(np.clip((at - B['gasp']) / (B['moonPin'] - B['gasp']), 0, 1))
        bare = at >= CUT['shut']
        level = -11 if bare else -24 + 10 * k ** .7
        tau = .075 - .03 * k
        gap = np.clip(.34 * ((at + .375 if last else HEART[i + 1]) - at), .11, .2)
        r = R(f'heart{i}')
        for part, (f0, f1, d, g) in enumerate(((64, 44, .32, 0), (78, 52, .26, -3.5))):
            if part and last:
                break
            t = clock(d)
            y = thud(f0, f1, d, tau * (.8 if part else 1), .55 + .35 * k) + (.36 if bare else .24) * noise(len(t), 140, 420, r) * np.exp(-t / .02)
            put(at + part * gap, y, level + g, 0)


# ---------------------------------------------------------------- rooms and master

def space(key, rt, lo, hi, pre=0., taps=(), damp=.5):
    """A made-up room: decaying noise, darker as it dies, with a few hard echoes."""
    r, n = R(key), round(rt * 1.15 * SR)
    t = np.arange(n) / SR
    mid, out = np.sqrt(lo * hi) * 1.5, []
    for ch in range(2):
        x = noise(n, lo, mid, r) * np.exp(-6.9 * t / rt) + .8 * noise(n, mid, hi, r) * np.exp(-6.9 * t / (rt * damp))
        x *= 1 - np.exp(-t / .004)
        x /= np.sqrt((x * x).sum())
        for delay, a in taps:
            x[round(delay * (1 + .13 * ch) * SR)] += a
        out.append(np.r_[np.zeros(round(pre * SR)), x])
    return out


def rooms():
    """Each room answers only inside its own stretch of film: a cut kills the tail."""
    plan = {
        'room': (space('bedroom', .38, 180, 7000, .004, ((.011, .5), (.019, -.35), (.027, .3))), [(B['macroCut'], .03), (CUT['her'], .03), (B['roomLock'], .03), (CUT['door'], .03), (B['silence'], .03), (B['end'], .002)]),
        'hall': (space('corridor', 1.1, 200, 9000, .006, ((.012, .6), (.024, -.5), (.036, .4), (.048, -.3), (.06, .22)), .7), [(CUT['street'], .03)]),
        'city': (space('street', 1.7, 150, 6000, .03, ((.16, .5), (.27, -.4), (.43, .28)), .45), [(B['streetLock'], .03), (CUT['inserts'], .01)]),
        'sky': (space('sky', 3.2, 90, 4200, .07, (), .4), [(B['moonOpens'], .2), (B['moonPin'], .09), (CUT['shut'], .04)]),
    }
    for name, (ir, cuts) in plan.items():
        send = sends[name]
        send = np.stack([send[:, 0] + .35 * send[:, 1], send[:, 1] + .35 * send[:, 0]], 1)
        edges = [0, *(at for at, _ in cuts), DUR]
        for t0, t1, (_, close) in zip(edges, edges[1:], [*cuts, (DUR, .002)]):
            i, j = round(t0 * SR), round(t1 * SR)
            if not send[i:j].any():
                continue
            fade = env(j - i, 1e-5, close)
            for ch in range(2):
                dry[i:j, ch] += s.oaconvolve(send[i:j, ch], ir[ch])[:j - i] * fade


def master():
    x = hp(dry, 24)
    t = np.arange(N) / SR
    # Down to nothing for the black, and a 2 ms close on the last frame.
    x *= (np.interp(t, [B['black'], B['silence'] - .02], [1, 0]) ** 2 * (t < B['silence'])
          + (t >= B['herEyeOpens']) * np.interp(t, [B['end'] - .002, B['end']], [1, 0]))[:, None]
    meter = loud.Meter(SR)
    # Linked look-ahead gain: left and right ride together, so pans and edges hold.
    for _ in range(2):
        x *= gain(TARGET - meter.integrated_loudness(x))
        knee, top = gain(-9), gain(CEILING - .7)
        x = np.sign(x) * np.where(abs(x) < knee, abs(x), knee + (top - knee) * np.tanh((abs(x) - knee) / (top - knee)))
        peaks = ndimage.maximum_filter1d(abs(x).max(axis=1), int(.012 * SR))
        ride = ndimage.uniform_filter1d(np.minimum(1, gain(CEILING - .7) / np.maximum(peaks, 1e-9)), int(.006 * SR))
        x *= ride[:, None]
    peak = max(abs(s.resample_poly(ch, 4, 1)).max() for ch in x.T)
    x *= gain(min(0, CEILING - .05 - db(peak)))
    quiet = ((t >= B['silence']) & (t < B['herEyeOpens'])) | (t >= B['end'])
    x[quiet] = 0
    out = ROOT / 'out' / 'sfx.wav'
    out.parent.mkdir(exist_ok=True)
    temp = out.with_name('sfx-writing.wav')
    sf.write(temp, x, SR, subtype='PCM_24')
    back, rate = sf.read(temp)
    assert rate == SR and back.shape == (N, 2) and np.isfinite(back).all() and not back[quiet].any()
    lufs = meter.integrated_loudness(back)
    true = db(max(abs(s.resample_poly(ch, 4, 1)).max() for ch in back.T))
    print(f'{out}: {len(back)} frames, {lufs:.2f} LUFS, {true:.2f} dBTP, gain ridden {100 * np.mean(ride < .999):.2f}%')
    assert true <= CEILING and abs(lufs - TARGET) < 1
    temp.replace(out)


if __name__ == '__main__':
    for scene in (palm, her, first, room, door, street, inserts, sky, shut, inside):
        scene()
    dip(B['roomLock'] - .035, B['roomLock'])
    dip(B['streetLock'] - .03, B['streetLock'])
    dip(B['moonOpens'] - .12, B['moonOpens'])
    dip(B['moonPin'] - .09, B['moonPin'])
    impacts()
    heart()
    rooms()
    master()
