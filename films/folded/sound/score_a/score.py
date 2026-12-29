# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "scipy", "soundfile"]
# ///
"""Folded | score A. `uv run sound/score_a/score.py [out_folder]` from films/folded. No playback.

THE TUNE  D A F# E B- A E | E A B- E F# A D   (do so mi re la- so re | re so la- re mi so do)
It reads the same from both ends; the repeated E in the middle is its crease. The film plays it once, large:
  s01-s04  the first half, one note per thing she undoes (chime from the platform loudspeaker, then celesta)
  s08      strings swell it, cut off on the B, over C lydian
  s09      the second half, one plucked note per commuter, each one taking its own voice out of a six-voice chord
  s10      its notes in the wrong order (she folds him back wrong)
  s12      from the crease outwards, two celestas that slip a hair out of line
  s13      one tune note per fold of the room, over a rising bass, while the celesta's sheet folds in half and in half again
           (8 steps, 4 pairs, 2 fours, 1 chord of all of it). Bass, width and the hall itself fold away: one small dry A.
  s14-s16  a music box running down. The last D never comes: it is the first sound of the film, so the loop plays it.
The folder's own sound is one dead-straight tone (no vibrato, no slide) on C, the one note the tune does not have; the desk
bell in s14 is a C too, and it rings where the music box should play its B. People get vibrato.

Every note is a recorded single note (src/*.mp3, made with tools/flow), tuned and placed here. All times are film
frames in CUES: change one, run again, the music follows the picture.
"""
import io, json, subprocess, sys
from pathlib import Path
import numpy as np
import soundfile as sf
from scipy import signal as sig

HERE = Path(__file__).resolve().parent
OUT = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else HERE
SR, FPS, FRAMES = 48000, 24, 1062
N = FRAMES * SR // FPS
SHOTS = dict(s01=0, s02=60, s03=114, s04=174, s05=246, s06=282, s07=336, s08=444, s09=534, s10=600, s11=666, s12=732,
             s13=792, s14=888, s15=954, s16=1026, end=1062)

CUES = dict(                                    # film frames, the same ones the folds, the foley and mix A hang on
    chime=[0, 18, 36, 54],                      # s01 the far platform chime: D A F# E
    undo=[135, 142, 154],                       # s03 string is free, tag lands, flap lets go: B A E
    unfold=[192, 221],                          # s04 the two panels land
    eye=255,                                    # s05 the flat eye snaps open
    gasp=316,                                   # s06 the air is gone (her "e?" comes after it)
    man=[340, 374, 411],                        # s07 tanomu, tatande kure, the eye rolls and mitsukaru
    line=[454, 484],                            # s08 the light crosses
    rise=[464, 476, 488, 500, 512],             # s08 D A | the sea folds F# E | the hills fold B
    commuters=[540, 549, 558, 567, 576, 592],   # s09
    wrist=638,                                  # s10 his hand closes round hers
    crease=[678, 706],                          # s11 the crease starts, the hand tips over
    face=[740, 751, 762, 774],                  # s12 the line, (a breath), the halves slip, the tear
    room=[802, 820, 834, 846, 856, 864, 870, 875, 880],   # s13 eight folds and the square
    still=892,                                  # s13-s14 nothing rings any more
    box=[898, 907, 916, 926, None, 956, 967, 978, 989, 1000, 1019, 1031, 1043],   # s14-s16; None: the bell's ding sits on this one
    eyes=[962, 1012],                           # s15 the packets' eyes open, until the hand pinches the corner
    shut=1053,                                  # s16 the title lands shut where the last D should be (shots/s16/a: turns at 1043)
)

D, E, Fs, A, B = 74, 76, 78, 81, 83             # D5 E5 F#5 A5 B5
TUNE = [D, A, Fs, E, B, None, A, E, E, A, B, None, E, Fs, A, D]          # None: the B is held
HALF = [D, A, Fs, E, B, B, A, E]
assert TUNE[:4] + [TUNE[4], TUNE[6], TUNE[7]] == [TUNE[15 - i] for i in (0, 1, 2, 3)] + [TUNE[10], TUNE[9], TUNE[8]]


