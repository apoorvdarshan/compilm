"""Folded, frames 0-60: five openings, built on exact frames from raw takes plus a little synthesis.

  uv run --offline --with numpy --with scipy --with opencv-python-headless python sound/hook/src/make.py
        [--swell 3] [--shiver 20] [--settle 34] [--voice daichi] [--only 1,4]

swell / shiver / settle are the frames where the packet starts to swell, where the bell trembles, where it settles
(the same names and defaults as sound/mix_a/cues.toml). Change them to match the s01 take that wins and run again.
For every opening it writes:
  openN_name.wav      exactly 60 frames (120000 samples, 48 kHz, 24 bit, stereo) with a quiet seaside bed
  openN_name_fx.wav   the same without the bed, 96 frames long, so tails can run under the cut into s02
"""
import argparse, json, sys
from pathlib import Path
import numpy as np
from scipy import signal as sg
HERE = Path(__file__).resolve().parent; HOOK = HERE.parent; FILM = HOOK.parent.parent
sys.path.insert(0, str(HERE)); import snd
SR = 48000; FR = SR // 24; N60, N96 = 60 * FR, 96 * FR
ap = argparse.ArgumentParser(); ap.add_argument("--swell", type=float, default=3); ap.add_argument("--shiver", type=float, default=20)
ap.add_argument("--settle", type=float, default=34); ap.add_argument("--voice", default="daichi"); ap.add_argument("--only", default="1,2,3,4,5")
ap.add_argument("--out", default=str(HOOK)); A = ap.parse_args()
SW, SH, SE = A.swell, A.shiver, A.settle
rng = np.random.default_rng(80)
fr = lambda f: int(round(f * FR))

# ---------- tools
def raw(p, a=0., b=None):
    p = Path(p); p = p if p.is_absolute() else (HOOK / "raw" / p if (HOOK / "raw" / p).exists() else FILM / p)
    x = snd.read(p); return x[int(a * SR):None if b is None else int(b * SR)].copy()
def fade(x, i=.004, o=.01):
    x = x.copy(); n, m = max(1, int(i * SR)), max(1, int(o * SR))
    x[:n] *= np.sin(np.linspace(0, np.pi / 2, n)) ** 2; x[-m:] *= np.cos(np.linspace(0, np.pi / 2, m)) ** 2; return x
def bp(x, lo=None, hi=None, o=2):
    if lo: x = sg.sosfilt(sg.butter(o, lo, "high", fs=SR, output="sos"), x, axis=0)
    if hi: x = sg.sosfilt(sg.butter(o, hi, "low", fs=SR, output="sos"), x, axis=0)
    return x
def curve(pts, n):
    """smooth line through (frame, value) points"""
    f, v = zip(*pts); t = np.arange(n) / FR; k = np.clip(np.searchsorted(f, t, "right") - 1, 0, len(f) - 2); f, v = np.array(f, float), np.array(v, float)
    u = np.clip((t - f[k]) / np.maximum(f[k + 1] - f[k], 1e-6), 0, 1); u = u * u * (3 - 2 * u); return v[k] * (1 - u) + v[k + 1] * u
