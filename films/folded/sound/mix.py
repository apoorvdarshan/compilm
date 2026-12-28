# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy==2.5.5", "scipy==1.18.1", "soundfile==0.14.0", "pyloudnorm==0.2.0", "pillow==12.0.0"]
# ///
"""FOLDED | the mixer. From films/folded:

  uv run sound/mix.py                          mixes sound/mix_a/cues.toml into sound/mix_a/mix.wav
  uv run sound/mix.py path/cues.toml --out x.wav   another cue sheet, another file
  uv run sound/mix.py --stems                  also writes one file per bus, as they sit in the finished mix
  uv run sound/mix.py --without score          leaves a bus out (repeatable)
  uv run sound/mix.py --synth                  ignores every recording and uses the built-in stand-ins only
  uv run sound/mix.py --take s09=b             refits the sound to another take of a shot (default: src/picks.json,
                                               else the first take that has a pick, like tools/cut.py)

The cue sheet names events in film frames and hangs every sound on one of them, so when a shot is retimed only one
number changes. A [take.s09b] table moves the events of s09 when take b is the one in the film (event = false: it does
not happen in that take, and whatever hangs on it is left out). A cue whose files have not landed yet plays its stand-in
and says so in the report.

A cue (one [[cue]] table; anything marked * may be a list, one value per entry of `at`):
  at*      "event", "event+3", "event-1.5" or a frame number: where the sound's sync point lands
  file*    path or glob, or a list tried in order; relative to films/folded. In a list-of-lists each `at` has its own
  synth*   stand-in "kind:arg:arg" (see SYNTH below); `optional = true` leaves the cue out instead
  sync*    "hit" (attack of its strongest transient, the default), "start", "peak", "end", or seconds into the file
  loud*    level it is set to: its loudest 200 ms, K-weighted, in LUFS before mastering (mastering moves it little)
  gain*    instead of loud: play the file as it is, this many dB up or down
  bus      voice, folds, foley, ambience or score
  from, len, until     trim: seconds into the file, seconds long, or the event where it must be gone
  lead*    keep only this many seconds before the sync point, faded in: shortens the run-up of a fold
  fade     [in, out] seconds            loop     repeat (cross-faded) until `until`
  speed*   1 = as recorded, 0.5 = an octave down and twice as long       reverse  play it backwards
  pan*     -1 left .. 1 right           width    0 mono .. 1 as recorded
  hp, lp   cut-offs in Hz               tilt     dB added above 2.5 kHz
  room*, send*  which space it sounds in, and how much of it in dB       ride  [[at, dB], ...] a fader moved by hand
Output is always 48 kHz, 24-bit stereo, exactly 1062 frames = 44.25 s, -15 LUFS, never above -1 dBFS (or -1 dBTP)."""
import argparse
import json
import re
import tomllib
from pathlib import Path

import numpy as np
import pyloudnorm
import soundfile as sf
from scipy import ndimage, signal

ROOT = Path(__file__).resolve().parents[1]
RATE, FPS = 48000, 24
PER_FRAME = RATE // FPS                                        # 2000 samples: a frame is a whole number of samples
BUSES = ('voice', 'folds', 'foley', 'ambience', 'score')


def gain(db):
    return 10 ** (np.asarray(db, float) / 20)


def db(x):
    return 20 * np.log10(np.maximum(1e-10, x))


def sos(kind, freq, order=2):
    return signal.butter(order, freq, kind, fs=RATE, output='sos')


def filt(x, kind, freq, order=2):
    return signal.sosfilt(sos(kind, freq, order), x, axis=0)


def stereo(x):
    return np.repeat(x[:, None], 2, 1) if x.ndim == 1 else x


def kweight(x):
    """The two filters of ITU-R BS.1770 at 48 kHz."""
    shelf = ([1.53512485958697, -2.69169618940638, 1.19839281085285], [1., -1.69065929318241, .73248077421585])
    high = ([1., -2., 1.], [1., -1.99004745483398, .99007225036621])
    return signal.lfilter(*high, signal.lfilter(*shelf, x, axis=0), axis=0)


def loudness(x, seconds):
    """LUFS of the window centred on every sample; a file shorter than the window is measured as if silence followed."""
    power = (stereo(x) ** 2).sum(1)
    n = int(seconds * RATE)
    power = np.pad(power, n)
    return -.691 + 10 * np.log10(np.maximum(1e-12, ndimage.uniform_filter1d(power, n)))[n:-n]


