"""ear.py [file.wav]: a second opinion, because nobody here can hear. Cuts the score into its scenes and asks Apple's offline
sound classifier (../ambience/ear.swift, compiled to $EAR) how sure it is that a person is humming, and what else it hears."""
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf

SCENES = dict(s01_s03=(0, 154), s03_s05=(160, 256), s07_far=(402, 444), s08=(444, 512), s09_six=(534, 592), s10=(606, 638), s11_wrist=(649, 706),
              s12_face=(732, 762), s12_halves=(768, 802), s13_room=(800, 880), s14=(888, 936), s15_first=(954, 1000), s15_all=(985, 1048))
EAR = os.environ["EAR"]


def ask(files, window=3.0):
    r = subprocess.run([EAR, "-w", str(window), "-n", "303", *map(str, files)], capture_output=True, text=True).stdout
    for block in r.split("== ")[1:]:
        name, *rows = block.strip().split("\n")
        v = {}
        for row in rows:
            for m in re.finditer(r"([a-z_0-9]+) (\d\.\d\d)", row):
                v.setdefault(m[1], []).append(float(m[2]))
        top = sorted(((sum(x) / len(rows), k) for k, x in v.items()), reverse=True)[:5]
        hum = v.get("humming", [0])
        print(f"{Path(name).stem:14s} humming {sum(hum)/max(1, len(rows)):.2f} (min {min(hum):.2f})  | " + ", ".join(f"{k} {s:.2f}" for s, k in top))


if __name__ == "__main__":
    x, sr = sf.read(sys.argv[1] if len(sys.argv) > 1 else "pick_score_c.wav")
    with tempfile.TemporaryDirectory() as d:
        out = []
        for k, (a, b) in SCENES.items():
            y = x[a * sr // 24:b * sr // 24]
            y = np.pad(y, ((0, max(0, int(3.2 * sr) - len(y))), (0, 0)))
            sf.write(f"{d}/{k}.wav", y, sr)
            out.append(f"{d}/{k}.wav")
        ask(out)