def cloth(x, fc, o=2):
    """time-varying low pass: cloth over the sound. fc = cutoff in Hz for every sample"""
    n, h = 1024, 256; w = np.sqrt(np.hanning(n + 1)[:-1]); p = np.pad(x, (n, 2 * n)); y = np.zeros_like(p); f = np.fft.rfftfreq(n, 1 / SR)
    for i in range(0, len(p) - n, h):
        c = fc[int(np.clip(i - n + n // 2, 0, len(fc) - 1))]
        y[i:i + n] += np.fft.irfft(np.fft.rfft(p[i:i + n] * w) / np.sqrt(1 + (f / c) ** (2 * o)), n) * w
    return y[n:n + len(x)] / 2
def level_env(x, ms=40):
    n = int(SR * ms / 1000); return np.sqrt(np.maximum(sg.fftconvolve(x * x, np.hanning(n) / np.hanning(n).sum(), "same"), 1e-14))
def reshape_env(x, target, amount=1., ms=40):
    """give a noise-like sound a new loudness shape"""
    e = level_env(x, ms); e /= e.max(); return x * np.minimum(target / np.maximum(e, 1e-4), 14) ** amount
def rate(x, r):
    """varispeed: r > 1 is higher and shorter"""
    t = np.arange(0, len(x) - 1, r); return np.interp(t, np.arange(len(x)), x)
_K = [([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585]), ([1., -2., 1.], [1, -1.99004745483398, .99007225036621])]
def loud(x, win=.4):
    """loudest BS.1770 window in LUFS (stereo in, or mono counted as it will play: both sides)"""
    x = np.stack([x, x], 1) if x.ndim == 1 else x
    for b, a in _K: x = sg.lfilter(b, a, x, axis=0)
    n = int(win * SR); p = (x ** 2).sum(1); p = np.pad(p, (0, max(0, n - len(p)))); c = np.cumsum(np.r_[0, p]); return -.691 + 10 * np.log10((c[n:] - c[:-n]).max() / n + 1e-12)
def at_level(x, lufs, win=.2): return x * 10 ** ((lufs - loud(x, win)) / 20)
def room(n=.32, seed=3, bright=5200):
    """the office: small, wooden, half open to the sea. Left and right differ a little"""
    r = np.random.default_rng(seed); L = int(n * SR); t = np.arange(L) / SR; ir = r.standard_normal((L, 2)) * np.exp(-t * 6.9 / n)[:, None] * .05
    for ms, g in ((4.3, .5), (7.9, -.38), (11.6, .33), (17.2, .24), (23.5, -.17)):
        for c in (0, 1): ir[int((ms + (c - .5) * r.uniform(.4, 1.1)) * SR / 1000), c] += g * r.uniform(.8, 1.1)
    ir = bp(ir, 220, bright, 1); return ir / np.sqrt((ir ** 2).sum(0).mean())
ROOM = room()
class Mix:
    def __init__(s): s.b = np.zeros((N96 + SR, 2)); s.log = []
    def add(s, name, x, f, pan=0., wet=.1):
        """x mono at frame f; pan -1..1 (equal power, gentle); wet = room send"""
        g = np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)]) * np.sqrt(2); y = np.stack([x, x], 1) * g
        if wet: w = np.stack([sg.fftconvolve(x, ROOM[:, c]) for c in (0, 1)], 1) * wet; y = np.pad(y, ((0, len(w) - len(y)), (0, 0))) + w
        i = fr(f); e = min(len(s.b), i + len(y)); s.b[i:e] += y[:e - i]; s.log.append((name, round(float(f), 2)))
    def fx(s): return s.b[:N96].copy()

# ---------- the players
def inhale(n_frames, soft=.5):
    """one breath in, already moving at its first sample; the recording keeps its own shape, only leaned towards its end, where
    it catches. soft = how quietly it starts (1 = as recorded)"""
    x = bp(raw("say_soichiro.mp3", .20, .98), 170, 14000); x = rate(x, len(x) / fr(n_frames)); u = np.arange(len(x)) / len(x)
    return fade(x * (soft + (1.35 - soft) * np.clip(u / .85, 0, 1) ** 1.3), .003, .03)
def exhale(n_frames):
    """one breath out, left as it was recorded: any reshaping turned it into a grunt (the classifier said so)"""
    x = bp(raw("air_old.mp3", 2.62, 3.62), 220, 11000); x = rate(x, len(x) / fr(n_frames)); return fade(x, .13, .25)
