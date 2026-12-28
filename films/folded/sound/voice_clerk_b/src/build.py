"""Cuts the clerk's word and breaths from raw/, writes pick_*.wav, alt_*.wav, stem_clerk_b.wav, timing.json, look.png.
cd sound/voice_clerk_b && src/m src/build.py        Move a cue: change its frame in CUES and run again."""
import json, wave, numpy as np
from pathlib import Path
from scipy.signal import butter, sosfiltfilt
import sys; sys.path.insert(0, str(Path(__file__).parent)); from ears import load, feats, db, SR
from PIL import Image, ImageDraw
R = Path(__file__).resolve().parent.parent; FPS = 24; F = SR//FPS; rng = np.random.default_rng(79)
flt = lambda x, f, k, o=2: sosfiltfilt(butter(o, f, k, fs=SR, output="sos"), x)
def smooth(n): return .5-.5*np.cos(np.linspace(0, np.pi, max(1, n)))
def fade(x, a, b):
    x = x.copy(); a, b = int(a*SR), int(b*SR)
    if a: x[:a] *= smooth(a)
    if b: x[-b:] *= smooth(b)[::-1]
    return x
_c = {}
def cut(f, s, e, a=.012, b=.05, lvl=None):
    """piece of raw/f.mp3 from s to e seconds; lvl = loudest 40 ms in dBFS"""
    if f not in _c: _c[f] = flt(load(R/"raw"/f"{f}.mp3"), 75, "highpass")
    x = fade(_c[f][int(s*SR):int(e*SR)], a, b)
    return x if lvl is None else level(x, lvl)
def level(x, lvl): return x*10**((lvl-db(feats(x)[0].max()))/20)
def tremor(x, depth, hz=6.3, rise=.35):
    """fear in the airflow: uneven 5-8 Hz flutter; less air is also duller air"""
    n = len(x); t = np.arange(n)/SR
    rate = hz+np.interp(t, np.arange(0, t[-1]+.2, .1), rng.normal(0, 1.0, len(np.arange(0, t[-1]+.2, .1))))
    dep = np.interp(t, np.arange(0, t[-1]+.3, .15), rng.uniform(.65, 1, len(np.arange(0, t[-1]+.3, .15))))*depth
    dep *= np.clip(t/rise, 0, 1)
    g = 1-dep*(.5+.5*np.sin(2*np.pi*np.cumsum(rate)/SR-1.2))**1.4
    return x*g + flt(x, 1300, "lowpass")*(1-g)*.28
def bell(x, up, down):
    """a breath swells and dies; it does not switch on and off. up/down = share of its length"""
    n = len(x); w = np.ones(n); a, b = int(n*up), int(n*down); w[:a] = smooth(a); w[-b:] *= smooth(b)[::-1]
    return x*w
def join(parts, total=None):
    """[(start seconds, audio)]"""
    n = max(int(s*SR)+len(x) for s, x in parts); out = np.zeros(max(n, int((total or 0)*SR)))
    for s, x in parts: i = int(s*SR); out[i:i+len(x)] += x
    return out
def cloth(x): return flt(flt(x, 1300, "lowpass", 2), 330, "highpass", 1)+flt(x, 3600, "lowpass", 2)*.08
def small(x, k):
    """k 0..1: the same breath with less and less body behind it"""
    return flt(x, 75+k*380, "highpass", 1)

