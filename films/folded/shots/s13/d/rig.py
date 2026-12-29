"""s13d: the room as an exact set of hinged flat panels. World units = pixels of the wide plate (1152x2048), z towards us.
Uses the film's shared fold renderer (art/lib/crease/fold.py) with one texture pair per panel and an off-centre camera."""
import os, sys
import cv2, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, "../../.."))
sys.path.insert(0, os.path.join(ROOT, "art/lib/crease"))
import fold as F

W, H = 1152, 2048
VP = (677.0, 836.0); FOC = 475.0                    # vanishing point and eye distance of the painted room
XL, XR, YT, YB = 282.0, 925.0, 400.0, 1302.0          # back wall: left, right, ceiling, counter's back edge
DL = FOC * (1 - (VP[0] - XL) / VP[0]); DR = FOC * (1 - (XR - VP[0]) / (W - VP[0]))
DT = FOC * (1 - (VP[1] - YT) / VP[1]); DB = FOC * (1 - (YB - VP[1]) / (H - VP[1]))


class Cam:
    """Eye at distance foc above vp. The picture point c sits at the frame point at (fractions), magnified zoom times."""
    def __init__(self, zoom=1.0, c=(576, 1024), vp=VP, foc=FOC, at=(0.5, 0.5)):
        self.zoom, self.c, self.vp, self.foc, self.at = zoom, c, vp, foc, at
    def matrix(self, w, h, Wo, Ho):
        s = Wo / W * self.zoom; f = self.foc
        a = s * (self.vp[0] - self.c[0]) + Wo * self.at[0]; b = s * (self.vp[1] - self.c[1]) + Ho * self.at[1]
        P = np.array([[s * f, 0, -a, a * f - s * f * self.vp[0]], [0, s * f, -b, b * f - s * f * self.vp[1]], [0, 0, -1, f]])
        return P, np.array([self.vp[0], self.vp[1], f]), 0.02 * f


class Facet(F.Facet):
    __slots__ = ("texobj", "th", "lit")


def panel(tex, back, quad3, moving=True, tags=None, th=None, lit=1.0):
    """tex, back: BGR pictures in the same pixels (back already as seen through, i.e. NOT mirrored).
    quad3: world positions of the texture's corners top-left, top-right, bottom-left."""
    h, w = tex.shape[:2]; o, a, b = (np.float64(q) for q in quad3)
    M = np.c_[(a - o) / w, (b - o) / h, o]
    f = Facet([(0, 0), (w, 0), (w, h), (0, h)], M, tags or ["cut"] * 4, "sheet", (), moving)
    f.texobj = F._Texture(tex, back); f.th = th; f.lit = lit
    return f


class Light(F.Light):
    """The film's light; `k` 0-1 is how much of it a panel feels (0 = a painting that already carries its own light)."""
    k = 1.0
    def panel(self, n, view):
        mul, add, dim = super().panel(n, view)
        return np.float32(1 + (mul - 1) * self.k), add * self.k, dim * self.k


