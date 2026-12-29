"""s09d engine: drawn cels standing on a painted platform, folded as rigid flat paper in one true perspective.

World in metres. Camera 1.55 m above the platform, looking level: horizon y=540, centre x=576, focal length F px.
Every person is a sheet in the plane Z=Z0. Every panel of a fold is a flat quad; its shadow is the same quad
projected along the sun onto the ground. Nothing here can bend.
"""
import cv2
import numpy as np

W, H = 1080, 1920
F, CX, CY, CAM = 2317.0, 576.0, 540.0, 1.55
SUN = (1.15, 0.45)          # a point y metres up throws its shadow 1.15y to the right and 0.45y towards us
SHADOW = np.array([1.02, 0.62, 0.53], np.float32)  # measured from the painted shadows, BGR
VIOLET = np.array([1.16, 0.60, 0.74], np.float32)
CREAM = np.array([178, 228, 255], np.float32)
INK = np.array([38, 24, 30], np.float32)
SS = 2


def proj(p):
    x, y, z = p
    return (CX + F * x / z, CY + F * (CAM - y) / z)


def over(dst, rgba, x0=0, y0=0):
    """premultiplied float rgba (0-255, a 0-1) over uint8/float dst, in place"""
    h, w = rgba.shape[:2]
    X0, Y0, X1, Y1 = max(x0, 0), max(y0, 0), min(x0 + w, dst.shape[1]), min(y0 + h, dst.shape[0])
    if X1 <= X0 or Y1 <= Y0:
        return
    s = rgba[Y0 - y0:Y1 - y0, X0 - x0:X1 - x0]
    d = dst[Y0:Y1, X0:X1]
    d[:] = d * (1 - s[..., 3:]) + s[..., :3]


def load(path):
    im = cv2.imread(path, cv2.IMREAD_UNCHANGED).astype(np.float32)
    a = np.clip((im[..., 3:] / 255 - 0.12) / 0.8, 0, 1)
    return np.dstack([im[..., :3] * a, a])


def ink_down(pm, scale):
    """shrink a premultiplied cel and keep its ink: thin lines would wash out, so lean on the darkest neighbour first"""
    if scale >= 0.98:
        return pm
    n = 1 / scale
    k = max(2, int(round(n * 0.62)))
    dark = pm.copy()
    solid = pm[..., 3] > 0.98
    er = cv2.erode(pm[..., :3], np.ones((k, k), np.uint8))
    amt = float(np.clip(0.16 * (n - 1), 0, 0.42))
    dark[..., :3] = np.where(solid[..., None], pm[..., :3] * (1 - amt) + er * amt, pm[..., :3])
    return cv2.resize(dark, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)


def grade(pm, gain=1.06, sat=1.16, lift=3.0):
    a = pm[..., 3:]
    c = pm[..., :3]
    y = (c * np.array([0.114, 0.587, 0.299], np.float32)).sum(2, keepdims=True)
    c = (y + (c - y) * sat) * gain + lift * a
    return np.dstack([np.clip(c, 0, 255 * a), a])


def hatch(shape, seed, angle=-32, gap=7.0, width=1.5, breaks=0.55):
    """pen hatching mask 0..1, straight strokes with small breaks"""
    h, w = shape
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    t = np.deg2rad(angle)
    u = xx * np.cos(t) + yy * np.sin(t)
    v = -xx * np.sin(t) + yy * np.cos(t)
    line = np.abs((v / gap) % 1 - 0.5) * gap
    m = np.clip(width / 2 + 0.5 - line, 0, 1)
    idx = np.floor(v / gap).astype(int)
    idx -= idx.min()
    ph = rng.uniform(0, 1, idx.max() + 1)[idx]
    ln = rng.uniform(60, 150, idx.max() + 1)[idx]
    m *= ((u / ln + ph) % 1 < breaks + 0.25)
    return m.astype(np.float32)


