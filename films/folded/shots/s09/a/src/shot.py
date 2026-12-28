"""s09a: six commuters fold flat, back to front. Exact folds of drawn, flat, cut-out people in one 3D space.

uv run --with numpy --with opencv-python-headless python src/shot.py still 0 40 65       -> work/f_XXX.jpg
uv run --with numpy --with opencv-python-headless python src/shot.py movie out.mp4        -> 66 frames, 1080x1920
"""
import subprocess, sys
from functools import lru_cache
from multiprocessing import Pool
from pathlib import Path
import cv2
import numpy as np

cv2.setNumThreads(2)
A = Path(__file__).resolve().parent.parent
C = A / "work" / "cut"
W, H, N, FPS = 1080, 1920, 66, 24
SS = 2                                   # drawn at twice the size, then reduced

# ---------------------------------------------------------------- camera: metres to the 1080x1920 frame
CX, YH, CAMH, F = 620.0, 578.0, 1.85, 1700.0


def proj(P):
    P = np.asarray(P, np.float64)
    d = np.maximum(P[..., 2], 0.12)
    return np.stack([CX + F * P[..., 0] / d, YH - F * (P[..., 1] - CAMH) / d], -1)


def ground(x, y):
    """frame point on the floor -> (X, depth, pixels per metre)"""
    d = F * CAMH / (y - YH)
    return (x - CX) * d / F, d, F / d


# light: low sun behind us-left of the sea; shadows run to the lower right
LX, LD = 1.02, -0.62                     # metres of shadow per metre of height

# who, feet in frame, height in metres, first frame of the fold, waist (part of height), kind
PEOPLE = [
    ("cook",   842, 1010, 1.68, 0, "quick"),
    ("farmer", 780, 1085, 1.76, 4, "quick"),
    ("post",   707, 1180, 1.78, 10, "clear"),
    ("dress",  630, 1312, 1.62, 19, "clear"),
    ("gent",   470, 1494, 1.78, 29, "gent"),
]
LAST = 59                                  # the line of light reaches the old woman
LADY = dict(x=236, y=2032, h=1.50)

# ---------------------------------------------------------------- the fold, step by step
# state = (crease 0..1, bow deg, sides deg, halve deg, tip deg, packet) per frame after the start
Q = {
    "quick": [(1, 14), (1, 62), (1, 128), (1, 180), ("s", 90), ("s", 180), ("h", 75), ("h", 180), ("t", 48), ("p", 0), ("p", 1), ("p", 2)],
    "clear": [(.5, 0), (1, 0), (1, 16), (1, 58), (1, 112), (1, 160), (1, 180), (1, 180), ("s", 65), ("s", 135), ("s", 180), ("h", 62), ("h", 138), ("h", 180),
              ("t", 40), ("p", 0), ("p", 1), ("p", 2)],
    "gent":  [(.35, 0), (.8, 0), (1, 0), (1, 14), (1, 48), (1, 95), (1, 142), (1, 172), (1, 180), (1, 180), ("s", 60), ("s", 130), ("s", 180), ("h", 58), ("h", 132), ("h", 180),
              ("t", 40), ("p", 0), ("p", 1), ("p", 2)],
}


def state(kind, k):
    q = Q[kind]
    if k < 0:
        return dict(crease=0, bow=0, sides=0, halve=0, tip=0, pk=None)
    a, b = q[min(k, len(q) - 1)]
    s = dict(crease=1, bow=180, sides=180, halve=180, tip=0, pk=None)
    if a == "s":
        s.update(sides=b, halve=0)
    elif a == "h":
        s.update(halve=b)
    elif a == "t":
        s.update(tip=b)
    elif a == "p":
        s.update(pk=min(k - (len(q) - 3), 2) if k >= len(q) - 3 else b)
    else:
        s.update(crease=a, bow=b, sides=0, halve=0)
    return s


# ---------------------------------------------------------------- flat origami
def clip(poly, n, c):
    """keep the part of a convex polygon where n.p <= c"""
    out = []
    for i in range(len(poly)):
        p, q = poly[i], poly[(i + 1) % len(poly)]
        a, b = n @ p - c, n @ q - c
        if a <= 1e-9:
            out.append(p)
        if (a < -1e-9 and b > 1e-9) or (a > 1e-9 and b < -1e-9):
            out.append(p + (q - p) * (a / (a - b)))
    return np.array(out) if len(out) > 2 else None


class Face:
    __slots__ = ("poly", "M", "hinges")

    def __init__(s, poly, M, hinges=()):
        s.poly, s.M, s.hinges = poly, M, tuple(hinges)      # paper polygon, paper->sheet 3x3, crease lines (n, c) in paper


