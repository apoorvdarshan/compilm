# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy==2.5.5", "scipy==1.18.1", "soundfile==0.14.0", "pyloudnorm==0.2.0"]
# ///
"""FOLDED | the evening, the dead stop, and the wrong silence after it. From films/folded:

  uv run sound/ambience/build.py               builds every pick and stem
  uv run sound/ambience/build.py --stop 454    the same with the evening cut at another film frame

Time is film time in seconds, 0 = first frame, 48 kHz stereo, one film frame = 2000 samples.
Recorded (ElevenLabs, raw/): cicada drone, gulls, sea, idling railcar, room, papery air. Modelled here: the higurashi
calls (tymbal pulses ringing a body resonance), the level-crossing bell (700 + 750 Hz, 130 a minute), the station chime,
the after-image and the shrinking room."""
import argparse
import json
import subprocess
from pathlib import Path

import numpy as np
import pyloudnorm
import soundfile as sf
from scipy import signal

HERE = Path(__file__).resolve().parent
SR, FPS, FRAMES = 48000, 24, 1062
PF = SR // FPS
ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument('--stop', type=int, default=444, help='film frame at which the evening stops dead')
ap.add_argument('--out', default=str(HERE))
a = ap.parse_args()
OUT = Path(a.out)
STOP = a.stop
RUN = 26.0                       # seconds of evening made, so an editor can cut it later than the film does
S14, S16 = 888, 1026
rng = np.random.default_rng(41)


# ---------------------------------------------------------------------------------------------------------- small tools
def g(db):
    return 10 ** (np.asarray(db, float) / 20)


def n(sec):
    return int(round(sec * SR))


def load(name):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(HERE / 'raw' / name), '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'],
                       capture_output=True, check=True).stdout
    return np.frombuffer(r, np.float32).reshape(-1, 2).astype(float)


def filt(x, kind, f, order=2):
    return signal.sosfiltfilt(signal.butter(order, f, kind, fs=SR, output='sos'), x, axis=0)


def rms(x):
    return np.sqrt((x ** 2).mean() + 1e-20)


def level(x, db, lo=0.0, hi=None):
    """scale so the part lo..hi (seconds) has this RMS in dBFS"""
    return x * g(db) / rms(x[n(lo):n(hi) if hi else None])


def ride(points, length):
    """a fader moved by hand: [(seconds, dB), ...] with smooth moves between"""
    t = np.arange(length) / SR
    ts, ds = zip(*points)
    k = np.clip(np.searchsorted(ts, t, side='right') - 1, 0, len(ts) - 2)
    ts, ds = np.array(ts, float), np.array(ds, float)
    u = np.clip((t - ts[k]) / (ts[k + 1] - ts[k]), 0, 1)
    return g(ds[k] + (ds[k + 1] - ds[k]) * (u * u * (3 - 2 * u)))[:, None]


def calm(x, most=2.2):
    """hold down thumps: nothing rises more than `most` times above its own two-second average"""
    e = np.sqrt(signal.oaconvolve((x ** 2).mean(1), np.ones(n(2)) / n(2), 'same') + 1e-12)
    f = np.sqrt(np.maximum(1e-12, signal.oaconvolve((x ** 2).mean(1), np.hanning(n(.03)) / np.hanning(n(.03)).sum(), 'same')))
    return np.tanh(x / (4 * e[:, None])) * 4 * e[:, None] * np.minimum(1, most * e / f)[:, None]


def pan(x, p):
    """constant power, -1 left .. 1 right; keeps what stereo there is"""
    th = (p + 1) * np.pi / 4
    x = x if x.ndim == 2 else np.stack([x, x], 1)
    return x * np.array([np.cos(th), np.sin(th)]) * np.sqrt(2)


def width(x, w):
    m = x.mean(1, keepdims=True)
    return m + (x - m) * w


def put(buf, x, at):
    i = n(at)
    j = max(0, -i)
    k = min(len(x), len(buf) - i)
    if k > j:
        buf[i + j:i + k] += x[j:k]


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


def wet(x, ir, db):
    x = x if x.ndim == 2 else np.stack([x, x], 1)
    return signal.oaconvolve(x, ir, axes=0)[:len(x)] * g(db)