def curve(marks, total):
    """dB marks at samples -> a smooth gain over `total` samples. Two marks on the same frame make a hard cut."""
    at, level = np.array(sorted(marks, key=lambda m: m[0]), float).T
    level = np.maximum(level, -90)
    for i in range(1, len(at)):
        if at[i] <= at[i - 1]:
            at[i] = at[i - 1] + 96                             # 2 ms, short enough to be a cut, long enough not to click
    return np.interp(np.arange(total), at, level)


# ---- stand-ins: enough of a sound to time and balance the film before the real one lands ------------------------------

def noise(rng, seconds):
    return rng.standard_normal(max(16, round(seconds * RATE)))


def env(n, attack, decay):
    t = np.arange(n) / RATE
    return np.minimum(1, t / attack) * np.exp(-np.maximum(0, t - attack) / decay)


def grains(rng, seconds, rate, low, high, gather=1.0):
    """Paper crackle: many tiny broken fibres. gather > 1 crowds them towards the end."""
    out = np.zeros(round((seconds + .05) * RATE))
    for u in np.sort(rng.random(max(1, int(seconds * rate)))) ** (1 / gather):
        length = rng.uniform(.0008, .005)
        g = noise(rng, length) * np.hanning(max(16, round(length * RATE))) * rng.pareto(2.2)
        i = round(u * seconds * RATE)
        out[i:i + len(g)] += g[:len(out) - i]
    return filt(filt(out, 'highpass', low), 'lowpass', high)


def crease(rng, size=.2):
    """0 a fingernail, 1 a building: a run of crackle that ends in one dry, flat stop."""
    size = float(size)
    run = .07 + .5 * size ** 1.5
    low, high = 1800 * (1 - size) ** 2 + 90, 14000 - 8500 * size
    x = grains(rng, run, 420 - 150 * size, low, high, 2.2)
    stop = noise(rng, .06 + .5 * size) * 1.6
    stop = filt(stop * env(len(stop), .0006, .008 + .09 * size), 'lowpass', high * .7) * x.std() * 7
    out = np.zeros(round(run * RATE) + len(stop))
    out[:len(x)] += x[:len(out)]
    out[round(run * RATE):] += stop
    if size > .45:
        t = np.arange(len(stop)) / RATE
        body = np.sin(2 * np.pi * (38 * t + 26 * .05 * (1 - np.exp(-t / .05)))) * env(len(t), .003, .16 * size)
        out[round(run * RATE):] += body * abs(out).max() * 1.2 * size
    return out


def rustle(rng, seconds=1., rate=90):
    x = grains(rng, float(seconds), float(rate), 900, 11000)
    return x * np.interp(np.arange(len(x)), [0, len(x) * .2, len(x) * .7, len(x)], [.2, 1, .7, 0])


def breath(rng, seconds=1., way='in'):
    n = noise(rng, float(seconds))
    x = filt(filt(n, 'bandpass', [500, 1500]), 'lowpass', 5000) + .35 * filt(n, 'bandpass', [2400, 5200])
    shape = np.linspace(0, 1, len(x)) ** 1.5 * np.minimum(1, np.linspace(1, 0, len(x)) * 9)
    return x * (shape if way == 'in' else shape[::-1])


def swish(rng, seconds=.4):
    x = noise(rng, float(seconds))
    return filt(x, 'bandpass', [1200, 6500]) * np.hanning(len(x)) ** 1.5


def bell(rng, freq=2093., decay=1.4):
    t = np.arange(round(min(5, float(decay) * 5) * RATE)) / RATE
    x = sum(a * np.sin(2 * np.pi * float(freq) * r * t) * np.exp(-t / (float(decay) * d))
            for r, a, d in ((1, 1, 1), (2.004, .5, .6), (2.76, .45, .4), (5.4, .3, .18), (8.9, .15, .08)))
    return x * np.minimum(1, t / .0008)


def tremble(rng, seconds=.8, freq=2093.):
    one, out = bell(rng, freq, .25), np.zeros(round((float(seconds) + 1.3) * RATE))
    t = 0.
    while t < float(seconds):
        i = round(t * RATE)
        out[i:i + len(one)] += one[:len(out) - i] * np.sin(np.pi * t / float(seconds)) ** .7 * rng.uniform(.6, 1)
        t += rng.uniform(.045, .06)
    return out


