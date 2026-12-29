"""The clerk's face, one line per drawing.  from faces import cel, over, timeline   (add art/lib/clerk_faces to sys.path)
  cel("front", "08_wide")                   finished cel, BGRA uint8, 1536x2048
  cel("front", eyes="02_down", mouth="07_eh")   any eyes with any mouth of the same view
  over(bg, img, scale, x, y)                lay a cel on a BGR picture; x, y = where the point between her eyes lands
  timeline("front", [("01_neutral", 30), ("03_half", 2), ("04_shut", 3)])   one cel per film frame, 24 fps"""
import cv2, numpy as np
from functools import lru_cache
from pathlib import Path
L = Path(__file__).parent; ANCHOR = {"front": (773, 945), "tq": (520, 890)}
@lru_cache(64)
def _r(p):
    x = cv2.imread(str(L / p), cv2.IMREAD_UNCHANGED)
    if x is None: raise FileNotFoundError(L / p)
    return x
@lru_cache(64)
def cel(view="front", name=None, eyes=None, mouth=None):
    if name: return _r(f"cels/{view}_{name}.png")
    c = _r(f"cels/{view}_01_neutral.png").astype(np.float32)
    for kind, n in (("eyes", eyes), ("mouth", mouth)):
        if n: p = _r(f"parts/{view}_{kind}_{n}.png").astype(np.float32); a = p[..., 3:] / 255; c[..., :3] = c[..., :3] * (1 - a) + p[..., :3] * a
    return c.round().astype(np.uint8)
def over(bg, img, scale=.7, x=540, y=860, view="front"):
    ax, ay = ANCHOR[view]; M = np.float32([[scale, 0, x - ax * scale], [0, scale, y - ay * scale]]); h, w = bg.shape[:2]
    p = img.astype(np.float32); p[..., :3] *= p[..., 3:] / 255
    if scale < .75: p = cv2.GaussianBlur(p, (0, 0), .28 / scale)
    p = cv2.warpAffine(p, M, (w, h), flags=cv2.INTER_CUBIC); return np.clip(p[..., :3] + bg * (1 - np.clip(p[..., 3:], 0, 255) / 255), 0, 255).astype(np.uint8)
def timeline(view, keys):
    for k, n in keys:
        c = cel(view, k) if isinstance(k, str) else cel(view, **k)
        for _ in range(n): yield c
