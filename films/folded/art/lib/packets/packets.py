"""Folded packets, ready to place. Works from films/folded with numpy + opencv.

    import sys; sys.path.insert(0, "art/lib/packets")
    import packets as P
    im   = P.load(8, "shut")                      # RGBA float 0-1, straight alpha, 1024 x 1024, floor at y = 968
    im   = P.load("nurse", text=True)             # the tag reads: don't unfold me.
    frame = P.put(frame, im, x=540, floor=1500, width=400)      # frame: RGB float 0-1; adds a contact shadow
    frame = P.shelf(frame_of_shelf_empty, eyes={8: "open"})     # fills all pigeonholes of shelf_empty.png

Eye packets are 1-12 (states open, half, shut); 13-40 have no eye."""
import json
from functools import lru_cache
from pathlib import Path
import cv2, numpy as np

cv2.setNumThreads(2)

HERE = Path(__file__).parent
META = json.loads((HERE / "packets.json").read_text())
N, FLOOR, INFO = META["canvas"], META["floor"], META["packets"]
NAMES = list(INFO)
EYES = [n for n in NAMES if INFO[n]["eye"]]


def name(k):
    """8, "08" or "bride" -> "08_bride" """
    if isinstance(k, int): return NAMES[k - 1]
    return next(n for n in NAMES if k == n or k == n[:2] or k == n[3:])


def _read(p):
    im = cv2.imread(str(p), cv2.IMREAD_UNCHANGED)
    assert im is not None, p
    return cv2.cvtColor(im, cv2.COLOR_BGRA2RGBA if im.shape[2] == 4 else cv2.COLOR_BGR2RGB).astype(np.float32) / 255


@lru_cache(None)
def _ink():
    return _read(HERE / "tag_text.png")


@lru_cache(None)
def load(k, state="open", text=False, turn=0):
    """turn: degrees round the colour wheel for the cloth (same lightness, tag kept), to make one packet look like another"""
    n = name(k); im = _read(HERE / (n + (f"_{state}" if INFO[n]["eye"] else "") + ".png"))
    if turn:
        lab = cv2.cvtColor(im[..., :3].copy(), cv2.COLOR_RGB2LAB); a, b = lab[..., 1].copy(), lab[..., 2].copy(); c, d = np.cos(np.radians(turn)), np.sin(np.radians(turn))
        lab[..., 1], lab[..., 2] = (a * c - b * d) * .85, (a * d + b * c) * .85
        tag = np.zeros((N, N), np.float32); cv2.fillConvexPoly(tag, np.int32(np.round(INFO[n]["tag"])), 1)
        tag = cv2.GaussianBlur(cv2.dilate(tag, np.ones((9, 9))), (0, 0), 1.5)[..., None]
        im[..., :3] = im[..., :3] * tag + np.clip(cv2.cvtColor(lab, cv2.COLOR_LAB2RGB), 0, 1) * (1 - tag)
    if text:
        ink = _ink(); h, w = ink.shape[:2]
        H = cv2.getPerspectiveTransform(np.float32([[0, 0], [w, 0], [w, h], [0, h]]), np.float32(INFO[n]["tag"]))
        pre = cv2.merge([ink[..., i] * ink[..., 3] for i in range(3)] + [ink[..., 3]])
        t = cv2.warpPerspective(pre, H, (N, N), flags=cv2.INTER_AREA)
        im = im.copy(); im[..., :3] = im[..., :3] * (1 - t[..., 3:]) + t[..., :3]
    im.setflags(write=False)
    return im


def scaled(im, width):
    """packet resized so its cloth is `width` px wide; returns premultiplied RGBA and its floor / centre"""
    s = width / 850
    pre = np.dstack([im[..., :3] * im[..., 3:], im[..., 3]])
    size = max(1, round(N * s))
    out = cv2.resize(pre, (size, size), interpolation=cv2.INTER_AREA if s < 1 else cv2.INTER_CUBIC)
    return np.clip(out, 0, 1), FLOOR * size / N, size / 2


