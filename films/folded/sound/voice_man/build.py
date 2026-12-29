"""Build the man's voice picks and timing.json from raw takes.
uv run --with numpy --with scipy --with matplotlib python build.py      (offline, repeatable)

Each pick is one performance. `pieces` = (source in, source out, place in s07) in seconds: only the dead air between phrases is
shortened, nothing is stretched or pitched. `mora` = (source time, mouth shape, how open 0-1, sound), read off spectrograms by eye.
Mouth shapes: closed (lips meet: m), n (tongue up, lips barely apart), a, o, u, e, i, ts (teeth together, spread), part (breath through
slightly parted dry lips), rest (shut, still)."""
import json, wave
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfiltfilt
from scipy.ndimage import minimum_filter1d, uniform_filter1d
from analyze import load, env_db, pitch, SR
FPS, S07, N = 24, 336, 108
HERE = Path(__file__).resolve().parent
KANA = {"tanomu": "たのむ", "tatande": "たたんでくれ", "mitsukaru": "みつかる"}
KANA_FULL = {"tanomu": "たのむ……", "tatande": "たたんでくれ。", "mitsukaru": "みつかる。"}
ROMAJI = {"tanomu": "tanomu", "tatande": "tatande kure", "mitsukaru": "mitsukaru"}
ENGLISH = {"tanomu": "Please...", "tatande": "fold me back.", "mitsukaru": "It'll find me."}
f = lambda n: n / FPS