class Scene(F.Scene):
    def __init__(self, under, under_scale=1.0, size=(1080, 1920), ss=2, light=None, thickness=2.0, gap=0.0, ink=1.0):
        blank = np.zeros((H, W, 3), np.uint8)
        super().__init__(blank, blank, thickness=thickness, size=size, ss=ss, light=light or Light(), under=under, ground_gap=gap, ink=ink)
        self.base_th, self.us, self.base_shadow = thickness, under_scale, self.light.shadow.copy()

    def _panel(self, f, *a):
        self.tex = f.texobj; self.th = self.base_th if f.th is None else f.th
        self.light.k = f.lit; self.light.shadow = 1 + (self.base_shadow - 1) * f.lit
        super()._panel(f, *a)
        self.th, self.light.k, self.light.shadow = self.base_th, 1.0, self.base_shadow

    def render(self, facets, cam, ground=1.0, down=True):
        """ground: strength of the shadows on the wood. Returns the frame, or the supersampled one with down=False."""
        ss = self.ss; self.W, self.H = Wo, Ho = self.size[0] * ss, self.size[1] * ss
        P, eye, near = cam.matrix(self.w, self.h, Wo, Ho); self.near = near; view = np.array([0, 0, 1.0])
        col = np.zeros((Ho, Wo, 3), np.uint8); cov = np.zeros((Ho, Wo), np.uint8); zb = np.zeros((Ho, Wo), np.float32)
        u = self.under; g0 = np.array([0, 0, -self.gap - 1.5]); k = 1 / self.us
        Hg = P @ np.array([[k, 0, -self.pad * k], [0, k, -self.pad * k], [0, 0, g0[2]], [0, 0, 1]])
        r = self._raster(Hg, np.float64([[0, 0], [u.shape[1], 0], [u.shape[1], u.shape[0]], [0, u.shape[0]]]), near)
        if r is not None:
            x0, y0, x1, y1, m = r[:5]
            sh = self._shadow(P, g0, view, facets, (x0, y0, x1, y1), near, None)
            c = self._warp(u, Hg, x0, y0, x1, y1, cv2.INTER_AREA if cam.zoom * Wo / W < self.us * .7 else cv2.INTER_CUBIC)
            if sh is not None:
                if self.wood_hatch is None: self.wood_hatch = F._hatching(u.shape[0], u.shape[1])
                hm = self._warp(self.wood_hatch, Hg, x0, y0, x1, y1, cv2.INTER_LINEAR).astype(np.float32)[..., None] / 255
                s = sh[..., None] * ground
                c = np.clip(c * (1 + s * (self.base_shadow - 1)) * (1 - s * hm * np.float32([.30, .45, .40])) + .5, 0, 255).astype(np.uint8)
            on = m > 0; col[y0:y1, x0:x1][on] = c[on]
        for f in facets: self._panel(f, P, eye, near, view, col, cov, zb, facets)
        return cv2.resize(col, self.size, interpolation=cv2.INTER_AREA) if ss > 1 and down else col
    wood_hatch = None
    pad = 0                                              # mirrored margin round the wood, in its own pixels


def rot(p, hinge, axis, deg):
    """Turn point p about the line through hinge along the unit axis."""
    p, hinge, k = (np.float64(v) for v in (p, hinge, axis)); t = np.radians(deg); v = p - hinge
    return hinge + v * np.cos(t) + np.cross(k, v) * np.sin(t) + k * (k @ v) * (1 - np.cos(t))


def proj(p, vp=VP, f=FOC):
    k = f / (f - p[2]); return (vp[0] + (p[0] - vp[0]) * k, vp[1] + (p[1] - vp[1]) * k)


def rectify(img, quad3, scale=(3, 3), size=None):
    """Lift a wall out of the painted perspective: picture -> flat texture. quad3 = its corners TL, TR, BL in the standing room."""
    o, a, b = (np.float64(q) for q in quad3); c = a + b - o
    w, h = (int(round(np.linalg.norm(a - o) * scale[0])), int(round(np.linalg.norm(b - o) * scale[1]))) if size is None else size
    src = np.float32([proj(q) for q in (o, a, c, b)]); dst = np.float32([[0, 0], [w, 0], [w, h], [0, h]])
    k = img.shape[1] / W
    return cv2.warpPerspective(img, cv2.getPerspectiveTransform(src * k, dst), (w, h), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)


# corners of the walls while the room still stands (near edge at z = depth), TL TR BL of each texture as seen from inside
def standing():
    return dict(left=((XL, YT, DL), (XL, YT, 0), (XL, YB, DL)), right=((XR, YT, 0), (XR, YT, DR), (XR, YB, 0)),
                top=((XL, YT, DT), (XR, YT, DT), (XL, YT, 0)), low=((XL, YB, 0), (XR, YB, 0), (XL, YB, DB)))


HINGE = dict(left=((XL, YT, 0), (0, 1, 0), 1), right=((XR, YT, 0), (0, 1, 0), -1), top=((XL, YT, 0), (1, 0, 0), -1), low=((XL, YB, 0), (1, 0, 0), -1))


def swung(name, deg):
    """deg 0 = standing room, +90 = flat. Walls and ceiling close over the shelves, the counter side falls open."""
    hg, ax, sg = HINGE[name]
    return tuple(rot(p, hg, ax, sg * deg) for p in standing()[name])


def load(name):
    p = os.path.join(HERE, "work", name); im = cv2.imread(p); assert im is not None, p
    return im


