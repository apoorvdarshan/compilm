"""Folded: hands library. See index.md.   import sys; sys.path.insert(0, "art/lib/hands"); from hands import *   (run from films/folded)

    hand(name)                          the drawing, BGRA uint8, 1152x2048
    place(canvas, name, anchor, at, scale, rot, lift, ...)     lay it on a picture, with its cast shadow
    grip(a0, a1, a2, thumb)             his flat hand folded along its own creases: {"under", "over", "over_shadow"}
    grip_at(t)                          the same as one move, t 0 (open) to 1 (closed round a wrist)
    clasp(canvas, at, t, scale, rot)    s10 in one call: his hand under her wrist, folding shut over the red cord
"""
import json
from functools import lru_cache
from pathlib import Path
import cv2
import numpy as np

HERE = Path(__file__).resolve().parent
W, H = 1152, 2048
LIGHT = np.array([-0.55, -0.45, 0.72]); LIGHT = LIGHT / np.linalg.norm(LIGHT)      # towards the window, upper left (same as lib/crease)
SHADOW = (74, 34, 58)                                                             # BGR, the violet of the counter shadows


@lru_cache(None)
def _load(p):
    im = cv2.imread(str(p), cv2.IMREAD_UNCHANGED)
    if im is None: raise FileNotFoundError(p)
    return im


def hand(name):
    return _load(HERE / f"{name}.png").copy()


@lru_cache(None)
def anchors():
    return json.loads((HERE / "anchors.json").read_text())


def over(dst, src, opacity=1.0):
    """src (BGRA) over dst (BGR or BGRA), same size."""
    a = src[..., 3:4].astype(np.float32) / 255 * opacity
    if dst.shape[2] == 3:
        return np.clip(dst * (1 - a) + src[..., :3] * a + .5, 0, 255).astype(np.uint8)
    b = dst[..., 3:4].astype(np.float32) / 255
    o = a + b * (1 - a)
    c = (src[..., :3] * a + dst[..., :3] * b * (1 - a)) / np.maximum(o, 1e-6)
    return np.dstack([np.clip(c + .5, 0, 255), np.clip(o * 255 + .5, 0, 255)]).astype(np.uint8)


def warp(img, M, size):
    """Affine warp of a cut-out with premultiplied colour (no dark or light fringe), supersampled when it shrinks."""
    w, h = size
    s = np.sqrt(abs(np.linalg.det(M[:, :2])))
    k = 1 if s >= .8 else 2
    p = img.astype(np.float32); p[..., :3] *= p[..., 3:4] / 255
    if s < .45: p = cv2.GaussianBlur(p, (0, 0), .35 / s)
    Mk = M.astype(np.float64) * k
    if k > 1: Mk[:, 2] += (k - 1) / 2
    o = cv2.warpAffine(p, Mk, (w * k, h * k), flags=cv2.INTER_CUBIC if s > 1 else cv2.INTER_LINEAR, borderValue=(0, 0, 0, 0))
    if k > 1: o = cv2.resize(o, (w, h), interpolation=cv2.INTER_AREA)
    a = np.clip(o[..., 3:4], 0, 255)
    return np.dstack([np.clip(o[..., :3] * 255 / np.maximum(a, 1), 0, 255), a]).astype(np.uint8)


def matrix(anchor_xy, at, scale=1.0, rot=0.0, flip=False):
    """2x3: the drawing's point anchor_xy lands on `at`; rot in degrees, clockwise on screen."""
    c, s = np.cos(np.radians(rot)) * scale, np.sin(np.radians(rot)) * scale
    A = np.array([[c, -s], [s, c]]) @ np.diag([-1.0 if flip else 1.0, 1.0])
    return np.column_stack([A, np.array(at, float) - A @ np.array(anchor_xy, float)])


