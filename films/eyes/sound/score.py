# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy==2.5.5", "scipy==1.18.1", "soundfile==0.14.0"]
# ///
"""EYES | the music stem. Run `uv run sound/score.py` from the film folder. No playback.

Writes out/score.wav (48 kHz, stereo, 32-bit float, exactly 46 s, film time 0) and
out/score/report.txt (levels per second and the checks). Everything is synthesized here:
additive voices, struck bars and strings, filtered noise, grains, noise-tail reverbs.
Beat times come from the film's clock (tools/beats.mjs), never retyped.

Each section is built as its own stem with its own reverb, shaped, gated where the
picture cuts, set to a peak level and laid on the master. The loudest moment (35.0) is
then put at -6 dBFS. There is no limiter anywhere.
"""
import hashlib, json, shutil, subprocess, sys, time
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy import signal as sig
from scipy.interpolate import CubicSpline

ROOT = Path(__file__).resolve().parents[1]
SR = 48000
TAU = 2 * np.pi
story = json.loads(subprocess.run(['node', 'tools/beats.mjs'], capture_output=True, text=True,
                                  check=True, cwd=ROOT).stdout)
B, DUR = story['beats'], story['duration']
N = round(DUR * SR)
HIT = story['impacts']                      # 6.2, 16.9, 25.2, 35.0
WATCH = 98                                  # D7: the thin high tone that is always there, watching
LULL = [(81, -6), (78, 9), (86, -14), (85, 5), (81, -9), (83, -22)]   # A F# D C# A B, each a little off


# ---------------------------------------------------------------- small tools
def n_(sec): return int(round(sec * SR))
def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
def db(x): return 10 ** (x / 20)
def rng(seed): return np.random.default_rng(seed)
def interp(T, ts, vs): return np.interp(T, ts, vs)