def cicadas(rng, seconds=20.):
    n = round(float(seconds) * RATE)
    t = np.arange(n) / RATE
    out = np.zeros((n, 2))
    for f, rate, pan in ((4300, 41, .2), (5150, 37, .8), (3650, 29, .5)):
        song = filt(rng.standard_normal(n), 'bandpass', [f * .94, f * 1.06]) * (.55 + .45 * np.sin(2 * np.pi * rate * t + pan * 9))
        song *= .7 + .3 * np.sin(2 * np.pi * t / rng.uniform(3, 6) + pan * 7)
        out += song[:, None] * [np.cos(pan * np.pi / 2), np.sin(pan * np.pi / 2)]
    return out + filt(rng.standard_normal((n, 2)), 'lowpass', 500) * .25


def air(rng, seconds=10., low=60, high=400):
    x = rng.standard_normal((round(float(seconds) * RATE), 2))
    return filt(x, 'bandpass', [float(low), float(high)])


def drone(rng, seconds=8., freq=55.):
    t = np.arange(round(float(seconds) * RATE)) / RATE
    f = float(freq)
    return np.stack([sum(a * np.sin(2 * np.pi * (f * h + s * d) * t + h) for h, a in ((1, 1), (2, .5), (3, .28), (5, .1)) for d in (0, .37))
                     for s in (-1, 1)], 1)


def tune(rng, notes='76 79 81 79 76 74 72', beat=.42, decay=.9):
    line = [int(n) for n in notes.split()]
    out = np.zeros(round((len(line) * float(beat) + 4) * RATE))
    for i, m in enumerate(line):
        x = bell(rng, 440 * 2 ** ((m - 69) / 12), decay)
        j = round(i * float(beat) * RATE)
        out[j:j + len(x)] += x[:len(out) - j]
    return out


def murmur(rng, seconds=1., syllables=4):
    """Speech-shaped whisper, one bump a syllable. Only ever a place holder for a voice."""
    n = round(float(seconds) * RATE)
    t = np.linspace(0, float(syllables), n)
    x = rng.standard_normal(n) + 2 * signal.sawtooth(2 * np.pi * np.cumsum(np.interp(t, [0, float(syllables)], [128, 98])) / RATE)
    x = filt(x, 'bandpass', [280, 900]) + .5 * filt(x, 'bandpass', [1100, 2600])
    return x * np.maximum(0, np.sin(np.pi * (t % 1))) ** .8


SYNTH = {f.__name__: f for f in (crease, rustle, breath, swish, bell, tremble, cicadas, air, drone, tune, murmur)}


# ---- spaces ----------------------------------------------------------------------------------------------------------

ROOMS = {                  # seconds to fall 60 dB at low / middle / high, first echoes (ms), start of the tail (ms)
    'box': ((.10, .09, .05), (1.1, 1.9, 2.8), 2),               # a folded space, a hand wide
    'office': ((.38, .42, .24), (5, 8, 13, 19, 27), 14),        # wood, paper, one open window
    'hall': ((1.5, 1.2, .6), (11, 23, 31, 47, 68), 35),         # the room while it is still bigger than it should be
    'platform': ((.7, .8, .4), (62, 97, 151), 60),              # open air and one long wall
    'sky': ((5.2, 3.4, 1.3), (180, 290, 430, 610), 120),        # the bay, hills answering
}


def impulse(name):
    decay, early, start = ROOMS[name]
    rng = np.random.default_rng(sum(map(ord, name)))
    n = round((max(decay) * 1.1 + start / 1000) * RATE)
    t = np.arange(n) / RATE
    x = rng.standard_normal((n, 2))
    tail = sum(filt(x, kind, freq) * (10 ** (-3 * t / d))[:, None] * a for kind, freq, d, a in (
        ('lowpass', 350, decay[0], .8), ('bandpass', [350, 2500], decay[1], 1), ('highpass', 2500, decay[2], .7)))
    lead = round(start / 1000 * RATE)
    tail = np.vstack([np.zeros((lead, 2)), tail[:n - lead]]) * np.minimum(1, np.maximum(0, t - start / 1000) / .006)[:, None]
    tail /= np.sqrt((tail ** 2).sum())
    for i, ms in enumerate(early):
        for side in (0, 1):
            j = round((ms * (1 + .07 * side * (-1) ** i)) / 1000 * RATE)
            tail[j, side] += .5 * .72 ** i
    return tail / np.sqrt((tail ** 2).sum() / 2)


# ---- cues ------------------------------------------------------------------------------------------------------------