def wood_plate():
    """Wide wood with the close-up painted wood laid into it: 2.2 picture px per unit."""
    z = 2.2; a = load("wood_raw.png").astype(np.float32); b = load("wood2.png").astype(np.float32)
    big = cv2.resize(a, None, fx=z, fy=z, interpolation=cv2.INTER_CUBIC)
    x0, y0 = int(round(589 * z - W / 2)), int(round(990 * z - H / 2))
    under = big[y0:y0 + H, x0:x0 + W]
    lo = lambda q, s: cv2.GaussianBlur(q, (0, 0), s)
    b2 = b * np.clip((lo(under, 160) + 6) / (lo(b, 160) + 6), .6, 1.5)          # same local colour as the wide plate
    m = np.zeros((H, W), np.float32); m[150:-150, 150:-150] = 1; m = lo(m, 60)[..., None]
    big[y0:y0 + H, x0:x0 + W] = under * (1 - m) + b2 * m
    big = 255 * np.clip(big / 255, 0, 1) ** .84                                  # a little more sun
    return np.clip(big, 0, 255).astype(np.uint8)


def wood_scene(**k):
    s = Scene(extend_wood(wood_plate(), 700), 2.2, **k); s.pad = 700
    return s


def extend_wood(a, p):
    """A margin of p pixels in which the bars of light run on straight: every outside pixel is fetched from further along its own bar."""
    h, w = a.shape[:2]; g = cv2.GaussianBlur(cv2.cvtColor(a, cv2.COLOR_BGR2GRAY).astype(np.float32), (0, 0), 14)
    A = g[60:160, 100:w - 1100]; A = (A - A.mean()) / A.std(); best = (-9, 0)
    for dx in range(100, 1000, 10):                                          # slope of the bars: how far right they are 700 px lower
        B = g[60 + p:160 + p, 100 + dx:w - 1100 + dx]; best = max(best, (float((A * (B - B.mean()) / B.std()).mean()), dx))
    dx = best[1]; print("bars", best)
    y, x = np.mgrid[-p:h + p, -p:w + p].astype(np.float32)
    K, f = 1200.0, 260.0                                                     # K: jump sideways to other bars where a bar has left the picture

    def along(n):
        """The wood n steps further along the bars; near the picture's side borders faded over to bars K further in."""
        X, Y = x + n * dx, y + n * p
        get = lambda X: cv2.remap(a, X.astype(np.float32), Y.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT_101).astype(np.float32)
        k = lambda t: (lambda t: t * t * (3 - 2 * t))(np.clip(t, 0, 1))[..., None]
        out = get(X)
        r, l = k((X - (w - 1 - f)) / f), k((f - X) / f)
        return out * (1 - r) * (1 - l) + get(X - K) * r + get(X + K) * l * (1 - r)

    inside = (x >= 0) & (y >= 0) & (x < w) & (y < h)
    n = np.where((y < 0) | (x < 0), 1.0, 0) * np.maximum(np.ceil(np.maximum(-y / p, -x / dx)), 1) - np.where((y >= h) | (x >= w), 1.0, 0) * np.maximum(np.ceil(np.maximum((y - h + 1) / p, (x - w + 1) / dx)), 1)
    out = cv2.remap(a, x, y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT_101).astype(np.float32)
    out = np.where(inside[..., None], out, along(n))
    for sg, d in ((1, np.minimum(x, y)), (-1, np.minimum(w - 1 - x, h - 1 - y))):
        k = np.clip(1 - d / f, 0, 1) * inside; k = (k * k * (3 - 2 * k))[..., None]
        out = out * (1 - k) + along(sg) * k
    return np.clip(out + .5, 0, 255).astype(np.uint8)


def room(T, B, a, lit=1.0, lift=(1.5, 3.0)):
    """The office as five hinged panels. T, B: dicts of fronts and backs. a: degrees swung per wall."""
    fs = [panel(T["back"], B["back"], ((XL, YT, 0), (XR, YT, 0), (XL, YB, 0)), False, lit=lit)]
    for n, z in (("low", 0), ("top", lift[0]), ("left", lift[1]), ("right", lift[1])):
        f = panel(T[n], B[n], swung(n, a[n]), lit=lit); f.M[2, 2] += z * np.sin(np.radians(max(a[n], 0))) ** 2
        fs.append(f)
    return fs