def wool(n_frames, seed=1):
    """wool fibres giving under tension: soft irregular creaks cut from a foley take, not a loop"""
    r = np.random.default_rng(seed); src = bp(raw("breath_c.mp3", .05, 1.15), 900, 9000); base = rate(src, len(src) / fr(n_frames)); y = base / np.abs(base).max() * .5; k = np.arange(len(y)) / len(y); y *= np.sin(np.pi * np.minimum(1, k * 1.02)) ** 1.2
    c = bp(raw("ext_foley1_cloth_swell_c.mp3", .55, 2.2), 700, 8000); e = level_env(c, 6); pk, _ = sg.find_peaks(e, distance=int(.03 * SR), height=e.max() * .12)
    t = 0.
    while t < n_frames - 2:
        p = int(r.choice(pk)); g = c[max(0, p - 400):p + int(r.uniform(900, 2100))]; g = fade(rate(g, r.uniform(.72, .95)), .003, .012); i = fr(t); e2 = min(len(y), i + len(g))
        y[i:e2] += g[:e2 - i] / np.abs(g).max() * r.uniform(.25, .8) * np.sin(np.pi * min(1, (t + 1.5) / n_frames)) ** .7; t += r.uniform(1.1, 3.2)
    return fade(y, .02, .06)
DING = raw("ding_a.mp3"); _p = int(np.argmax(np.abs(DING) > .25 * np.abs(DING).max())); DING = bp(np.r_[np.zeros(48), DING[max(0, _p - 12):]], 500); E6 = 1317.
DING /= np.abs(DING).max(); _t = np.arange(len(DING)) / SR; DING *= np.exp(-1.5 * _t)
DING[48:] += (bp(np.random.default_rng(2).standard_normal(len(DING)) * np.exp(-_t / .0016), 2500, 9000) * .5 * np.exp(-_t / .004))[:-48]; DING /= np.abs(DING).max()
def shiver(n_frames=13):
    """the bell trembling: its loose button patters on the dome (a real rattle, lowered until a phone can play it), with a
    faint hum of the same brass under it. Checked against the classifier so that nobody thinks a telephone is ringing"""
    x = bp(raw("ext_foley1_bell_tremble_b.mp3", .32, 1.6), 1500, 14000); x = rate(x, .74)[:fr(n_frames)]; x = x / (level_env(x, 12) + .03 * np.abs(x).max()) ** .6; n = len(x); u = np.arange(n) / n
    h = bp(DING[600:600 + n], None, 2000); h = h / np.abs(h).max() * (np.sin(np.pi * u) ** 1.5) * (1 + .5 * np.sin(2 * np.pi * 9.3 * np.arange(n) / SR))
    x = np.tanh(x / (4 * np.sqrt((x ** 2).mean()))); return fade(x / np.abs(x).max() * np.sin(np.pi * u ** .8) ** 1.2 + HUM * h, .004, .06)  # no tick may poke out
HUM = .05
def tag_rustle():
    x = bp(raw("ext_foley1_tag_stir.mp3", 2.95, 3.45), 350, 9000); return fade(x, .02, .06)
def bed(duck):
    """evening behind the window: one higurashi hillside, small sea. Runs from the very first sample"""
    n = N60; h = bp(raw("ext_ambience_higurashi_a.mp3", 9., 13.), 2500, 9500)[:n]; h2 = bp(raw("ext_ambience_higurashi_a.mp3", 19., 23.), 2500, 9500)[:n]
    s = bp(raw("ext_ambience_sea_a.mp3", 14.6, 19.), 160, 5000)[:n]; s2 = bp(raw("ext_ambience_sea_a.mp3", 14.63, 19.1), 160, 5000)[:n]
    hg = np.stack([h + .45 * h2, h2 + .45 * h], 1); se = np.stack([s, s2], 1); g = 10 ** (curve(duck, n) / 20)[:, None]
    return (at_level(hg, -41, .4) + at_level(se, -43, .4)) * g