# ------------------------------------------------------------------ tools
def at(frame): return frame / FPS
def n_(s): return int(round(s * SR))
def hz(m): return 440. * 2 ** ((m - 69) / 12)
def db(x): return 10 ** (x / 20)
def rng(*k): return np.random.default_rng(abs(hash(tuple(int(round(v * 1000)) for v in k))) % 2 ** 32)
def smooth(x): x = np.clip(x, 0, 1); return x * x * (3 - 2 * x)
def filt(x, f, kind, order=2): return sig.sosfilt(sig.butter(order, f, kind, fs=SR, output='sos'), x, axis=0)
def st(x): return x if x.ndim == 2 else np.stack([x, x], 1)


def pan(x, p):
    """Constant power. p is -1..1, or a curve."""
    a = (np.clip(p, -1, 1) + 1) * np.pi / 4
    x = x if x.ndim == 1 else x.mean(1)
    return np.stack([x * np.cos(a), x * np.sin(a)], 1) * 2 ** .5


def room(t60, seed, pre, damp, lo, hi):
    r, n = np.random.default_rng(seed), n_(t60 * 1.2)
    t, ch = np.arange(n) / SR, []
    for _ in range(2):
        w = r.standard_normal(n); low = filt(w, 1200, 'low')
        x = low * 10 ** (-3 * t / t60) + (w - low) * 10 ** (-3 * t / (t60 * damp))
        x = np.concatenate([np.zeros(n_(pre)), filt(x, [lo, hi], 'band') * smooth(t / .008)])
        ch.append(x / np.sqrt(np.sum(x * x)))
    return np.stack(ch, 1)


ROOMS = dict(hall=room(2.3, 11, .022, .5, 130, 7500), office=room(.55, 12, .006, .6, 200, 6500),
             far=room(3.4, 13, .06, .35, 250, 3200), shelf=room(1.5, 14, .012, .6, 250, 8000))


def wet(x, name):
    ir = ROOMS[name]; m = .6 * x + .4 * x[:, ::-1]
    return np.stack([sig.oaconvolve(m[:, c], ir[:, c])[:len(x)] for c in (0, 1)], 1)


# ------------------------------------------------------------------ the recorded notes
class Note:
    """One recorded pitch: decoded, trimmed to its start, tuned by its own partials, levelled."""

    def __init__(s, name, near, use=None, sustained=False):
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(HERE / 'src' / f'{name}.mp3'), '-f', 'wav', '-ar', str(SR),
                              '-c:a', 'pcm_f32le', '-'], capture_output=True, check=True).stdout
        x = st(sf.read(io.BytesIO(raw))[0])
        env = np.sqrt(sig.oaconvolve(x.mean(1) ** 2, np.ones(240) / 240, 'same').clip(0))
        i = max(0, int(np.argmax(env > .08 * env.max())) - 60)
        x = x[i:i + (n_(use) if use else len(x))]
        x = filt(x, max(30, hz(near) * .55), 'high')                   # rumble under the note
        w = x.mean(1)[n_(.03):n_(1.6)]; nf = 1 << 19
        X, f = np.abs(np.fft.rfft(w * np.hanning(len(w)), nf)), np.fft.rfftfreq(nf, 1 / SR)
        est, wt = [], []
        for h in range(1, 7):
            k = np.abs(f / (h * hz(near)) - 1) < .028                 # within half a semitone
            p = np.argmax(X * k); est.append(f[p] / h); wt.append(X[p])
        o = np.argsort(est); c = np.cumsum(np.array(wt)[o]); s.f0 = float(np.array(est)[o][np.searchsorted(c, c[-1] / 2)])
        s.name, s.sus = name, sustained
        if sustained:
            env = np.sqrt(sig.oaconvolve(x.mean(1) ** 2, np.ones(4800) / 4800, 'same').clip(0))
            good = np.flatnonzero(env > .5 * np.percentile(env, 90)); s.a, s.b = good[0] + 2400, good[-1] - 4800
            x = x / np.sqrt(np.mean(x[s.a:s.b] ** 2))
            g = np.sqrt(sig.oaconvolve(x.mean(1) ** 2, np.ones(9600) / 9600, 'same').clip(1e-6)); x = x / (g / g[s.a:s.b].mean()).clip(.35, 3)[:, None]
        else:
            x = x / np.abs(x).max(); x[-n_(.05):] *= np.linspace(1, 0, n_(.05))[:, None]
        s.x = sig.resample_poly(x, 2, 1, axis=0)                       # 2x, so linear reading stays clean

    def read(s, pos):
        i = pos.astype(int).clip(0, len(s.x) - 2); fr = (pos - i)[:, None]; ok = (pos < len(s.x) - 2)[:, None]
        return (s.x[i] * (1 - fr) + s.x[i + 1] * fr) * ok