class Sheet:
    def __init__(self, path, takes):
        self.path = path
        self.raw = tomllib.loads(path.read_text())
        self.frames = self.raw['film']['frames']
        self.samples = self.frames * PER_FRAME
        self.shots = self.raw['shots']
        self.events = {**self.shots, 'end': self.frames}
        moved = {}
        self.takes = {shot: takes.get(shot, 'a') for shot in self.shots}
        for shot, who in self.takes.items():
            moved |= self.raw.get('take', {}).get(shot + who, {})
        if unknown := set(moved) - set(self.raw['events']):
            raise SystemExit(f'{path.name}: a take moves events that do not exist: {unknown}')
        for name, at in (self.raw['events'] | moved).items():  # events may hang on shots and on events above them
            self.events[name] = self.frame(at)

    def frame(self, at):
        """A film frame, or None when the event does not happen in the takes the film uses."""
        if at is False:
            return None
        if isinstance(at, (int, float)):
            return float(at)
        m = re.fullmatch(r'\s*([A-Za-z_]\w*)\s*([+-]\s*[\d.]+)?\s*', at)
        if not m or m[1] not in self.events:
            raise SystemExit(f'{self.path.name}: no event called {at!r}')
        base = self.events[m[1]]
        return None if base is None else base + float((m[2] or '0').replace(' ', ''))

    def sample(self, at):
        f = self.frame(at)
        return None if f is None else round(f * PER_FRAME)

    def marks(self, ride):
        return [(self.sample(a), level) for a, level in ride if self.sample(a) is not None]


def in_film():
    """Which take of each shot the film uses, by the same rule as tools/cut.py: src/picks.json, else the first that has a pick."""
    takes = {}
    for f in sorted(ROOT.glob('shots/s*/*/pick.json'), reverse=True):
        if f.with_name('pick.mp4').exists() and len(f.parent.name) == 1:
            takes[f.parts[-3]] = f.parts[-2]
    picks = ROOT / 'src' / 'picks.json'
    for shot, v in (json.loads(picks.read_text() or '{}') if picks.exists() else {}).items():
        v = v[0] if isinstance(v, list) and v else v           # a shot mixed from parts: the first one leads
        v = v.get('take') if isinstance(v, dict) else v
        if isinstance(v, str) and re.fullmatch(r's\d\d', shot):
            takes[shot] = v
    return takes


def find(patterns):
    for p in [patterns] if isinstance(patterns, str) else patterns or []:
        hits = sorted(f for f in ROOT.glob(p) if f.is_file() and f.suffix.lower() in ('.wav', '.mp3', '.flac', '.ogg', '.aif', '.aiff'))
        if hits:
            return hits[0]
    return None


