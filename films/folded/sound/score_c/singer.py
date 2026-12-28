"""singer.py | one recorded voice, made to hum exactly the notes and frames asked for.

A take is cut into its own hummed notes. To sing a line, the best run of neighbouring notes in the take is found (real breath
onsets, real slides between notes), then Praat moves each note to the wanted pitch and length (PSOLA: the grain, breath and
throat of the recording stay). Nothing is synthesised."""
import subprocess
import tempfile
from functools import lru_cache
from pathlib import Path

import numpy as np
import parselmouth
from parselmouth.praat import call
from scipy import ndimage, signal

HERE = Path(__file__).resolve().parent
SR, FPS = 48000, 24
F = SR // FPS                                                  # samples in one film frame


def load(path, mono=True):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"],
                         capture_output=True, check=True).stdout
    x = np.frombuffer(raw, "<f4").reshape(-1, 2).astype(float)
    return x.mean(1) if mono else x


def hz(m):
    return 440 * 2 ** ((np.asarray(m, float) - 69) / 12)


def level(x, ms=30):
    n = max(8, int(ms * SR / 1000))
    return np.sqrt(ndimage.uniform_filter1d(x ** 2, n).clip(1e-14))


class Take:
    def __init__(self, name, lo=90, hi=600, hp=70):
        self.name = name
        self.lo, self.hi = lo, hi
        c = HERE / "cache" / f"{Path(name).stem}_{lo:.0f}_{hi:.0f}.npz"   # the analysis is slow and never changes
        if c.exists():
            z = np.load(c)
            self.x, self.t, self.midi = z["x"], z["t"], z["midi"]
            self.notes = [(a, b, n, bool(o), l) for a, b, n, o, l in z["notes"]]
            return
        self.x = signal.sosfiltfilt(signal.butter(2, hp, "highpass", fs=SR, output="sos"), load(HERE / "raw" / name))
        self.x /= np.percentile(level(self.x), 95) * 10 ** (20 / 20)         # hummed notes sit near -20 dBFS rms
        p = parselmouth.Sound(self.x, SR).to_pitch_ac(time_step=.005, pitch_floor=lo, pitch_ceiling=hi, voicing_threshold=.45)
        self.t, f = p.xs(), p.selected_array["frequency"]
        self.midi = np.where(f > 0, 69 + 12 * np.log2(np.maximum(f, 1) / 440), np.nan)
        self.notes = self._notes()
        c.parent.mkdir(exist_ok=True)
        np.savez(c, x=self.x, t=self.t, midi=self.midi, notes=np.array(self.notes, float))

    def _notes(self):
        """[start, end, midi, starts after silence?, level dB]; boundaries sit where the slide is half way."""
        m, t, out, i = self.midi, self.t, [], 0
        while i < len(m):
            if np.isnan(m[i]):
                i += 1
                continue
            j = i + 1
            while j < len(m) and not np.isnan(m[j]) and abs(m[j] - np.median(m[max(i, j - 24):j])) < .6:
                j += 1
            if j - i >= 20:
                out.append([t[i], t[j - 1], float(np.median(m[i:j]))])
            i = j
        for a, b in zip(out, out[1:]):
            if b[0] - a[1] < .12:
                k = np.flatnonzero((t >= a[1] - .06) & (t <= b[0] + .06) & ~np.isnan(m))
                mid = (a[2] + b[2]) / 2
                c = k[np.argmin(abs(m[k] - mid))] if len(k) else None
                a[1] = b[0] = t[c] if c is not None else (a[1] + b[0]) / 2
        lev = 20 * np.log10(level(self.x, 50))
        res, last = [], -1
        for a, b, n in out:
            seg = lev[int(a * SR):int(b * SR)]
            res.append((a, b, n, a - last > .12, float(np.median(seg))))
            last = b
        return res


@lru_cache(None)
def take(name, lo=90, hi=600):
    return Take(name, lo, hi)


def tier(kind, end, ts, vs):
    """A Praat tier in one read: adding points one call at a time is a hundred times slower."""
    with tempfile.NamedTemporaryFile("w", suffix="." + kind) as f:
        f.write(f'File type = "ooTextFile"\nObject class = "{kind}"\n\n0\n{end:.6f}\n{len(ts)}\n' + "".join(f"{t:.6f}\n{v:.6f}\n" for t, v in zip(ts, vs)))
        f.flush()
        return parselmouth.read(f.name)


