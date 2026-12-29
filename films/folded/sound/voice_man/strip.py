"""Print timing.json as mouth strips, one letter a frame, and check it. python3 strip.py
M lips shut (m)   a o u e i vowels   n tongue up, barely open   s ts, teeth together   - breath through parted lips   . shut, still"""
import json
from pathlib import Path
J = json.load(open(Path(__file__).resolve().parent/"timing.json"))
L = dict(closed="M", a="a", o="o", u="u", e="e", i="i", n="n", ts="s", part="-", rest=".")
print("   " + "".join(str(n//10 % 10) if n % 10 == 0 else " " for n in range(108)))
for k, p in J["picks"].items():
    print(k, "", "".join(L[x] for x in p["mouth_per_frame"]), "every frame")
    print("  ", "".join(L[x] for x in p["mouth_on_twos"]), "on twos")
    m = p["mouth"]
    assert len(p["mouth_per_frame"]) == len(p["mouth_on_twos"]) == 108 and all(a["t"] <= b["t"] for a, b in zip(m, m[1:]))
    for a, b in zip(m, m[1:]):
        if b["shape"] == "rest" and b["t"]-a["t"] < .03: print("   ! rest too soon after", a)
    words = "".join(x["sound"] for x in m if x["sound"] and "(" not in x["sound"])
    print("  ", words, "|", ", ".join(f"{l['id']} {l['start_frame']}-{l['end_frame']}" for l in p["lines"]), "| eye roll", p["eye_roll"]["from_frame"], "-", p["eye_roll"]["to_frame"])
assert J["lines"] == J["picks"]["a"]["lines"]; print("ok")