BANK = {
    'cel': [Note('cel_a4', 68.6), Note('sfx_cel', 74), Note('cel2_e5', 76), Note('cel2_d6', 79), Note('cel_a5', 92.8)],
    'box': [Note('box2_fs6', 77), Note('box_a5', 80.9), Note('box_d6', 85.7, use=.74), Note('box2_a6', 89)],
    'pizz': [Note('pizz_d2', 38, use=2.2), Note('pizz_d3', 49.7), Note('sfx_pizz', 62, use=2.2), Note('pizz_a4', 69, use=1.6)],
    'soft': [Note(*a, sustained=True) for a in (('bs_d2', 38), ('vc_a2', 45), ('sfx_vc', 50), ('va_a3', 57), ('sfx_vn', 62), ('vn_a4', 69), ('vn_a5', 81), ('vn_d6', 86))],
    'full': [Note(*a, sustained=True) for a in (('bs_d2', 38), ('vcf_a2', 45), ('vaf_d4', 62), ('vnf_a4', 69), ('vn_a5', 81), ('vn_d6', 86))],
}


def nearest(kind, m): return min(BANK[kind], key=lambda q: abs(12 * np.log2(q.f0 / hz(m))))


def struck(kind, m, g=1., cents=0., tone=None, dur=None, sharp=0.):
    """A celesta plate, a music-box tooth or a plucked string."""
    q = nearest(kind, m); r = hz(m + cents / 100) / q.f0 * 2
    n = int(len(q.x) / r); x = q.read(np.arange(n) * r + sharp)
    if tone: x = filt(x, tone, 'low', 1)
    if dur: x = x[:n_(dur + .06)]; k = min(len(x), n_(.06)); x[-k:] *= smooth(np.linspace(1, 0, k))[:, None]
    return g * x