def read(path, _kept={}):
    if path not in _kept:
        x, rate = sf.read(path, always_2d=True)
        if x.shape[1] > 2:
            x = x[:, :2]
        if rate != RATE:
            g = np.gcd(rate, RATE)
            x = signal.resample_poly(x, RATE // g, rate // g, axis=0)
        _kept[path] = stereo(x[:, 0]) if x.shape[1] == 1 else x
    return _kept[path].copy()


def attack(x):
    """Where the strongest transient begins: from the top of a 3 ms envelope, back to where it first rose above -14 dB."""
    e = np.sqrt(np.maximum(0, ndimage.uniform_filter1d((filt(x, 'highpass', 200) ** 2).sum(1), 144)))
    top = int(e.argmax())
    back = np.flatnonzero(e[max(0, top - round(.09 * RATE)):top + 1] < e[top] * gain(-14))
    return max(0, top - round(.09 * RATE)) + (back[-1] if len(back) else 0)


def varispeed(x, speed):
    if speed == 1:
        return x
    n = max(2, round(len(x) / speed))
    if speed > 1:
        x = signal.sosfiltfilt(sos('lowpass', RATE / 2 / speed * .92, 6), x, axis=0)
    at = np.arange(n) * speed
    return np.stack([ndimage.map_coordinates(c, [at], order=3, mode='constant') for c in x.T], 1)


def looped(x, need):
    lap = min(len(x) // 3, round(1.2 * RATE))
    fade = np.sin(np.linspace(0, np.pi / 2, lap))[:, None]
    out = x
    while len(out) < need:
        out = np.vstack([out[:-lap], out[-lap:] * fade[::-1] + x[:lap] * fade, x[lap:]])
    return out[:need]


def nth(value, i):
    return value[i % len(value)] if isinstance(value, list) else value


def build(sheet, cue, i, spaces, only_synth):
    """One placed sound -> (first sample, stereo audio with its room, facts for the report)."""
    at = sheet.sample(nth(cue['at'], i))
    if at is None:
        return 'off'
    wanted = cue.get('file')
    if isinstance(wanted, list) and wanted and isinstance(wanted[0], list):
        wanted = nth(wanted, i)
    path = None if only_synth else find(wanted)
    if path:
        x, label = read(path), str(path.relative_to(ROOT))
    elif cue.get('synth'):
        kind, *args = nth(cue['synth'], i).split(':')
        rng = np.random.default_rng([i, *map(ord, cue['name'])])
        x, label = stereo(SYNTH[kind](rng, *(float(a) if re.fullmatch(r'[\d.]+', a) else a for a in args))), f'(stand-in {nth(cue["synth"], i)})'
    else:
        return None
    if path:
        a = round(cue.get('from', 0) * RATE)
        x = x[a:a + round(cue['len'] * RATE)] if 'len' in cue else x[a:]
    if cue.get('reverse'):
        x = x[::-1]
    x = varispeed(x, float(nth(cue.get('speed', 1), i)))
    if 'hp' in cue:
        x = filt(x, 'highpass', cue['hp'])
    if 'lp' in cue:
        x = filt(x, 'lowpass', cue['lp'])
    if 'tilt' in cue:
        x = x + filt(x, 'highpass', 2500, 1) * (gain(cue['tilt']) - 1)
    mid = x.mean(1, keepdims=True)
    x = mid + (x - mid) * cue.get('width', 1)

    sync = nth(cue.get('sync', 'hit'), i)
    point = {'start': lambda: 0, 'end': lambda: len(x), 'hit': lambda: attack(x),
             'peak': lambda: int(np.abs(x).max(1).argmax())}.get(sync, lambda: round(float(sync) * RATE))()
    fin, fout = cue.get('fade', [.002, .012])
    if 'lead' in cue and point > round(nth(cue['lead'], i) * RATE):
        lead = round(nth(cue['lead'], i) * RATE)
        x, point, fin = x[point - lead:], lead, max(fin, nth(cue['lead'], i) * .6)
    start = at - point
    stop = sheet.sample(cue['until']) if 'until' in cue else None
    if stop is not None and cue.get('loop') and start + len(x) < stop:
        x = looped(x, stop - start)
    if stop is not None:
        x = x[:max(1, stop - start)]
    if start < 0:                                              # begins before the film: keep the part that is in it
        x, start = x[-start:], 0
    x = x[:sheet.samples - start]
    ramp = np.ones(len(x))
    a, b = min(len(x), round(fin * RATE)), min(len(x), round(fout * RATE))
    if a:
        ramp[:a] *= np.sin(np.linspace(0, np.pi / 2, a)) ** 2
    if b:
        ramp[-b:] *= np.cos(np.linspace(0, np.pi / 2, b)) ** 2
    x = x * ramp[:, None]
    x *= gain(nth(cue['gain'], i) if 'gain' in cue and path else nth(cue['loud'], i) - loudness(kweight(x), .2).max())
    if 'ride' in cue:
        x = x * gain(curve([(m - start, v) for m, v in sheet.marks(cue['ride'])], len(x)))[:, None]
    angle = (float(nth(cue.get('pan', 0), i)) + 1) * np.pi / 4
    x = x * [np.cos(angle) * 2 ** .5, np.sin(angle) * 2 ** .5]

    room = nth(cue.get('room'), i)
    if room and room != 'none':
        if room not in spaces:
            spaces[room] = impulse(room)
        wet = signal.fftconvolve(x, spaces[room], axes=0)[:sheet.samples - start]
        if stop is not None and cue.get('gate'):               # the room stops with the sound
            wet = wet[:len(x)] * ramp[:, None]
        wet = filt(wet, 'highpass', 110) * gain(nth(cue.get('send', -12), i))
        wet[:len(x)] += x
        x = wet
    return start, x, dict(name=cue['name'] + (f' {i + 1}' if isinstance(cue['at'], list) else ''), at=at, bus=cue['bus'],
                          file=label, real=bool(path))


# ---- desk ------------------------------------------------------------------------------------------------------------

def follow(x, look=.05, release=.32):
    """Loudness of a bus as a duck key: sees 50 ms ahead, lets go slowly. One value per 5 ms, then smoothed to samples."""
    step = RATE // 200
    level = loudness(kweight(x), .03)[::step]
    level = ndimage.maximum_filter1d(level, 2 * round(look * 200) + 1)
    fall = 26 / (release * 200)                                # dB per step
    for i in range(1, len(level)):
        level[i] = max(level[i], level[i - 1] - fall)
    return np.interp(np.arange(len(x)), np.arange(len(level)) * step, ndimage.uniform_filter1d(level, 9))


def true_peaks(x, over=4):
    """Per sample, both channels: the tallest point between this sample and the next."""
    up = np.abs(signal.resample_poly(x, over, 1, axis=0)).max(1)
    return up.reshape(-1, over).max(1)


def limiter(x, ceiling, release=.12):
    """Linked look-ahead limiter: the gain is down before the peak arrives and never overshoots."""
    block, look = 24, 6                                        # 0.5 ms steps, 3 ms ahead
    p = true_peaks(x)
    p = np.pad(p, (0, -len(p) % block)).reshape(-1, block).max(1)
    need = np.minimum(0, db(gain(ceiling)) - db(p))
    held = need.copy()
    rise = 1 - np.exp(-block / RATE / release)
    for i in range(1, len(held)):
        held[i] = min(need[i], held[i - 1] + (0 - held[i - 1]) * rise)
    held = ndimage.minimum_filter1d(held, 2 * look + 1)
    win = np.hanning(2 * look + 1)
    held = ndimage.convolve1d(held, win / win.sum())
    g = gain(np.interp(np.arange(len(x)), (np.arange(len(held)) + .5) * block, held))
    return x * g[:, None], g


def master(mix, lufs, ceiling):
    """Set the loudness, round off the tallest crackles, limit what is left. Three times round so they agree."""
    meter = pyloudnorm.Meter(RATE)
    total = np.ones(len(mix))
    makeup = 0.
    for _ in range(4):
        step = lufs - meter.integrated_loudness(mix)
        makeup += step
        knee, top = gain(-7), gain(ceiling + 1.5)              # the clip only shaves; the limiter does the exact work
        y = mix * gain(step)
        a = np.abs(y)
        mix = np.where(a < knee, y, np.sign(y) * (knee + (top - knee) * np.tanh((a - knee) / (top - knee))))
        mix, g = limiter(mix, ceiling - .1)
        total *= gain(step) * g
    trim = min(1., gain(ceiling - .02) / true_peaks(mix, 8).max())
    return mix * trim, total * trim, makeup


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('sheet', nargs='?', default='sound/mix_a/cues.toml')
    ap.add_argument('--out')
    ap.add_argument('--stems', action='store_true')
    ap.add_argument('--synth', action='store_true')
    ap.add_argument('--take', action='append', default=[], metavar='sNN=x')
    ap.add_argument('--without', action='append', default=[], choices=BUSES)
    a = ap.parse_args()
    path = (ROOT / a.sheet) if (ROOT / a.sheet).exists() else Path(a.sheet).resolve()
    sheet = Sheet(path, in_film() | dict(t.split('=') for t in a.take))
    out = (ROOT / a.out) if a.out else path.parent / 'mix.wav'
    film = sheet.raw['film']

    spaces, placed, missing = {}, [], []
    for cue in sheet.raw['cue']:
        if cue.get('mute') or cue['bus'] in a.without:
            continue
        for i in range(len(cue['at']) if isinstance(cue['at'], list) else 1):
            got = build(sheet, cue, i, spaces, a.synth)
            if got == 'off':
                continue
            if got:
                placed.append(got)
                if not got[2]['real']:
                    missing.append(got[2]['name'])
            else:
                missing.append(f'{cue["name"]} (left out)')

    bus = {b: np.zeros((sheet.samples, 2)) for b in BUSES}
    for start, x, info in placed:
        bus[info['bus']][start:start + len(x)] += x
    keys = {b: follow(x) for b, x in bus.items() if x.any()}
    fader = {}
    for b in BUSES:
        desk = sheet.raw.get('bus', {}).get(b, {})
        move = np.zeros(sheet.samples) + desk.get('gain', 0)
        if 'ride' in desk:
            move += curve(sheet.marks(desk['ride']), sheet.samples)
        for key, (depth, low, high) in desk.get('duck', {}).items():   # {voice = [8, -40, -26]}: 8 dB down once it is at -26
            if key in keys:
                u = np.clip((keys[key] - low) / (high - low), 0, 1)
                move -= depth * u * u * (3 - 2 * u)
        fader[b] = gain(move)
        for hole in sheet.raw.get('silence', []):                      # nothing at all, however long the tails are
            if b in hole.get('buses', BUSES):
                s, e = sheet.sample(hole['from']), sheet.sample(hole['to'])
                if s is None or e is None:
                    continue
                shut, open_ = round(hole.get('fade', [.006, .006])[0] * RATE), round(hole.get('fade', [.006, .006])[1] * RATE)
                t = np.arange(sheet.samples)
                fader[b] = fader[b] * np.maximum(np.clip((s - t) / max(1, shut), 0, 1), np.clip((t - e) / max(1, open_) + 1, 0, 1)) ** 2
        if not (film.get('loop') and b == 'ambience'):                 # 5 ms, so the jump back to frame 0 never clicks;
            fader[b][-240:] *= np.linspace(1, 0, 240)                  # with loop = true the bed itself joins up there
    mix = sum(bus[b] * fader[b][:, None] for b in BUSES)
    mix, total, makeup = master(mix, film['lufs'], film['ceiling'])
    assert len(mix) == sheet.samples == film['frames'] * PER_FRAME and np.isfinite(mix).all()
    out.parent.mkdir(parents=True, exist_ok=True)
    sf.write(out, mix, RATE, subtype='PCM_24')
    stems = {b: bus[b] * (fader[b] * total)[:, None] for b in BUSES}
    if a.stems:
        folder = out.parent / 'stems'
        folder.mkdir(exist_ok=True)
        for b, x in stems.items():
            sf.write(folder / f'{b}.wav', x, RATE, subtype='PCM_24')
    report(sheet, out, placed, fader, total, stems, makeup, missing)


# ---- measuring, since nobody can listen ------------------------------------------------------------------------------

def report(sheet, out, placed, fader, total, stems, makeup, missing):
    x, rate = sf.read(out, always_2d=True)                     # measured from the file itself
    info = sf.info(out)
    film = sheet.raw['film']
    lufs = pyloudnorm.Meter(RATE).integrated_loudness(x)
    top, true = db(np.abs(x).max()), db(true_peaks(x, 8).max())
    seconds = film['frames'] / FPS
    good = dict(length=info.frames == sheet.samples, format=rate == RATE and info.channels == 2,
                loudness=bool(abs(lufs - film['lufs']) < .3), peak=bool(true <= film['ceiling'] + 1e-6))
    k = kweight(x)
    moment = loudness(k, .4)
    seam = [-.691 + 10 * np.log10((part ** 2).mean(0).sum() + 1e-12) for part in (k[:4800], k[-4800:])]
    phone = lambda y: filt(y.mean(1), 'bandpass', [300, 7000])
    ph = phone(x)
    rms = lambda y: float(db(np.sqrt((y ** 2).mean() + 1e-20)))
    lines = [f'{out.relative_to(ROOT) if ROOT in out.parents else out.name}  from {sheet.path.name}',
             f'{info.samplerate} Hz, {info.channels} ch, {info.subtype}, {info.frames} samples = {info.frames / RATE:.4f} s (wanted {seconds})',
             f'{lufs:.2f} LUFS integrated, sample peak {top:.2f} dBFS, true peak {true:.2f} dBTP, ' + ('in spec' if all(good.values()) else f'OUT OF SPEC {good}'),
             'takes: ' + ' '.join(f'{k}{v}' for k, v in sheet.takes.items()),
             f'make-up gain {makeup:+.1f} dB, limiter deepest {db(np.min(total) / gain(makeup)):.1f} dB, working {100 * np.mean(total < gain(makeup) * .98):.1f}% of the time',
             f'mono sum loses {rms(x) - rms(x.mean(1)):.1f} dB; left/right correlation {np.corrcoef(x.T)[0, 1]:.2f}',
             f'the loop: last 100 ms {seam[1]:.1f}, first 100 ms {seam[0]:.1f} LUFS, step across the join {db(np.abs(x[0] - x[-1]).max()):.0f} dBFS',
             f'loudest 400 ms: {moment.max():.1f} LUFS at frame {moment.argmax() / PER_FRAME:.0f}',
             f'stand-ins or left out ({len(missing)}): {", ".join(missing) or "none"}', '',
             'shot   frames       LUFS mean  loudest  quietest |  ' + '  '.join(f'{b:>8s}' for b in BUSES) + ' | phone rms']
    cuts = list(sheet.shots.items()) + [('end', sheet.frames)]
    for (name, s), (_, e) in zip(cuts, cuts[1:]):
        a, b = int(s * PER_FRAME), int(e * PER_FRAME)
        part = moment[a:b]
        mean = -.691 + 10 * np.log10(np.maximum(1e-12, (k[a:b] ** 2).mean(0).sum()))
        lines.append(f'{name:5s} {s:5.0f}-{e:<5.0f} {mean:10.1f} {part.max():8.1f} {part.min():9.1f} |  '
                     + '  '.join(f'{rms(stems[c][a:b]):8.1f}' for c in BUSES) + f' | {rms(ph[a:b]):6.1f}')
    lines += ['', 'every cue in the finished mix. event: the frame it hangs on; loudest: the frame of its loudest 80 ms; over: that moment',
              'against everything else sounding then, whole band and as a phone hears it (300 Hz - 7 kHz). Under -6 dB on both: not heard.',
              '  event  loudest  cue                          LUFS   over  phone   file']
    buried = []
    for start, y, c in sorted(placed, key=lambda p: p[2]['at']):
        g = (fader[c['bus']] * total)[start:start + len(y)][:, None]
        y = y * g
        rest = x[start:start + len(y)] - y
        ky = loudness(kweight(y), .08)
        i = int(ky.argmax())
        w = slice(max(0, i - 1920), i + 1920)
        over = rms(kweight(y)[w]) - rms(kweight(rest)[w])
        over_phone = rms(phone(y)[w]) - rms(phone(rest)[w])
        flag = ''
        if over < -6 and over_phone < -6 and c['bus'] != 'ambience':      # a bed is meant to lie under things
            flag = '  <- buried'
            buried.append(c['name'])
        lines.append(f'{c["at"] / PER_FRAME:7.1f}  {(start + i) / PER_FRAME:7.1f}  {c["name"]:27.27s} {ky.max():6.1f} {over:+6.1f} {over_phone:+6.1f}   {c["file"]}{flag}')
    lines.append(f'probably not heard: {", ".join(buried) or "none"}')
    out.with_name('report.txt').write_text('\n'.join(lines) + '\n')
    picture(sheet, x, out.with_name('mix_sheet.png'))
    print('\n'.join(lines))
    if not all(good.values()):
        raise SystemExit('OUT OF SPEC')


def picture(sheet, x, path):
    """Spectrogram with the shot cuts and events drawn on it, and the loudness under it."""
    from PIL import Image, ImageDraw
    w, h, foot = 2124, 620, 240
    f, t, s = signal.stft(x.mean(1), RATE, nperseg=2048, noverlap=2048 - 1000, boundary=None)
    s = db(np.abs(s))[:, :w]
    rows = np.interp(np.geomspace(16000, 40, h), f, np.arange(len(f)))
    img = ndimage.map_coordinates(s, np.meshgrid(rows, np.arange(s.shape[1]), indexing='ij'), order=1)
    v = np.clip((img + 105) / 75, 0, 1)
    rgb = np.stack([v ** .8 * 255, v ** 1.6 * 235, np.sin(v * np.pi) * 110 + v ** 4 * 140], -1).clip(0, 255).astype(np.uint8)
    im = Image.new('RGB', (w, h + foot), (18, 18, 22))
    im.paste(Image.fromarray(rgb), (0, 0))
    d = ImageDraw.Draw(im)
    for lv in (-10, -20, -30, -40, -50):
        y = h + (-lv - 5) * foot / 55
        d.line([(0, y), (w, y)], fill=(50, 50, 58))
        d.text((2, y - 11), f'{lv} LUFS', fill=(120, 120, 130))
    m = loudness(kweight(x), .1)[::PER_FRAME // 2]
    d.line([(i, min(h + foot - 1, h + (-v - 5) * foot / 55)) for i, v in enumerate(m)], fill=(255, 190, 90), width=2)
    for name, at in sheet.events.items():
        if at is None:
            continue
        X = at * 2
        shot = name in sheet.shots
        d.line([(X, 0 if shot else h - 60), (X, h + (foot if shot else 0))], fill=(120, 230, 230) if shot else (200, 120, 200))
        if shot:
            d.text((X + 3, 3), name, fill=(255, 255, 255))
    im.save(path)


if __name__ == '__main__':
    main()