# ------------------------------------------------------------------------------------------------- the higurashi, modelled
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


# (starts at, seconds long, pitch, pan, distance 0 near .. 1 across the valley, dB)
CALLS = [
    (-0.45, 5.0, 4180, -.38, .12, 0),        # already singing on the first frame
    (1.70, 5.2, 3890, .30, .75, -4),
    (3.90, 4.6, 4390, -.70, .60, -4),
    (5.90, 4.5, 4120, -.22, .25, -2),        # dies away just as the flat eye opens
    (8.10, 5.0, 3790, .45, .85, -5),
    (11.90, 4.6, 4260, -.60, .80, -6),
    (13.80, 4.4, 3930, .20, .90, -8),        # under his voice: only far ones
    (16.20, 5.4, 4330, -.75, .70, -5),
    (16.90, 5.6, 3840, .50, .60, -4),
    (17.35, 5.2, 4200, -.35, .15, 0),        # the near one again, cut off in full voice at 18.5 s
    (17.75, 5.0, 4480, .15, .45, -3),
    (20.60, 5.0, 3900, .30, .70, -4),
    (22.20, 4.8, 4180, -.38, .20, -1),
]


def make_calls(length):
    valley = space(2.4, .8, [(.21, -13, .5), (.37, -16, -.8), (.58, -20, .7)], seed=5)
    near, far = np.zeros((length + n(1), 2)), np.zeros((length + n(1), 2))
    for k, (at, sec, f0, p, dist, db) in enumerate(CALLS):
        x = higurashi(sec, f0, seed=100 + k)
        x = filt(x, 'lowpass', 9000 - 4200 * dist, 1)
        put(near, pan(x, p) * g(db - 9 * dist), at + 1)                        # one second of run-up for the tails
        put(far, pan(x, p * .5) * g(db - 3 * dist), at + 1)
    return (near + wet(far, valley, -9))[n(1):]


# ------------------------------------------------------------------------------------------- bell, chime, gulls, the rest
def make_crossing(length):
    """a level crossing somewhere down in the town; every stroke 60/130 s; the last one before the stop is 0.2 s old"""
    beat = 60 / 130
    t = np.arange(n(beat * 2.2)) / SR
    env = np.exp(-t / .13) * np.minimum(1, t / .0025)
    stroke = np.tanh(1.6 * (np.sin(2 * np.pi * 700 * t) + np.sin(2 * np.pi * 750 * t)) * .6) * env
    stroke += (.30 * np.sin(2 * np.pi * 2130 * t) + .16 * np.sin(2 * np.pi * 3190 * t)) * np.exp(-t / .045) * np.minimum(1, t / .001)
    out = np.zeros(length)
    last = STOP / FPS - .20
    for k in range(-40, 40):
        at = last + k * beat
        if at >= 10.85 and at < length / SR:                                   # it starts just after his eye opens
            put(out, stroke * rng.normal(1, .03), at)
    town = space(1.0, .5, [(.16, -9, -.4), (.29, -13, -.9)], seed=9)
    x = filt(out, 'bandpass', (450, 3600), 1)
    x = pan(x, -.45) + wet(pan(x, -.3), town, -11)
    drift = np.interp(np.arange(length) / SR, np.arange(0, RUN + 2, .7), rng.normal(0, 1.3, len(np.arange(0, RUN + 2, .7))))
    return x * g(drift)[:, None] * ride([(0, -9), (10.8, -9), (13.5, -3), (17, -1), (18.4, 1.5), (RUN, 1.5)], length)


CHIME = [(0, 493.88), (.44, 659.26), (.88, 739.99), (1.32, 659.26), (1.76, 493.88)]      # B E F# E B: folds on its middle note