PICKS = {
 "a": dict(name="soichiro", voice="Soichiro - Calm, Mature Storyteller", id="fQq6AMeUdWmW6B9e9Plj", raw="c9_soichiro",
   why="lead: more air than tone, uneven crackling voicing (paper in the throat); small breath before he speaks, a real inhale before 'fold me back', a long breath out after it; the last line starts high and falls. One performance, except the word tanomu, which comes from his clearer take c6",
   swap=dict(tanomu=("c6_soichiro", -.26)), lines=dict(tanomu=(.425, 1.25, f(7)), tatande=(1.935, 2.95, f(41)), mitsukaru=(4.445, 5.31, f(78))),
   breaths=[(.145, .37, .425, f(7)), (1.29, 1.80, .425, f(7)), (2.96, 3.43, 1.935, f(41))], ts=[(4.70, 4.80)],
   mora=[(.15,"part",.2,"(breath)"),(.36,"n",.08,"t"),(.437,"a",.55,"ta"),(.56,"n",.15,"n"),(.605,"o",.45,"o"),(.69,"closed",0,"m"),(.75,"u",.25,"u"),(.96,"part",.12,"(air)"),(1.21,"rest",0,""),
         (1.31,"part",.3,"(breath in)"),(1.78,"n",.1,"t"),(1.945,"a",.5,"ta"),(2.035,"n",.1,"t"),(2.088,"a",.6,"ta"),(2.195,"n",.15,"n"),(2.255,"e",.45,"de"),(2.33,"part",.15,"k"),(2.365,"u",.2,"ku"),(2.445,"e",.5,"re"),(2.70,"part",.15,"(breath out)"),(3.40,"rest",0,""),
         (4.45,"closed",0,"m"),(4.55,"i",.3,"mi"),(4.65,"ts",.1,"ts"),(4.80,"part",.1,"k"),(4.85,"a",.6,"ka"),(4.985,"n",.15,"r"),(5.0,"u",.25,"ru"),(5.12,"part",.1,"(air)"),(5.28,"rest",0,"")]),
 "b": dict(name="daichi", voice="Daichi - Calm Japanese Male Narrator", id="OesUySYIw2BK2DqMQvHD", raw="c3_daichi",
   why="warmer, lower and more voiced (about 100 Hz): an ordinary kind man; a sigh before 'fold me back'; a lip click opens the last line",
   lines=dict(tanomu=(.165, 1.06, f(6)), tatande=(2.487, 3.44, f(42)), mitsukaru=(5.375, 6.42, f(78))), breaths=[(1.84, 2.30, 2.487, f(42))],
   ts=[(5.655, 5.755)],
   mora=[(.18,"a",.55,"ta"),(.345,"n",.15,"n"),(.378,"o",.45,"o"),(.47,"closed",0,"m"),(.54,"u",.25,"u"),(.80,"part",.12,"(air)"),(1.03,"rest",0,""),
         (1.86,"part",.3,"(sigh)"),(2.28,"n",.1,"t"),(2.50,"a",.5,"ta"),(2.60,"n",.1,"t"),(2.645,"a",.6,"ta"),(2.74,"n",.15,"n"),(2.828,"e",.45,"de"),(2.90,"part",.15,"k"),(2.94,"u",.2,"ku"),(3.015,"e",.5,"re"),(3.22,"part",.15,"(air)"),(3.40,"rest",0,""),
         (5.385,"closed",0,"m"),(5.53,"i",.3,"mi"),(5.615,"ts",.1,"ts"),(5.755,"part",.1,"k"),(5.805,"a",.6,"ka"),(5.93,"n",.15,"r"),(5.965,"u",.25,"ru"),(6.10,"part",.1,"(air)"),(6.36,"rest",0,"")]),
 "c": dict(name="daichi_broken", voice="Daichi - Calm Japanese Male Narrator", id="OesUySYIw2BK2DqMQvHD", raw="c4_daichi",
   why="he runs out of air in the middle: 'tatande ... kure' in two halves; lowest pitch (about 92 Hz); nearly unvoiced last line",
   lines=dict(tanomu=(1.366, 2.10, f(5)), tatande=(3.578, 4.90, f(33)), mitsukaru=(6.52, 7.40, f(79))), breaths=[(2.89, 3.37, 3.578, f(33))],
   ts=[(6.73, 6.825)],
   mora=[(1.378,"a",.55,"ta"),(1.50,"n",.15,"n"),(1.53,"o",.45,"o"),(1.63,"closed",0,"m"),(1.70,"u",.25,"u"),(1.86,"part",.12,"(air)"),(2.04,"rest",0,""),
         (2.90,"part",.3,"(breath)"),(3.36,"n",.1,"t"),(3.59,"a",.5,"ta"),(3.685,"n",.1,"t"),(3.745,"a",.6,"ta"),(3.84,"n",.15,"n"),(3.945,"e",.45,"de"),(4.08,"part",.12,"(stuck)"),(4.39,"u",.2,"ku"),(4.515,"e",.5,"re"),(4.70,"part",.15,"(air)"),(4.87,"rest",0,""),
         (6.52,"closed",0,"m"),(6.57,"i",.3,"mi"),(6.68,"ts",.1,"ts"),(6.83,"part",.1,"k"),(6.88,"a",.6,"ka"),(7.02,"n",.15,"r"),(7.04,"u",.25,"ru"),(7.18,"part",.1,"(air)"),(7.36,"rest",0,"")]),
 "d": dict(name="ren", voice="Ren - Japanese narrator", id="G16dqpL3SusAzEeAkFx0", raw="c3_ren",
   why="the gentlest and most even; clearest of all in the hearing test; no inhale between the phrases, a tiny lip click instead",
   lines=dict(tanomu=(.352, 1.26, f(6)), tatande=(1.855, 3.0, f(38)), mitsukaru=(4.655, 5.80, f(77))), breaths=[],
   ts=[(4.985, 5.075)],
   mora=[(.365,"a",.55,"ta"),(.505,"n",.15,"n"),(.535,"o",.45,"o"),(.65,"closed",0,"m"),(.715,"u",.25,"u"),(.94,"part",.12,"(air)"),(1.2,"rest",0,""),
         (1.865,"n",.1,"t"),(1.942,"a",.5,"ta"),(2.045,"n",.1,"t"),(2.09,"a",.6,"ta"),(2.18,"n",.15,"n"),(2.28,"e",.45,"de"),(2.36,"part",.15,"k"),(2.387,"u",.2,"ku"),(2.46,"e",.5,"re"),(2.72,"part",.15,"(air)"),(2.95,"rest",0,""),
         (4.665,"closed",0,"m"),(4.85,"i",.3,"mi"),(4.925,"ts",.1,"ts"),(5.08,"part",.1,"k"),(5.125,"a",.6,"ka"),(5.255,"n",.15,"r"),(5.285,"u",.25,"ru"),(5.45,"part",.1,"(air)"),(5.75,"rest",0,"")]),
 "e": dict(name="xfun", voice="Xfun - Japanese", id="Px3rBCCsqpaLMzmoyPnU", raw="c3_xfun",
   why="the oldest, most composed voice; clearest words and steadiest tone (about 125 Hz); least broken",
   lines=dict(tanomu=(.182, 1.0, f(6)), tatande=(1.850, 2.86, f(41)), mitsukaru=(4.44, 5.45, f(78))), breaths=[(1.13, 1.68, .182, f(6))],
   ts=[(4.76, 4.855)],
   mora=[(.197,"a",.55,"ta"),(.335,"n",.15,"n"),(.378,"o",.45,"o"),(.455,"closed",0,"m"),(.53,"u",.25,"u"),(.74,"part",.12,"(air)"),(.97,"rest",0,""),
         (1.15,"part",.3,"(breath)"),(1.66,"n",.1,"t"),(1.862,"a",.5,"ta"),(1.965,"n",.1,"t"),(2.008,"a",.6,"ta"),(2.105,"n",.15,"n"),(2.198,"e",.45,"de"),(2.27,"part",.15,"k"),(2.315,"u",.2,"ku"),(2.385,"e",.5,"re"),(2.60,"part",.15,"(air)"),(2.82,"rest",0,""),
         (4.44,"closed",0,"m"),(4.60,"i",.3,"mi"),(4.70,"ts",.1,"ts"),(4.855,"part",.1,"k"),(4.90,"a",.6,"ka"),(5.03,"n",.15,"r"),(5.05,"u",.25,"ru"),(5.22,"part",.1,"(air)"),(5.42,"rest",0,"")]),
 "f": dict(name="soichiro_whisper", voice="Soichiro - Calm, Mature Storyteller", id="fQq6AMeUdWmW6B9e9Plj", raw="c1_soichiro",
   why="pure whisper, no voice at all; the quietest idea, weakest on a phone; no inhale between the phrases",
   lines=dict(tanomu=(.205, 1.0, f(7)), tatande=(1.750, 2.62, f(37)), mitsukaru=(5.56, 6.36, f(79))), breaths=[],
   ts=[(5.82, 5.9)],
   mora=[(.217,"a",.55,"ta"),(.355,"n",.15,"n"),(.39,"o",.45,"o"),(.48,"closed",0,"m"),(.55,"u",.25,"u"),(.76,"part",.12,"(air)"),(.96,"rest",0,""),
         (1.762,"a",.5,"ta"),(1.86,"n",.1,"t"),(1.91,"a",.6,"ta"),(2.0,"n",.15,"n"),(2.10,"e",.45,"de"),(2.17,"part",.15,"k"),(2.22,"u",.2,"ku"),(2.275,"e",.5,"re"),(2.44,"part",.15,"(air)"),(2.6,"rest",0,""),
         (5.56,"closed",0,"m"),(5.665,"i",.3,"mi"),(5.77,"ts",.1,"ts"),(5.9,"part",.1,"k"),(5.95,"a",.6,"ka"),(6.06,"n",.15,"r"),(6.08,"u",.25,"ru"),(6.2,"part",.1,"(air)"),(6.33,"rest",0,"")]),
}
LEVEL, PEAK = -20.0, -3.0     # active level of every line (dBFS RMS), hard ceiling
TRIM = dict(tanomu=0.0, tatande=0.0, mitsukaru=-1.0)

