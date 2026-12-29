"""The full shelf at 2304 x 4096 (twice bg_shelf_packets.png) in three drawings: all eyes shut, half, open. Run last:
uv run --with numpy --with opencv-python-headless python art/lib/packets/build_shelf.py"""
import json, sys
from pathlib import Path
import cv2, numpy as np
HERE = Path(__file__).parent; sys.path.insert(0, str(HERE))
import packets as P
S = 2
base = cv2.resize(cv2.imread(str(HERE / "shelf_empty.png")), None, fx=S, fy=S, interpolation=cv2.INTER_LANCZOS4)
base = cv2.cvtColor(base, cv2.COLOR_BGR2RGB).astype(np.float32) / 255
pics = {}
for st in ("shut", "half", "open"):
    P.load.cache_clear()
    pics[st] = (P.shelf(base, eyes={n: st for n in P.EYES}, scale=S) * 255).round().astype(np.uint8)
    cv2.imwrite(str(HERE / f"shelf_full_{st}.png"), cv2.cvtColor(pics[st], cv2.COLOR_RGB2BGR), [cv2.IMWRITE_PNG_COMPRESSION, 6])
d = np.maximum(np.abs(pics["shut"].astype(int) - pics["open"]), np.abs(pics["shut"].astype(int) - pics["half"])).max(2) > 0
eyes = {}
for cell, k in zip(P.CELLS, P.default_order()):
    k = k[0] if isinstance(k, tuple) else k
    if P.name(k) not in P.EYES: continue
    l, t, r, b = [v * S for v in cell]; ys, xs = np.where(d[t:b, l:r]); d[t:b + 14, l:r] = False
    eyes[P.name(k)] = [int(l + xs.min()), int(t + ys.min()), int(l + xs.max() + 1), int(t + ys.max() + 1)]
print("eyes found", len(eyes), "changed pixels outside the eye boxes", int(d.sum()))
(HERE / "shelf_full_eyes.json").write_text(json.dumps(eyes, indent=1))