def make_chime(length, at=70 / FPS):
    out = np.zeros(length)
    t = np.arange(n(3.0)) / SR
    for k, (dt, f) in enumerate(CHIME):
        f *= 2 ** (-7 / 1200) * (1 + .0016 * np.sin(2 * np.pi * .7 * (t + dt)))                    # tired tape
        ph = 2 * np.pi * np.cumsum(f) / SR if np.ndim(f) else 2 * np.pi * f * t
        v = np.sin(ph) * np.exp(-t / .85) + .28 * np.sin(4 * ph) * np.exp(-t / .25) + .07 * np.sin(10 * ph) * np.exp(-t / .07)
        put(out, v * np.minimum(1, t / .003) * (1 + .12 * np.sin(2 * np.pi * 5.1 * t)), at + dt)
    x = filt(np.tanh(1.3 * out), 'bandpass', (480, 3300), 2)                                       # horn loudspeaker
    platform = space(1.9, .6, [(.11, -7, .4), (.23, -10, -.5)], seed=12)
    return pan(x, -.3) + wet(pan(x, -.2), platform, -5)


def make_gulls(length):
    mew, cry = load('gull_c.mp3'), load('gulls_b.mp3')

    def cut(x, t0, t1):
        y = x[n(t0):n(t1)].copy()
        k = n(.03)
        y[:k] *= np.linspace(0, 1, k)[:, None]
        y[-n(.12):] *= np.linspace(1, 0, n(.12))[:, None]
        return y / np.abs(y).max()
    other = lambda x, k: signal.resample(x, int(len(x) / k))                   # the same cry from a smaller or larger bird
    # the five cries that an offline sound classifier also calls a gull (others came out as a horse, an owl, breaking glass)
    one, two, three, four, five = cut(mew, .44, .98), cut(mew, 1.84, 2.32), cut(cry, 24.06, 24.7), cut(cry, 26.04, 26.6), cut(cry, 15.35, 15.9)
    birds = [(1.50, three, -.5, 0), (2.40, two, -.45, -5), (5.55, other(three, 1.09), -.8, -2), (9.35, two, .35, -4), (12.75, other(three, .94), -.7, -6),
             (18.22, one, -.55, 1),                                            # opens its beak at 18.2 s and is cut off
             (21.4, two, -.3, -2), (24.0, three, .3, -4)]
    dry = np.zeros((length, 2))
    for at, x, p, db in birds:
        put(dry, pan(width(x, .4), p) * g(db), at)
    dry = filt(filt(dry, 'lowpass', 4200, 1), 'highpass', 500, 1)
    return dry * .7 + wet(dry, space(2.0, .6, [(.3, -12, .6)], seed=21), -5)


def fold_loop(x, length):
    """extend a steady recording by equal-power crossfades"""
    k = n(1.5)
    x = x[n(.3):len(x) - n(.3)]
    while len(x) < length:
        f = np.linspace(0, np.pi / 2, k)[:, None]
        x = np.vstack([x[:-k], x[-k:] * np.cos(f) + x[:k] * np.sin(f), x[k:]])
    return x[:length]


def evening():
    L = n(RUN)
    s = {}
    a1 = filt(filt(fold_loop(load('higurashi_a.mp3'), L), 'highpass', 2500), 'lowpass', 7600, 1)
    a2 = filt(filt(fold_loop(load('cicadas_far.mp3'), L), 'highpass', 5000), 'lowpass', 9000, 1)
    drone = width(level(a1, 0), 1.25) + width(level(a2, -11), 1.4)[:, ::-1]
    # the trees breathe in, hold back while he speaks, and rise to their loudest exactly where they stop
    drone *= ride([(0, 1.5), (2.5, 0), (6, 1), (11.75, 0), (12.25, -5), (13.4, -2), (14.2, -4), (16.9, -4), (STOP / FPS, 3.5), (RUN, 3.5)], L)
    s['cicadas'] = level(pan(drone, -.12), -40, 0, 12)
    s['higurashi'] = make_calls(L)[:L]
    s['higurashi'] *= g(-20.5) / np.abs(s['higurashi'][:n(4)]).max()
    s['higurashi'] *= ride([(0, 0), (11.75, 0), (12.2, -4), (13.4, -1), (RUN, 0)], L)
    s['gulls'] = make_gulls(L)
    s['gulls'] *= g(-27) / np.abs(s['gulls'][:n(4)]).max()
    wash = calm(filt(filt(fold_loop(load('sea_c.mp3'), L), 'lowpass', 2600, 1), 'highpass', 230, 3))
    far = filt(filt(fold_loop(load('sea_b.mp3'), L), 'lowpass', 1800, 1), 'highpass', 200, 3)
    s['sea'] = level(pan(level(wash, -3) + level(far, 0), -.35), -47)
    s['railcar'] = level(pan(filt(filt(fold_loop(load('railcar_a.mp3'), L), 'lowpass', 520), 'highpass', 45), -.4), -47)
    s['crossing'] = make_crossing(L)
    s['crossing'] *= g(-33) / np.abs(s['crossing'][n(16):n(18.4)]).max()
    s['chime'] = make_chime(L)
    s['chime'] *= g(-32) / np.abs(s['chime']).max()
    room = level(width(filt(fold_loop(load('room_b.mp3'), L), 'highpass', 40), 1.2), -57)
    s['room'] = room + lamp(L)[:, None] * g(-60)
    return s