db = lambda v: 20*np.log10(max(v, 1e-9))
def fade(x, i=.006, o=.05):
    x = x.copy(); a, b = int(i*SR), int(o*SR); x[:a] *= np.sin(np.linspace(0, np.pi/2, a))**2; x[-b:] *= np.cos(np.linspace(0, np.pi/2, b))**2; return x
def active(x):
    y = sosfiltfilt(butter(2, [150, 8000], "band", fs=SR, output="sos"), x); e = env_db(y); on = e[e > e.max()-22]
    return 10*np.log10(np.mean(10**(on/10)))
def limit(x, ceil_db):
    c = 10**(ceil_db/20); g = np.minimum(1, c/(np.abs(x)+1e-9)); w = int(.004*SR)
    return x*uniform_filter1d(minimum_filter1d(g, 2*w+1), w)
def dess(x, t0, spans):
    """bring each 'ts' down to the level of the speech round it, above 3.5 kHz only"""
    hi = sosfiltfilt(butter(4, 3500, "high", fs=SR, output="sos"), x); g = np.zeros(len(x)); ref = active(x)
    for a, b in spans:
        a, b = int((a-t0)*SR), int((b-t0)*SR)
        if b < 0 or a > len(x): continue
        over = db(np.sqrt(np.mean(hi[a:b]**2)))-(ref-1); r = int(.012*SR)
        if over > 0: g[a-r:b+r] = 1-10**(-over/20)
    return x-hi*uniform_filter1d(g, int(.012*SR))