# ---------- the five openings; levels are the loudest 200 ms of each layer in LUFS
def open1():
    """BREATH. The first sample is already air going in, right at your ear. It holds. So does the evening."""
    m = Mix(); L = SH + 1; x = inhale(L, .75)
    m.add("inhale", at_level(cloth(x, curve([(0, 4200), (SW, 5000), (L, 13000)], len(x))), -19.5), 0, .0, .06)
    m.add("wool swells", at_level(wool(L - SW, 1), -27), SW, .08, .12)
    m.add("bell shivers", at_level(shiver(SE - SH - 3), -32), SH + 1, -.45, .3)
    y = exhale(20.5); m.add("exhale", at_level(cloth(y, curve([(0, 11000), (20, 5000)], len(y))), -23), SE - 2, 0, .08)
    m.add("wool settles", at_level(wool(9, 4), -31), SE + 1, .08, .12)
    z = fade(inhale(19, .4), .09, .02); m.add("second inhale, cut by the edit", at_level(cloth(z, curve([(0, 2200), (19, 6000)], len(z))), -24), 55, 0, .06)
    return m, [(0, 0), (SH - 2, 0), (SH + 2, -11), (SE - 1, -11), (SE + 8, 0), (60, 0)]
def open2():
    """THE BELL, FOLDED. One polite ding. Half way through, its ring turns round and goes back into the bell."""
    m = Mix(); F = (SH + 8) / 2; n = fr(F); d = DING[:n] / np.abs(DING).max(); w = np.r_[d, d[::-1]]; w[:n] *= curve([(0, 1), (F, 1)], n)
    w[n:] *= curve([(0, 1), (F * .5, 1.06), (F, .82)], n); w = np.r_[w, np.zeros(480)]; w[2 * n - 40:2 * n] *= np.linspace(1, 0, 40)
    m.add(f"ding; the ring folds at frame {F:g} and is back in the bell at {2 * F:g}", at_level(w, -20.5), 0, -.3, .10)
    t = bp(raw("ext_folds_nail_a.mp3"), 900); e = level_env(t, 4); p = int(e.argmax()); t = fade(t[max(0, p - 300):p + 2600], .001, .02)
    m.add("one fingernail crease on the fold", at_level(t, -31, .05), F, -.1, .1)
    b = inhale(F, .3); m.add("breath in, under the ring going back", at_level(cloth(b, curve([(0, 2600), (F, 9000)], len(b))), -29), F, 0, .06)
    y = exhale(21); m.add("exhale", at_level(cloth(y, curve([(0, 11000), (21, 5000)], len(y))), -24.5), SE - 2, 0, .08)
    m.add("wool settles", at_level(wool(9, 4), -31), SE + 1, .08, .12); m.add("tag stirs", at_level(tag_rustle(), -33), SE + 5, .25, .1)
    return m, [(0, 0), (2 * F - 1, 0), (2 * F, -14), (SE, -14), (SE + 10, 0), (60, 0)]
def note(f0, sec=2.2, tau=.55):
    """old station chime bar: fundamental, the 4th partial, a wooden tap; slow tremolo of the motor"""
    t = np.arange(int(sec * SR)) / SR; y = np.sin(2 * np.pi * f0 * t) * np.exp(-t / tau) + .16 * np.sin(2 * np.pi * 3.98 * f0 * t + .4) * np.exp(-t / (tau * .2)) + .07 * np.sin(2 * np.pi * 2.005 * f0 * t) * np.exp(-t / (tau * .5))
    tap = bp(rng.standard_normal(len(t)) * np.exp(-t / .004), 700, 4000) * .25; return fade((y * (1 + .10 * np.sin(2 * np.pi * 5.4 * t)) + tap) * (1 - np.exp(-t / .0008)), .0005, .2)
def tannoy(x):
    """a tin loudspeaker on the platform pole: narrow, a little overdriven, one slap from the hill"""
    y = bp(x, 420, 4200, 2); y = y / np.abs(y).max(); y = np.tanh(1.1 * y) / np.tanh(1.1); y = sg.lfilter(*sg.iirpeak(1150, 1.6, fs=SR), y) * .5 + y; y = bp(y, 420, 5200, 1)
    d = int(.118 * SR); o = np.pad(y, (0, 3 * d)); o[d:d + len(y)] += .20 * bp(y, 500, 2400, 1); o[2 * d + 700:2 * d + 700 + len(y)] += .08 * bp(y, 500, 1700, 1); return o
