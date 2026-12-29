#!/usr/bin/env python3
"""peek: one row of N frames per pick, taken from the window that plays. tools/peek.py OUT.jpg s07/b s09/a ..."""
import json, subprocess, sys, tempfile, os
out, picks = sys.argv[1], sys.argv[2:]
n = int(os.environ.get("N", 9)); w = int(os.environ.get("W", 220))
LEN = dict(s01=60,s02=54,s03=60,s04=72,s05=36,s06=54,s07=108,s08=90,s09=66,s10=66,s11=66,s12=60,s13=96,s14=66,s15=72,s16=36)
rows = []
with tempfile.TemporaryDirectory() as d:
    for i, p in enumerate(picks):
        j = json.load(open(f"shots/{p}/pick.json")) if os.path.exists(f"shots/{p}/pick.json") else {"in": 0, "len": LEN[p[:3]]/24}
        L = j["len"] * (j.get("speed") or 1); t = [j["in"] + L * (k + .5) / n for k in range(n)]
        fs = []
        for k, x in enumerate(t):
            f = f"{d}/{i}_{k}.png"
            subprocess.run(["ffmpeg","-v","error","-y","-ss",f"{x:.3f}","-i",f"shots/{p}/pick.mp4","-frames:v","1","-vf",f"scale={w}:-2",f])
            if not os.path.exists(f): f = fs[-1]
            fs.append(f)
        r = f"{d}/r{i}.png"
        subprocess.run(["ffmpeg","-v","error","-y"] + sum([["-i",f] for f in fs],[]) + ["-filter_complex",f"hstack={n}",r]); rows.append(r)
    if len(rows) == 1: subprocess.run(["ffmpeg","-v","error","-y","-i",rows[0],"-q:v","3",out])
    else: subprocess.run(["ffmpeg","-v","error","-y"] + sum([["-i",f] for f in rows],[]) + ["-filter_complex",f"vstack={len(rows)}","-q:v","3",out])