def save(p, x):
    p.parent.mkdir(exist_ok=True); i = np.clip(np.round(x*8388607), -8388608, 8388607).astype("<i4")
    with wave.open(str(p), "wb") as w:
        w.setnchannels(1); w.setsampwidth(3); w.setframerate(SR); w.writeframes(i.view(np.uint8).reshape(-1, 4)[:, :3].tobytes())

def build(key, P):
    take = lambda r: sosfiltfilt(butter(3, 75, "high", fs=SR, output="sos"), load(str(HERE/"raw"/(r+".mp3"))))
    src = take(P["raw"])                     # swap = {line: (other take by the same actor, seconds to add to this take's times)}
    out = np.zeros(int(N/FPS*SR)); lines = []; gains = {}; files = {}
    for ln, (a, b, t) in P["lines"].items():
        r, off = P.get("swap", {}).get(ln, (None, 0)); s0 = take(r) if r else src
        gains["own_"+ln] = LEVEL+TRIM[ln]-active(src[int(a*SR):int(b*SR)]); x = dess(fade(s0[int((a+off)*SR):int((b+off)*SR)]), a, P["ts"]); g = LEVEL+TRIM[ln]-active(x); gains[ln] = g
        x = limit(x*10**(g/20), PEAK-.2); i = round(t*SR); out[i:i+len(x)] += x; files[ln] = x
        lines.append(dict(id=ln, text=KANA_FULL[ln], romaji=ROMAJI[ln], english=ENGLISH[ln], start=round(t, 3), end=round(t+b-a, 3),
            start_frame=round(t*FPS), end_frame=int(np.ceil((t+b-a)*FPS)), film_start_frame=S07+round(t*FPS), film_end_frame=S07+int(np.ceil((t+b-a)*FPS)),
            level_dbfs_rms=round(float(active(x)), 1), peak_dbfs=round(float(db(np.abs(x).max())), 1)))
    maps = [(a, b, t-a) for a, b, t in P["lines"].values()]
    for a, b, near, t in P["breaths"]:       # the breath keeps its distance to the line before (or after) it, at the same gain
        shift = t-near
        if P["raw"] == "c4_daichi": shift += .20
        x = fade(src[int(a*SR):int(b*SR)], .04, .08)*10**(gains["own_tanomu"]/20); i = round((a+shift)*SR); out[i:i+len(x)] += x; maps.append((a, b, shift))
    mouth = []
    for s, shape, op, snd in P["mora"]:
        sh = min(maps, key=lambda m: 0 if m[0]-.03 <= s <= m[1]+.03 else min(abs(s-m[0]), abs(s-m[1])))[2]; t = s+sh
        mouth.append(dict(t=round(t, 3), frame=int(t*FPS+.5), film_frame=S07+int(t*FPS+.5), shape=shape, open=op, sound=snd))
    mouth.sort(key=lambda m: m["t"])
    per = []
    for n in range(N):                       # what the mouth is doing in the middle of each frame
        now = [m for m in mouth if m["t"] <= (n+.5)/FPS]; per.append(now[-1]["shape"] if now else "rest")
    twos = []
    for n in range(0, N, 2):                 # on twos: a lip closure or a vowel must not be lost between drawings
        c = [m for m in mouth if n/FPS-.01 <= m["t"] < (n+2)/FPS-.01]; pick = per[n+1]
        for m in c:
            if m["shape"] == "closed": pick = "closed"; break
        else:
            v = [m for m in c if m["shape"] in "aoeui"]
            if v: pick = max(v, key=lambda m: m["open"])["shape"]
        twos += [pick, pick]
    return limit(out, PEAK), lines, mouth, per, twos, files

