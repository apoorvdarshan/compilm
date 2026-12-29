#!/usr/bin/env python3
"""Where does the picture really move? For the pick of each shot: a numbered strip of its window (film frame numbers) and the
motion line, so the events in cues.toml can be set to the frame that is on screen.
  uv run --with numpy --with pillow python sound/mix_c/sync.py s05 s08 ...      (no names: every shot that has a pick)"""
import glob, json, os, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
START = dict(s01=0, s02=60, s03=114, s04=174, s05=246, s06=282, s07=336, s08=444, s09=534, s10=600, s11=666, s12=732, s13=792, s14=888, s15=954, s16=1026, s17=1062)
picks = json.load(open(f"{ROOT}/src/picks.json"))
args = [a for a in sys.argv[1:] if not a.startswith("-")]; takes = dict(a.split("/") for a in args if "/" in a)
for s in ([a.split("/")[0] for a in args] or [k for k in START if k != "s17"]):
    have = [p for p in "adbcefgh" if os.path.exists(f"{ROOT}/shots/{s}/{p}/pick.mp4")]
    t = takes.get(s) or (picks.get(s) if picks.get(s) in have else None) or (have[0] if have else None)
    if not t:
        print(s, "no pick yet"); continue
    d = f"{ROOT}/shots/{s}/{t}"; n = START[f"s{int(s[1:]) + 1:02d}"] - START[s]
    try: j = json.load(open(d + "/pick.json"))
    except Exception: j = {}
    ss, sp = float(j.get("in", 0)), float(j.get("speed", 1) or 1)
    r = subprocess.run(["ffmpeg", "-v", "error", "-ss", str(ss), "-i", d + "/pick.mp4", "-vf", f"setpts=PTS/{sp},fps=24,scale=216:384", "-frames:v", str(n), "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True)
    v = np.frombuffer(r.stdout, "u1").reshape(-1, 384, 216, 3)
    g = v.mean(3); m = np.r_[0, np.abs(np.diff(g, axis=0)).mean((1, 2))] if len(v) else np.zeros(1)
    C = 12; R = (len(v) + C - 1) // C; im = Image.new("RGB", (C * 150, R * 282 + 80)); dr = ImageDraw.Draw(im)
    for i, f in enumerate(v):
        x, y = i % C * 150, i // C * 282; im.paste(Image.fromarray(f).resize((148, 263)), (x, y + 14)); dr.text((x + 2, y + 1), f"{START[s] + i}  {m[i]:.1f}", fill=(255, 230, 120))
    for i, q in enumerate(m): dr.line([(i * 1800 / n, R * 282 + 78), (i * 1800 / n, R * 282 + 78 - q / (m.max() + 1e-6) * 70)], fill=(255, 255, 255), width=4)
    os.makedirs(f"{HERE}/look", exist_ok=True); k = 1
    while os.path.exists(f"{HERE}/look/sync_{s}{t}_{k}.jpg"): k += 1
    im.save(f"{HERE}/look/sync_{s}{t}_{k}.jpg", quality=80)
    pk = [START[s] + i for i in range(1, len(m) - 1) if m[i] >= m[i - 1] and m[i] > m[i + 1] and m[i] > 1.6 * np.median(m) + .3]
    print(s, t, f"{len(v)}/{n} frames", "takes", have, "peaks", pk, f"look/sync_{s}{t}_{k}.jpg")