P, ev = {}, {}          # name -> audio, mouth events in seconds inside the file
P["e"] = cut("e_long", 2.035, 2.995, .008, .12, -17)
P["breath_curious"] = cut("br_nose", 2.66, 3.46, .05, .16, -31)
P["breath_tired"] = cut("br_nose", 3.83, 5.15, .03, .45, -33)
P["breath_held"] = join([(0, cut("br_shake", .06, .74, .03, .10, -32)), (66/FPS, cut("br_choke", 2.29, 2.90, .11, .20, -36))])
P["breath_sharp"] = cut("br_choke", .035, .66, .006, .12, -22)
P["breath_shaking"] = tremor(cut("br_shake", 1.00, 2.40, .05, .30, -25), .92)
P["breath_shaking_low"] = join([(0, tremor(cut("br_shake", 2.58, 3.27, .04, .07, -31), .5, 7.2, .15)), (.86, tremor(cut("br_shake", 3.80, 4.84, .05, .25, -34), .8))])
P["breath_hurry"] = join([(0, cut("br_hurry", 3.115, 5.015, .015, .02, -23)), (46/FPS, cut("e_breath", .06, .47, .006, .012, -20))])   # in-out-in-out-in-out, then one breath in that is stopped
P["breath_choke"] = join([(0, cut("br_shake2", 3.80, 4.22, .03, .05, -33)), (32/FPS, cut("br_choke", 2.29, 2.90, .08, .20, -31))])
q = lambda s, e, l: level(bell(cut("br_hurry", s, e, .01, .02), .25, .5), l)
sob = join([(0, q(3.13, 3.37, -32)), (.21, q(3.78, 3.99, -29)), (.41, q(5.03, 5.27, -26))])      # three real short breaths in, no air let out between
out_ = tremor(cut("br_cry3", 3.95, 5.12, .04, .30, -27), .55, 5.6, .25)
P["breath_crying"] = join([(0, sob), (28/FPS, out_)])
P["breath_packet"] = level(cloth(cut("br_shake", .06, .74, .04, .10)), -36)
P["breath_last"] = level(cloth(cut("br_choke", .035, .40, .008, 0)), -31); P["breath_last"][-48:] *= smooth(48)[::-1]

# s13: one breath per fold, each shorter, thinner, quieter; the last is shut off mid-air by the last fold
FOLDS = [798, 819, 837, 852, 864, 873, 880]      # frames at which each panel lands (set from the picked s13)
SRC = [("br_shake2", .03, .72), ("br_shake2", .80, 1.38), ("br_shake2", 1.60, 2.33), ("br_shake2", 2.40, 2.90), ("br_shake2", 3.17, 3.78), ("br_shake2", 3.84, 4.20)]
def folding(folds, src=SRC):
    parts, info = [], []
    for i, (f, s, e) in enumerate(src):
        gap = (folds[i+1]-folds[i])/FPS; last = i == len(src)-1; room = gap-(.05 if not last else 0)-.03
        x = cut(f, s, e, .02, 0); k = i/(len(src)-1)
        n = int(min(len(x), room*SR)); x = level(small(x[:n], k), -26-5*k)
        x = bell(x, .3, .55) if not last else bell(x, .35, .004/(n/SR))
        t = (folds[i]-folds[0])/FPS+.03; parts.append((t, x)); info.append({"fold_frame": folds[i], "at": round(t, 3), "len": round(n/SR, 3), "dir": "in" if i % 2 else "out"})
    return join(parts), info
P["breath_cut"], cutinfo = folding(FOLDS)

# after the crease her face is two halves a hair out of line, so the breath out is two breaths: left one take, right another
# take of the same voice, 45 ms late, each trembling on its own. (A plain delayed copy rang like a pipe in mono; this doesn't.)
other = tremor(cut("br_shake", 3.80, 4.84, .05, .25, -27), .55, 6.4, .25); mid = P["breath_crying"].copy(); mid[int(1.0*SR):] = 0
n_ = int((28/FPS+.045)*SR)+len(other); L_ = join([(0, mid), (28/FPS, out_)], n_/SR); R_ = join([(0, mid), (28/FPS+.045, other)], n_/SR); n_ = min(len(L_), len(R_))
S = {"breath_crying_split": np.stack([L_[:n_], R_[:n_]], 1)}
A = {"e_small": cut("e_slow", 3.475, 4.60, .006, .55, -21), "e_airy": cut("e_slow", .985, 2.15, .006, .55, -22), "e_after_breath": cut("e_breath", .04, 1.72, .02, .12, -19),
     "breath_sharp_voiced": cut("br_sharp", 2.93, 3.42, .01, .08, -20), "breath_nose_long": cut("x_nose", .0, 1.27, .03, .06, -30)}