def open3():
    """THE CHIME WITHOUT ITS LAST NOTE. E, G sharp, B, D sharp ... and the E that must come does not. The desk bell, which
    is that E, shivers instead. It rings at last in s14: the film's one clear ding finishes this tune."""
    m = Mix(); s = SH / 4; line = np.zeros(N96 + 3 * SR)
    for k, (r, a) in enumerate(((1 / 2, .95), (2 ** (-8 / 12), .9), (2 ** (-5 / 12), .92), (2 ** (-1 / 12), 1.))):
        x = note(E6 * r, tau=.21 if k < 3 else .34) * a; i = fr(k * s); line[i:i + len(x)] += x
    hiss = bp(rng.standard_normal(fr(SH)), 900, 4200) * .012; line[:len(hiss)] += fade(hiss, .002, .003); y = tannoy(line[:N96]); g = np.ones(len(y)); i = fr(SH)
    g[i:] = np.exp(-np.arange(len(y) - i) / SR / .035); m.add("station chime, four notes of five", at_level(y * g, -20.5), 0, .25, .12)
    m.add("bell trembles where the last note should be", at_level(shiver(SE - SH - 4), -29), SH + 4, -.45, .3)
    b = inhale(SH - SW, .3); m.add("breath in, under the tune", at_level(cloth(b, curve([(0, 2200), (SH - SW, 7500)], len(b))), -32), SW, 0, .06)
    y = exhale(21); m.add("exhale", at_level(cloth(y, curve([(0, 11000), (21, 5000)], len(y))), -24), SE - 2, 0, .08); m.add("wool settles", at_level(wool(9, 4), -31), SE + 1, .08, .12)
    return m, [(0, 0), (SH - .5, 0), (SH, -12), (SE, -12), (SE + 10, 0), (60, 0)]
def open4():
    """IT READS ITS OWN TAG. A whisper from inside the cloth says the line you are reading: hirakanaide. The folds open as
    it swells, so the voice comes from behind wool to right beside you, and then they close."""
    m = Mix(); v = raw(f"say_{A.voice}.mp3"); e = level_env(v, 15); on = np.where(e > e.max() * .10)[0]; v = fade(v[on[0]:on[-1] + 4800], .004, .08)
    L = min(len(v) / FR, SE - 3.); v = rate(v, max(1., len(v) / fr(L))) if len(v) / FR <= L * 1.06 else v; v = bp(v, 160, 12000); e = level_env(v, 60); v = v * (np.maximum(e / e.max(), .08)) ** -.18
    n = len(v); c = cloth(v, curve([(0, 2600), (SW, 3200), (SH - 8, 11000), (SH + 8, 11000), (max(n / FR, SH + 9), 4500)], n))
    m.add("whisper: hirakanaide", at_level(c, -19.5), 0, 0, .05); m.add("wool swells", at_level(wool(SH - SW, 1), -34), SW, .08, .12)
    m.add("bell shivers", at_level(shiver(9), -31), SH + 3, -.45, .3); y = exhale(20); m.add("exhale", at_level(cloth(y, curve([(0, 11000), (20, 5000)], len(y))), -24.5), SE - 2, 0, .08)
    m.add("tag stirs", at_level(tag_rustle(), -33), SE + 5, .25, .1)
    return m, [(0, 0), (SH, -4), (SE - 3, -12), (SE, -12), (SE + 10, 0), (60, 0)]
def ticks():
    x = bp(raw("string_a.mp3"), 700, 12000); e = level_env(x, 5); pk, _ = sg.find_peaks(e, distance=int(.045 * SR), height=e.max() * .2); g = [fade(x[max(0, p - 260):p + 1500], .001, .012) for p in pk]
    return [k / np.abs(k).max() for k in g if len(k) > 1500]