def smooth(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def lp(x, f, order=2): return sig.sosfilt(sig.butter(order, f, 'low', fs=SR, output='sos'), x, axis=0)
def hp(x, f, order=2): return sig.sosfilt(sig.butter(order, f, 'high', fs=SR, output='sos'), x, axis=0)
def bp(x, lo, hi, order=2): return sig.sosfilt(sig.butter(order, [lo, hi], 'band', fs=SR, output='sos'), x, axis=0)


def lpn(n, rate, r):
    """Slow random wander, roughly -1..1, `rate` turns a second."""
    k = max(4, int(n * rate / SR) + 4)
    return np.clip(CubicSpline(np.linspace(0, n, k), r.normal(0, .5, k))(np.arange(n)), -1.5, 1.5)


def fade(n, a, r):
    """Raised-cosine in over `a` seconds and out over `r` seconds."""
    t = np.arange(n) / SR
    return smooth(t / max(a, 1e-6)) * smooth((n / SR - t) / max(r, 1e-6))


def pan2(x, p):
    a = (np.clip(p, -1, 1) + 1) * np.pi / 4
    return np.stack([x * np.cos(a), x * np.sin(a)], 1)


def sat(x, drive):
    """Push a buffer into a soft curve at twice the sample rate (a fixed shape, not a limiter): weight, no pumping."""
    y = np.tanh(drive * sig.resample_poly(x / np.abs(x).max(), 2, 1, axis=0))
    return sig.resample_poly(y, 1, 2, axis=0)[:len(x)]


def make_ir(t60, seed, pre=.012, damp=.45, lo=110, hi=9000):
    """A synthetic room: stereo noise tail, highs dying faster than lows, unit energy."""
    r = rng(seed)
    n = n_(t60 * 1.15)
    t = np.arange(n) / SR
    out = []
    for _ in range(2):
        w = r.standard_normal(n)
        low = lp(w, 1100)
        x = low * 10 ** (-3 * t / t60) + (w - low) * 10 ** (-3 * t / (t60 * damp))
        x = bp(x, lo, hi) * smooth(t / .006)
        x = np.concatenate([np.zeros(n_(pre)), x])
        out.append(x / np.sqrt(np.sum(x * x)))
    return np.stack(out, 1)


IR = dict(hall=make_ir(3.6, 1), plate=make_ir(1.5, 2, pre=.006, damp=.6), cave=make_ir(6.0, 3, damp=.35, hi=6000),
          box=make_ir(.16, 4, pre=.0015, damp=.8, lo=250, hi=7000))


def wet(x, name):
    ir = IR[name]
    return np.stack([sig.fftconvolve(x[:, 0] + .35 * x[:, 1], ir[:, 0])[:len(x)],
                     sig.fftconvolve(x[:, 1] + .35 * x[:, 0], ir[:, 1])[:len(x)]], 1)


class Stem:
    """A stretch of film time with a dry bus and reverb sends."""

    def __init__(s, t0, t1):
        s.t0, s.n = t0, n_(t1 - t0)
        s.T = t0 + np.arange(s.n) / SR
        s.dry = np.zeros((s.n, 2))
        s.sends = {}

    def add(s, x, t, pan=0., g=1., **send):
        if x.ndim == 1:
            x = pan2(x, pan)
        i = n_(t - s.t0)
        if i < 0:
            x, i = x[-i:], 0
        x = x[:max(0, s.n - i)]
        s.dry[i:i + len(x)] += g * x
        for name, a in send.items():
            s.sends.setdefault(name, np.zeros((s.n, 2)))[i:i + len(x)] += g * a * x

    def render(s, gate=None):
        out = s.dry + sum(wet(b, name) for name, b in s.sends.items())
        out = hp(out, 22)
        if gate:
            out *= interp(s.T, *zip(*gate))[:, None]
        return out


M = np.zeros((N, 2))


# ---------------------------------------------------------------- instruments
def tine(m, cents, d, r, bright=1., tau=.42):
    """One tooth of a music-box comb: a clamped bar (partials 1, 6.27, 17.55) and the pluck click."""
    f = hz(m + cents / 100)
    n = n_(d)
    t = np.arange(n) / SR
    ph = TAU * f * np.cumsum(1 + .001 * np.sin(TAU * r.uniform(.5, 1.1) * t + r.uniform(0, TAU))) / SR
    x = np.sin(ph) * np.exp(-t / tau) + .2 * np.sin(2 * ph + .4) * np.exp(-t / (tau * .5))
    x += .07 * np.sin(3.02 * ph + 1) * np.exp(-t / (tau * .3))
    if 6.27 * f < 20000: x += .16 * bright * np.sin(6.27 * ph) * np.exp(-t / .045)
    if 17.55 * f < 21000: x += .05 * bright * np.sin(17.55 * ph) * np.exp(-t / .01)
    x += .22 * bright * hp(r.standard_normal(n), 3500) * np.exp(-t / .0025)
    return x * np.minimum(1, t / .0008) * smooth((d - t) / .03)


def ticks(S, t0, t1, rate, r, g):
    """The cylinder's ratchet: tiny irregular clicks. `rate(t)` is clicks a second."""
    t = t0
    while t < t1:
        n = n_(.012)
        c = bp(r.standard_normal(n), 1800, 5200) * np.exp(-np.arange(n) / SR / .0018)
        S.add(c, t, pan=r.uniform(-.2, .2), g=g * r.uniform(.5, 1), box=.5)
        t += r.uniform(.8, 1.2) / rate(t)


def glass(f, r, breath=.06):
    """A bowed wine glass: nearly a sine, alive, with the finger's friction as narrow noise on the pitch."""
    n = len(f)
    ph = TAU * np.cumsum(f) / SR + r.uniform(0, TAU)
    x = np.sin(ph) + .13 * np.sin(2 * ph + 1) + .05 * np.sin(3 * ph + 2) + .02 * np.sin(4.07 * ph)
    return x * (1 + .18 * lpn(n, 5, r)) + breath * 6 * lp(r.standard_normal(n), 180) * np.sin(ph + .7)


VOW = dict(oo=[(320, 70, 1.), (760, 90, .3), (2500, 160, .06)],
           ah=[(730, 110, 1.), (1150, 110, .55), (2750, 170, .28), (3500, 220, .1)],
           ee=[(300, 70, 1.), (2300, 150, .5), (3050, 200, .35)])


def formant(freq, vow):
    return .02 + sum(a / (1 + ((freq - F) / bw) ** 2) for F, bw, a in VOW[vow])


def voice(f, r, vow='ah', to=None, morph=None, roll=1.1, kmax=20, vib=28, vrate=5.4):
    """One singer: harmonics of a gliding pitch weighted by vowel formants. `morph` 0..1 moves vow -> to."""
    n = len(f)
    t = np.arange(n) / SR
    f = f * 2 ** ((vib * smooth(t / .5) * np.sin(TAU * vrate * r.uniform(.9, 1.1) * t + r.uniform(0, TAU))
                   + 9 * lpn(n, 1.5, r)) / 1200)
    ph = TAU * np.cumsum(f) / SR
    idx = np.arange(0, n, 256)
    fc, at = f[idx], np.arange(n)
    mc = None if morph is None else morph[idx]
    out = np.zeros(n)
    for k in range(1, int(max(1, min(kmax, 9000 / f.min()))) + 1):
        g = formant(k * fc, vow) if mc is None else (1 - mc) * formant(k * fc, vow) + mc * formant(k * fc, to)
        g = g * k ** -roll * np.clip((15000 - k * fc) / 3000, 0, 1)
        out += np.interp(at, idx, g) * np.sin(k * ph + r.uniform(0, TAU))
    return out


def saw(f, r=None, fc=4500, kmax=48, order=4, ph0=0.):
    """Band-limited saw from its harmonics, with a lowpass that may move in time."""
    f = np.asarray(f, float)
    ph = TAU * np.cumsum(f) / SR + ph0
    out = np.zeros(len(f))
    for k in range(1, int(max(1, min(kmax, 15000 / f.max()))) + 1):
        out += np.sin(k * ph) / k / np.sqrt(1 + (k * f / fc) ** order)
    return out


def strings(f, r, players=3, fc=4200, trem=0., rate=12.5, cents=8):
    """A small section, each player a touch out; `trem` 0..1 is bowed tremolo depth."""
    n = len(f)
    out = np.zeros(n)
    for _ in range(players):
        x = saw(f * 2 ** (r.normal(0, cents) / 1200) * (1 + .003 * lpn(n, 2, r)), fc=fc, kmax=40,
                ph0=r.uniform(0, TAU))
        if trem:
            a = np.abs(np.sin(np.pi * np.cumsum(rate * (1 + .1 * lpn(n, 1.5, r))) / SR + r.uniform(0, TAU)))
            x *= 1 - trem + trem * a ** .6
        out += x
    return out / players


def brass(f, r, bright=2600, att=.025, rel=.08, growl=0.):
    """Low brass: three saws whose brightness follows the breath; `growl` is flutter-tongue."""
    n = len(f)
    t = np.arange(n) / SR
    e = smooth(t / att) * smooth((n / SR - t) / rel)
    fc = 300 + bright * e ** 1.6
    x = sum(saw(f * 2 ** (r.normal(0, 5) / 1200), fc=fc, kmax=36, order=6, ph0=r.uniform(0, TAU))
            for _ in range(3)) / 3 * e
    if growl:
        x *= 1 - growl * .5 * (1 + np.sin(TAU * 26 * t + 2 * np.sin(TAU * 3.1 * t)))
        x += growl * .1 * e * bp(r.standard_normal(n), 300, 2500)
    return x


def struck(freqs, amps, taus, d, phase=None):
    """A sum of decaying partials (rows of a matrix), for strings and bars that are hit."""
    t = np.arange(n_(d)) / SR
    ph = 0 if phase is None else phase[:, None]
    return (amps[:, None] * np.exp(-t[None] / taus[:, None]) * np.sin(TAU * freqs[:, None] * t[None] + ph)).sum(0)


def piano(m, d, r, hard=1., ring=1.):
    """A stiff low piano string, hammered: stretched partials, highs gone first, and the felt thump."""
    f0 = hz(m)
    k = np.arange(1, int(min(34, 10000 / f0)) + 1)
    fk = k * f0 * np.sqrt(1 + (2e-4 * (1 + max(0, 45 - m) * .06)) * k * k)
    amp = k ** -1. * np.abs(np.sin(np.pi * k / 7.3)) ** .5 / (1 + (fk / (1700 * hard)) ** 2)
    x = struck(fk, amp, ring * 2.4 * (f0 / 50) ** -.3 / (1 + .012 * k * k), d)
    t = np.arange(len(x)) / SR
    return x + .5 * lp(r.standard_normal(len(x)), 260) * np.exp(-t / .02)


def pluck(m, d, r, bright=1., tau=.35):
    f = hz(m)
    k = np.arange(1, int(min(24, 15000 / f)) + 1)
    amp = k ** (-1.5 / bright) * (.6 + .4 * np.sin(np.pi * k / 5) ** 2)
    x = struck(k * f * np.sqrt(1 + 1e-4 * k * k), amp, tau / (1 + .05 * k * k), d)
    t = np.arange(len(x)) / SR
    return (x + .15 * hp(r.standard_normal(len(x)), 2500) * np.exp(-t / .002)) * smooth((d - t) / .02)


def metal(f, d, r, n=11):
    """A struck plate: partials that do not line up, the high ones gone quickly, and the clang of the blow."""
    ratios = np.array([1, 1.483, 2.092, 2.756, 3.71, 4.31, 5.43, 6.79, 8.21, 9.9, 11.6])[:n] * r.uniform(.99, 1.01, n)
    ok = ratios * f < 19000
    x = struck(ratios[ok] * f, r.uniform(.4, 1, n)[ok], (d * r.uniform(.25, .5, n) / (1 + .25 * np.arange(n)))[ok], d,
               r.uniform(0, TAU, n)[ok])
    t = np.arange(len(x)) / SR
    return x / 3 + .5 * hp(r.standard_normal(len(x)), 4000) * np.exp(-t / .02)


def thump(f0, f1, d, drive=1.5):
    """A soft low drum: a sine falling in pitch, with overtones so small speakers still carry it."""
    t = np.arange(n_(d)) / SR
    ph = TAU * np.cumsum(f1 + (f0 - f1) * np.exp(-t / (d * .18))) / SR
    x = np.sin(ph) + .35 * np.sin(2 * ph) + .15 * np.sin(3 * ph)
    return np.tanh(drive * x * np.minimum(1, t / .003) * np.exp(-t / (d * .3))) * smooth((d - t) / .03)


def burst(d, r, lo, hi, tau):
    n = n_(d)
    return np.stack([bp(r.standard_normal(n), lo, hi) for _ in range(2)], 1) * np.exp(-np.arange(n) / SR / tau)[:, None]


def impact(r, power=1., low=(24, 25, 27, 29, 30, 31), ring=440, sub=(75, 30, 1.2), length=3., drive=1.8):
    """The four big hits: a fistful of low piano, a metal stab, a crack of noise and a falling sub.
    Returned as its own buffer, saturated so it has weight and not only a spike."""
    S = Stem(0, length)
    for j, m in enumerate(low):
        S.add(piano(m, length, r, hard=1.2, ring=.3), r.uniform(0, .004), pan=(j % 3 - 1) * .3, g=.8, plate=.3)
    S.add(metal(ring, .9 * power, r), 0, pan=-.2, g=.9, plate=.5)
    S.add(metal(ring * 2.83, .5 * power, r), 0, pan=.3, g=.6, plate=.5)
    S.add(burst(.5, r, 150, 7000, .05), 0, g=.45 * power, plate=.3)
    S.add(thump(*sub, drive=2.5), 0, g=1.2 * power)
    S.add(thump(170, 55, .3), 0, g=.8)
    x = S.render()
    return sat(x, drive) * smooth((length - np.arange(S.n) / SR) / .1)[:, None]


def lullaby(S, times, r, semis=0, cents=0, last=None, g=1., bright=1., tau=.42, **send):
    for j, (t, (m, c)) in enumerate(zip(times, LULL)):
        if last is not None and j == len(times) - 1:
            m, c = last
        S.add(tine(m + semis, c + cents, 2.6, r, bright, tau), t, pan=(-.18, .14, -.05, .2, -.12, .08)[j],
              g=g * (1, .8, .95, .85, .75, .9)[j], **send)


# ---------------------------------------------------------------- the watching tone, one oscillator for the whole film
def watching():
    t = np.arange(N) / SR
    r = rng(98)
    f = hz(WATCH)
    main = np.sin(TAU * f * t) * (1 + .12 * lpn(N, 3, r))
    thick = np.sin(TAU * (f + 2.6) * t + 1) + .5 * np.sin(TAU * (f - 4.1) * t + 2) + .22 * np.sin(TAU * 2 * f * t)
    # amplitude of the pure tone, and of the detuned shadow that makes it glassy or raw
    a = interp(t, [0, .6, 3.3, 3.45, 15.4, 16.6, HIT[1] - .003, HIT[1], HIT[3], HIT[3] + .25, 35.8, B['squeeze'],
                   B['squeeze'] + .4, B['fadeOut'], B['silence'] - .02, B['title'], B['title'] + .04, B['end'] - .003,
                   B['end']],
               [0, .06, .06, 0, 0, .4, .6, 0, 0, .5, .62, .5, .3, .25, 0, 0, .12, .16, 0])
    b = interp(t, [0, .6, 3.3, 3.45, HIT[3], HIT[3] + .15, B['squeeze'] - .8, B['squeeze'] + .3, B['title'],
                   B['title'] + .04, B['end'] - .003, B['end']],
               [0, .035, .035, 0, 0, .7, .3, 0, 0, .07, .09, 0])
    x = main * a + thick * b
    return [(np.stack([x * (1 + .06 * lpn(N, 2, r)), x * (1 + .06 * lpn(N, 2, r))], 1), 0, None)]


# ---------------------------------------------------------------- 0 - 3.4: the lullaby in an empty room
def intro():
    S, r = Stem(0, 6.2), rng(1)
    room = np.stack([bp(r.standard_normal(S.n), 60, 500) + .12 * bp(r.standard_normal(S.n), 500, 3000) for _ in '01'], 1)
    room *= ((1 + .3 * lpn(S.n, .4, r)) * interp(S.T, [0, .4, 6.19, 6.2], [0, 1, 1, 0]))[:, None]
    # it stops and waits a moment on each scratch
    s1, s2 = B['scratch1'], B['scratch2']
    lullaby(S, [.30, .62, s1 + .26, s2 + .30, s2 + .62, s2 + 1.02], r, hall=.55)
    S.add(tine(81, -9, 2, r), s2 + 1.52, pan=-.1, g=.3, hall=.8)          # it starts again, and gives up
    ticks(S, .15, s1 - .1, lambda t: 9, r, .05)
    ticks(S, s1 + .22, s2 - .08, lambda t: 9, r, .05)
    ticks(S, s2 + .26, 3.3, lambda t: 9 - 1.6 * (t - s2), r, .05)
    cut = B['macroCut']
    return [(room, 0, -36), (S.render([(0, 0), (.2, 1), (cut - .01, 1), (cut + .03, 0), (6.2, 0)]), 0, -15)]


# ---------------------------------------------------------------- 3.4 - 6.2: the lid opens
def lid():
    t0, t1 = B['macroCut'], HIT[0]
    S, r = Stem(t0, t1), rng(2)
    for j, t in enumerate([t0 + .05, 4.0, 4.55, 5.05, 5.45, 5.75, 5.98]):
        S.add(thump(64, 44, .32), t, g=.5 + .1 * j)
    rise = lambda T: .9 * smooth((T - t0) / (t1 - t0)) + 3.2 * smooth((T - 5.85) / .35) ** 2
    for t, m, p, g in [(t0 + .1, 81, -.3, .5), (B['twitch'], 82, .3, .55), (B['opens'], 85, -.5, .8),
                       (B['opens'] + .05, 86, .5, .8), (B['irisIn'], 87, .1, .7), (B['irisIn'] + .1, 80, -.15, .6),
                       (B['dartL'], 91, .6, .5), (B['dartR'], 92, -.6, .5)]:
        T = np.arange(t, t1, 1 / SR)
        x = glass(hz(m + rise(T)), r) * fade(len(T), .3, .005) * interp(T, [t, 5.6, t1], [1, 1, 1.4])
        S.add(x, t, pan=p, g=g * 1.1, hall=.6)
    # each dart of the eye is one plucked note, thrown to the side it looks
    S.add(pluck(93, .9, r, 1.2), B['dartL'], pan=-.7, g=.8, hall=.5)
    S.add(pluck(94, .9, r, 1.2), B['dartR'], pan=.7, g=.8, hall=.5)
    T = np.arange(5.8, t1, 1 / SR)
    u = (T - 5.8) / (t1 - 5.8)
    w = r.standard_normal((len(T), 2))
    for a, b in [(500, 1500), (1500, 4000), (4000, 9000)]:          # a riser: the noise climbs band by band
        g = np.exp(-((u * 3.2 - np.log2(b / 500) / 1.4) ** 2)) * u ** 2
        S.add(bp(w, a, b) * g[:, None], 5.8, g=.3, hall=.3)
    return [(S.render([(t0, 0), (t0 + .02, 1), (t1 - .004, 1), (t1, 0)]), t0, -7)]


# ---------------------------------------------------------------- 6.2 - 10: it sees her
def seen():
    t0 = HIT[0]
    S, r = Stem(t0, 10.02), rng(3)
    gasp, shrink = B['gasp'], B['shrink']
    for m, p, g, t in [(86, -.4, 1, t0), (87, .4, 1, t0), (92, -.15, .8, t0), (81, .2, .7, t0), (97, 0, .6, gasp)]:
        T = np.arange(t, 10.02, 1 / SR)
        f = hz(m + .32 * smooth((T - shrink) / .3))                 # everything tightens as her pupils shrink
        e = interp(T, [t, t + .02, gasp - .05, gasp + .1, gasp + .8, shrink + .4, 9.3, 10], [0, 1, .5, .95, .6, .68, .5, .22])
        x = (.6 * glass(f, r, .1) + .5 * strings(f, r, 2, fc=6000, trem=.5, rate=10)) * e
        S.add(x, t, pan=p, g=g * .2, hall=.6)
    g = B['glance']
    S.add(pluck(95, .7, r, 1.3), g, pan=.55, g=.25, hall=.7)        # something blinked behind her
    S.add(thump(58, 40, .3), g, g=.2)
    return [(impact(r, ring=587, length=3.), t0, -5), (S.render([(t0, 1), (9.8, 1), (10.0, .25), (10.02, 0)]), t0, -12.5)]


# ---------------------------------------------------------------- 10 - 12.5: the lullaby, flat and slow, cut dead
def flat():
    S, r = Stem(10, B['turn']), rng(4)
    lullaby(S, [10.20, 10.74, 11.28, 11.92, 12.34], r, semis=-1, cents=-14, tau=.5, hall=.7)
    return [(S.render([(10, 1), (B['turn'] - .003, 1), (B['turn'], 0)]), 10, -16)]


# ---------------------------------------------------------------- 10 - 16.9: three eyes, then all of them
def swarm():
    t0, stop = 10., HIT[1] - .15
    S, r = Stem(t0, HIT[1]), rng(5)
    T, t = S.T, np.arange(S.n) / SR
    low = interp(T, [10, 10.8, 13, 16.3, stop], [0, .55, .7, 1.6, 2.2])
    for f, p in [(55., -.3), (56.3, .3)]:                            # two low tones that beat against each other
        x = np.sin(TAU * f * t) + interp(T, [10, 13, stop], [.25, .3, .8]) * np.sin(TAU * 2 * f * t) \
            + interp(T, [10, 13, stop], [.08, .1, .5]) * np.sin(TAU * 3 * f * t)
        S.add(x * low, t0, pan=p, g=.5)
    wave0 = B['waveStart']
    climb = lambda T, g: g * np.clip((T - wave0) / (stop - wave0), 0, 1) ** 2
    # each eye that opens adds one voice, with the little overshoot the eyes have
    for te, m, p in [(B['wallEye'], 74, -.4), (B['wallEye2'], 75, .45), (B['wallEye3'], 73, .05)]:
        Tv = np.arange(te, stop, 1 / SR)
        f = hz(m + climb(Tv, 3))
        e = interp(Tv, [te, te + .1, te + .5, 13, stop], [0, 1.35, 1, 1, 1.5])
        x = voice(f, r, 'oo', 'ah', smooth((Tv - 12.5) / 3)) + voice(f * 1.004, r, 'oo', 'ah', smooth((Tv - 12.5) / 3))
        S.add((x * .5 + .35 * glass(f * 2, r)) * e, te, pan=p, g=.75, hall=.6)
        S.add(tine(m + 12, 0, 1.2, r, .5), te, pan=p, g=.3, hall=.9)
    # the swarm: dozens of voices entering with the wave of eyes, each sliding upward, the crowd widening
    nv = 56
    width = .1 + .9 * smooth((T - wave0) / 3.2)
    for i in range(nv):
        te = wave0 - .2 + 3.1 * (i / nv) ** .8 + r.uniform(0, .12)
        m = (73, 74, 75)[i % 3] + r.choice([-24, -12, -12, 0, 0, 12]) + r.normal(0, .25)
        Tv = np.arange(te, stop, 1 / SR)
        u = (Tv - te) / (stop - te)
        f = hz(m + r.uniform(3, 13) * u ** 1.8)
        x = voice(f, r, 'oo', 'ah', smooth(u * 1.3), kmax=16, vib=40) * smooth((Tv - te) / .5) * (.75 + .75 * u)
        i0 = n_(te - t0)
        S.add(pan2(x, r.uniform(-1, 1) * width[i0:i0 + len(x)]), te, g=1.5 / np.sqrt(nv), hall=.45)
    gap, tp, j = .62, wave0, 0
    while tp < stop - .05:                                          # the pulse quickens
        S.add(thump(66, 40, .26), tp, g=.5 + .9 * (tp - wave0) / 3.5)
        tp, gap, j = tp + gap, max(.15, gap * .88), j + 1
    for i in range(520):                                            # glitter: more and more tiny high grains
        tg = wave0 + (stop - wave0) * r.uniform(0, 1) ** .45
        d = r.uniform(.025, .09)
        f = hz(r.choice([85, 86, 87, 92, 97, 98, 99]) + 12 * r.choice([0, 1, 1, 2]) + r.normal(0, .2))
        tt = np.arange(n_(d)) / SR
        S.add(np.sin(TAU * min(f, 15000) * tt) * np.hanning(len(tt)), tg, pan=r.uniform(-1, 1),
              g=.05 + .14 * (tg - wave0) / 3.5, hall=.5)
    return [(S.render([(t0, 1), (stop - .006, 1), (stop, 0)]), t0, -4)]


# ---------------------------------------------------------------- 16.9 - 19: every eye on her
def locked():
    t0, t1, blink = HIT[1], B['doorBurst'], B['roomBlink']
    S, r = Stem(t0, t1), rng(6)
    T = S.T
    swell = interp(T, [t0, t0 + .03, t0 + .9, 18.2, t1], [0, 1, .7, .8, 1.5])
    for j, m in enumerate([38, 45, 50, 53, 57, 61, 64, 70, 73, 77]):      # D minor with the notes that spoil it
        f = np.full(S.n, hz(m))
        x = sum(voice(f * 2 ** (r.normal(0, 9) / 1200), r, 'ah', kmax=24) for _ in range(3)) / 3
        S.add((x + .5 * strings(f, r, 2, fc=3200, trem=.35)) * swell, t0, pan=((j * 5) % 7 - 3) / 3.5, g=.2, hall=.5)
    t = np.arange(S.n) / SR
    S.add((np.sin(TAU * 36.7 * t) + .5 * np.sin(TAU * 73.4 * t) + .25 * np.sin(TAU * 110.1 * t))
          * swell * (1 + .15 * np.sin(TAU * 5 * t)), t0, g=.3)
    # 17.8: they all blink, and the light, and the sound, go with them
    gate = [(t0, 1), (blink - .012, 1), (blink + .01, .012), (blink + .23, .012), (blink + .27, 1.15), (blink + .6, 1),
            (t1 - .006, 1), (t1, 0)]
    H = Stem(t0, t1)
    H.add(impact(r, power=1.2, ring=392, sub=(80, 32, 1.4), length=2.1), t0)
    return [(H.render(gate), t0, -2.5), (S.render(gate), t0, -5.5)]


# ---------------------------------------------------------------- 19 - 25: running
def chase():
    t0, t1 = B['doorBurst'], HIT[2] - .2
    S, X, r = Stem(t0, t1), Stem(t0, t1), rng(7)
    # a clock that speeds up a little: beat 2.5 falls on the peephole (19.9), beat 17 on the silence
    A = np.array([[B['peephole'] - t0, (B['peephole'] - t0) ** 2], [t1 - t0, (t1 - t0) ** 2]])
    a, b = np.linalg.solve(A, [2.5, 17.])
    at = lambda beat: t0 + (-a + np.sqrt(a * a + 4 * b * beat)) / (2 * b)
    print(f'  chase tempo {60 * a:.1f} -> {60 * (a + 2 * b * (t1 - t0)):.1f} bpm')
    root = lambda beat: 38 + (0 if beat < 8 else 1 if beat < 10 else 2 if beat < 12 else 3 if beat < 14 else beat - 10)
    street = 5                                                         # the cut to the street is beat 5
    cache = {}

    def spic(m, v):                                                    # one short bow stroke, two bowings each
        if (m, v) not in cache:
            d = .22
            tt = np.arange(n_(d)) / SR
            x = strings(np.full(len(tt), hz(m)), r, 3, fc=2600 + 500 * v, cents=10)
            x = x * np.minimum(1, tt / .003) * np.exp(-tt / .042) + .3 * bp(r.standard_normal(len(tt)), 900, 4500) * np.exp(-tt / .007)
            cache[m, v] = x * smooth((d - tt) / .02)
        return cache[m, v]

    figs = [[0, 0, 12, 0], [0, 0, 13, 0], [0, 0, 12, 0], [15, 13, 12, 13]]
    stroke = np.zeros(S.n)                                             # the bow's rhythm, for the players who hold
    for s in range(68):
        beat, q = divmod(s, 4)
        ts, rt = at(s / 4), root(beat)
        up = np.clip((s / 4 - street) / 12, 0, 1)
        if beat == 16:                                                 # the last beat climbs, everyone, flat out
            off, acc = [0, 1, 3, 4][q], 1.3 + .05 * q
        else:
            off, acc = figs[beat % 4][q], (1, .7, .88, .7)[q] * (1 + .25 * up)
        S.add(spic(rt + 12 + off, s % 2), ts, pan=.25, g=acc, plate=.15)             # cellos carry it
        if q % 2 == 0: S.add(spic(rt, s % 2), ts, pan=-.1, g=acc * 1.1, plate=.1)     # basses on the eighths
        if beat >= 8: S.add(spic(rt + off + 24, s % 2), ts, pan=-.35, g=acc * .7, plate=.2)
        i = n_(ts - t0)
        seg = np.arange(n_(at(s / 4 + .25) - ts) + 1) / SR
        stroke[i:i + len(seg)] = (np.minimum(1, seg / .003) * np.exp(-seg / .05) * acc)[:S.n - i]
        if beat >= street:
            S.add(burst(.03, r, 7000, 14000, .006), ts, g=(.1, .05, .08, .05)[q] * (1 + up))
            if q % 2 == 0:                                             # a torn pulse under it
                d = at(s / 4 + .5) - ts
                tt = np.arange(n_(d)) / SR
                x = np.tanh(4 * saw(np.full(len(tt), hz(rt)), fc=1200, kmax=30)) * np.exp(-tt / .07) * smooth((d - tt) / .01)
                S.add(lp(x, 2400), ts, g=.3 + .3 * up)
            if q == 0 or (q == 2 and beat >= 13): S.add(thump(105, 48, .2), ts, g=.4 + .2 * up)
    # held under the strokes: the root as a sub, and violas bowing the same sixteenths a minor ninth apart
    T = S.T
    beat = a * (T - t0) + b * (T - t0) ** 2
    rt = 38 + np.interp(beat, [0, 7.9, 8, 9.9, 10, 11.9, 12, 13.9, 14, 14.9, 15, 15.9, 16, 17], [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6])
    body = interp(beat, [0, .3, street, 17], [0, .8, .95, 1.3])
    ph = TAU * np.cumsum(hz(rt)) / SR
    bow = .12 + .88 * stroke
    S.add((np.sin(ph) + .4 * np.sin(2 * ph) + .2 * np.sin(3 * ph)) * body, t0, g=.22)
    for off, p in [(12, -.5), (19, .5), (25, 0)]:
        S.add(strings(hz(rt + off), r, 3, fc=3000) * body * bow, t0, pan=p, g=.4, plate=.2)
    # the strings above climb the whole length of the street
    ta, tb = B['streetWave'], t1
    T = S.T[n_(ta - t0):]
    u = (T - ta) / (tb - ta)
    for m, p in [(69, -.6), (70, .6), (76, -.3), (77, .3), (81, 0)]:
        x = strings(hz(m + 11 * u ** 1.5), r, 3, fc=5200) * (.25 + .75 * u ** 1.3) * smooth(u / .05) * bow[n_(ta - t0):]
        S.add(x, ta, pan=p, g=.5, plate=.3)
    T = np.arange(at(16), t1, 1 / SR)
    S.add(burst(len(T) / SR, r, 2000, 10000, 9) * (np.linspace(0, 1, len(T)) ** 2)[:, None], at(16), g=.2)

    def stab(t, notes, g, shriek=0):
        for j, m in enumerate(notes):
            d = .5
            f = np.full(n_(d), hz(m))
            X.add(brass(f, r, bright=3200, att=.008, rel=.3), t, pan=(j % 3 - 1) * .4, g=g * .45, plate=.4)
            X.add(strings(f * (2 if shriek else 1), r, 3, fc=6500) * fade(len(f), .004, .35), t, pan=(1 - j % 3) * .5,
                  g=g * .35, plate=.4)
        X.add(thump(120, 45, .4, 2.5), t, g=g * (.4 if shriek else 1.1))
        X.add(metal(1100 if shriek else 330, .5, r), t, g=g * .7, plate=.4)
        X.add(burst(.3, r, 300, 9000, .04), t, g=g * .35)

    stab(t0, [38, 45, 51, 56, 62], 1.25)                               # the door
    stab(B['peephole'], [63, 64, 70, 75, 81], 1.2, shriek=1)           # the peephole
    gate = [(t0, 1), (t1 - .008, 1), (t1, 0)]                          # ...and nothing, for a fifth of a second
    return [(sat(S.render(gate), 2.2), t0, -2.5), (sat(X.render(gate), 1.5), t0, -3.5)]


# ---------------------------------------------------------------- 25.2 - 26.8: she stops
def stopped():
    t0, t1 = HIT[2], B['insert1']
    S, r = Stem(t0, t1), rng(8)
    T = S.T
    for m, p in [(87, -.6), (88, .6), (89, -.2), (95, .25), (96, 0)]:
        e = interp(T, [t0, t0 + .02, t0 + .5, t1], [0, 1, .8, .55]) * (1 + .25 * lpn(S.n, 7, r))
        S.add(strings(np.full(S.n, hz(m)), r, 3, fc=9000, trem=.85, rate=14) * e, t0, pan=p, g=.22, plate=.4)
    t = np.arange(S.n) / SR
    S.add((np.sin(TAU * 36.7 * t) + .5 * np.sin(TAU * 73.4 * t)) * interp(T, [t0, t0 + .4, t1], [0, .5, .3]), t0, g=.2)
    return [(impact(r, power=1.1, ring=494, sub=(85, 34, 1.3), length=1.58), t0, -2),
            (S.render([(t0, 1), (t1 - .03, 1), (t1 - .008, 0), (t1, 0)]), t0, -11)]


# ---------------------------------------------------------------- 26.8 - 29.2: four slaps
def slaps():
    ts = [B[f'insert{i}'] for i in (1, 2, 3, 4)]
    S, r = Stem(ts[0], B['lookUp']), rng(9)
    # 1: low, wood and felt
    for m in (26, 27, 31, 33): S.add(piano(m, .6, r, 1.5), ts[0], g=.7)
    S.add(thump(120, 44, .35, 2.5), ts[0], g=1.2)
    S.add(brass(np.full(n_(.4), hz(38)), r, 2200, .01, .25, growl=.5), ts[0], g=.9, plate=.2)
    # 2: brass, a fistful in the middle
    for j, m in enumerate((50, 53, 56, 57, 63)):
        S.add(brass(np.full(n_(.42), hz(m)), r, 4200, .006, .2), ts[1], pan=(j % 3 - 1) * .5, g=.6, plate=.3)
    S.add(burst(.2, r, 900, 5000, .03), ts[1], g=.5)
    S.add(thump(160, 80, .2), ts[1], g=.6)
    # 3: snapped strings and a plate
    for j, m in enumerate((62, 63, 68, 74, 75)):
        S.add(pluck(m, .5, r, 1.6, .2), ts[2] + .003 * j, pan=(j % 3 - 1) * .6, g=.9, plate=.3)
    S.add(metal(740, .4, r), ts[2], g=1.1, plate=.3)
    S.add(burst(.1, r, 2000, 9000, .012), ts[2], g=.6)
    # 4: a shriek, scooped up into place
    d = .5
    tt = np.arange(n_(d)) / SR
    for j, m in enumerate((86, 87, 92, 93, 98)):
        f = hz(m - 2.5 * (1 - smooth(tt / .045)))
        S.add(strings(f, r, 3, fc=9000, trem=.3, rate=17) * fade(len(tt), .003, .2), ts[3], pan=(j % 3 - 1) * .7, g=.5, plate=.3)
    S.add(metal(2100, .4, r), ts[3], g=.9, plate=.3)
    gate = [(ts[0], 1)]
    for t in ts[1:] + [B['lookUp']]:                                   # each one dead before the next
        gate += [(t - .12, 1), (t - .03, 0), (t - .001, 0), (t, 1)]
    x = S.render(gate[:-1])
    edge = [0] + [n_(t - ts[0] - .002) for t in ts[1:]] + [len(x)]
    for a, b, lift in zip(edge, edge[1:], (1, 1.15, 1.3, 1.5)):        # ...and each one hitting harder, by measure
        x[a:b] *= lift / np.sqrt(np.mean(x[a:a + n_(.25)] ** 2))
    return [(x, ts[0], -1.5)]


# ---------------------------------------------------------------- 29.2 - 33.4: the sky
def sky():
    t0, t1, tear = B['lookUp'], B['moonOpens'], B['tear']
    S, G, C, r = Stem(t0, t1), Stem(t0, t1), Stem(t0, t1), rng(10)
    T, t = S.T, np.arange(S.n) / SR
    d0 = B['domeStart']
    swell = interp(T, [t0, t0 + .08, t0 + .4, d0, t1], [0, .45, 1., 1., 1.05])
    up = 3.5 * np.clip((T - d0) / (t1 - d0), 0, 1) ** 2               # later the whole chord is dragged upward
    sour = dict(fs=-smooth((T - tear) / .5), a=smooth((T - tear - .3) / .6), d=smooth((T - d0) / .6))
    chord = [(38, 0, 0), (45, 0, 0), (50, 0, 0), (54, 'fs', 1), (57, 'a', 1), (62, 0, 1), (66, 'fs', 1), (69, 'a', 1),
             (74, 'd', 1), (78, 'fs', 1)]                              # D major, wide open; then the thirds sag
    for j, (m, kind, rises) in enumerate(chord):
        f = hz(m + (sour[kind] if kind else 0) + up * rises)
        x = sum(voice(f * 2 ** (r.normal(0, 8) / 1200), r, 'ah', kmax=22) for _ in range(3)) / 3
        S.add((x + .45 * strings(f, r, 2, fc=3000)) * swell, t0, pan=((j * 4) % 7 - 3) / 3.3, g=.26, cave=.5)
    for m in (56, 68):                                                 # and a tritone that was not there
        f = hz(m + up)
        S.add(voice(f, r, 'ah', kmax=22) * swell * smooth((T - tear) / .7), t0, pan=.5 if m == 56 else -.5, g=.2, cave=.5)
    S.add((np.sin(TAU * 36.7 * t) + .5 * np.sin(TAU * 73.4 * t) + .2 * np.sin(TAU * 110.1 * t)) * swell, t0, g=.5)
    # the tear: low brass, falling as it rips
    d = 1.2
    tt = np.arange(n_(d)) / SR
    bend = -3.2 * smooth(tt / .75) + .6 * np.exp(-tt / .05)
    for m, p, g in [(39, 0, 1), (51, -.4, .6), (46, .4, .5), (27, 0, .7)]:
        G.add(brass(hz(m + bend), r, 3400, .04, .5, growl=.7), tear, pan=p, g=g * .95, cave=.3)
    # 30.6 - 33.4: a climb that never arrives (octaves fading in at the bottom as they leave at the top)
    Ts = np.arange(d0, t1, 1 / SR)
    u = Ts - d0
    pos = .45 * u + .13 * u * u
    grow = (.12 + .88 * (u / u[-1]) ** 1.7) * smooth(u / .3)
    for semis, p, g in [(0, 0, 1), (6, -.6, .7), (1, .6, .7), (10, 0, .5)]:
        x = np.zeros(len(Ts))
        for i in range(9):
            e = (i + pos + semis / 12) % 9
            f = 22 * 2 ** e
            ph = TAU * np.cumsum(f) / SR
            x += np.exp(-.5 * ((e - 4.6) / 1.5) ** 2) * (np.sin(ph) + .6 * np.sin(1.003 * ph + 1) + .25 * np.sin(2 * ph))
        C.add(x * grow, d0, pan=p, g=g * .17, cave=.35)
    Tt = np.arange(d0 + .8, t1, 1 / SR)
    ut = (Tt - Tt[0]) / (t1 - Tt[0])
    for m, p in [(81, -.7), (82, .7), (87, -.3), (88, .3)]:
        C.add(strings(hz(m + 6 * ut ** 1.4), r, 3, fc=7000, trem=.8, rate=14) * ut ** 1.5, Tt[0], pan=p, g=.3, cave=.4)
    w = r.standard_normal((len(Ts), 2))                                # wind, climbing too
    un = u / u[-1]
    for a, b, c, g in [(250, 700, .15, 1), (700, 2000, .45, 1), (2000, 5500, .75, .8), (5500, 11000, 1., .4)]:
        C.add(bp(w, a, b) * (np.exp(-((un - c) / .32) ** 2) * (.2 + un))[:, None], d0, g=.16 * g, cave=.3)
    gate = [(t0, 1), (t1 - .005, 1), (t1, 0)]
    return [(S.render(gate), t0, -2.5), (G.render(gate), t0, -2.5), (C.render(gate), t0, -4.5)]


# ---------------------------------------------------------------- 33.4 - 35: the moon opens
def moon():
    t0, t1, finds = B['moonOpens'], HIT[3], B['moonFinds']
    S, r = Stem(t0, t1), rng(11)
    T, t = S.T, np.arange(S.n) / SR
    draw = [(1, 1.), (2, .8), (3, .5), (4, .45), (6, .25), (8, .2), (12, .08)]      # organ stops over a pedal D
    trem = 1 + .05 * np.sin(TAU * 5.5 * t)
    ped = sum(a * np.sin(TAU * 36.71 * k * t + k) for k, a in draw)
    S.add(ped * trem * interp(T, [t0, t0 + .05, finds, t1], [0, 1, 1, 1.6]), t0, g=.5, cave=.3)
    eb = sum(a * np.sin(TAU * hz(39) * k * t + 2 * k) for k, a in draw)             # 34.4: the note beside it
    S.add(eb * trem * interp(T, [finds - .02, finds + .05, t1], [0, .7, 1.4]), t0, pan=.2, g=.5, cave=.3)
    S.add(burst(.08, r, 500, 4000, .02), t0, g=.2)
    f = hz(81 + smooth((T - finds) / .16))                                          # one high voice; a minor second up
    e = interp(T, [t0, t0 + .12, finds, t1], [0, 1, .9, 1.7])
    S.add(voice(f, r, 'ah', kmax=10, vib=45, vrate=5.8, roll=.9) * e, t0, pan=-.1, g=.42, cave=.8)
    S.add(glass(f * 2, r) * e * smooth((T - finds) / .3), t0, pan=.3, g=.1, cave=.8)
    Tn = np.arange(t1 - .4, t1, 1 / SR)
    S.add(burst(len(Tn) / SR, r, 1500, 9000, 9) * (np.linspace(0, 1, len(Tn)) ** 3)[:, None], Tn[0], g=.3)
    return [(S.render([(t0, 1), (t1 - .004, 1), (t1, 0)]), t0, -5)]


# ---------------------------------------------------------------- 35 - 36.3: the pupil snaps to a pin
def pin():
    t0 = HIT[3]
    S, r = Stem(t0, 36.4), rng(12)
    S.add(impact(r, power=1.5, low=(24, 25, 26, 27, 29, 30, 31, 33), ring=311, sub=(95, 28, 1.3), length=1.4), t0, g=2.2)
    n = S.n
    t = np.arange(n) / SR
    for i in range(34):                                                # everything at once, every note
        m = 26 + i * 1.85 + r.normal(0, .3)
        x = saw(np.full(n, hz(m)) * (1 + .004 * lpn(n, 3, r)), fc=5000, kmax=40, ph0=r.uniform(0, TAU))
        S.add(x * np.minimum(1, t / .004) * np.exp(-t / r.uniform(.25, .6)), t0, pan=r.uniform(-1, 1), g=.2, plate=.4)
    S.add(burst(1.3, r, 2500, 13000, .35), t0, g=.3)
    # the scream: a knot of voices round the watching tone, pulled into it until only the tone is left
    f0 = hz(WATCH)
    for i in range(9):
        off = r.uniform(-170, 170) * np.exp(-t / .45)
        f = f0 * 2 ** ((off + 60 * np.exp(-t / .5) * np.sin(TAU * r.uniform(6.5, 9) * t + r.uniform(0, TAU))) / 1200)
        x = saw(f, fc=7000, kmax=3, ph0=r.uniform(0, TAU)) * np.minimum(1, t / .03) * np.exp(-t / .42)
        S.add(x, t0, pan=r.uniform(-.8, .8), g=.24, plate=.3)
    for m, p in [(86, -.4), (86.4, .4), (80, 0)]:
        S.add(voice(hz(m + 1.5 * np.exp(-t / .2)), r, 'ah', kmax=8, vib=70, vrate=7.5, roll=.6) * np.minimum(1, t / .02)
              * np.exp(-t / .38), t0, pan=p, g=.45, plate=.4)
    return [(sat(S.render(), 2.4) * interp(S.T, [t0, 35.9, 36.3, 36.4], [1, 1, 0, 0])[:, None], t0, 0)]


# ---------------------------------------------------------------- 40.4 - 45.8: inside the palm
def inside():
    t0, t1, rev, title = B['herEyeOpens'], B['end'], B['reveal'], B['title']
    S, R, C, r = Stem(t0, t1), Stem(t0, t1), Stem(t0, t1), rng(13)
    # the lullaby again, close and dry, a small box around it; the spring is running down
    times = [t0 + .15, t0 + .55, t0 + .96, t0 + 1.4, t0 + 1.9]
    lullaby(S, times, r, bright=1.5, g=1., tau=.36, box=.4)
    ticks(S, t0 + .05, rev - .25, lambda t: 9.5 - 2.8 * (t - t0), r, .11)
    # under it, from the pull-back, something arriving backwards
    d = rev - B['pullBack']
    src = Stem(0, d)
    for m in (39, 46, 51, 54, 58, 62, 63):
        src.add(pluck(m, d, r, .8, 1.), 0, pan=r.uniform(-.6, .6), g=.5, hall=1.2)
        src.add(glass(np.full(n_(d), hz(m + 12)), r) * np.exp(-np.arange(n_(d)) / SR / .5), 0, pan=r.uniform(-.6, .6), g=.25, hall=1.2)
    src.add(burst(d, r, 300, 5000, .5), 0, g=.2, hall=1)
    back = src.render()[::-1] * (np.linspace(0, 1, src.n) ** 1.5)[:, None]
    # 43.0: the last note, and it is the wrong one; the room opens round it
    R.add(tine(82, -18, 2.6, r, 1., .6), rev, pan=.05, g=1., hall=.9)
    R.add(thump(78, 39, .9, 1.2), rev, g=1., hall=.2)
    R.add(piano(27, 2.2, r, .5), rev, g=.6, hall=.4)
    T, t = S.T, np.arange(S.n) / SR
    hold = interp(T, [rev, rev + .3, title, t1], [0, .5, .4, .55])
    R.add((np.sin(TAU * hz(27) * t) + .5 * np.sin(TAU * hz(39) * t) + .25 * np.sin(TAU * hz(39.06) * 2 * t)) * hold, t0, g=.3)
    # 44.4: the title, a cold chord (E flat minor with the major seventh on top), held to the cut
    Tc = np.arange(title, t1, 1 / SR)
    e = interp(Tc, [title, title + .025, title + .5, t1], [0, 1, .75, 1.])
    for m, p, g in [(39, 0, .9), (46, -.3, .8), (58, .4, .7), (66, -.5, .7), (70, .5, .6), (74, -.2, .7), (75, .25, .5),
                    (86, 0, .4)]:
        f = np.full(len(Tc), hz(m))
        x = glass(f, r, .09) if m > 50 else strings(f, r, 3, fc=700)
        C.add(x * e, title, pan=p, g=g * .22, hall=.6)
        if m > 50: C.add(tine(m + 12, r.normal(0, 6), 1.4, r, 1.2), title + r.uniform(0, .012), pan=-p, g=g * .3, hall=.8)
    gate = [(t0, 1), (t1 - .003, 1), (t1, 0)]
    return [(S.render(gate), t0, -10.5), (back, B['pullBack'], -11), (R.render(gate), t0, -9), (C.render(gate), t0, -9)]


# ---------------------------------------------------------------- lay it out
def build():
    for fn in (intro, lid, seen, flat, swarm, locked, chase, stopped, slaps, sky, moon, pin, inside, watching):
        c = time.time()
        for x, t0, peak in fn():           # peak: dB relative to the loudest moment; None keeps the stem's own level
            i = n_(t0)
            x = x[:N - i]
            M[i:i + len(x)] += x * (db(TONE) if peak is None else db(peak) / np.abs(x).max())
            if fn is flat: PROOF['flat ends'] = (i + len(x)) / SR
        print(f'{fn.__name__:8s} {time.time() - c:5.1f} s')
    # the rests are exact zeros: before the first sample, the blackout, the tail the loop cuts back from
    for a, b in SILENT:
        M[n_(a):n_(b)] = 0
    M[0] = 0
    return M * db(-6) / np.abs(M).max()


TONE, PROOF = -11, {}
SILENT = [(B['silence'], B['herEyeOpens']), (B['end'], DUR)]


# ---------------------------------------------------------------- measure it, since nobody can listen
def kweight(x):
    x = sig.lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585], x, axis=0)
    return sig.lfilter([1, -2, 1], [1, -1.99004745483398, .99007225036621], x, axis=0)


