#!/usr/bin/env python3
"""voice_man_b: cuts, levels and places the rival readings of the flat man, and doubles them with paper.

  uv run --with numpy --with scipy python sound/voice_man_b/build.py      (from films/folded)

Same file names, level and timing.json layout as sound/voice_man, so the two castings can be swapped by path."""
import json, subprocess, wave
from pathlib import Path
import numpy as np
from scipy.ndimage import minimum_filter1d, uniform_filter1d
from scipy.signal import butter, sosfiltfilt

HERE = Path(__file__).resolve().parent
SR, FPS, N, S07 = 48000, 24, 108, 336
LEVEL, PEAK = -20.0, -3.0        # active RMS of every line and hard ceiling, both as in sound/voice_man
TRIM = dict(tanomu=0.0, tatande=0.0, mitsukaru=-1.0)
PAPER, TICK = -9.0, -14.0        # paper layer against the voice, dB; hard ceiling of that layer, dBFS
TEXT = dict(tanomu=("たのむ……", "tanomu", "Please..."), tatande=("たたんで…… くれ。", "tatande... kure", "fold me back."),
            mitsukaru=("みつかる。", "mitsukaru", "It'll find me."))
db = lambda v: 20*np.log10(np.maximum(v, 1e-9))

X_TANOMU = ("r4_xfun", 19.985, 20.84, [(19.995, "a", .55, "ta"), (20.15, "n", .15, "n"), (20.205, "o", .45, "o"), (20.31, "closed", 0, "m"),
            (20.40, "u", .25, "u"), (20.60, "part", .12, "(air)"), (20.80, "rest", 0, "")], [])
X_MITSUKARU = ("r4_xfun", 24.235, 25.00, [(24.24, "closed", 0, "m"), (24.30, "i", .3, "mi"), (24.40, "ts", .1, "ts"), (24.52, "part", .1, "k"),
               (24.565, "a", .6, "ka"), (24.695, "n", .15, "r"), (24.72, "u", .25, "ru"), (24.84, "part", .1, "(air)"), (24.97, "rest", 0, "")], [(24.435, 24.52)])
PICKS = {
 "a": dict(voice="Xfun - Japanese", voice_id="Px3rBCCsqpaLMzmoyPnU", file="pick", paper="paper/pick",
   why="older: the only native Japanese voice the library calls old; half-voiced, about 128 Hz, asks kindly and stops for a third of a second before 'kure'",
   lines=dict(
     tanomu=(6, *X_TANOMU),
     tatande=(34, "r4_xfun", 21.735, 23.20, [(21.745, "a", .5, "ta"), (21.87, "n", .1, "t"), (21.94, "a", .6, "ta"), (22.045, "n", .15, "n"),
        (22.23, "e", .45, "de"), (22.45, "part", .12, "(stuck)"), (22.81, "u", .2, "ku"), (22.925, "e", .5, "re"), (23.05, "part", .15, "(air)"), (23.17, "rest", 0, "")], []),
     mitsukaru=(78, *X_MITSUKARU))),
 "b": dict(voice="Masamune - Inviting, Clear and Natural", voice_id="sPA6Qjdm9ivArgc1q02m", file="alt/b_masamune", paper="alt/b_masamune_paper",
   pops=[(21.59, 21.64), (22.985, 23.02)], mutes=[(23.56, 23.865)], dips=[(21.605, 21.634)],
   why="about 20 Hz lower and steadier, the library's warm middle-aged voice; same stop before 'kure'; a last long breath out after 'mitsukaru'",
   lines=dict(
     tanomu=(6, "r4_masamune", 21.60, 22.42, [(21.612, "a", .55, "ta"), (21.745, "n", .15, "n"), (21.80, "o", .45, "o"), (21.90, "closed", 0, "m"),
        (21.995, "u", .25, "u"), (22.16, "part", .12, "(air)"), (22.38, "rest", 0, "")], []),
     tatande=(34, "r4_masamune", 22.82, 24.35, [(22.83, "a", .5, "ta"), (22.94, "n", .1, "t"), (22.998, "a", .6, "ta"), (23.13, "n", .15, "n"),
        (23.28, "e", .45, "de"), (23.48, "part", .12, "(stuck)"), (23.885, "u", .2, "ku"), (24.0, "e", .5, "re"), (24.17, "part", .15, "(air)"), (24.31, "rest", 0, "")], []),
     mitsukaru=(78, "r4_masamune", 6.735, 7.76, [(6.75, "closed", 0, "m"), (6.858, "i", .3, "mi"), (6.955, "ts", .1, "ts"), (7.095, "part", .1, "k"),
        (7.125, "a", .6, "ka"), (7.255, "n", .15, "r"), (7.275, "u", .25, "ru"), (7.38, "part", .12, "(air)"), (7.70, "rest", 0, "")], [(6.965, 7.085)]))),
 "locked": dict(voice="Xfun - Japanese", voice_id="Px3rBCCsqpaLMzmoyPnU", file="alt/locked_xfun", paper="alt/locked_xfun_paper",
   why="pick a on the line starts of sound/voice_man, with an unbroken 'tatande kure' from another take: use it if s07 is already drawn to that mouth timing",
   lines=dict(
     tanomu=(6, *X_TANOMU),
     tatande=(40, "r2_xfun", 4.09, 5.05, [(4.10, "a", .5, "ta"), (4.215, "n", .1, "t"), (4.275, "a", .6, "ta"), (4.38, "n", .15, "n"), (4.49, "e", .45, "de"),
        (4.57, "part", .15, "k"), (4.62, "u", .2, "ku"), (4.70, "e", .5, "re"), (4.86, "part", .15, "(air)"), (5.0, "rest", 0, "")], []),
     mitsukaru=(78, *X_MITSUKARU))),
}