def cast(layer, lift=26, soft=3, opacity=.62, direction=(.86, .5), color=SHADOW):
    """The cel shadow a layer throws on what lies under it: flat violet, `lift` px towards the lower right."""
    a = layer[..., 3].astype(np.float32)
    n = max(1, int(lift // 8)); acc = np.zeros_like(a); start = min(lift, 2.2 * soft)      # never a halo on the lit side
    for i in range(n + 1):                                         # swept from contact to full lift, so the shadow stays joined to the hand
        d = start + (lift - start) * i / n
        acc = np.maximum(acc, cv2.warpAffine(a, np.float32([[1, 0, direction[0] * d], [0, 1, direction[1] * d]]), (a.shape[1], a.shape[0])))
    if soft: acc = cv2.GaussianBlur(acc, (0, 0), soft)
    return np.dstack([np.full(a.shape + (3,), color, np.uint8), np.clip(acc * opacity, 0, 255).astype(np.uint8)])


def grade(layer, warm=0.0, violet=0.0):
    """Push a hand into the light: warm 0-1 = deep in the amber beam, violet 0-1 = standing in the shade."""
    g = np.array([1 - .34 * warm, 1 - .10 * warm, 1 + .02 * warm]) * np.array([1 - .12 * violet, 1 - .42 * violet, 1 - .34 * violet])
    o = layer.copy(); o[..., :3] = np.clip(layer[..., :3] * g, 0, 255).astype(np.uint8)
    return o


# which end of the arm is cut, the row where the clean sleeve starts, and how many rows of it can be mirrored on
ENDS = {**{n: ("top", 62, 330) for n in ("L01_rest", "L02_pinch", "L03_lift", "L04_press", "L05_claw", "R01_rest", "R02_string", "R03_pinch_open", "R04_pinch_shut", "R06_smooth")},
        "L08_caught": ("top", 50, 200), "L06_raised_back": ("bottom", 2012, 220), "L07_raised_palm": ("bottom", 2012, 220), "R05_ours_open": ("bottom", 2044, 700),
        "R05b_ours_shut": ("bottom", 2044, 700), "M01_open": ("bottom", 1937, 215), "M02_back": ("bottom", 1928, 218), "M06_press": ("bottom", 1927, 218)}


@lru_cache(None)
def _long(name, extra=900, side=420):
    """The drawing with its sleeve running on `extra` px past the cut end, so no stump ever shows. Returns (image, x offset, y offset)."""
    end, y0, n = ENDS[name]; img = _load(HERE / f"{name}.png")
    return _extend(img, end, y0, n, extra, side)


def _extend(img, end, y0, n, extra, side):
    im = img if end == "top" else img[::-1]
    y0 = y0 if end == "top" else H - 1 - y0
    big = np.zeros((H + extra, W + 2 * side, 4), np.uint8); big[extra:, side:side + W] = im; big[:extra + y0] = 0
    span = lambda y: (lambda q: (q[0], q[-1]))(np.where(im[y, :, 3] > 128)[0])
    E = np.array([span(y) for y in range(y0, y0 + n)], float)                    # left and right edge of the arm, row by row
    m = min(120, n); fit = [np.polyfit(np.arange(m), E[:m, i], 1)[0] for i in (0, 1)]; mean = np.mean(fit)
    x = np.arange(big.shape[1], dtype=np.float32); pos = E[0].copy()
    P = im.astype(np.float32); P[..., :3] *= P[..., 3:4] / 255
    mx, my = np.zeros((extra + y0, len(x)), np.float32), np.zeros((extra + y0, len(x)), np.float32)
    for k in range(1, extra + y0 + 1):
        pos = pos - (mean + (np.array(fit) - mean) * np.exp(-k / 90))             # the edges ease from their own slope into one common direction
        j = k % (2 * n - 2); j = j if j < n else 2 * n - 2 - j                    # sleeve rows mirrored back and forth
        l, r = E[j]; L_, R_ = pos + side
        mx[extra + y0 - k] = l + (x - L_) * (r - l) / (R_ - L_); my[extra + y0 - k] = y0 + j
    o = cv2.remap(P, mx, my, cv2.INTER_LINEAR, borderValue=(0, 0, 0, 0)); a = np.clip(o[..., 3:4], 0, 255)
    l_, r_ = E[:, 0].min(), E[:, 1].max()
    a = np.where(((mx > l_ - 500) & (mx < r_ + 500))[..., None], a, 0)
    big[:extra + y0] = np.dstack([np.clip(o[..., :3] * 255 / np.maximum(a, 1), 0, 255), a]).astype(np.uint8)
    return (big, side, extra) if end == "top" else (big[::-1].copy(), side, 0)


def place(canvas, name, at, anchor="wrist", scale=1.0, rot=0.0, lift=26, warm=.25, violet=0.0, soft=3, shadow=.62, parts=False, arm=True):
    """Lay a hand on `canvas`. `name` = file name or a BGRA array; `anchor` = a name in anchors.json or an (x, y); `at` = where that point lands.
    lift = height over the table in px (2 = touching, 60 = well above). arm=True lets the sleeve run on past the cut end of the drawing.
    parts=True returns (shadow, hand) as BGRA layers instead."""
    if isinstance(name, str):
        img, ox, oy = _long(name) if arm else (hand(name), 0, 0)
        x, y = anchors()[name][anchor] if isinstance(anchor, str) else anchor
        anchor = (x + ox, y + oy)
    else: img = name
    h, w = canvas.shape[:2]
    lay = grade(warp(img, matrix(anchor, at, scale, rot), (w, h)), warm, violet)
    sh = cast(lay, lift, soft, shadow)
    return (sh, lay) if parts else over(over(canvas, sh), lay)


# ---------------------------------------------------------------- his flat hand, folded exactly along the crease grid printed on it
WRIST_Y, BASE_Y, MID_Y, THUMB_X = 1341, 685, 543, 399              # grid lines of M01_open
WEB_X = (521, 664, 797)                                            # between index | middle | ring | little
DIST = 5200.0                                                      # camera height over the sheet, px
FINGERS = ("index", "middle", "ring", "little")


@lru_cache(None)
def _finger_masks():
    a = hand("M01_open")[..., 3]
    up = (a > 0).astype(np.uint8); up[650:] = 0
    n, lab, st, _ = cv2.connectedComponentsWithStats(up, connectivity=8)
    ids = sorted((i for i in range(1, n) if st[i, 4] > 9000 and st[i, 1] < 500), key=lambda i: st[i, 0])
    if len(ids) != 4: raise RuntimeError(f"expected 4 fingers, found {len(ids)}")
    xs = (345, *WEB_X, W); out = {}                                # 345: right of the thumb
    for f, i, x0, x1 in zip(FINGERS, ids, xs, xs[1:]):
        m = np.zeros((H, W), np.uint8); m[lab == i] = 255
        m[650:BASE_Y, x0:x1] = 255
        out[f] = m
    t = np.zeros((H, W), np.uint8); t[600:1330, :THUMB_X] = 255
    left = (a > 0).astype(np.uint8); left[:, THUMB_X:] = 0; left[:600] = 0; left[1330:] = 0; left[:950, 340:] = 0
    n, lab, st, _ = cv2.connectedComponentsWithStats(left, connectivity=8)
    big = max((i for i in range(1, n)), key=lambda i: st[i, 4])
    t[lab != big] = 0
    out["thumb"] = t
    return out


def _angle_light(n):
    """Cel light of a flat panel with visible normal n: warm when it faces the window, violet when it turns away."""
    r = float(np.dot(n, LIGHT)) / LIGHT[2]
    if r >= 1:
        k = min(1, (r - 1) / .39); return np.array([1 - .10 * k, 1 + .05 * k, 1 + .09 * k])
    k = min(1, (1 - max(r, -.2)) / 1.0)
    return 1 - k * np.array([.25, .40, .29])


def _pre(img):
    p = img.astype(np.float32); p[..., :3] *= p[..., 3:4] / 255
    return p


def _proj(p, c=(W / 2, 1000.0)):
    s = DIST / (DIST - p[2]); return ((p[0] - c[0]) * s + c[0], (p[1] - c[1]) * s + c[1])


def _roi(pts, w, h, pad=4):
    p = np.array(pts); x0, y0 = np.floor(p.min(0)).astype(int) - pad; x1, y1 = np.ceil(p.max(0)).astype(int) + pad
    return max(0, x0), max(0, y0), min(w, x1), min(h, y1)


def _paste(canvas, box, src):
    """premultiplied src over canvas, inside box"""
    x0, y0, x1, y1 = box; d = canvas[y0:y1, x0:x1]
    d *= 1 - src[..., 3:4] / 255; d += src


@lru_cache(64)
def _tex(side, part, lo, hi, vertical):
    """One panel's piece of the sheet, premultiplied, cropped: (array, x offset, y offset)."""
    img = {"front": "M01_open", "skin": "M01_reverse_skin", "plain": "M01_reverse_plain"}[side]
    m = _finger_masks()[part].copy()
    if vertical: m[:, :lo] = 0; m[:, hi:] = 0
    else: m[:lo] = 0; m[hi:] = 0
    ys, xs = np.where(m > 0); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    t = _load(HERE / f"{img}.png")[y0:y1, x0:x1].copy(); t[m[y0:y1, x0:x1] == 0] = 0
    return _pre(t), x0, y0


def _chain(get, lo, hi, creases, angles, end, horizontal=True):
    """Panels hinged one after the other: creases at y, running up to y = end; or creases at x, running left to x = end.
    Yields (mean height, panel). get(front?, from, to) gives the piece of sheet."""
    cum, pos, height = 0.0, float(creases[0]), 0.0
    for c, a, e in zip(creases, angles, [*creases[1:], end]):
        cum += a; L = c - e; t = np.radians(cum)
        pos2, height2 = pos - L * np.cos(t), height + L * np.sin(t)
        P = (lambda u, along, z: (u, along, z)) if horizontal else (lambda u, along, z: (along, u, z))
        S = (lambda u, v: (u, v)) if horizontal else (lambda u, v: (v, u))
        q2 = [S(lo, c), S(hi, c), S(hi, e), S(lo, e)]
        q3 = [P(lo, pos, height), P(hi, pos, height), P(hi, pos2, height2), P(lo, pos2, height2)]
        n = np.array([0, np.sin(t), np.cos(t)]) if horizontal else np.array([np.sin(t), 0, np.cos(t)])
        face = float(np.dot(n, np.array([W / 2, 1000.0, DIST]) - np.mean(q3, axis=0))) >= 0
        yield (height + height2) / 2, dict(tex=get(face, int(e), int(c)), q2=q2, q3=q3, light=_angle_light(n if face else -n), face=face)
        pos, height = pos2, height2


def _draw(canvas, pn, k=2, crease=4):
    tex, ox, oy = pn["tex"]
    g = np.float32([_proj(v) for v in pn["q3"]])
    if abs(cv2.contourArea(g)) < 30: return
    q = g * k + (k - 1) / 2; box = _roi(q, W * k, H * k); x0, y0, x1, y1 = box
    if x1 <= x0 or y1 <= y0: return
    M = cv2.getPerspectiveTransform(np.float32(pn["q2"]) - np.float32([ox, oy]), q - np.float32([x0, y0]))
    lay = cv2.warpPerspective(tex, M, (x1 - x0, y1 - y0), flags=cv2.INTER_LINEAR, borderValue=(0, 0, 0, 0))
    lay[..., :3] = np.minimum(lay[..., :3] * pn["light"].astype(np.float32), lay[..., 3:4])
    m = np.zeros(lay.shape[:2], np.uint8)                          # the crease itself: a dead-straight pale hairline along the hinge
    f = lambda v: (int(round((v[0] - x0) * 16)), int(round((v[1] - y0) * 16)))
    cv2.line(m, f(q[0]), f(q[1]), 255, crease, cv2.LINE_AA, 4)
    m = (m.astype(np.float32) / 255 * lay[..., 3] / 255)[..., None]
    lay[..., :3] = lay[..., :3] * (1 - m) + np.array((165, 214, 250), np.float32) * m
    _paste(canvas, box, lay)


def _throw(shadow, pn, floor):
    """Shadow of one panel on the plane z = floor, thrown away from the window."""
    g = []
    for x, y, z in pn["q3"]:
        h = max(z - floor, 0) * .55
        g.append(_proj((x - LIGHT[0] / LIGHT[2] * h, y - LIGHT[1] / LIGHT[2] * h, min(z, floor))))
    g = np.float32(g)
    if abs(cv2.contourArea(g)) < 40: return
    tex, ox, oy = pn["tex"]; box = _roi(g, W, H); x0, y0, x1, y1 = box
    if x1 <= x0 or y1 <= y0: return
    M = cv2.getPerspectiveTransform(np.float32(pn["q2"]) - np.float32([ox, oy]), g - np.float32([x0, y0]))
    s = cv2.warpPerspective(tex[..., 3], M, (x1 - x0, y1 - y0), flags=cv2.INTER_LINEAR)
    shadow[y0:y1, x0:x1] = np.maximum(shadow[y0:y1, x0:x1], s)


def _down(p):
    p = cv2.resize(p, (W, H), interpolation=cv2.INTER_AREA)
    a = np.clip(p[..., 3:4], 0, 255)
    return np.dstack([np.clip(p[..., :3] * 255 / np.maximum(a, 1), 0, 255), a]).astype(np.uint8)


def grip(a0=0, a1=0, a2=0, thumb=0, back="skin", floor=0.0):
    """His flat left hand (M01_open) folded along its own printed creases. Angles in degrees.
    a0 = the whole hand rises at the wrist crease; a1 = fingers at their base; a2 = fingers again at the next crease; thumb = thumb flap.
    a1, a2: one number, or four (index, middle, ring, little). back = "skin" (drawn back of the hand) or "plain" (cream paper, ink bleeding through).
    floor = height in px of the surface the over_shadow falls on (about 60 for a wrist lying in the hand).
    Returns BGRA layers 1152x2048: "under" (sleeve, palm), "over" (folded panels), "over_shadow" (goes on the wrist, below "over")."""
    a1 = [a1] * 4 if np.isscalar(a1) else list(a1); a2 = [a2] * 4 if np.isscalar(a2) else list(a2)
    front, masks, panels = hand("M01_open"), _finger_masks(), []
    under = front.copy()
    for f, x, y in zip(FINGERS, a1, a2):
        if not (x or y): continue
        under[masks[f] > 0] = 0; xs = np.where(masks[f].any(0))[0]
        get = lambda face, e, c, f=f: _tex("front" if face else back, f, e, c, False)
        panels += list(_chain(get, xs.min() - 2, xs.max() + 3, [BASE_Y, MID_Y], [x, y], 0))
    panels.sort(key=lambda p: p[0])
    if thumb:                                                      # the thumb lies down last, over the fingers
        under[masks["thumb"] > 0] = 0; ys = np.where(masks["thumb"].any(1))[0]
        panels += list(_chain(lambda face, e, c: _tex("front" if face else back, "thumb", e, c, True), ys.min() - 2, ys.max() + 3, [THUMB_X], [thumb], 0, horizontal=False))
    if a0:                                                         # fingers fold in the hand's own plane first, then the whole hand stands up
        if panels:
            g = grip(0, a1, a2, thumb, back, floor); under = over(over(g["under"], g["over_shadow"]), g["over"])
        up = under.copy(); up[WRIST_Y:] = 0; under[:WRIST_Y] = 0; up = _pre(up)
        panels = list(_chain(lambda face, e, c: (up, 0, 0), 0, W, [WRIST_Y], [a0], 0))
    canvas, shadow = np.zeros((H * 2, W * 2, 4), np.float32), np.zeros((H, W), np.float32)
    for _, pn in panels: _throw(shadow, pn, floor)
    for _, pn in panels: _draw(canvas, pn)
    sh = np.dstack([np.full((H, W, 3), SHADOW, np.uint8), np.clip(cv2.GaussianBlur(shadow, (0, 0), 3.5) * .6, 0, 255).astype(np.uint8)])
    return {"under": under, "over": _down(canvas), "over_shadow": sh}


def _ease(t):
    t = float(np.clip(t, 0, 1)); return t * t * (3 - 2 * t)


def grip_at(t, back="skin", order=(3, 2, 1, 0), floor=60.0, thumb=0):
    """One polite closing move, t 0-1: little finger first, index last. thumb=168 also lays the thumb over them at the end (firmer, less gentle)."""
    a1, a2 = [0] * 4, [0] * 4
    for i, f in enumerate(order):
        u = _ease((t - .09 * i) / .52)
        a1[f], a2[f] = 88 * u, 84 * _ease((u - .25) / .75)
    return grip(0, a1, a2, thumb * _ease((t - .55) / .45), back, floor)


def clasp(canvas, at, t=1.0, scale=1.0, rot=0.0, her="L08_caught", his_scale=.6, his_turn=-67.5, warm=.25, back="skin", lift=14, thumb=0, slide=0.0):
    """s10 in one call: his flat hand lies under her wrist and folds shut over it, t 0-1. `at` = where the held place of her wrist lands, scale and rot = her arm.
    slide = px his hand is still away, along his own arm (animate it to 0 before t starts)."""
    h, w = canvas.shape[:2]; g = grip_at(t, back, thumb=thumb)
    r = np.radians(rot + his_turn); s = scale * his_scale
    p = np.array(at, float) + slide * np.array([-np.sin(r), np.cos(r)])
    end, y0, n = ENDS["M01_open"]; img, ox, oy = _extend(g["under"], end, y0, n, 900, 420)
    hx, hy = anchors()["M01_open"]["hold"]; Mu, Mo = matrix((hx + ox, hy + oy), p, s, rot + his_turn), matrix((hx, hy), p, s, rot + his_turn)
    under = grade(warp(img, Mu, (w, h)), warm)
    out = over(over(canvas, cast(under, 5, 3, .6)), under)
    sh, arm = place(canvas, her, at, "grip", scale, rot, lift, warm, parts=True)
    out = over(over(out, sh), arm)
    for k in ("over_shadow", "over"):
        q = warp(g[k], Mo, (w, h)); out = over(out, q if k == "over_shadow" else grade(q, warm))
    return out