# (file, frame of its first sample, shot, what the picture does)
CUES = [
 ("breath_curious", 64, "s02", "leans in: breath in through the nose, stops as her eyes come up to us"),
 ("breath_tired", 119, "s03", "string slips off: the held air goes out through the nose, tired"),
 ("breath_held", 155, "s03-s04", "first flap lifts: small breath in, held through both unfolds; a little air escapes at frame 221 when half a face is there"),
 ("breath_sharp", 279, "s05-s06", "starts 3 frames before the cut, loudest on her face as the hair lifts; then no air at all"),
 ("e", 309, "s06", "the only word; voice from frame 313, air out by 331"),
 ("breath_shaking_low", 396, "s07", "under him, after 'tatande kure'; stops before 'mitsukaru'. Move it to fit his timing"),
 ("breath_shaking", 463, "s08", "cicadas stop at 444, 19 frames of nothing, then this alone; the line crosses the sky over it"),
 ("breath_hurry", 600, "s10", "hands folding him back, wrong: six short breaths; at frame 646 his hand closes on her wrist and a breath in is stopped dead at 656"),
 ("breath_choke", 684, "s11", "the crease draws itself: shallow breath in, held; frame 716, hand already flat: a little air falls out"),
 ("breath_crying_split", 737, "s12", "breath in, in three hitches; the crease reaches the eye at 761; the breath out is two breaths, one per half of her face, the right one 45 ms late"),
 ("breath_cut", 798, "s13", "one breath per fold, each shorter and thinner; the last is shut off at frame 880"),
 ("breath_packet", 905, "s14", "inside the navy packet, through cloth: a small breath in just before the eye opens"),
 ("breath_last", 1018, "s15", "our hand pinches the corner: breath in, cut dead by the black at 1026"),
]
MOUTH = {
 "breath_curious": [(0, "closed, nostrils open a little"), (.27, "chest up"), (.80, "still: she holds it")],
 "breath_tired": [(0, "closed, shoulders sink"), (.27, "most air"), (1.0, "empty")],
 "breath_held": [(0, "lips part"), (.24, "chest up"), (.60, "still, no breath"), (2.75, "lips barely open, a little air out"), (3.30, "still")],
 "breath_sharp": [(0, "mouth opens"), (.20, "widest, hair lifts"), (.45, "stays open, no air moves")],
 "e": [(.05, "open: a dry tick in the throat"), (.18, "small 'e' shape, corners back"), (.23, "voice starts, low and flat, 145 Hz"), (.36, "voice begins to climb"), (.47, "widest, loudest"), (.57, "voice gone at 258 Hz, only air"), (.92, "half open, stays so")],
 "breath_shaking_low": [(0, "lips part, in"), (.62, "stop"), (.92, "out, chin trembles"), (1.7, "empty")],
 "breath_shaking": [(0, "lips part, out"), (.30, "trembling, about six times a second"), (1.25, "empty, still")],
 "breath_hurry": [(0, "in"), (.42, "out"), (.66, "in"), (1.07, "out"), (1.30, "in"), (1.72, "out"), (1.917, "hand closes: sharp in"), (2.32, "stopped, frozen")],
 "breath_choke": [(0, "lips part, shallow in"), (.40, "still"), (1.37, "a little air falls out"), (1.90, "still")],
 "breath_crying_split": [(0, "in, first hitch"), (.21, "second hitch"), (.41, "third hitch"), (.65, "held; crease reaches the eye at 1.0"), (1.21, "out, lips tremble, two halves"), (2.2, "empty")],
 "breath_packet": [(0, "not seen: cloth lifts a hair"), (.25, "fullest"), (.65, "still, the eye opens")],
 "breath_last": [(0, "not seen"), (.333, "cut by black")]}
def save(p, x):
    y = np.clip(x, -.999, .999); y = (y*(2**23-1)).astype("<i4"); y = y.reshape(len(y), -1); b = y.reshape(-1).view(np.uint8).reshape(-1, 4)[:, :3].tobytes()
    with wave.open(str(p), "wb") as w: w.setnchannels(y.shape[1]); w.setsampwidth(3); w.setframerate(SR); w.writeframes(b)