def lift_room(k):
    """Cut a full-frame painting of the standing room into its five flat walls."""
    st = standing(); sc = dict(left=(3, 2), right=(3, 2), top=(2, 3), low=(2, 3))
    T = {n: rectify(k, st[n], sc[n]) for n in st}
    q = k.shape[1] / W
    M = np.float32([[2 / q, 0, -2 * XL], [0, 2 / q, -2 * YT]])
    T["back"] = cv2.warpAffine(k, M, (int(2 * (XR - XL)), int(2 * (YB - YT))), flags=cv2.INTER_CUBIC)
    return T, {n: F.paper_back(T[n], bleed=.75) for n in T}


def quad_tex(img, corners, size):
    """Texture (w, h) from a painting: corners = where its TL, TR, BR, BL sit in the painting (px)."""
    w, h = size
    return cv2.warpPerspective(img, cv2.getPerspectiveTransform(np.float32(corners), np.float32([[0, 0], [w, 0], [w, h], [0, h]])), (w, h),
                               flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)


class Flat:
    """A painting seen from straight above: unit (x, y) sits at pixel ((x - cx) * z + W/2, (y - cy) * z + H/2)."""
    def __init__(self, img, z, c, fix=None):
        self.img, self.z, self.c = img, z, c
        self.fix = np.eye(3) if fix is None else np.vstack([fix, [0, 0, 1]])      # layout px -> painting px
    def px(self, x, y):
        q = self.fix @ [(x - self.c[0]) * self.z + W / 2, (y - self.c[1]) * self.z + H / 2, 1]; return q[:2] / q[2]
    def rect(self, x0, y0, x1, y1, inset=0.0):
        """Straight cut-out. x0 > x1 or y0 > y1 mirrors it."""
        sx, sy = np.sign(x1 - x0) * inset, np.sign(y1 - y0) * inset
        c = [self.px(x0 + sx, y0 + sy), self.px(x1 - sx, y0 + sy), self.px(x1 - sx, y1 - sy), self.px(x0 + sx, y1 - sy)]
        return quad_tex(self.img, c, (int(round(abs(x1 - x0) * self.z)), int(round(abs(y1 - y0) * self.z))))