if __name__ == "__main__":
    J = dict(note="Times are seconds from the first frame of s07 (film frame 336); frames count from 0. The default pick is a. pick_s07.wav is exactly 108 frames: start it on film frame 336. "
                  "pick_tanomu, pick_tatande and pick_mitsukaru are the same lines alone: start each file on its start time. Syllable edges were read off spectrograms by eye (about 15 ms), nobody has listened.",
             fps=FPS, s07_film_frame=S07, s07_frames=N, default="a")
    allp = {}
    for k, P in PICKS.items():
        x, lines, mouth, per, twos, files = build(k, P)
        d = HERE if k == "a" else HERE/"alt"; full = d/("pick_s07.wav" if k == "a" else f"{k}_{P['name']}_s07.wav"); save(full, x)
        for ln, y in files.items(): save(d/(f"pick_{ln}.wav" if k == "a" else f"{k}_{P['name']}_{ln}.wav"), y)
        look = [n for n in range(N) if n > lines[1]["end_frame"]][0]
        allp[k] = dict(file="sound/voice_man/"+str(full.relative_to(HERE)), voice=P["voice"], voice_id=P["id"], take=f"raw/{P['raw']}.mp3", other_takes={k2: f"raw/{v[0]}.mp3" for k2, v in P.get("swap", {}).items()}, why=P["why"],
                       lines=lines, eye_roll=dict(from_frame=look, to_frame=lines[2]["start_frame"]-1), mouth=mouth, mouth_per_frame=per, mouth_on_twos=twos)
        t, f0, c = pitch(x); lev = np.interp(t, np.arange(len(env_db(x)))*.005, env_db(x)); v = (c > .6) & (lev > lev.max()-22)
        print(k, P["name"], f"f0 {np.median(f0[v]) if v.any() else 0:.0f} voiced {v.sum()/max(1,(lev>lev.max()-22).sum()):.2f} peak {db(np.abs(x).max()):.1f}", [(l["start_frame"], l["end_frame"], float(l["level_dbfs_rms"]), float(l["peak_dbfs"])) for l in lines], "len", len(x)/SR)
    J["lines"] = allp["a"]["lines"]; J["eye_roll"] = allp["a"]["eye_roll"]
    for k in ("mouth", "mouth_per_frame", "mouth_on_twos"): J[k] = allp["a"][k]
    J["picks"] = allp
    (HERE/"timing.json").write_text(json.dumps(J, ensure_ascii=False, indent=1))
    # loose breaths of the same man, for s05, s07 and s10
    for name, raw, a, b in (("breath_first", "c9_soichiro", .14, .37), ("breath_in", "c9_soichiro", 1.29, 1.83), ("breath_out", "c9_soichiro", 2.96, 3.68), ("breath_dry_throat", "c4_soichiro", .265, .80)):
        x = sosfiltfilt(butter(3, 75, "high", fs=SR, output="sos"), load(str(HERE/"raw"/(raw+".mp3"))))[int(a*SR):int(b*SR)]; x = fade(x, .01 if "dry" in name else .04, .08)
        save(HERE/"alt"/(name+".wav"), limit(x*10**((-28-active(x))/20), -6))