def bowed(m, dur, dyn, att=.12, rel=.25, players=2, width=.5, centre=0., seed=0):
    """A string section on one note: every player has a recording, a tuning, a vibrato, a seat and a bow of their own.
    dyn: (time 0..1, level 0..1) pairs; louder is also brighter (full bows fade in)."""
    r = rng(m, dur, seed); pre = min(.03, att * .5); n = n_(dur + rel + pre); t = np.arange(n) / SR
    d = np.interp((t - pre) / dur, *zip(*dyn)) if isinstance(dyn, (list, tuple)) else np.full(n, float(dyn))
    out = np.zeros((n, 2)); mixes = dict(soft=1.1 - .8 * d, full=.45 + .65 * d)
    for p in range(players):
        kind = ('full', 'soft')[p % 2]; near = sorted(BANK[kind], key=lambda q: abs(12 * np.log2(q.f0 / hz(m))))[:2]
        far = abs(12 * np.log2(near[1].f0 / hz(m))) > 9; q = near[0] if far or r.random() < .75 else near[1]
        cents = r.normal(0, SPREAD) + VIB * r.uniform(.5, 1.3) * np.sin(2 * np.pi * r.uniform(4.7, 6.4) * t + r.uniform(0, 7)) * smooth((t - .1) / .3) \
            + 5 * np.interp(t, np.arange(0, dur + rel + 1.2, .37), r.normal(0, 1, len(np.arange(0, dur + rel + 1.2, .37)))) - 14 * r.random() * np.exp(-t / .035)
        ratio = hz(m) / q.f0 * 2 * 2 ** (cents / 1200); pos = np.cumsum(ratio); span = 2. * (q.b - q.a); y = np.zeros((n, 2)); i = 0
        while i < n:                                                  # long notes: overlap fresh stretches of the bow
            ln = min(n - i, int(span * .9 / ratio.mean())); go = r.uniform(0, max(1., span - (pos[i + ln - 1] - pos[i]) - 2))
            z = q.read(2 * q.a + go + pos[i:i + ln] - pos[i]); w = np.ones(ln); k = min(n_(.35), ln // 2)
            if i: w[:k] = np.sin(np.linspace(0, np.pi / 2, k))
            if i + ln < n: w[-k:] = np.cos(np.linspace(0, np.pi / 2, k))
            y[i:i + ln] += z * w[:, None]
            if i + ln >= n: break
            i += ln - k
        c, g = np.exp(r.uniform(np.log(500), np.log(4200))), r.uniform(-4, 4)      # a body of its own
        y = y + (db(g) - 1) * sig.lfilter(*sig.iirpeak(c, 1.1, fs=SR), y, axis=0)
        late = r.uniform(0, 1) ** 2 * .035; own = att * r.uniform(.6, 1.7); sway = 1 + .16 * np.interp(t, np.arange(0, dur + rel + 1.2, .21), r.normal(0, 1, len(np.arange(0, dur + rel + 1.2, .21))))
        env = smooth((t - late) / own) * smooth((dur + rel + pre - t) / rel) * sway
        bite = filt(r.standard_normal(n), [1800, 6500], 'band') * np.exp(-((t - late - .03) / .025) ** 2) * BITE * d * min(1., .06 / own)
        out += pan(y * env[:, None] + bite[:, None], centre + width * r.uniform(-1, 1)) * (mixes[kind] / (players / 2) ** .5)[:, None]
    out *= (d ** 1.5)[:, None]
    if d.max() < .55: out = filt(out, 7000, 'low', 1)
    return out[n_(pre):]


SPREAD, VIB, BITE = 3.5, 2., .5            # cents, cents, bow noise. More players and more detuning measured as an organ, not as strings


def ruler(f, dur, g=1., beat=2.5, seed=1):
    """The folder: a tone with no life in it. Two sines a hair apart, a thread of bow noise, straight in, straight out."""
    n = n_(dur); t = np.arange(n) / SR; r = np.random.default_rng(seed)
    x = np.sin(2 * np.pi * f * t) + .14 * np.sin(2 * np.pi * (f + beat) * t + 1.) + .3 * np.sin(np.pi * f * t) + .12 * np.sin(2 * np.pi * 2 * f * t) + .05 * np.sin(2 * np.pi * 3 * f * t)
    x += .7 * filt(r.standard_normal(n), [f * .97, f * 1.03], 'band')
    e = np.minimum(1, t / .012) * np.minimum(1, (dur - t) / .004)
    return g * .5 * x * e


# ------------------------------------------------------------------ four stems, each with its own rooms
class Stem:
    def __init__(s): s.dry = np.zeros((N + SR * 4, 2)); s.send = {}

    def add(s, x, t, g=1., p=None, **send):
        x = g * (st(x) if p is None else pan(x, p)); i = max(0, n_(t)); x = x[:len(s.dry) - i]
        s.dry[i:i + len(x)] += x
        for k, a in send.items(): s.send.setdefault(k, np.zeros_like(s.dry))[i:i + len(x)] += a * x

    def cut(s, frame, ms=6, hold=0.):
        """Everything so far stops dead here, rooms included. Applied at the end, before later sounds are laid."""
        s.bank = getattr(s, 'bank', []); y = s.mix(); i = n_(at(frame)); k = n_(ms / 1000)
        y[i:] = 0; y[i - k:i] *= smooth(np.linspace(1, 0, k))[:, None]
        s.bank.append(y); s.dry[:] = 0; s.send = {}

    def mix(s): return s.dry + sum((wet(b, k) for k, b in s.send.items()), np.zeros_like(s.dry))
    def out(s): return (s.mix() + sum(getattr(s, 'bank', []), np.zeros_like(s.dry)))[:N]


bells, strings, line, plucks = Stem(), Stem(), Stem(), Stem()
LOG = []


def log(stem, what, t, m=None): LOG.append(dict(t=round(t, 4), frame=round(t * FPS, 2), stem=stem, what=what, midi=m))


def bell(kind, m, t, g, what, p=0., rec=True, **k):
    send = {a: k.pop(a) for a in list(k) if a in ROOMS}
    bells.add(struck(kind, m, **k), t, g, p, **send)
    if rec: log('bells', what, t, m)


def chord(notes, f0, f1, dyn, what, g=1., **k):
    t = at(f0)
    for j, m in enumerate(notes):
        hi = (m - 60) / 30
        strings.add(bowed(m, at(f1 - f0), dyn, centre=float(np.clip(-.35 * hi, -.4, .4)), width=.35, seed=j, **k), t, g / len(notes) ** .5, hall=.36)
        log('strings', what, t, m)


# ---- s01-s02 the chime, old and far, over the platform loudspeaker. Its first D also ends the loop.
C = CUES
pa = Stem()
for i, (f, m) in enumerate(zip(C['chime'], (D, A, Fs, E))):
    pa.add(struck('cel', m), at(f), db(-1.5 * i)); pa.add(struck('box', m + 12), at(f), .22 * db(-1.5 * i)); log('bells', 'chime', at(f), m)
x = pa.dry; t = np.arange(len(x)) / SR
wob = t * SR + 26 * np.sin(2 * np.pi * .7 * t) + 5 * np.sin(2 * np.pi * 5.1 * t)      # an old tape
x = np.stack([np.interp(wob, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1)
horn = filt(filt(np.tanh(2.2 * x) / 2.2, 380, 'high'), 3400, 'low'); horn += .5 * sig.lfilter(*sig.iirpeak(1150, 1.6, fs=SR), horn, axis=0)
slap = sum(g * np.roll(horn, n_(d), 0) for d, g in ((.137, .14), (.291, .09)))
bells.add(horn + slap, 0, db(-11), .12, far=.2); bells.add(filt(x, 5000, 'low', 1), 0, db(-18), 0., office=.3)      # a little of it is in the room
chord([50, 57], 66, 118, [(0, .1), (.5, .2), (1, .12)], 'floor', g=.75, att=.9, rel=.8)

# ---- s03-s04 what she undoes, the tune undoes
for f, m, p in zip(C['undo'], (B, A, E), (-.15, .1, 0)):
    bell('cel', m, at(f), db(-17), 'undo', p, tone=5000, office=.5, hall=.35)
u0, u1 = C['unfold']; cut = SHOTS['s05']
chord([62, 69], u0, cut, [(0, .24), (.2, .26), (1, .24)], 'unfold 1', att=.05, rel=.05)
chord([48, 55, 66, 76], u1, cut, [(0, .28), (.3, .34), (1, .44)], 'unfold 2', att=.05, rel=.05)
bell('cel', D - 12, at(u0), db(-15), 'unfold 1', office=.5, hall=.3); bell('cel', Fs, at(u1), db(-14), 'unfold 2', office=.5, hall=.3)
strings.cut(cut); bells.cut(cut)

# ---- s05-s06 the eye, then the air going out of the room
e = at(C['eye'])
for m, g in ((88, -9), (89, -11), (100, -17)): plucks.add(struck('pizz', m - 12, dur=.09), e, db(g), .1, office=.5)
bell('cel', 95, e, db(-19), 'eye', 0.); bell('cel', 100, e, db(-23), 'eye', 0.); log('plucks', 'eye', e, 88)
g0 = C['gasp']; d = at(g0) - e
z = ruler(hz(96), d, 1.); z *= np.interp(np.arange(len(z)) / SR, [0, .25, d * .55, d], [.7, .35, .4, 1.6])
line.add(z, e, db(-28), 0.); log('line', 'held look', e, 96)
rev = Stem()                                                           # the tune's chord, backwards, pulled into the gasp
for m in (62, 69, 74, 78, 83, 88): rev.add(struck('cel', m, dur=1.5), 0, .3, (m - 76) / 20, shelf=.9)
y = rev.mix()[:n_(1.5)][::-1] * smooth(np.linspace(0, 1, n_(1.5)))[:, None] ** 1.5
bells.add(y, at(g0) - 1.5, db(-13)); log('bells', 'air pulled in', at(g0) - 1.5)
chord([47, 54, 59, 61], g0 - 40, g0, [(0, .08), (1, .5)], 'air pulled in', g=.8, att=.5, rel=.02)
bells.cut(g0); line.cut(g0, 3); strings.cut(g0, 8)

# ---- s07 the man: the only real vibrato, low, out of the way of his voice
f, a, b = C['man']; end = SHOTS['s08']
chord([47, 54, 62], f, a + 6, [(0, .1), (.5, .27), (1, .2)], 'man Bm', att=.7, rel=.6)
chord([43, 50, 59], a, b + 6, [(0, .15), (.5, .28), (1, .2)], 'man G', att=.6, rel=.6)
chord([48, 55, 59, 66], b, end, [(0, .15), (1, .34)], 'man C lydian', att=.6, rel=.05)
strings.cut(end)                                                       # with the cicadas

# ---- s08 one straight line, then the bay folds up
f, f1 = C['line']; end = SHOTS['s09']; d = at(f1 - f); q = np.arange(n_(d)) / SR
line.add(pan(ruler(hz(96), d) * np.interp(q, [0, d], [.7, 1.]), np.interp(q, [0, d], [-.95, .95])), at(f), db(-22), office=.15)
log('line', 'light crosses the sky', at(f), 96); line.cut(f1, 2)
R = C['rise'] + [end]; r, peak = R[0], R[4]
for i, m in enumerate((D, A, Fs, E, B)):
    f0, f1 = R[i], R[i + 1]; v = (.3, .44, .62, .72, .92)[i]
    for o, g in ((0, .8), (-12, 1.25), (12, .12 + .05 * i)):
        strings.add(bowed(m + o, at(f1 - f0), [(0, v), (1, min(1, v + .1))], att=.08 if i < 4 else .05, rel=.14, width=.7, centre=-.15, players=3 if o else 2, seed=o), at(f0), g * .95, hall=.36)
    bell('cel', m + 12, at(f0), db(-21 + 2.4 * i), 'horizon', .25, hall=.6, tone=7000); log('strings', 'horizon tune', at(f0), m)
chord([38, 45, 54, 57], r, R[2], [(0, .15), (1, .45)], 'horizon D', g=.95, att=.3, rel=.2)
chord([35, 47, 54, 62], R[2], peak, [(0, .55), (1, .75)], 'horizon Bm', g=1., att=.04, rel=.2)
chord([36, 48, 55, 64, 66], peak, end, [(0, .9), (.4, .95), (1, .85)], 'horizon C lydian', g=1.25, att=.03, rel=.05)
plucks.add(struck('pizz', 35), at(R[2]), db(-9), 0., hall=.4); plucks.add(struck('pizz', 36), at(peak), db(-5), 0., hall=.4)
strings.cut(end, 10); plucks.cut(end, 10); bells.cut(end, 10)

# ---- s09 six people, six voices: each fold plucks its note and takes it out of the chord
six = [52, 57, 59, 64, 66, 69]; start, end = SHOTS['s09'], SHOTS['s10']
for i, m in enumerate(six):
    stop = C['commuters'][i]
    strings.add(bowed(m, at(stop - start), .4 if i < 5 else [(0, .4), (.65, .4), (1, .6)], att=.05, rel=.03, width=.2, centre=.5 - .2 * i, seed=9), at(start), .62, hall=.3)
    log('strings', f'commuter {i + 1} voice', at(start), m)
    plucks.add(struck('pizz', m, dur=.5), at(stop), db(-9), .5 - .2 * i, office=.35, hall=.25); log('plucks', f'commuter {i + 1} folds', at(stop), m)
strings.cut(end); plucks.cut(end)

# ---- s10 the tune in the wrong order, faster than hands can go. His hand: one low note, his own chord
w = C['wrist']; wrong = [E, D, B, Fs, A, E, Fs, B, D, A, B, E, Fs, D]; k = 0; f = SHOTS['s10']
while f < w - 1:
    m = wrong[k % len(wrong)]; u = (f - SHOTS['s10']) / (w - SHOTS['s10']); acc = 3. if k % 5 in (0, 3) else 0.
    plucks.add(struck('pizz', m - 12, dur=.16), at(f), db(-15 + 5 * u + acc), .5 * (-1) ** k, office=.5)
    strings.add(bowed(m - (24 if k % 3 else 12), .085, .5 + .25 * u, att=.012, rel=.05, width=.4, seed=k), at(f), .62, hall=.16)
    if k % 4 == 2: bell('cel', m, at(f), db(-19 + 4 * u), 'wrong', -.3 * (-1) ** k, rec=False, dur=.2)
    log('plucks', 'wrong', at(f), m - 12); f += 3; k += 1
for q in (plucks, strings, bells): q.cut(w, 4)
plucks.add(struck('pizz', 35), at(w), db(-8), 0., office=.3, hall=.3); log('plucks', 'his hand', at(w), 35)
chord([47, 54, 62], w + 4, SHOTS['s11'], [(0, .12), (.4, .26), (1, .14)], 'his chord', att=.4, rel=.05)
strings.cut(SHOTS['s11'], 60)

# ---- s11 the ruler again, while the crease draws itself. It stops when the hand tips
a, b = C['crease']; d = at(b - a); n = n_(d); q = np.arange(n) / SR
line.add(pan(ruler(hz(96), d) * np.interp(q, [0, d], [.6, 1.]), np.interp(q, [0, d], [-.5, .5])), at(a), db(-26), office=.15); log('line', 'crease', at(a), 96)
for q in (line, plucks, strings, bells): q.cut(b, 2)

# ---- s12 from the crease outwards; the two halves slip a hair; one tear, an octave up
F = C['face']; end = C['room'][0]
for i, (fr, m) in enumerate(zip(F[:3], (E, A, B))):
    off = i == 2
    bell('cel', m, at(fr), db(-15 + .8 * i), 'half face L', -.55, office=.3, hall=.5)
    bell('cel', m, at(fr) + (.034 if off else 0), db(-15 + .8 * i), 'half face R', .55, office=.3, hall=.5, cents=-13 if off else 0)
bell('cel', E + 12, at(F[3]), db(-17), 'tear', 0., office=.4, hall=.6)
chord([40, 47, 55, 62], F[0], F[2] + 4, [(0, .1), (1, .3)], 'face Em9', att=.6, rel=.3)
chord([45, 52, 59, 62], F[2], SHOTS['s13'], [(0, .26), (1, .5)], 'face A9sus', att=.3, rel=.1)
chord([45, 52, 69], SHOTS['s13'] - 8, end, [(0, .45), (.4, .62), (1, .9)], 'the room holds', g=1.15, att=.22, rel=.03)

def strokes(notes, f0, f1, v0, v1, what, g=.5, z=1., step=3):
    """Inner strings with short repeated bows, three frames each: the pulse under the folding room."""
    k, f = 0, f0
    while f < f1 - 1:
        v = np.interp(f, [f0, f1], [v0, v1]); ln = min(step, f1 - f)
        for j, h in enumerate(notes):
            strings.add(bowed(h, at(ln) * .8, [(0, v), (1, v * .8)], att=.022, rel=.05, width=.5 * z, centre=(.35 - .35 * j) * z, seed=j + 7 * k), at(f), g * (1.15 if k % 2 == 0 else .9), hall=.28 * z, office=.2)
        f += step; k += 1
    log('strings', what, at(f0), notes[-1])


# ---- s13 the sheet, folded: one tune note per fold, and the hall shrinks with the room
L = C['room']; strokes([57, 62], SHOTS['s13'], L[0], .4, .8, 'the room holds')
mel = [D, A, Fs, E, B, A, E, E]
bass = [43, 45, 47, 48, 49]; mids = [[59, 62, 66], [61, 64, 69], [62, 66, 69], [64, 67, 71], [64, 67, 69], [69, 74, 76], [76], []]
octs = [(-12, 0, 12)] * 5 + [(0, 12), (0, 12), (12,)]
loud = [.8, .88, .96, 1., 1., .84, .68, .52]; size = [1., 1., .9, .72, .54, .36, .2, .08]
sheet = [[m] for m in HALF]
for k, m in enumerate(mel):
    f0, f1 = L[k], L[k + 1]; t0, ln, v, z = at(f0), at(f1 - f0), loud[k], size[k]; rel = .1 if k < 3 else .02
    if k >= 3:
        for q in (strings, bells, plucks): q.cut(f0, 12)               # the last room is gone before the next one stands
    for o in octs[k]:
        strings.add(bowed(m + o, ln, [(0, v), (.6, v * .93), (1, v)], att=.03, rel=rel, players=3 if o < 0 else 2, width=.85 * z, centre=-.12 * z, seed=k + o), t0, {-12: 1.35, 0: 1., 12: .32}[o], hall=.34 * z, office=.25)
    log('strings', f'room fold {k + 1} tune', t0, m)
    if mids[k]: strokes(mids[k], f0, f1, v - .04, v, f'room fold {k + 1} pulse', .55, z)
    if k < len(bass):
        for h, g in ((bass[k], 1.15), (bass[k] - 12, .5)):
            strings.add(bowed(h, ln, [(0, v), (1, v)], att=.015, rel=rel, width=.2 * z, seed=h), t0, g, hall=.2 * z)
        plucks.add(struck('pizz', bass[k] - 12), t0, db(-2 - k), 0., hall=.35 * z); log('strings', f'room fold {k + 1} bass', t0, bass[k])
    if k < 4:                                                          # 8 steps, 4 pairs, 2 fours, 1 eight
        for i, ns in enumerate(sheet):
            for h in set(ns):
                bell('cel', h + 12, t0 + i * ln / len(sheet), db(-12 + k) / len(set(ns)) ** .5, f'sheet {len(sheet)} x {len(ns)}', .6 * z * (-1) ** i, rec=not i, hall=.3 * z, office=.2)
        sheet = [sheet[i] + sheet[-1 - i] for i in range(len(sheet) // 2)]
    else:
        few = sorted({D, E, Fs, A, B, m})[-max(1, 8 - k):] if k < 6 else [m]
        for h in few: bell('cel', h + 12, t0, db(-9 - 1.5 * (k - 4)) / len(few) ** .5, f'room fold {k + 1}', 0., rec=False, hall=.2 * z, office=.2)
for q in (strings, bells, plucks): q.cut(L[8], 4)
bell('cel', A, at(L[8]), db(-19), 'the square', 0., tone=6000); bells.cut(C['still'], 60)

# ---- s14-s16 the music box, running down. The bell takes its B. No last D.
tune = [m for m in TUNE if m is not None][:-1]
for i, (f, m) in enumerate(zip(C['box'], tune)):
    if f is None: continue
    bell('box', m, at(f), db(-10.5 - .1 * i), 'music box', -.06, office=.55, shelf=.22)
    bells.add(struck('box', m + 12, tone=6000), at(f) + .004, db(-22), .1, office=.4)
    low = {0: D, 5: 69, 7: 64, 9: 67, 11: 69}.get(i)                   # a few low teeth: D, A, E, G, and A left open
    if low: bells.add(struck('box', low, tone=2200, dur=1.6), at(f), db(-19), 0., office=.4); log('bells', 'low tooth', at(f), low)
bells.cut(C['shut'], 3)
# every eye that opens is another box with the same tune, higher, somewhere on the shelves
boxes = Stem(); a, b = C['eyes']; r = np.random.default_rng(77); f = float(a); k = 0
while f < b - 1:
    u = (f - a) / (b - a); m = tune[k % 13] + (12 if k % 3 else 24)
    boxes.add(struck('box', m, dur=.9, tone=7000), at(round(f)), db(-25 + 5 * u), r.uniform(-.95, .95), shelf=.7, hall=.25); log('bells', 'eye opens', at(round(f)), m)
    f += 9. * (1 - u) ** 1.5 + 1.5; k += 1
boxes.cut(b, 4)
# the wall of them: warm, wide, wrong by one note, and gone when the hand takes the corner
f = SHOTS['s15']; h = (f + b) // 2 + 4
chord([38, 45, 57, 62, 66], f, h + 8, [(0, .14), (1, .44)], 'shelves D', att=.7, rel=.4)
chord([36, 48, 55, 62, 66, 71], h, b, [(0, .34), (1, .66)], 'shelves C lydian', g=1.05, att=.4, rel=.05)
strings.cut(b, 5)

# ------------------------------------------------------------------ balance, levels, files
STEMS = dict(bells=1., strings=.2, line=1., plucks=.55)
parts = {k: v * filt(globals()[k].out() + (boxes.out() if k == 'bells' else 0), 28, 'high') for k, v in STEMS.items()}
mix = sum(parts.values()); top = np.abs(sig.resample_poly(mix, 4, 1, axis=0)).max(); g = db(-3.) / top
OUT.mkdir(parents=True, exist_ok=True); (OUT / 'stems').mkdir(exist_ok=True)
fadeout = np.ones(N); k = n_(.03); fadeout[-k:] = smooth(np.linspace(1, 0, k)); fadeout[:96] = smooth(np.linspace(0, 1, 96)); parts = {a: b * g * fadeout[:, None] for a, b in parts.items()}
sf.write(OUT / 'pick.wav', sum(parts.values()), SR, subtype='PCM_24')
for a, b in parts.items(): sf.write(OUT / 'stems' / f'{a}.wav', b, SR, subtype='PCM_24')
LOG.sort(key=lambda q: q['t']); (OUT / 'cues.json').write_text(json.dumps(dict(fps=FPS, frames=FRAMES, cues=CUES, events=LOG), indent=1))
print('peak scale', round(20 * np.log10(g), 1), 'events', len(LOG))
print('tuning', ' '.join(f'{q.name}:{1200 * np.log2(q.f0 / hz(round(69 + 12 * np.log2(q.f0 / 440)))):+.0f}' for b in BANK.values() for q in b))