def split(faces, n, c):
    """cut every face along the sheet line n.p = c; returns (still, moving) with moving on the n.p > c side"""
    n = np.asarray(n, float)
    still, move = [], []
    for f in faces:
        R, t = f.M[:2, :2], f.M[:2, 2]
        pn, pc = R.T @ n, c - n @ t
        a, b = clip(f.poly, pn, pc), clip(f.poly, -pn, -pc)
        hit = a is not None and b is not None
        if a is not None:
            still.append(Face(a, f.M, f.hinges + (((pn, pc),) if hit else ())))
        if b is not None:
            move.append(Face(b, f.M, f.hinges + (((pn, pc),) if hit else ())))
    return still, move


def reflect(n, c):
    n = np.asarray(n, float)
    M = np.eye(3)
    M[:2, :2] = np.eye(2) - 2 * np.outer(n, n)
    M[:2, 2] = 2 * c * n
    return M


def rot3(n, c, deg):
    """rotation of the sheet plane about the line n.p = c towards the viewer: 4x4 on (x, y, z towards viewer, 1)"""
    n = np.asarray(n, float)
    t = np.radians(deg)
    M = np.eye(4)
    nn = np.outer(n, n)
    M[:2, :2] = np.eye(2) + (np.cos(t) - 1) * nn
    M[:2, 2] = -np.sin(t) * n
    M[2, :2] = np.sin(t) * n
    M[2, 2] = np.cos(t)
    M[:2, 3] = c * n - c * np.cos(t) * n
    M[2, 3] = -c * np.sin(t)
    return M


def sheet(h, half, st):
    """list of (Face, 4x4 sheet->solid, angle, role) in drawing order"""
    P = np.array([[-half, 0], [half, 0], [half, h], [-half, h]], float)
    faces = [Face(P, np.eye(3))]
    out = []
    I = np.eye(4)
    for key, folds in (("bow", [((0, 1), h * .5)]), ("sides", [((-1, 0), half * .56), ((1, 0), half * .56)]), ("halve", [((0, 1), h * .25)])):
        a = st[key]
        if a <= 0:
            break
        flying = []
        for n, c in folds:
            still, move = split(faces, n, c)
            if a >= 180:
                R = reflect(n, c)
                faces = still + [Face(m.poly, R @ m.M, m.hinges) for m in move[::-1]]
            else:
                faces = still
                flying.append((move, rot3(n, c, a)))
        if a < 180:
            out = [(f, I, 0, "still") for f in faces]
            for mv, R in flying:
                out += [(f, R, a, "fly") for f in mv]
            return out, [f for f, *_ in out]
    return [(f, I, 0, "still") for f in faces], faces


# ---------------------------------------------------------------- pictures
@lru_cache(None)
def tex(name, hpx):
    """a drawing reduced to hpx pixels of height, premultiplied float"""
    im = cv2.imread(str(C / f"{name}.png"), cv2.IMREAD_UNCHANGED)
    hpx = min(int(hpx), im.shape[0])
    a = im[..., 3:].astype(np.float32) / 255
    p = np.dstack([im[..., :3].astype(np.float32) / 255 * a, a])
    return cv2.resize(p, (max(2, round(im.shape[1] * hpx / im.shape[0])), hpx), interpolation=cv2.INTER_AREA)