class Person:
    """One commuter: a drawn cel of known height standing at depth Z0, feet at X0."""

    def __init__(s, name, cel, height, z, xpx, extra=None, hw=0.085, seed=1):
        s.name, s.Hm, s.Z, s.seed = name, height, z, seed
        s.px = F / z                                  # pixels per metre at this depth
        s.X = (xpx - CX) / s.px
        pm = load(cel)
        ys, xs = np.where(pm[..., 3] > 0.3)
        s.bb = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
        s.tex = {"base": s._prep(pm)}
        for k, p in (extra or {}).items():
            s.tex[k] = s._prep(load(p))
        t = s.tex["base"]
        s.th, s.tw = t.shape[:2]
        s.m = s.th / s.Hm                             # texture px per metre
        s.xl, s.xr = s.tw / 2 - hw * s.th, s.tw / 2 + hw * s.th
        s.hw = hw * s.Hm
        s.back = s._back(t)
        s.rear = s._rear(t)

    def _prep(s, pm):
        x0, y0, x1, y1 = s.bb
        c = pm[y0:y1, x0:x1]
        want = s.Hm * s.px * 1.9
        return grade(ink_down(c, min(1.0, want / c.shape[0])))

    def _back(s, t):
        """the plain back of the paper: warm cream, the drawing bleeding through, mirrored by the fold itself"""
        a = t[..., 3:]
        c = np.where(a > 0.02, t[..., :3] / np.maximum(a, 0.02), 255)
        y = (c * np.array([0.114, 0.587, 0.299], np.float32)).sum(2, keepdims=True) / 255
        y = cv2.GaussianBlur(y, (0, 0), 1.1)[..., None]
        rng = np.random.default_rng(s.seed)
        n = cv2.GaussianBlur(rng.normal(0, 1, t.shape[:2]).astype(np.float32), (0, 0), 1.3)[..., None] * 9
        ink = np.clip((0.42 - y) / 0.34, 0, 1) * 0.42          # only the ink comes through, brown violet
        col = CREAM * (0.93 + 0.10 * np.clip(y * 1.4, 0, 1)) + n
        col = col * (1 - ink) + np.array([120, 96, 150], np.float32) * ink
        col = np.clip(c, 0, 255) * 0.09 + col * 0.93
        k = max(3, int(round(s.m / s.px * 2.2)))          # the cut edge keeps its ink outline
        rim = np.clip(a - cv2.erode(a[..., 0], np.ones((k, k), np.uint8))[..., None], 0, 1) * 0.8
        col = col * (1 - rim) + INK * rim
        return np.dstack([np.clip(col, 0, 255) * a, a])

    def _rear(s, t):
        """what faces away once the sides are folded behind: the back of the middle with the two sides lying on it"""
        r = s.back.copy()
        xl, xr = int(round(s.xl)), int(round(s.xr))
        w = t.shape[1]
        L = t[:, :xl][:, ::-1]                      # hinged at xl, lands on [xl, 2xl]
        R = t[:, xr:][:, ::-1]                      # hinged at xr, lands on [2xr-w, xr]
        for img, x0 in ((L, xl), (R, xr - R.shape[1])):
            x1 = min(x0 + img.shape[1], xr)
            xs = max(x0, xl)
            piece = img[:, xs - x0:x1 - x0]
            d = r[:, xs:x1]
            d[:] = d * (1 - piece[..., 3:]) + piece
        for x in (xl + L.shape[1], xr - R.shape[1]):
            if xl < x < xr:
                r[:, max(x - 2, 0):x + 1, :3] *= 0.35
        return r


    # ---- folds: lists of (texture, uv quad, world quad, shade 0..1, edges to ink)
    def quad(s, u0, v0, u1, v1, f):
        """texture rectangle -> world, through f(x, y) -> (x, y, towards camera)"""
        uv = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
        out = []
        for u, v in uv:
            x, y, t = f((u - s.tw / 2) / s.m, (s.th - v) / s.m)
            out.append((s.X + x, y, s.Z - t))
        return uv, out

    def panels(s, a=0, b=0, c=0, tip=0, key="base", lift=0.0):
        """a: sides fold behind. b: the bow, upper half comes down in front. c: half again. tip: falls forward."""
        r = np.deg2rad
        t = s.tex[key]
        P = []
        h1, h2 = s.Hm / 2, s.Hm / 4
        xl, xr = -s.hw, s.hw

        def side(x, y):
            if x > xr:
                d = x - xr
                return xr + d * np.cos(r(a)), y, -d * np.sin(r(a))
            if x < xl:
                d = xl - x
                return xl - d * np.cos(r(a)), y, -d * np.sin(r(a))
            return x, y, 0

        def tipped(g):
            def f(x, y):
                X, Y, T = g(x, y)
                k = r(tip)
                return X, Y * np.cos(k) - T * np.sin(k) + lift, T * np.cos(k) + Y * np.sin(k)
            return f

        if a < 90 and a > 0:
            sh = np.sin(r(a))
            P.append((t, *s.quad(0, 0, s.xl, s.th, side), 0.15 * sh, ""))
            P.append((t, *s.quad(s.xr, 0, s.tw, s.th, side), 0.95 * sh, ""))
        vtop = lambda y: s.th - y * s.m
        if a == 0:
            P.append((t, *s.quad(0, 0, s.tw, s.th, lambda x, y: (x, y, 0)), 0, ""))
            return P
        if b == 0:
            P.append((t, *s.quad(s.xl, 0, s.xr, s.th, tipped(side)), 0, "lr"))
            return P
        if c == 0:
            P.append((t, *s.quad(s.xl, vtop(h1), s.xr, s.th, side), 0.0, "lrt"))

            def bow(x, y):
                e = y - h1
                return x, h1 + e * np.cos(r(b)), e * np.sin(r(b)) + 0.004
            if b < 90:
                P.append((t, *s.quad(s.xl, 0, s.xr, vtop(h1), bow), 0.55 * np.sin(r(b)), "lrb"))
            else:
                P.append((s.back, *s.quad(s.xl, 0, s.xr, vtop(h1), bow), 0.75 * np.sin(r(b)), "lrb"))
            return P

        # stack of two, folded in half again: below stays, showing the back of the upper part
        def bowflat(x, y):
            return x, 2 * h1 - y, 0.006
        P.append((s.back, *s.quad(s.xl, 0, s.xr, vtop(h1 + h2), tipped(bowflat)), 0.0, "lrt"))

        def again(x, y):
            e = y - h2
            return x, h2 + e * np.cos(r(c)), e * np.sin(r(c)) + 0.012
        if c < 90:
            def again_f(x, y):
                X, Y, _ = bowflat(x, y)
                return again(X, Y)
            P.append((s.back, *s.quad(s.xl, vtop(h1 + h2), s.xr, vtop(h1), tipped(again_f)), 0.5 * np.sin(r(c)), "lrtb"))
        else:
            P.append((s.rear, *s.quad(s.xl, vtop(h1), s.xr, vtop(h2), tipped(again)),
                      0.7 * np.sin(r(c)) if tip == 0 else 0.35, "lrtb"))
        return P