def strain(n_frames, a=.10):
    """a dry strap or string under growing load, cut from one real take that tightens by itself: ticks, closer ticks, the first
    note of a squeal. Kept at its own speed and level curve, because every heavier treatment made it an animal"""
    x = bp(raw("leather_a.mp3", a, a + n_frames / 24), 380, 13000); return fade(x, .0015, .0025) / np.abs(x).max()
def open5():
    """THE STRING. Something swells against its string: ticks, closer ticks, the start of a squeal ... and it stops one breath before it snaps."""
    m = Mix(); G = ticks(); y = strain(SH) * curve([(0, .85), (SH * .7, .85), (SH, 1.1)], len(strain(SH)))
    m.add("the string tightens; dead stop", at_level(np.tanh(1.5 * y / np.abs(y).max()), -20), 0, .12, .12); b = inhale(SH - SW, .3); m.add("breath in behind it", at_level(cloth(b, curve([(0, 2200), (SH - SW, 7500)], len(b))), -31), SW, 0, .06)
    q = rate(G[3], 1.28); m.add("one last fibre", at_level(fade(q[:1500], .0008, .01), -29, .05), SH + (SE - SH) * .5, .12, .12)
    y = exhale(20); m.add("exhale", at_level(cloth(y, curve([(0, 11000), (20, 5000)], len(y))), -24), SE - 2, 0, .08); m.add("wool settles", at_level(wool(9, 4), -33), SE + 1, .08, .12)
    m.add("it takes the strain again, cut by the edit", at_level(strain(9, .0), -28), 54, .12, .12)
    return m, [(0, 0), (SH - .5, 0), (SH, -13), (SE - 3, -13), (SE + 10, 0), (60, 0)]

NAMES = {1: "breath", 2: "bell_folded", 3: "missing_note", 4: "reads_its_tag", 5: "string"}
if __name__ == "__main__":
    out = Path(A.out); cues = {"fps": 24, "events": {"swell": SW, "shiver": SH, "settle": SE}, "openings": {}}
    for k in map(int, A.only.split(",")):
        m, duck = globals()[f"open{k}"](); fx = m.fx(); full = fx[:N60] + bed(duck)
        # every opening is set to the same loudness, so the choice is about the idea: loudest 400 ms = -20 LUFS, peaks under -6 dBFS
        g = 10 ** ((-20 - loud(full)) / 20); pk = np.abs(full * g).max(); g *= min(1, 10 ** (-6 / 20) / pk); full, fx = full * g, fx * g
        t = int(.012 * SR); full[-t:] *= np.linspace(1, 0, t)[:, None]; fx[-SR // 4:] *= np.linspace(1, 0, SR // 4)[:, None]
        snd.write(out / f"open{k}_{NAMES[k]}.wav", full); snd.write(out / f"open{k}_{NAMES[k]}_fx.wav", fx)
        cues["openings"][f"open{k}_{NAMES[k]}"] = {"idea": " ".join(globals()[f"open{k}"].__doc__.split()), "layers": [{"frame": f, "what": n} for n, f in sorted(m.log, key=lambda q: q[1])]}
        print(f"open{k}_{NAMES[k]:14s} gain {20*np.log10(g):+5.1f} dB  loudest 400 ms {loud(full):6.1f} LUFS  peak {snd.db(np.abs(full).max()):6.1f} dBFS")
    if 3 in map(int, A.only.split(",")):
        w = Mix(); d = raw("ding_a.mp3"); q = int(np.argmax(np.abs(d) > .25 * np.abs(d).max())); d = bp(np.r_[np.zeros(48), d[max(0, q - 12):]], 500)[:int(3.4 * SR)]; k = fr(8); d[:k] = d[:k] * .35 + DING[:k] * np.abs(d).max() * .65
        w.add("ding", fade(d, .0005, .8), 0, -.2, .15); a = w.b[:fr(80)]; snd.write(out / "answer_for_s14_ding.wav", a * 10 ** ((-20 - loud(a)) / 20))
    if len(cues["openings"]) == 5: (out / "cues.json").write_text(json.dumps(cues, indent=1, ensure_ascii=False))