@lru_cache(None)
def hatch(h, w, gap, seed=3, slope=.62):
    """pen hatching, 0..1 ink"""
    r = np.random.default_rng(seed)
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    wob = cv2.resize(r.standard_normal((h // 40 + 2, w // 40 + 2)).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC)
    ph = (x * slope + y) / gap + wob * .22
    brk = cv2.resize(r.random((h // 14 + 2, w // 30 + 2)).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC)
    l = np.abs(ph - np.round(ph)) * gap
    return np.clip(1.15 - l / max(gap * .17, .6), 0, 1) * np.clip((brk - .16) * 6, 0, 1)


class Layer:
    """a premultiplied RGBA canvas at SS size with a view (3x3: base frame -> canvas)"""

    def __init__(s, V, ss):
        s.V, s.ss = V, ss
        s.c = np.zeros((H * ss, W * ss, 4), np.float32)

    def quad(s, T, Hm, poly_scr, shade=None, ink=None, inkw=0, sway=None):
        """put texture T (premult) through homography Hm (texture px -> base frame), only inside polygon"""
        M = s.V @ Hm
        pts = (s.V @ np.c_[poly_scr, np.ones(len(poly_scr))].T).T
        pts = pts[:, :2] / pts[:, 2:]
        x0, y0 = np.floor(pts.min(0)).astype(int) - 3
        x1, y1 = np.ceil(pts.max(0)).astype(int) + 4
        x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, W * s.ss), min(y1, H * s.ss)
        if x1 <= x0 or y1 <= y0:
            return
        T0 = np.array([[1, 0, -x0], [0, 1, -y0], [0, 0, 1]], float)
        w = cv2.warpPerspective(T, T0 @ M, (x1 - x0, y1 - y0), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
        m = np.zeros((y1 - y0, x1 - x0), np.uint8)
        cv2.fillConvexPoly(m, np.round((pts - [x0, y0]) * 16).astype(np.int32), 255, cv2.LINE_AA, 4)
        w = w * (m[..., None].astype(np.float32) / 255)
        if shade is not None:
            w = shade(w, x0, y0)
        for a, b in ink or ():
            q = (s.V @ np.c_[np.array([a, b]), np.ones(2)].T).T
            q = q[:, :2] / q[:, 2:] - [x0, y0]
            l = np.zeros(m.shape, np.uint8)
            cv2.line(l, *[tuple(np.round(v * 16).astype(int).tolist()) for v in q], 255, max(1, round(inkw * SS * s.V[0, 0] / SS)), cv2.LINE_AA, 4)
            k = (l.astype(np.float32) / 255 * .9)[..., None]
            w[..., :3] = w[..., :3] * (1 - k) + np.array([.09, .055, .08], np.float32) * k * w[..., 3:]
        d = s.c[y0:y1, x0:x1]
        d *= 1 - w[..., 3:]
        d += w


def homog(src, dst):
    return cv2.getPerspectiveTransform(np.float32(src), np.float32(dst)).astype(float)


def solve_h(src, dst):
    """exact homography in double precision from 4 points"""
    B, r = [], []
    for (x, y), (u, v) in zip(src, dst):
        B += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]
        r += [u, v]
    return np.append(np.linalg.solve(np.array(B), np.array(r)), 1).reshape(3, 3)


# ---------------------------------------------------------------- one commuter
AMB = np.array([.86, 1.0, 1.13], np.float32)       # sun on a panel, BGR
VIO = np.array([.86, .60, .66], np.float32)        # violet shade on a panel


class Person:
    def __init__(s, name, x, y, h, start, kind):
        s.name, s.h, s.start, s.kind = name, h, start, kind
        s.X, s.d, s.s = ground(x, y)
        im = cv2.imread(str(C / f"{name}_f.png"), cv2.IMREAD_UNCHANGED)
        s.half = h * im.shape[1] / im.shape[0] / 2
        s.x, s.y = x, y

    def world(s, p):
        """sheet solid (x, y, z towards us) -> metres"""
        p = np.asarray(p, float)
        return np.stack([s.X + p[..., 0], p[..., 1], s.d - p[..., 2]], -1)

    def maps(s, f, R, T, tip, shadow):
        th, tw = T.shape[:2]
        c = np.array([[0, 0], [tw, 0], [tw, th], [0, th]], float)
        paper = np.c_[(c[:, 0] / tw * 2 - 1) * s.half, (1 - c[:, 1] / th) * s.h]
        L = R @ np.array([[1, 0, 0], [0, 1, 0], [0, 0, 0], [0, 0, 1.]]) @ f.M              # paper(x, y, 1) -> solid
        if tip:
            t = np.radians(tip)                    # falls over backwards about its lower edge
            Rt = np.eye(4); Rt[1, 1], Rt[1, 2], Rt[2, 1], Rt[2, 2] = np.cos(t), np.sin(t), -np.sin(t), np.cos(t)
            L = Rt @ L

        def put(p):
            q = (L @ np.c_[p, np.ones(len(p))].T).T[:, :3]
            w = s.world(q)
            if shadow:
                y = np.maximum(w[:, 1], 0)
                w = np.stack([w[:, 0] + LX * y, np.zeros(len(w)), np.maximum(w[:, 2] + LD * y, .35)], -1)
            return proj(w)
        # homography from four points of the face itself keeps everything in front of the camera
        bb = np.array([[f.poly[:, 0].min(), f.poly[:, 1].min()], [f.poly[:, 0].max(), f.poly[:, 1].min()],
                       [f.poly[:, 0].max(), f.poly[:, 1].max()], [f.poly[:, 0].min(), f.poly[:, 1].max()]])
        tx = np.c_[(bb[:, 0] / s.half + 1) / 2 * tw, (1 - bb[:, 1] / s.h) * th]
        return solve_h(tx, put(bb)), put(f.poly), put

    def draw(s, lay, k, zoom, shadow=False, dev=0):
        st = state(s.kind, k)
        if st["pk"] is not None:
            return s.packet(lay, st["pk"], zoom, shadow)
        px = int(s.h * s.s * SS * zoom * 1.25)
        T = {1: tex(f"{s.name}_f", px), -1: tex(f"{s.name}_b", px)}
        parts, _ = sheet(s.h, s.half, st)
        fly = [q for q in parts if q[3] == "fly"]
        still = [q for q in parts if q[3] == "still"]
        if fly:                                     # does the flap show its other side yet?
            groups = {}
            for q in fly:
                groups.setdefault(id(q[1]), []).append(q)
            fl = []
            for g in groups.values():
                H0, P0, _ = s.maps(g[0][0], g[0][1], T[1], st["tip"], False)
                area = np.sum(P0[:, 0] * np.roll(P0[:, 1], -1) - np.roll(P0[:, 0], -1) * P0[:, 1])
                base = np.linalg.det(g[0][0].M[:2, :2])
                fl += g if area * base < 0 else g[::-1]
            fly = fl
        for f, R, ang, role in still + fly:
            Hm, P, put = s.maps(f, R, T[1], st["tip"], shadow)
            ar = np.sum(P[:, 0] * np.roll(P[:, 1], -1) - np.roll(P[:, 0], -1) * P[:, 1])
            side = 1 if ar < 0 else -1              # paper is y-up, the frame is y-down
            if abs(ar) < 1.5:
                continue
            if shadow:
                lay.quad(T[1], Hm, P)
                continue
            light, sh = 1.0, 0.0
            if role == "fly":
                if side * np.linalg.det(f.M[:2, :2]) > 0:
                    sh = min(1, ang / 60) * .75      # we look at the underside, in shade
                else:
                    light = 1 + .20 * np.sin(np.radians(min(ang, 180)))     # its top catches the sun
                    sh = .22 * max(0, (ang - 120) / 60)
            elif st["bow"] or st["sides"]:
                sh = .0
            if role == "still" and fly:
                sh = max(sh, .38 * np.sin(np.radians(min(fly[0][2], 180)) * .5) ** 2)

            def shade(w, x0, y0, light=light, sh=sh):
                w = w.copy()
                if light > 1:
                    w[..., :3] *= 1 + (AMB * light - 1) * min(1, (light - 1) * 6)
                if sh > 0:
                    w[..., :3] *= 1 + (VIO - 1) * sh
                    hh = hatch(H * SS, W * SS, max(5.0, 7.5 * zoom))[y0:y0 + w.shape[0], x0:x0 + w.shape[1]]
                    w[..., :3] *= 1 - (hh * .42 * sh)[..., None]
                w[..., :3] = np.minimum(w[..., :3], w[..., 3:])
                return w
            ink = []
            for pn, pc in f.hinges:                  # the creases that bound this face
                e = [p for p in f.poly if abs(pn @ p - pc) < 1e-6]
                if len(e) == 2:
                    ink.append(put(np.array(e)))
            lay.quad(T[side], Hm, P, shade, ink, max(1.2, s.s * .0062) * SS)
        if not shadow and st["crease"] and st["bow"] < 30 and k >= 0:
            s.glint(lay, st["crease"], zoom)

    def glint(s, lay, t, zoom):
        """the crease draws itself, dead straight, before anything moves"""
        T = tex(f"{s.name}_f", int(s.h * s.s * SS * zoom * 1.25))
        a = T[int(T.shape[0] * .5), :, 3] > .5
        xs = np.where(a)[0]
        l, r = (xs[0] / T.shape[1] * 2 - 1) * s.half, (xs[-1] / T.shape[1] * 2 - 1) * s.half
        p = proj(s.world(np.array([[l, s.h * .5, .002], [l + (r - l) * t, s.h * .5, .002]])))
        line(lay, p, max(1.0, s.s * .0045), (.80, .97, 1.0), 1.0)
        line(lay, p + [0, max(1.0, s.s * .0052)], max(.8, s.s * .0035), (.12, .06, .10), .8)

    def packet(s, lay, j, zoom, shadow):
        T = tex(f"{s.name}_p", int(.42 * s.s * SS * zoom * 1.4))
        w = 2 * s.half * .56 * 1.28
        sx, sy = {0: (1.06, .86), 1: (.985, 1.04), 2: (1, 1)}[j]
        asp = T.shape[0] / T.shape[1]
        wp = w * s.s * sx
        hp = wp / sx * asp * (.50 + .30 * min(1, (s.y - YH) / 900)) * sy
        x, y = s.x, s.y + 3
        P = np.array([[x - wp / 2, y - hp], [x + wp / 2, y - hp], [x + wp / 2, y], [x - wp / 2, y]])
        th, tw = T.shape[:2]
        if shadow:                                   # low block: a short shadow to the right
            z = .10
            g = []
            for (u, v) in ((-w / 2, 0), (w / 2, 0), (w / 2, w * .95), (-w / 2, w * .95)):
                for q in (0, z):
                    g.append(proj(np.array([s.X + u + LX * q * 1.5, 0, s.d + v + LD * q * 1.5])))
            hull = cv2.convexHull(np.float32(g))[:, 0].astype(float)
            one = np.ones((8, 8, 4), np.float32)
            lo, hi = hull.min(0), hull.max(0)
            lay.quad(one, homog([[0, 0], [8, 0], [8, 8], [0, 8]], [lo - 9, [hi[0] + 9, lo[1] - 9], hi + 9, [lo[0] - 9, hi[1] + 9]]), hull)
            return
        lay.quad(T, homog([[0, 0], [tw, 0], [tw, th], [0, th]], P), P + [[-2, -2], [2, -2], [2, 2], [-2, 2]])


def line(lay, p, w, col, a):
    q = (lay.V @ np.c_[p, np.ones(2)].T).T
    q = q[:, :2] / q[:, 2:]
    m = np.zeros(lay.c.shape[:2], np.uint8)
    cv2.line(m, *[tuple(np.round(v * 16).astype(int).tolist()) for v in q], 255, max(1, round(w * lay.V[0, 0])), cv2.LINE_AA, 4)
    k = (m.astype(np.float32) / 255 * a)[..., None]
    lay.c *= 1 - k
    lay.c += np.dstack([k * col[0], k * col[1], k * col[2], k])


def dust(lay, s, j, zoom):
    """a few drawn strokes of dust as the packet lands (j frames after)"""
    if not 0 <= j < 6:
        return
    r = np.random.default_rng(int(s.x))
    t = (j // 2 * 2 + 1) / 6
    for i in range(9):
        sg = -1 if i % 2 else 1
        w = s.half * .8 * s.s
        x = s.x + sg * (w + (12 + 40 * r.random()) * t * s.s / 300)
        y = s.y - (4 + 34 * r.random() * t) * s.s / 300 - (i // 2) * s.s * .008
        L = (16 * (1 - t) + 3) * s.s / 300
        line(lay, np.array([[x, y], [x + sg * L, y - L * .35]]), max(1, s.s / 300 * 1.5), (.62, .86, 1.0), .75 * (1 - t))


# ---------------------------------------------------------------- the old woman
LH = dict(eyes=None)


def lady_box():
    X, d, s = ground(LADY["x"], LADY["y"])
    return s * LADY["h"], s


@lru_cache(None)
def lady_tex(eye):
    p = A / "work" / f"lady_{eye}.png"
    im = cv2.imread(str(p), cv2.IMREAD_UNCHANGED)
    a = im[..., 3:].astype(np.float32) / 255
    return np.dstack([im[..., :3].astype(np.float32) / 255 * a, a])


def lady(lay, f, zoom, shadow=False):
    eye = "down" if f < 50 else "half" if f < 52 else "eyes"
    T = lady_tex(eye)
    h, s = lady_box()
    th, tw = T.shape[:2]
    w = h * tw / th
    x, y = LADY["x"], LADY["y"]
    tws = f // 3
    if not shadow:                                   # hem and loose hair move a little, on threes
        yy, xx = np.mgrid[0:th, 0:tw].astype(np.float32)
        v = yy / th
        hem = np.clip((v - .50) / .36, 0, 1) ** 2 * (v < .865)
        edge = np.exp(-((v - .125) / .030) ** 2) * np.clip((np.abs(xx / tw - .5) - .135) / .05, 0, 1)
        dx = 5.0 * hem * np.sin(tws * .85 + v * 7) + 5.5 * edge * np.sin(tws * 1.25 + xx * .03)
        T = cv2.remap(T, xx + dx, yy, cv2.INTER_LINEAR)
    P = np.array([[x - w / 2, y - h], [x + w / 2, y - h], [x + w / 2, y], [x - w / 2, y]])
    if shadow:
        X, d, _ = ground(x, y)
        hm = LADY["h"]; hw = w / 2 / s
        g = [proj(np.array([X + u + LX * v, 0, max(d + LD * v, .4)])) for u, v in ((-hw, hm), (hw, hm), (hw, 0), (-hw, 0))]
        lay.quad(T, homog([[0, 0], [tw, 0], [tw, th], [0, th]], g), np.array(g))
        return
    lay.quad(T, homog([[0, 0], [tw, 0], [tw, th], [0, th]], P), P)


# ---------------------------------------------------------------- the place
@lru_cache(None)
def plate():
    p = A / "work" / "plate_clean.png"
    return cv2.imread(str(p)).astype(np.float32) / 255


@lru_cache(None)
def zones():
    """where the picture lives: sea, leaf light on the floor, flowers (masks on the 2160x3840 plate)"""
    h, w = 3840, 2160
    def poly(*ps):
        m = np.zeros((h, w), np.uint8)
        for p in ps:
            cv2.fillPoly(m, [np.array(p, np.int32) * 2], 255)
        return m
    sea = poly([[403, 584], [850, 584], [850, 672], [403, 672]])
    sea = cv2.subtract(sea, poly([[637, 570], [742, 612], [850, 612], [850, 560], [637, 560]], [[778, 560], [800, 560], [800, 700], [778, 700]], [[799, 560], [824, 560], [824, 700], [799, 700]]))
    leaf = poly([[0, 1240], [445, 726], [560, 726], [430, 1000], [420, 1300], [330, 1500], [300, 1920], [0, 1920]])
    flow = poly([[905, 1130], [1080, 1130], [1080, 1800], [905, 1800]])
    f = lambda m, s: cv2.GaussianBlur(m, (0, 0), s).astype(np.float32) / 255
    return f(sea, 3), f(leaf, 24), f(flow, 30)


@lru_cache(4)
def living(f):
    P = plate()
    sea, leaf, flow = zones()
    h, w = P.shape[:2]
    out = P.copy()
    t2, t3 = f // 2, f // 3
    # sea: rows of light slide a little, different every two frames, and small strokes of sun come and go
    y0, y1, x0, x1 = 1150, 1350, 790, 1710
    r = np.random.default_rng(100 + t2)
    rows = np.repeat(np.cumsum(r.standard_normal((y1 - y0) // 5 + 1)) * 0 + r.uniform(-1, 1, (y1 - y0) // 5 + 1), 5)[:y1 - y0]
    yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    amp = 3 + 9 * (yy - y0) / (y1 - y0)
    reg = cv2.remap(P, xx + amp * rows[:, None].astype(np.float32), yy, cv2.INTER_LINEAR)
    st = np.zeros((y1 - y0, x1 - x0), np.uint8)
    for _ in range(46):
        v = r.random() ** .8
        y = int(8 + v * (y1 - y0 - 14)); cx = 985 - x0 + r.standard_normal() * (55 + 70 * v)
        L = r.uniform(5, 16) * (.6 + v)
        cv2.line(st, (int(cx - L), y), (int(cx + L), y), 255, 2 if v < .6 else 3, cv2.LINE_AA)
    k = (st.astype(np.float32) / 255 * .85)[..., None]
    reg = reg * (1 - k) + np.array([.62, .93, 1.0], np.float32) * k
    m = sea[y0:y1, x0:x1, None]
    out[y0:y1, x0:x1] = out[y0:y1, x0:x1] * (1 - m) + reg * m
    # leaf light on the floor and the flowers: the drawing leans a few pixels, on threes
    s = 8
    yy, xx = np.mgrid[0:h // s, 0:w // s].astype(np.float32) * s
    a = t3 * .72
    dl = 9 * np.sin(yy / 150 + a) * np.sin(xx / 170 - a * .7) + 5 * np.sin(yy / 61 - a * 1.3 + xx / 90)
    df = 4.5 * np.sin(a * 1.25 + yy / 260 + xx / 420)
    lm, fm = (cv2.resize(q, (w // s, h // s), interpolation=cv2.INTER_AREA) for q in (leaf, flow))
    dx = cv2.resize(dl * lm + df * fm, (w, h), interpolation=cv2.INTER_LINEAR)
    dy = cv2.resize(dl * .3 * lm + df * .35 * fm, (w, h), interpolation=cv2.INTER_LINEAR)
    Y0 = 1440
    yy, xx = np.mgrid[Y0:h, 0:w].astype(np.float32)
    out[Y0:] = cv2.remap(out, xx + dx[Y0:], yy + dy[Y0:], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    return out


FLOOR = np.array([[445, 722], [846, 722], [850, 945], [893, 945], [893, 1010], [918, 1078], [932, 1078], [932, 1302], [955, 1302], [918, 1420],
                  [945, 1470], [945, 1612], [975, 1626], [966, 1652], [937, 1690], [1010, 1765], [1037, 1740], [1037, 1920], [0, 1920], [0, 1215]], float)


@lru_cache(None)
def floor_mask():
    m = np.zeros((3840, 2160), np.uint8)
    cv2.fillPoly(m, [np.round(FLOOR * 2 * 16).astype(np.int32)], 255, cv2.LINE_AA, 4)
    return m.astype(np.float32) / 255


def view(f):
    """starts on the whole queue, pushes to the old woman while the last three fold, settles before she looks up"""
    t = np.clip((f - 17) / (51 - 17), 0, 1)
    e = t * t * t * (t * (6 * t - 15) + 10)
    z0 = 1.10 + .012 * min(f, 20) / 20
    z = z0 + (1.43 + .014 * max(0, f - 48) / 18 - z0) * e
    hx, hy = LADY["x"], LADY["y"] - lady_box()[0] * .885      # her eyes, in the frame
    ax, ay = (hx - 58) * z0, (hy - 138) * z0                  # first framing: left edge at 58, top at 138
    tx, ty = ax + (266 - ax) * e, ay + (716 - ay) * e
    V = np.array([[z, 0, tx - z * hx], [0, z, ty - z * hy], [0, 0, 1]], float)
    V[0, 2] = min(0, max(V[0, 2], W - z * W)); V[1, 2] = min(0, max(V[1, 2], H - z * H))
    return np.diag([SS, SS, 1.0]) @ V, z


def floor_creases(img, V1, z, f, fm):
    """a dead-straight crease of light draws itself across the platform under each of them, just before they fold, and stays"""
    for p in people():
        k = f - (p.start - 3)
        if k < 0:
            continue
        g = min(1, (k + 1.6) / 4.2)                             # it runs from the sea side to the train side
        y = p.y - 1
        xr, xl = 1080.0, 445 - (y - 722) * .905 - 6
        P = np.array([[xr, y], [xr + (xl - xr) * g, y]])
        q = (V1 @ np.c_[P, np.ones(2)].T).T[:, :2]
        glow = max(0.0, 1 - max(0, k - 3) / 9)
        w = max(1.0, p.s * .0052) * z
        for off, wd, col, al in ((w * .95, w * .9, (.24, .10, .20), .62), (0, w * (1 + 1.1 * glow), (.70, .95, 1.0), .42 + .58 * glow)):
            m = np.zeros(img.shape[:2], np.uint8)
            c = [tuple(np.round((v + [0, off]) * 16).astype(int).tolist()) for v in q]
            cv2.line(m, *c, 255, max(1, round(wd)), cv2.LINE_AA, 4)
            a = (m.astype(np.float32) / 255 * al * fm)[..., None]
            img *= 1 - a
            img += a * np.array(col, np.float32)
        if glow > 0:                                            # its light lies on the floor beside it
            y0, y1 = int(q[0, 1] - 26 * z), int(q[0, 1] + 26 * z)
            y0c, y1c = max(y0, 0), min(y1, H)
            x0, x1 = int(max(0, min(q[:, 0]))), int(min(W, max(q[:, 0])))
            if y1c > y0c and x1 > x0:
                v = np.exp(-((np.arange(y0c, y1c) - q[0, 1]) / (8.5 * z)) ** 2).astype(np.float32)[:, None] * .34 * glow * fm[y0c:y1c, x0:x1]
                r = img[y0c:y1c, x0:x1]
                r += (np.array([.35, .72, 1.0], np.float32) - r * .35) * v[..., None]
    return img


PP = None


def people():
    global PP
    if PP is None:
        PP = [Person(*p) for p in PEOPLE]
    return PP


@lru_cache(None)
def prop(name, hpx):
    return tex(name, hpx)


PROPS = [("basket", 722, 1322, .26, "dress"), ("case", 628, 1510, .29, "gent")]


def frame(f):
    V, z = view(f)
    V1 = np.diag([1 / SS, 1 / SS, 1.0]) @ V
    P0 = living(f)
    k = P0.shape[1] / W
    big = cv2.warpPerspective(P0, V @ np.diag([1 / k, 1 / k, 1.0]), (W * SS, H * SS), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    bg = cv2.resize(big, (W, H), interpolation=cv2.INTER_AREA).astype(np.float32)
    del big
    np.clip(bg, 0, 1, out=bg)
    fm = cv2.warpPerspective(floor_mask(), V1 @ np.diag([.5, .5, 1.0]), (W, H), flags=cv2.INTER_LINEAR)
    # shadows on the floor
    sl = Layer(V1, 1)
    for p in people():
        p.draw(sl, f - p.start, z, shadow=True)
    lady(sl, f, z, shadow=True)
    for n, x, y, hm, _ in PROPS:
        T = tex(n, 300); X, d, s = ground(x, y); hw = hm * T.shape[1] / T.shape[0] / 2
        g = np.array([proj(np.array([X + u + LX * v, 0, d + LD * v])) for u, v in ((-hw, hm), (hw, hm), (hw, 0), (-hw, 0))])
        sl.quad(T, homog([[0, 0], [T.shape[1], 0], [T.shape[1], T.shape[0]], [0, T.shape[0]]], g), g)
    m = cv2.GaussianBlur(np.clip(sl.c[..., 3], 0, 1), (0, 0), .8) * fm
    hh = cv2.warpPerspective(hatch(H, W, 4.6, 8, -.42), np.diag([z, z, 1.0]), (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    sh = np.array([.80, .43, .47], np.float32)[None, None] * (1 - .30 * hh[..., None])
    m = m[..., None]
    bg = bg * (1 - m) + (bg * sh + np.array([.045, .0, .015], np.float32)) * m
    bg = floor_creases(bg, V1, z, f, fm)
    # people, far to near
    lay = Layer(V, SS)
    order = [(p.d, "p", p) for p in people()] + [(ground(x, y)[1], "o", (n, x, y, hm)) for n, x, y, hm, _ in PROPS]
    for _, kind, p in sorted(order, key=lambda q: -q[0]):
        if kind == "p":
            j = f - p.start
            p.draw(lay, j, z)
            dust(lay, p, j - (len(Q[p.kind]) - 3), z)
        else:
            n, x, y, hm = p
            s = ground(x, y)[2]; T = tex(n, int(hm * s * SS * z * 1.3)); th, tw = T.shape[:2]
            h = hm * s; w = h * tw / th
            Pq = np.array([[x - w / 2, y - h], [x + w / 2, y - h], [x + w / 2, y], [x - w / 2, y]])
            lay.quad(T, homog([[0, 0], [tw, 0], [tw, th], [0, th]], Pq), Pq)
    lady(lay, f, z)
    c = cv2.resize(lay.c, (W, H), interpolation=cv2.INTER_AREA)
    out = bg * (1 - c[..., 3:]) + c[..., :3]
    if f >= LAST:                                    # and then the same line starts on her, clipped to her outline
        only = Layer(V1, 1)
        lady(only, f, z)
        h, s = lady_box()
        g = min(1, (f - LAST + 1.2) / 5)
        xl, xr = LADY["x"] - h * .125, LADY["x"] + h * .125
        P = np.array([[xl, LADY["y"] - h * .5], [xl + (xr - xl) * g, LADY["y"] - h * .5]])
        q = (V1 @ np.c_[P, np.ones(2)].T).T[:, :2]
        for off, wd, col, al in ((3.6, 2, (.12, .06, .10), .85), (0, 4, (.80, .97, 1.0), 1.0)):
            m = np.zeros((H, W), np.uint8)
            cv2.line(m, *[tuple(np.round((v + [0, off]) * 16).astype(int).tolist()) for v in q], 255, wd, cv2.LINE_AA, 4)
            m = m.astype(np.float32) / 255
            if wd == 4:
                gl = cv2.GaussianBlur(m, (0, 0), 7) * only.c[..., 3]
                out += (np.array([.30, .68, 1.0], np.float32) - out * .3) * (gl * 1.5)[..., None]
            m = (m * only.c[..., 3] * al)[..., None]
            out = out * (1 - m) + np.array(col, np.float32) * m
    return (np.clip(out, 0, 1) * 255 + .5).astype(np.uint8)


sys.path.insert(0, str(A.parents[2] / "art/lib/dust_light"))


def done(f):
    import dust_light as dl
    return dl.comp(frame(f), f + 30, "dust_fine:0.8")


def job(f):
    p = A / "work" / "fr" / f"{f:03d}.png"
    cv2.imwrite(str(p), done(f))
    return f


if __name__ == "__main__":
    if sys.argv[1] == "still":
        for f in map(int, sys.argv[3:]):
            cv2.imwrite(str(A / "work" / f"{sys.argv[2]}_{f:03d}.png"), done(f))
    else:
        (A / "work" / "fr").mkdir(exist_ok=True)
        with Pool(int(sys.argv[3]) if len(sys.argv) > 3 else 5) as p:
            for _ in p.imap_unordered(job, range(N)):
                pass
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-framerate", "24", "-i", str(A / "work/fr/%03d.png"), "-c:v", "libx264", "-crf", "10",
                        "-preset", "slow", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
                        "-vf", "scale=out_color_matrix=bt709:out_range=tv", sys.argv[2]], check=True)