def register(img, ref, mode=cv2.MOTION_AFFINE):
    """Small affine that maps layout pixels to painting pixels (ECC on half-size edges)."""
    g = lambda a: cv2.GaussianBlur(cv2.cvtColor(cv2.resize(a, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY), (0, 0), 1.5).astype(np.float32)
    cc, M = cv2.findTransformECC(g(ref), g(img), np.eye(2, 3, dtype=np.float32), mode, (3, 200, 1e-7), None, 5)
    M = M.astype(np.float64); M[:, 2] *= 2
    return M, cc


SX0, SX1, SY0, SYM = 480.0, 698.0, 870.0, 1086.0        # her panel: left, right, top edge, middle crease (bottom = YB)


FIX3 = np.float64([[1.0022, 0, -1.1], [0, 1.0016, -1.2]])
_c = {}


def sheets():
    """All flat paper pieces of the later stages, cut from the paintings. Values: (front, back), both as seen through from the front."""
    if _c: return _c
    k3 = Flat(load("k3.png"), 1.6, (603, 997), FIX3); k5 = Flat(load("k5.png"), 4, (589, 1086)); k7 = Flat(load("k7.png"), 4, (589, 978))
    cream = cv2.resize(cv2.imread(os.path.join(ROOT, "art/lib/paper_back/room_back.png")), (W, H))
    # her panel: painting's own crease lies at px 556 x 1048; its paper rim is 137..1016 x 157..1888
    her = quad_tex(k5.img, [(139, 158), (1015, 158), (1015, 1886), (139, 1886)], (872, 1728))
    v = cv2.cvtColor(her[840:940, 250:640], cv2.COLOR_BGR2GRAY).mean(1); c = 840 + int(np.argmax(v))          # painted crease = the hinge
    her = np.vstack([cv2.resize(q, (872, 864), interpolation=cv2.INTER_CUBIC) for q in (her[:c], her[c:])]); _c["crease"] = c
    cloth = quad_tex(k7.img, [(140, 590), (1004, 590), (1004, 1450), (140, 1450)], (872, 864))
    _c.update(k3=k3, her=her, cloth=cloth, cream=cream)
    return _c


def screen(a, top=0.0, lit=(1, .35), zc=0.0):
    """Stage 4: the strip y 870-1302 of the closed cabinet: window wall | her | poster wall. a = (left, right) degrees folded away."""
    s = sheets(); k3 = s["k3"]; fs = []
    L = k3.rect(XL, SY0, SX0, YB, 1.0); R = k3.rect(SX1, SY0, XR, YB, 1.0)
    fs.append(panel(s["her"], cv2.resize(s["cream"][300:1164, 200:636], (872, 1728)), ((SX0, SY0, zc), (SX1, SY0, zc), (SX0, YB, zc)), False, lit=lit[1]))
    for t, x0, x1, hx, sg, d in ((L, XL, SX0, SX0, 1, a[0]), (R, SX1, XR, SX1, -1, a[1])):
        q = [rot((x, y, zc), (hx, 0, zc), (0, 1, 0), -sg * d) for x, y in ((x0, SY0), (x1, SY0), (x0, YB))]
        fs.append(panel(t, F.paper_back(t), q, True, lit=lit[0]))
    return fs


def close(deg, lit=(.35, .8), z=0.0):
    """Stage 6: the lower half of her panel folds up over the upper half. Its back is the navy cloth."""
    s = sheets(); her = s["her"]; up, lo = her[:864], her[864:]
    fs = [panel(up, up, ((SX0, SY0, z), (SX1, SY0, z), (SX0, SYM, z)), False, lit=lit[0])]
    q = [rot(p, (0, SYM, z + 1.5), (1, 0, 0), deg) for p in ((SX0, SYM, z + 1.5), (SX1, SYM, z + 1.5), (SX0, YB, z + 1.5))]
    fs.append(panel(lo, s["cloth"][::-1], q, True, lit=lit[1], th=5))
    return fs


def screen2(a, tex=None, lit=(1, .35), zc=0.0, low=None, top=None):
    """Stage 4, full height (y 400-1302): window wall | ceiling back, shelves, her | poster wall, like a standing folding screen.
    a = (left, right) degrees folded away; low = degrees the counter flap has tucked under (None = gone); top = the same for y < 870."""
    s = sheets(); t = tex or {}; k3 = s["k3"]; fs = []
    L = t["L"] if "L" in t else k3.rect(XL, YT, SX0, YB, 1.0); R = t["R"] if "R" in t else k3.rect(SX1, YT, XR, YB, 1.0)
    C = t["C"] if "C" in t else k3.rect(SX0, YT, SX1, YB, .5)
    plain = np.full((64, 64, 3), F.CREAM_BGR, np.uint8)
    pb = lambda im: cv2.resize(plain, (im.shape[1], im.shape[0]))
    if top is None:
        fs.append(panel(C, pb(C), ((SX0, YT, zc), (SX1, YT, zc), (SX0, YB, zc)), False, lit=lit[1]))
    else:
        k = int(round((SY0 - YT) / (YB - YT) * C.shape[0])); up, lo = C[:k], C[k:]
        q = [rot(p, (0, SY0, zc), (1, 0, 0), top) for p in ((SX0, YT, zc), (SX1, YT, zc), (SX0, SY0, zc))]
        if top < 170: fs.append(panel(up, pb(up), q, True, lit=lit[0]))
        fs.append(panel(lo, pb(lo), ((SX0, SY0, zc), (SX1, SY0, zc), (SX0, YB, zc)), False, lit=lit[1]))
    for im, x0, x1, hx, sg, d in ((L, XL, SX0, SX0, 1, a[0]), (R, SX1, XR, SX1, -1, a[1])):
        if d > 170: continue
        q = [rot((x, y, zc), (hx, 0, zc), (0, 1, 0), -sg * d) for x, y in ((x0, YT), (x1, YT), (x0, YB))]
        fs.append(panel(im, pb(im), q, True, lit=lit[0]))
    if low is not None and low < 170:
        im = t["low"] if "low" in t else k3.rect(XL, YB, XR, YB + DB, 1.0)
        q = [rot(p, (0, YB, zc), (1, 0, 0), -low) for p in ((XL, YB, zc), (XR, YB, zc), (XL, YB + DB, zc))]
        fs.append(panel(im, pb(im), q, True, lit=lit[0]))
    return fs