def lufs(k): return -.691 + 10 * np.log10(max(1e-12, np.sum(np.mean(k * k, axis=0))))
def dbfs(v): return 20 * np.log10(max(1e-12, v))


def report(path, wav):
    x, sr = sf.read(wav, always_2d=True)
    info = sf.info(wav)
    k = kweight(x)
    L = ['EYES score: measured from the written file', f'file {wav}', f'format {info.format} {info.subtype}, {sr} Hz, {x.shape[1]} ch, '
         f'{len(x)} samples = {len(x) / sr:.6f} s', '']
    peak = np.abs(x).max()
    blocks = np.array([lufs(k[i:i + n_(.4)]) for i in range(0, len(x) - n_(.4), n_(.1))])
    gated = blocks[blocks > -70]
    gated = gated[gated > 10 * np.log10(np.mean(10 ** (gated / 10))) - 10]
    checks = [('length is 2,208,000 samples', len(x) == 2208000), ('48 kHz', sr == 48000), ('stereo', x.shape[1] == 2),
              ('no NaN or inf', bool(np.isfinite(x).all())), ('peak within -6.0 +/- 0.1 dBFS', abs(dbfs(peak) + 6) < .1),
              ('no sample at or over full scale', peak < 1), ('first sample is zero', not x[0].any())]
    for a, b in SILENT:
        checks.append((f'exact zero {a:.1f}-{b:.1f} s', not x[n_(a):n_(b)].any()))
    win = lambda a, b: dbfs(np.sqrt(np.mean(x[n_(a):n_(b)] ** 2)))
    seg = x[n_(HIT[1] - .145):n_(HIT[1] - .003)].mean(1)
    spec = np.abs(np.fft.rfft(seg * np.hanning(len(seg)))) ** 2
    fr = np.fft.rfftfreq(len(seg), 1 / SR)
    near = np.abs(fr - hz(WATCH)) < 150
    lone = 10 * np.log10(spec[~near].sum() / spec.sum())
    checks += [(f'16.75-16.9 holds only the high tone (everything else {lone:.0f} dB under it)', lone < -40),
               ('16.75-16.9 the tone is there (over -40 dB)', win(HIT[1] - .14, HIT[1]) > -40),
               ('17.8 blink ducks by 25 dB or more', win(17.6, 17.78) - win(17.83, 18.02) > 25),
               ('25.0-25.2 suspended silence under -80 dB', win(HIT[2] - .19, HIT[2] - .001) < -80),
               (f"the flat music box stem ends at {PROOF.get('flat ends', 0):.3f} s (cut dead at 12.5)", abs(PROOF.get('flat ends', 0) - B['turn']) < 1e-3),
               ('loudest sample is at the moon pin (35.0-35.3)', 35 <= np.abs(x).max(1).argmax() / sr <= 35.3)]
    for t in HIT:
        checks.append((f'hit at {t}: 50 ms after is 6 dB or more over 50 ms before', win(t, t + .05) - win(t - .05, t) > 6))
    L += [f'peak {dbfs(peak):.2f} dBFS at {np.abs(x).max(1).argmax() / sr:.3f} s',
          f'rms {dbfs(np.sqrt(np.mean(x ** 2))):.2f} dBFS, integrated (gated, K-weighted) {10 * np.log10(np.mean(10 ** (gated / 10))):.1f} LUFS',
          f'loudness range of 0.4 s blocks: {np.percentile(gated, 10):.1f} to {np.percentile(gated, 95):.1f} LUFS',
          f'left/right correlation {np.corrcoef(x[:, 0], x[:, 1])[0, 1]:.2f}, dc {x.mean():.2e}',
          f'samples sha1 {hashlib.sha1(x.astype(np.float32).tobytes()).hexdigest()} (the same on every run; the file itself differs\n'
          '  only in the time stamp libsndfile writes into a float WAV header)', '']
    L += [f"{'ok  ' if ok else 'FAIL'} {name}" for name, ok in checks] + ['']
    marks = {}
    for name, t in B.items():
        marks.setdefault(int(t), []).append(f'{name} {t}')
    L.append(' sec   peak dBFS  rms dBFS   LUFS-ish  bar (rms)                        beats')
    for s in range(int(len(x) / sr)):
        seg, ks = x[s * sr:(s + 1) * sr], k[s * sr:(s + 1) * sr]
        p, q, l = dbfs(np.abs(seg).max()), dbfs(np.sqrt(np.mean(seg ** 2))), lufs(ks)
        L.append(f'{s:3d}-{s + 1:<3d} {p:8.1f} {q:9.1f} {l:9.1f}  {"#" * int(max(0, (q + 70) / 2)):<32s} {", ".join(marks.get(s, []))}')
    L += ['', 'rms dBFS in 100 ms steps around the moments that must be exact:']
    for name, a, b in [('first hit', 5.8, 6.6), ('three eyes, box cut', 10.6, 12.8), ('swarm stop and lock', 16.5, 17.2),
                       ('blink', 17.6, 18.3), ('street stop', 24.8, 25.5), ('four slaps', 26.7, 29.2), ('sky opens, tear', 29.1, 30.7),
                       ('moon', 33.2, 35.4), ('blackout', 38.6, 39.2), ('inside, reveal', 40.3, 43.3), ('title and end', 44.2, 46.0)]:
        L.append(f'  {name:20s} ' + ' '.join(f'{win(a + .1 * i, a + .1 * i + .1):6.1f}' for i in range(round((b - a) / .1))))
    Path(path).write_text('\n'.join(L) + '\n')
    return all(ok for _, ok in checks)


if __name__ == '__main__':
    c0 = time.time()
    out = ROOT / 'out'
    (out / 'score').mkdir(parents=True, exist_ok=True)
    mix = build()
    assert mix.shape == (N, 2) and np.isfinite(mix).all()
    sf.write(out / 'score.wav', mix.astype(np.float32), SR, subtype='FLOAT')
    ok = report(out / 'score/report.txt', out / 'score.wav')
    if shutil.which('ffmpeg'):
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(out / 'score.wav'), '-lavfi',
                        'showspectrumpic=s=1600x600:legend=1', str(out / 'score/spectrum.png')], check=False)
    print(f'wrote out/score.wav in {time.time() - c0:.1f} s; checks {"all ok" if ok else "FAILED, see out/score/report.txt"}')
    sys.exit(0 if ok else 1)