def lamp(length):
    t = np.arange(length) / SR
    fil = 1 + .25 * np.interp(t, np.arange(0, t[-1] + 1, .05), np.random.default_rng(3).standard_normal(len(np.arange(0, t[-1] + 1, .05))))
    return fil * sum(b * np.sin(2 * np.pi * 100 * k * t + k) for k, b in ((1, 1), (2, .5), (3, .32), (4, .2), (6, .12), (8, .07)))


# ----------------------------------------------------------------------------------------------------- the wrong silence
ROOM_FOLDS = [802, 820, 834, 846, 856, 864, 870, 875, 880]      # mix_a's events room1 .. square
MODES = (92, 141, 187, 236)                                     # the room's own notes, sinking air in a wooden box


def after(length, start):
    """What is left when an evening is taken away: no left, no right, no distance. `start` = film second it begins."""
    t = np.arange(length) / SR
    film = t + start
    out = np.zeros(length)
    # 1 the ear goes on hearing the insects for a moment: a thin tone at the drone's own pitch, sinking away
    out += g(-45) * np.sin(2 * np.pi * 6190 * t) * np.exp(-np.maximum(0, t - .2) / 1.5) * np.clip((t - .2) / .45, 0, 1) ** 2 * (1 + .3 * np.sin(2 * np.pi * 7.3 * t))
    # 2 pressure, for headphones: two low notes a hair apart, so the quiet leans in and out every four seconds
    out += g(-41) * (np.sin(2 * np.pi * 47 * t) + np.sin(2 * np.pi * 47.25 * t)) * .5 * np.clip((t - .3) / 2.5, 0, 1)
    # 3 dead air in a wooden room, ringing on the room's own notes; each fold in s13 makes the room smaller, so they climb
    air = rng.standard_normal(length)
    knots = [ROOM_FOLDS[0] - 8, *ROOM_FOLDS]                    # one long climb through the folds, not a step on each
    size = np.interp(film, np.array(knots) / FPS, np.arange(len(knots)))
    size[film >= S14 / FPS] = 0
    dead = filt(np.cumsum(air) * .02, 'highpass', 60) + .25 * filt(air, 'lowpass', 900, 1)
    dead /= rms(dead)
    ring = np.zeros(length)
    block = n(.02)
    for m in MODES:                                             # a resonator whose note follows the size of the room
        f = m * 2 ** (size * .42)
        z1 = z2 = 0.0
        y = np.zeros(length)
        for b in range(0, length, block):
            fb = min(f[b], 6000)
            r = np.exp(-np.pi * (fb / 7) / SR)
            c = [(1 - r) * 1.0], [1, -2 * r * np.cos(2 * np.pi * fb / SR), r * r]
            zi = signal.lfiltic(*c, [z1, z2])
            y[b:b + block], _ = signal.lfilter(*c, air[b:b + block], zi=zi)
            z1, z2 = y[min(b + block, length) - 1], y[min(b + block, length) - 2]
        ring += y / rms(y)
    grow = np.interp(film, [0, 792 / FPS, 880 / FPS, S14 / FPS - .001, S14 / FPS, 60], [0, 0, 11, 11, 0, 0])
    out += (dead * g(-57) + ring / 2 * g(-54 + grow)) * np.clip((t - .55) / 1.4, 0, 1)
    # 4 the only thing that still moves: paper, very close, evened out so no single rustle sounds like an event
    p = load('still_b.mp3').mean(1)
    p = filt(p, 'bandpass', (1200, 6500))
    p /= np.sqrt(signal.oaconvolve(p ** 2, np.ones(n(.4)) / n(.4), 'same')) + g(-66)
    p = np.clip(p, -4, 4)
    p = np.tile(p, 2)[:length]
    out += p * g(-59 + np.interp(film, [0, 520 / FPS, 560 / FPS, 780 / FPS, S16 / FPS, 60], [-60, -60, 0, 0, 3, 3]))
    # 5 from s14 the lamp is on again, and nothing else
    out += lamp(length) * g(-57) * np.clip((film - S14 / FPS) / .01, 0, 1)
    return np.stack([out, out], 1)