try:      # the locked version follows whatever line starts the lead casting has now
    for l in json.loads((HERE.parent/"voice_man/timing.json").read_text())["lines"]:
        v = PICKS["locked"]["lines"][l["id"]]; PICKS["locked"]["lines"][l["id"]] = (l["start_frame"], *v[1:])
except (OSError, KeyError, ValueError) as e: print("locked: using built-in starts,", e)

_c = {}
def load(name):
    if name not in _c:
        b = subprocess.run(["ffmpeg", "-v", "error", "-i", str(HERE/"raw"/f"{name}.mp3"), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
        _c[name] = np.frombuffer(b, np.float32).astype(float)
    return _c[name]
def filt(x, f, kind, n=3): return sosfiltfilt(butter(n, f, kind, fs=SR, output="sos"), x)
def smooth(x, sec): return uniform_filter1d(uniform_filter1d(x, max(1, int(sec*SR))), max(1, int(sec*SR)))
def fade(x, i=.005, o=.06):
    x = x.copy(); a, b = int(i*SR), int(o*SR); x[:a] *= np.sin(np.linspace(0, np.pi/2, a))**2; x[-b:] *= np.cos(np.linspace(0, np.pi/2, b))**2; return x
def rms_env(x, sec=.01): return np.sqrt(np.maximum(smooth(x*x, sec), 1e-14))
def active(x):                   # level while he is actually speaking: 150-8000 Hz, everything within 22 dB of the loudest 10 ms
    e = 10*np.log10(np.maximum(uniform_filter1d(filt(x, [150, 8000], "band", 2)**2, 480)[::240], 1e-12)); return 10*np.log10(np.mean(10**(e[e > e.max()-22]/10)))
def limit(x, ceil=PEAK):
    m = np.abs(x) if x.ndim == 1 else np.abs(x).max(1); w = int(.004*SR); g = uniform_filter1d(minimum_filter1d(np.minimum(1, 10**(ceil/20)/(m+1e-9)), 2*w+1), w)
    return x*(g if x.ndim == 1 else g[:, None])
def lift(x):                     # bring breath and phrase ends up towards the vowels (at most 7 dB) so they survive a phone speaker
    e = db(rms_env(x, .012)); ref = np.percentile(e[e > e.max()-22], 80); return x*10**(smooth(np.clip((ref-e)*.35, 0, 7)*(e > ref-38), .008)/20)
def tidy(x, t0, pops=(), mutes=(), dips=()):    # pops: air thump of a plosive on the microphone, low end taken out for that moment; mutes: stray tongue clicks
    for spans, y in ((pops, filt(x, 220, "high")), (mutes, 0*x), (dips, .55*x)):
        g = np.zeros(len(x))
        for a, b in spans: g[max(0, int((a-t0)*SR)):int((b-t0)*SR)] = 1
        g = uniform_filter1d(g, 480); x = x*(1-g)+y*g
    return x
def dess(x, t0, spans):
    hi = filt(x, 3500, "high", 4); g = np.zeros(len(x)); ref = active(x)
    for a, b in spans:
        a, b = int((a-t0)*SR), int((b-t0)*SR); over = db(np.sqrt(np.mean(hi[a:b]**2)))-(ref-2)
        if over > 0: g[a-600:b+600] = 1-10**(-over/20)
    return x-hi*uniform_filter1d(g, 600)
def save(p, x):
    p.parent.mkdir(parents=True, exist_ok=True); i = np.clip(np.round(x*8388607), -8388608, 8388607).astype("<i4")
    with wave.open(str(p), "wb") as w:
        w.setnchannels(1 if x.ndim == 1 else x.shape[1]); w.setsampwidth(3); w.setframerate(SR); w.writeframes(i.reshape(-1, 1).view(np.uint8).reshape(-1, 4)[:, :3].tobytes())

# ---- paper ------------------------------------------------------------------------------------------------------------------------
def vocode(voice, carrier, n=1024, h=256, bands=26):
    """paper says the words: the carrier's own colour is flattened, then shaped by the voice's moving spectrum"""
    w = np.hanning(n); fr = np.fft.rfftfreq(n, 1/SR); ed = np.geomspace(250, 11000, bands+2); B = np.array([np.interp(fr, ed[i:i+3], [0, 1, 0]) for i in range(bands)])
    pad = lambda x: np.concatenate([np.zeros(n), x, np.zeros(2*n)]); v, c = pad(voice), pad(carrier); out = np.zeros(len(v)); k = (len(v)-n)//h
    F = lambda x: np.array([np.fft.rfft(x[i*h:i*h+n]*w) for i in range(k)]); V, C = F(v), F(c)
    ev = np.sqrt(np.abs(V)**2@B.T+1e-12); ec = np.sqrt((np.abs(C)**2@B.T).mean(0)+1e-12)      # long-term carrier colour only: its crackle stays
    G = (ev/ec)@(B/(B.sum(0)+1e-3))
    for i, f in enumerate(C*G): out[i*h:i*h+n] += np.fft.irfft(f)*w
    return out[n:n+len(voice)]/1.5
def grains():
    """single dry ticks cut out of the brittle-letter recording, quietest to loudest"""
    x = filt(load("paper_crackle"), 500, "high"); e = db(rms_env(x, .003)); g = []; last = -SR
    for i in np.argsort(-e)[:SR*4:40]:
        if all(abs(i-j) > .09*SR for j in g) and .05*SR < i < len(x)-.2*SR and len(g) < 16: g.append(int(i))
    out = []
    for i in g:
        s = fade(x[i-int(.012*SR):i+int(.085*SR)], .006, .06); out.append(s/np.abs(s).max())
    return out
def paper(voice, mouth, seed):
    rng = np.random.default_rng(seed); r = filt(load("paper_rustle"), 250, "high")[int(.6*SR):int(7*SR)]; n = len(voice); lay = np.zeros((n, 2))
    for ch, off in ((0, .1), (1, 1.7)): lay[:, ch] = vocode(voice, r[int(off*SR):int(off*SR)+n] if len(r) >= int(off*SR)+n else np.resize(np.roll(r, -int(off*SR)), n))
    gate = np.ones(n)
    for m, nx in zip(mouth, mouth[1:]):                          # lips shut: the paper is pressed flat and goes quiet
        if m["shape"] == "closed": gate[int(m["t"]*SR):int(nx["t"]*SR)] = .4
    lay *= uniform_filter1d(gate, int(.02*SR))[:, None]
    for _ in range(3): lay = limit(lay*10**((active(voice)+PAPER-active(lay.mean(1)))/20), TICK)     # crackle rides under the whisper, never spikes over it
    G = grains(); prev = 0; gi = 0
    for m in mouth:                                              # the mouth is a crease: it ticks a hair before each opening
        d = m["open"]-prev; prev = m["open"]
        if d > .08 or m["shape"] == "closed":
            s = G[gi % len(G)]*10**((-21+12*max(d, 0)+rng.uniform(-1.5, 1.5))/20); gi += 1; i = int((m["t"]-.018)*SR); p = rng.uniform(-.3, .3); s = s[:n-i]
            lay[i:i+len(s), 0] += s*(1-p)/1.2; lay[i:i+len(s), 1] += s*(1+p)/1.2
        if m["shape"] == "rest" and m["t"] > .5:                  # and settles when he stops
            for j in range(3):
                s = G[(gi*3+j) % len(G)]*10**((-25-4*j)/20); i = int((m["t"]+.04+[0, .07, .21][j]*rng.uniform(.85, 1.2))*SR); s = s[:max(0, n-i)]
                lay[i:i+len(s)] += s[:, None]*[1, .8] if j % 2 else s[:, None]*[.8, 1]
    return lay

# ---- lines ------------------------------------------------------------------------------------------------------------------------
def build(key, P):
    n = N*SR//FPS; out = np.zeros(n); lines = []; mouth = []; spans = {}
    for ln, (f, take, a, b, mora, ts) in P["lines"].items():
        src = filt(load(take), 75, "high"); x = dess(lift(tidy(fade(src[int(a*SR):int(b*SR)]), a, *(P.get(q, []) for q in ("pops", "mutes", "dips")))), a, ts); x = limit(x*10**((LEVEL+TRIM[ln]-active(x))/20), PEAK-.2)
        i = round(f*SR/FPS); assert i+len(x) <= n; out[i:i+len(x)] += x; t = f/FPS; end = t+len(x)/SR; spans[ln] = (i, i+len(x)); k = TEXT[ln]
        text = ("たたんでくれ。", "tatande kure") if (key == "locked" and ln == "tatande") else k[:2]
        lines.append(dict(id=ln, text=text[0], romaji=text[1], english=k[2], start=round(t, 3), end=round(end, 3), start_frame=f, end_frame=int(np.ceil(end*FPS)),
            film_start_frame=S07+f, film_end_frame=S07+int(np.ceil(end*FPS)), level_dbfs_rms=round(float(active(x)), 1), peak_dbfs=round(float(db(np.abs(x).max())), 1)))
        for s, shape, op, snd in mora:
            u = t+s-a; mouth.append(dict(t=round(u, 3), frame=int(u*FPS+.5), film_frame=S07+int(u*FPS+.5), shape=shape, open=op, sound=snd))
    per = []
    for q in range(N):
        now = [m for m in mouth if m["t"] <= (q+.5)/FPS]; per.append(now[-1]["shape"] if now else "rest")
    twos = []
    for q in range(0, N, 2):     # on twos: a lip closure or a vowel must not fall between two drawings
        c = [m for m in mouth if q/FPS-.01 <= m["t"] < (q+2)/FPS-.01]; v = [m for m in c if m["shape"] in "aoeui"]
        s = "closed" if any(m["shape"] == "closed" for m in c) else max(v, key=lambda m: m["open"])["shape"] if v else per[q+1]; twos += [s, s]
    lay = paper(out, mouth, 7); lay[-1920:] *= np.linspace(1, 0, 1920)[:, None]; both = out[:, None]*.94+lay
    ends = [spans[l][0] for l in ("tatande", "mitsukaru")]+[n]
    def put(stem, x):
        save(HERE/f"{stem}_s07.wav", x)
        for (ln, (i, j)), nxt in zip(spans.items(), ends): save(HERE/f"{stem}_{ln}.wav", x[i:j] if x.ndim == 1 else fade_st(x[i:min(nxt-int(.03*SR), j+int(.3*SR), n)]))
    put(P["file"], limit(out)); put(P["paper"], limit(both))
    if key == "a": save(HERE/"paper/only_s07.wav", limit(lay))
    tat, mit = lines[1], lines[2]
    return dict(file=f"sound/voice_man_b/{P['file']}_s07.wav", paper_file=f"sound/voice_man_b/{P['paper']}_s07.wav", voice=P["voice"], voice_id=P["voice_id"],
        take=[f"raw/{v[1]}.mp3" for v in P["lines"].values()], why=P["why"], lines=lines, eye_roll=dict(from_frame=tat["end_frame"], to_frame=mit["start_frame"]-1),
        mouth=mouth, mouth_per_frame=per, mouth_on_twos=twos)
def fade_st(x): return np.stack([fade(x[:, 0], .001, .05), fade(x[:, 1], .001, .05)], 1)

if __name__ == "__main__":
    P = {k: build(k, v) for k, v in PICKS.items()}; a = P["a"]
    note = ("Same layout as sound/voice_man/timing.json. Times are seconds from the first frame of s07 (film frame 336); frames count from 0. Every *_s07.wav is exactly 108 frames: "
            "start it on film frame 336. The single lines start on their start time. 'paper_file' is the same performance doubled with paper (stereo, paper 9 dB under the voice): with it, "
            "leave out other paper-mouth foley. Syllable edges were read off spectrograms by eye (about 15 ms); nobody has listened.")
    out = dict(note=note, fps=FPS, s07_film_frame=S07, s07_frames=N, default="a", lines=a["lines"], eye_roll=a["eye_roll"], mouth=a["mouth"], mouth_per_frame=a["mouth_per_frame"], mouth_on_twos=a["mouth_on_twos"], picks=P)
    (HERE/"timing.json").write_text(json.dumps(out, ensure_ascii=False, indent=1))
    for k, p in P.items(): print(k, p["eye_roll"], [(l["id"], l["start_frame"], l["end_frame"], l["level_dbfs_rms"], l["peak_dbfs"]) for l in p["lines"]])