def info(x):
    m = x if x.ndim == 1 else x.mean(1); r, f0, vo, c = feats(m); on = np.where(db(r) > db(r.max())-22)[0]
    v = (vo > .6) & (db(r) > db(r.max())-20); d = {"len": round(len(x)/SR, 3), "peak_dbfs": round(float(db(np.abs(x).max())), 1), "loudest_40ms_dbfs": round(float(db(r.max())), 1),
     "loudest_at": round((int(r.argmax())+2)/100, 2), "voiced_share": round(float(v.sum()/max(1, len(on))), 2)}
    if v.sum() > 8 and d["voiced_share"] > .3:
        i = np.where(v)[0]; i = i[f0[i] < 360]; d["voice_from"], d["pitch_hz"] = round((i[0]+2)/100, 2), [int(np.median(f0[i[:5]])), int(np.median(f0[i[-3:]]))]
    return d
def make(cues=CUES, stem="stem_clerk_b.wav"):
    T = np.zeros((1062*F, 2)); rows = []
    for n, fr, sh, why in cues:
        x = S.get(n, P.get(n)); y = x if x.ndim == 2 else np.repeat(x[:, None], 2, 1); i = fr*F; end = 1026*F if n == "breath_last" else len(T); k = min(len(y), end-i)
        if n == "breath_last": y = y[:k].copy(); y[-48:] *= smooth(48)[::-1][:, None]
        T[i:i+k] += y[:k]; rows.append({"file": f"pick_{n}.wav", "frame": fr, "end_frame": round(fr+k/F, 1), "shot": sh, "gain_db": 0, "picture": why, **info(x), "mouth": [{"at": a, "frame": round(fr+a*FPS), "what": w} for a, w in MOUTH.get(n, [])] or [{"at": c["at"], "frame": round(fr+c["at"]*FPS), "what": c["dir"]+(", shut off" if c is cutinfo[-1] else "")} for c in cutinfo]})
    save(R/stem, T); return T, rows
if __name__ == "__main__":
    for d, pre in ((P, "pick"), (S, "pick"), (A, "alt")):
        for n, x in d.items(): save(R/f"{pre}_{n}.wav", x)
    T, rows = make()
    json.dump({"fps": FPS, "voice": "Mint, Calm & Low (hHE6ewiIvfn9j19uaImg), eleven_v4", "note": "gain_db 0 = levels as balanced here; every file is 48 kHz 24-bit, already trimmed and faded", "cues": rows, "s13_folds": cutinfo, "alts": {f"alt_{n}.wav": info(x) for n, x in A.items()}}, open(R/"timing.json", "w"), indent=1, ensure_ascii=False)
    for r in rows: print(f"{r['shot']:8} {r['file']:32} f{r['frame']}-{r['end_frame']}  peak {r['peak_dbfs']}  loud {r['loudest_40ms_dbfs']} at {r['loudest_at']}  voiced {r['voiced_share']} {r.get('pitch_hz','')}")
    print(cutinfo)
    W, H = 2124, 420; im = Image.new("RGB", (W, H), "white"); d = ImageDraw.Draw(im); cut_ = [0,60,114,174,246,282,336,444,534,600,666,732,792,888,954,1026,1062]
    for i, a in enumerate(cut_[:-1]):
        d.rectangle([a*2, 0, cut_[i+1]*2, H], fill=(255, 246, 226) if i % 2 else (232, 244, 246)); d.text((a*2+4, 4), f"s{i+1:02d}  {a}", fill="black")
    for side, y0 in ((0, 130), (1, 300)):
        for X in range(W):
            v = np.abs(T[X*F//2:(X+1)*F//2, side]).max(); h = np.clip((db(v)+50)/50, 0, 1)*78; d.line([X, y0-h, X, y0+h], fill=(24, 60, 90))
    for k, r in enumerate(rows): d.text((r["frame"]*2, 385+14*(k % 2)), f"{r['frame']} {r['file'][5:-4]}", fill=(190, 30, 20)); d.line([r["frame"]*2, 40, r["frame"]*2, 384], fill=(190, 30, 20))
    im.save(R/"look.png")