def warp_panel(tex, uv, world, shade, edges, seed, line=2.0, view=None):
    pts = np.array([proj(p) for p in world], np.float32)
    if view:                                          # (zoom, dx, dy): the camera's push, drawn at full sharpness
        pts = pts * view[0] + np.array(view[1:], np.float32)
        line = line * view[0] ** 0.6
    x0, y0 = np.floor(pts.min(0) - 5).astype(int)
    x1, y1 = np.ceil(pts.max(0) + 5).astype(int)
    x0, y0, x1, y1 = max(x0, -400), max(y0, -400), min(x1, W + 400), min(y1, H + 400)
    w, h = (x1 - x0) * SS, (y1 - y0) * SS
    q = (pts - (x0, y0)) * SS
    M = cv2.getPerspectiveTransform(np.array(uv, np.float32), q.astype(np.float32))
    im = cv2.warpPerspective(tex, M, (w, h), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
    # cut dead straight along the quad
    m = np.zeros((h, w), np.uint8)
    cv2.fillConvexPoly(m, np.round(q * 16).astype(np.int32), 255, cv2.LINE_AA, 4)
    im *= (m.astype(np.float32) / 255)[..., None]
    if shade > 0.01:
        ht = hatch((h, w), seed, angle=-58, gap=11, width=2.2)
        k = 1 - shade * (1 - VIOLET) - (shade * ht)[..., None] * np.array([0.16, 0.30, 0.26], np.float32)
        im[..., :3] = np.minimum(im[..., :3] * k, 255 * im[..., 3:])
    al = im[..., 3:].copy()
    names = {"t": (0, 1), "r": (1, 2), "b": (2, 3), "l": (3, 0)}
    for e in edges:
        i, j = names[e]
        ink = np.zeros((h, w), np.uint8)
        cv2.line(ink, tuple(np.round(q[i] * 16).astype(int).tolist()), tuple(np.round(q[j] * 16).astype(int).tolist()), 255,
                 int(round(line * SS)), cv2.LINE_AA, 4)
        # ink only where there is paper beside it
        near = cv2.dilate(al[..., 0], np.ones((5, 5), np.uint8))
        k = (ink.astype(np.float32) / 255 * near)[..., None]
        im[..., :3] = im[..., :3] * (1 - k) + INK * k
        im[..., 3:] = im[..., 3:] * (1 - k) + k
        # a hairline of lit paper thickness just inside
        c = q.mean(0)
        nrm = (c - (q[i] + q[j]) / 2)
        nrm = nrm / (np.linalg.norm(nrm) + 1e-6) * line * SS * 1.05
        hl = np.zeros((h, w), np.uint8)
        cv2.line(hl, tuple(np.round((q[i] + nrm) * 16).astype(int).tolist()), tuple(np.round((q[j] + nrm) * 16).astype(int).tolist()),
                 255, int(round(1.3 * SS)), cv2.LINE_AA, 4)
        k = (hl.astype(np.float32) / 255 * al[..., 0] * (0.85 if e in "lt" else 0.5))[..., None]
        im[..., :3] = im[..., :3] * (1 - k) + CREAM * 1.03 * k
    im = cv2.resize(im, (x1 - x0, y1 - y0), interpolation=cv2.INTER_AREA)
    return im, x0, y0


def ground(world):
    """shadow quad of a panel on the platform"""
    return [(x + SUN[0] * y, 0.0, max(z - SUN[1] * y, 0.6)) for x, y, z in world]


def shadow_mask(panels, scale=0.5):
    """union of the panels' shadows, half size, 0 to 1"""
    w, h = int(W * scale), int(H * scale)
    out = np.zeros((h, w), np.float32)
    for tex, uv, world, *_ in panels:
        pts = np.array([proj(p) for p in ground(world)], np.float32) * scale
        if cv2.contourArea(pts) < 2:
            continue
        M = cv2.getPerspectiveTransform(np.array(uv, np.float32), pts)
        soft = cv2.GaussianBlur(tex[..., 3], (0, 0), max(2.0, tex.shape[0] / 260))
        al = cv2.warpPerspective(soft, M, (w, h), flags=cv2.INTER_LINEAR)
        cut = np.zeros((h, w), np.uint8)
        cv2.fillPoly(cut, [np.round(pts * 16).astype(np.int32)], 255, cv2.LINE_AA, 4)
        out = np.maximum(out, al * (cut.astype(np.float32) / 255))
    return out