# --------------------------------------------------------------------------------------------------------------- assembly
def dead_stop(x, at):
    """gone inside one millisecond, no tail"""
    y = x.copy()
    k = n(.001)
    y[at - k:at] *= (.5 + .5 * np.cos(np.linspace(0, np.pi, k)))[:, None]
    y[at:] = 0
    return y


def save(name, x):
    p = OUT / name
    p.parent.mkdir(parents=True, exist_ok=True)
    sf.write(p, x, SR, subtype='PCM_24')
    lufs = pyloudnorm.Meter(SR).integrated_loudness(x) if len(x) > SR else float('nan')
    print(f'{name:34s} {len(x) / SR:7.3f} s  {lufs:6.1f} LUFS  peak {20 * np.log10(np.abs(x).max() + 1e-12):6.1f} dBFS')


def main():
    total, stop = FRAMES * PF, STOP * PF
    s = evening()
    run = sum(v for k, v in s.items() if k != 'chime')
    fit = lambda x: np.vstack([x, np.zeros((max(0, total - len(x)), 2))])[:total]
    quiet = np.zeros((total, 2))
    quiet[stop:] = after(total - stop, stop / SR)

    # the loop: under the black title the first second and a half of the film comes back mirrored, through cloth that opens
    k = (FRAMES - S16) * PF
    back = run[:k][::-1]
    muff = filt(back, 'lowpass', 420, 2)
    u = np.linspace(0, 1, k)[:, None]
    swell = (muff * (1 - u ** 2.2) + back * u ** 2.2) * g(-26 * (1 - u) ** 1.3)
    swell *= np.minimum(1, np.arange(k) / n(.08))[:, None]

    empty = dead_stop(fit(run), stop) + quiet
    empty[S16 * PF:] *= np.linspace(1, 0, k)[:, None] ** 2
    save('pick_evening.wav', run)
    save('pick_after.wav', after(n(26), 444 / FPS))
    bed = empty.copy()
    bed[S16 * PF:] += swell
    save('pick_bed.wav', bed)
    save('pick_bed_empty.wav', empty)
    ret = bed.copy()                                            # the evening simply there again at s14, folded back in time
    m = (FRAMES - S14) * PF
    ret[S14 * PF:] = run[:m][::-1] * ride([(0, -3), (3, -2), (5.75, -2), (5.8, -9), (m / SR, 0)], m)
    save('pick_bed_return.wav', ret)
    for name, v in s.items():
        save(f'stems/{name}.wav', dead_stop(fit(v), stop))
    save('stems/after.wav', quiet)
    lead = np.zeros((total, 2))
    lead[S16 * PF:] = swell
    save('stems/loop_in.wav', lead)
    (OUT / 'cues.json').write_text(json.dumps({
        'fps': FPS, 'rate': SR, 'frames': FRAMES, 'stop_frame': STOP,
        'higurashi_calls_s': [[c[0], c[1]] for c in CALLS], 'chime_frame': 70, 'chime_notes_hz': [f for _, f in CHIME],
        'crossing_first_stroke_s': 10.915, 'crossing_beat_s': round(60 / 130, 4), 'gull_cut_off_starts_s': 18.22,
        'room_folds': ROOM_FOLDS, 'loop_in': [S16, FRAMES]}, indent=1))


main()