def render(T, groups, notes, secs, bend=None, throat=1.0, pre=.05, post=.25):
    """Hum `notes` (midi) for `secs` seconds each out of the take's notes `groups` ([[22], [23], [19, 20]]: one list per
    wanted note, neighbours in the take). bend(t) adds semitones at output time t; throat > 1 is a smaller body.
    Returns audio whose sample 0 is `pre` seconds before the first note, and the note starts in seconds."""
    idx = [i for g in groups for i in g]
    assert idx == list(range(idx[0], idx[-1] + 1)) and len(groups) == len(notes) == len(secs)
    secs = [s * throat for s in secs]                          # sung slower and lower, then played faster: a smaller throat
    N = T.notes
    span = [[N[g[0]][0], N[g[-1]][1]] for g in groups]
    if not N[idx[0]][3] and len(groups) > 1:                    # joined in the middle: start late in the first note instead
        span[0][0] = max(span[0][0] + .03, span[0][1] - max(secs[0], .12))
    if span[-1][1] - span[-1][0] > secs[-1] + .02:              # long enough: leave the last note early instead of squeezing it
        span[-1][1] = span[-1][0] + secs[-1] + (.04 if len(groups) > 1 else 0)
    a0, b0 = span[0][0] - pre * throat, min(span[-1][1] + post, len(T.x) / SR - .01)
    snd = parselmouth.Sound(T.x[int(a0 * SR):int(b0 * SR)], SR)
    man = call(snd, "To Manipulation", .005, T.lo, T.hi)
    # time: slides keep their speed, only the held middle of a note is made longer or shorter
    marks = [(0., 1.)]
    worst = 1.
    for k, ((a, b), d) in enumerate(zip(span, secs)):
        ln = b - a
        if k == len(span) - 1 and ln >= d:
            continue
        tr = min(.07, .28 * min(ln, d))
        q = (d - 2 * tr) / (ln - 2 * tr)
        worst = max(worst, q)
        marks += [(a - a0 + tr, 1.), (a - a0 + tr + 1e-4, q), (b - a0 - tr - 1e-4, q), (b - a0 - tr, 1.)]
    dt = tier("DurationTier", b0 - a0, *zip(*marks))
    g = np.linspace(0, b0 - a0, 8000)
    q = np.interp(g, *np.array(marks).T)
    out_t = np.concatenate([[0], np.cumsum((q[1:] + q[:-1]) / 2 * np.diff(g))])
    # pitch: every source note moves as a block, the slide between two notes simply gets wider or narrower
    fr = np.flatnonzero((T.t > a0) & (T.t < b0) & ~np.isnan(T.midi))
    ts, m = T.t[fr], T.midi[fr]
    shift = np.zeros(len(ts))
    for gr, n in zip(groups, notes):
        for i in gr:
            lo = N[i][0] if i != idx[0] else -1
            hi = N[i][1] if i != idx[-1] else 1e9
            shift[(ts >= lo) & (ts < hi)] = n - N[i][2]
    shift = ndimage.gaussian_filter1d(shift, 4)                # 20 ms
    new = m + shift
    if bend is not None:
        new = new + bend((np.interp(ts - a0, g, out_t) / throat - pre))
    new = new - 12 * np.log2(throat)
    pt = tier("PitchTier", b0 - a0, ts - a0, hz(new))
    call([man, pt], "Replace pitch tier")
    call([man, dt], "Replace duration tier")
    y = call(man, "Get resynthesis (overlap-add)").values[0]
    if throat != 1:
        up, down = 200, round(200 * throat)
        y = signal.resample_poly(y, up, down)
    return y, np.concatenate([[0], np.cumsum(secs)[:-1]]) / throat, worst


def splice(a, b, at, fade=.04):
    """Join two hums that hold the same note at sample `at`, sliding b by under one wave so the waves meet."""
    n, half = int(fade * SR), 140
    ra = a[at - n:at + n]
    best = max(range(-half, half + 1), key=lambda k: float(np.dot(ra, b[at - n + k:at + n + k])))
    b = np.roll(b, -best)
    w = .5 - .5 * np.cos(np.pi * np.clip((np.arange(len(b)) - (at - n / 2)) / n, 0, 1))
    a = np.pad(a, (0, max(0, len(b) - len(a))))[:len(b)]
    return a * (1 - w) + b * w


if __name__ == "__main__":
    import sys
    T = take(sys.argv[1], *(float(v) for v in sys.argv[2:4]))
    N = "C C# D Eb E F F# G Ab A Bb B".split()
    for i, (a, b, n, on, l) in enumerate(T.notes):
        r = round(n)
        print(f"{i:3d} {'BREATH ' if on else '  tied '} {a:6.2f} +{b-a:4.2f}  {N[r%12]}{r//12-1}{(n-r)*100:+4.0f}  {l:5.1f} dB")