def put(frame, im, x, floor, width, light=(1, 1, 1), shadow=.55, mask=None):
    """packet standing on y = floor, centred on x. light multiplies its colour (a triple, or H x W x 3). mask (H x W, 0-1)
    hides it, e.g. behind ivy. Sub-pixel placement, so slow camera moves do not jitter."""
    p, fy, cx = scaled(im, width); H, W = frame.shape[:2]; size = p.shape[0]
    x0, y0 = max(0, int(x - cx) - 2), max(0, int(floor - fy) - 2)
    x1, y1 = min(W, int(x - cx + size * 1.06) + 3), min(H, int(floor - fy + size * 1.03) + 3)
    if x1 <= x0 or y1 <= y0: return frame
    box = np.s_[y0:y1, x0:x1]; dim = (x1 - x0, y1 - y0)
    at = lambda sx, sy: np.float32([[1, 0, x - cx + sx - x0], [0, 1, floor - fy + sy - y0]])
    m = 1 if mask is None else mask[box][..., None]
    layer = cv2.warpAffine(p, at(0, 0), dim, flags=cv2.INTER_LINEAR) * m
    out = frame.copy(); view = out[box]
    if shadow:                                   # one hard-edged violet shape, thrown right and down like the masters
        s = cv2.warpAffine(p[..., 3], at(.045 * width, .012 * width), dim, flags=cv2.INTER_LINEAR)[..., None] * shadow * m
        view *= 1 - s * (1 - np.float32([.36, .22, .42]))
    lit = np.float32(light); lit = lit[box] if lit.ndim == 3 else lit
    out[box] = view * (1 - layer[..., 3:]) + layer[..., :3] * lit
    return out


# pigeonholes of shelf_empty.png (1152 x 2048): inside left, top, right, floor
CELLS = json.loads((HERE / "shelf_cells.json").read_text()) if (HERE / "shelf_cells.json").exists() else []


def beams(h, w, scale=1):
    """the two sunbeams of shelf_empty.png where they cross the left pigeonholes, 0-1"""
    y, x = np.mgrid[0:h, 0:w].astype(np.float32) / scale
    out = np.zeros((h, w), np.float32)
    for top, wide in ((-85, 62), (62, 60)):                       # band: y between 1.12 x + top and that + wide
        d = y - 1.12 * x - top
        out = np.maximum(out, np.clip(d / 3, 0, 1) * np.clip((wide - d) / 3, 0, 1))
    return out * np.clip((520 - x) / 200, 0, 1)


def shelf(frame, order=None, eyes=None, text=False, light=(1.16, 1.02, .9), scale=1):
    """fills every pigeonhole. order: packet ids (or (id, turn)) per hole; eyes: {id: state}, the others stay shut.
    frame: shelf_empty.png as RGB float, resized to 1152 x 2048 times `scale` (2 for a pull-back)"""
    order = order or default_order(); eyes = {name(k): v for k, v in (eyes or {}).items()}
    H, W = frame.shape[:2]; out = frame.copy(); sun = beams(H, W, scale)[..., None]
    ivy = cv2.resize(cv2.imread(str(HERE / "shelf_ivy_mask.png"), 0), (W, H), interpolation=cv2.INTER_CUBIC).astype(np.float32) / 255
    for cell, k in zip(CELLS, order):
        k, turn = k if isinstance(k, (tuple, list)) else (k, 0)
        l, t, r, b = [int(round(v * scale)) for v in cell]
        n = name(k); box = INFO[n]["bbox"]; wide = (box[2] - box[0]) / 850; tall = (FLOOR - box[1]) / 850
        width = min((r - l) * .95 / wide, (b - t) * .93 / tall)
        v = np.s_[t:b + int(7 * scale), l:r]; h, w = out[v].shape[:2]
        y = np.clip(np.arange(h) / (b - t) / .32, 0, 1)[:, None, None]           # the plank above shades the top of the packet
        lit = (np.float32([.66, .52, .66]) * (1 - y) + y) * np.float32(light) * (1 + sun[v] * np.float32([.42, .26, 0]))
        out[v] = put(out[v], load(n, eyes.get(n, "shut"), text, turn), (r - l) / 2, b - t, width, light=lit.astype(np.float32), mask=1 - ivy[v])
    return np.clip(out, 0, 1)


def default_order():
    """every packet once, colours spread out; the last holes repeat packets without eyes in another cloth colour"""
    a = [23, 32, 27, 38, 17, 25, 8, 21, 9, 13, 4, 36, 30, 28, 20, 2, 31, 35, 14, 6, 19, 26, 12, 1, 34, 37, 16, 11, 40, 33, 5, 24,
         39, 3, 15, 10, 22, 18, 7, 29]
    b = [(21, 140), (30, 95), (16, 170), (37, -75), (13, 110), (34, -110), (32, 195), (39, 60), (28, -65), (36, -130), (25, -55),
         (17, 60), (19, -110)]
    return a + b
