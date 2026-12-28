"""Exact folding of any picture along any straight line. See index.md.

Everything is rigid flat panels in 3D seen through a real camera: z-buffered, lit per panel, with paper thickness and
cast shadows computed by projection. Nothing can bend. World units = pixels of your picture: x right, y down, z towards
the viewer; the sheet lies at z = 0. Pictures are uint8 BGR or BGRA (BGRA = a cut-out: a commuter, the flat man).
"""
import os
import subprocess
import sys

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from crease import crease, extend, noise1  # noqa: E402

CREAM_BGR = (168, 216, 248)
_SH = 4                                     # sub-pixel bits for polygon edges


# ---------------------------------------------------------------- timing
def ease_fold(x):
    """One crisp paper fold, 0-1 in, 0-1 out: a small lift, a quick swing, a clean stop. No bounce."""
    x = float(np.clip(x, 0, 1))
    return x ** 2.2 / (x ** 2.2 + (1 - x) ** 1.7) if 0 < x < 1 else x


def twos(i, step=2):
    """Frame number held on twos (threes: step=3)."""
    return i // step * step


# ---------------------------------------------------------------- look
class Light:
    """toward  direction TO the light (x right, y down, z to viewer). The film's window is upper left.
    shade   colour a panel turned away from the light is multiplied by (BGR 0-1); warm = one turned into it
    shadow  colour multiplied into cast shadows; soft = penumbra in output px; through = light glowing through a
            backlit panel (0-1: thin paper or cloth in front of the sun); glint = sheen as a panel swings past
            hatch = pen hatching drawn on panels in shade (0 = none); it sticks to the paper"""

    def __init__(self, toward=(-0.55, -0.45, 0.72), shade=(0.96, 0.60, 0.72), warm=(1.02, 1.16, 1.26),
                 shadow=(0.74, 0.38, 0.50), soft=5.0, through=0.3, glint=0.22, contrast=1.0,
                 hatch=0.7):
        v = np.float64(toward)
        self.v = v / np.linalg.norm(v)
        self.shade, self.warm, self.shadow = (np.float32(c) for c in (shade, warm, shadow))
        self.soft, self.through, self.glint, self.contrast, self.hatch = soft, through, glint, contrast, hatch

    def panel(self, n, view):
        """BGR multiplier and screen-add for a flat panel with unit normal n (facing the viewer). 1.0 when it lies flat."""
        k = float(n @ self.v) / max(self.v[2], 0.05)
        if k <= 1:
            u = np.clip((1 - k) * self.contrast, 0, 1)
            u = u * u * (3 - 2 * u)
            mul = 1 + (self.shade - 1) * u
        else:
            mul = 1 + (self.warm - 1) * np.clip((k - 1) / 0.45 * self.contrast, 0, 1)
        half = self.v + view
        half = half / np.linalg.norm(half)
        flat = half[2] ** 60
        add = self.glint * max(0.0, max(float(n @ half), 0) ** 60 - flat)
        dim = float(np.clip((0.75 - k) / 0.75, 0, 1))
        if k < 0 and self.through:
            mul = mul + self.through * np.float32([0.25, 0.62, 0.95]) * min(1, -k)
        return np.float32(mul), add, dim


class Camera:
    """Looks straight at the sheet by default: at rest the picture fills the frame exactly.

    center  picture point in the middle of the frame     zoom   1 = the picture fills the frame, 0.5 = half as big
    dist    camera distance in picture heights (2 = strong perspective, 6 = almost flat)
    pitch   degrees; + tips the far (top) edge away, like looking across a counter    yaw, roll  degrees"""

    def __init__(self, center=None, zoom=1.0, dist=2.2, pitch=0.0, yaw=0.0, roll=0.0):
        self.center, self.zoom, self.dist = center, zoom, dist
        self.pitch, self.yaw, self.roll = pitch, yaw, roll

    def matrix(self, w, h, W, H):
        """3x4 projection to a W x H frame, the camera position, and the near limit."""
        c = np.float64(self.center if self.center is not None else (w / 2, h / 2))
        D = self.dist * h
        a, b, g = np.radians([self.pitch, self.yaw, self.roll])
        Rx = np.array([[1, 0, 0], [0, np.cos(a), np.sin(a)], [0, -np.sin(a), np.cos(a)]])
        Ry = np.array([[np.cos(b), 0, np.sin(b)], [0, 1, 0], [-np.sin(b), 0, np.cos(b)]])
        Rz = np.array([[np.cos(g), -np.sin(g), 0], [np.sin(g), np.cos(g), 0], [0, 0, 1]])
        R = Rz @ Rx @ Ry
        f = D * max(W / w, H / h) * self.zoom
        T = np.array([0, 0, 0.0]) - R @ np.append(c, 0)
        E = np.hstack([R, T[:, None]])                              # camera space: depth = D - z
        P = np.array([[f, 0, -W / 2, W / 2 * D], [0, f, -H / 2, H / 2 * D], [0, 0, -1, D]]) @ np.vstack([E, [0, 0, 0, 1]])
        return P, R.T @ np.array([0, 0, D]) + np.append(c, 0), 0.06 * D


# ---------------------------------------------------------------- geometry
class Facet:
    """A convex piece of the picture: poly (picture px), M (3x3: (u, v, 1) -> world), one tag per edge.
    Tags: "cut" = real paper edge, a float 0-1 = crease, how far folded."""
    __slots__ = ("poly", "M", "tags", "tex", "ao", "moving")

    def __init__(self, poly, M, tags, tex="sheet", ao=(), moving=False):
        self.poly, self.M, self.tags, self.tex, self.ao, self.moving = np.float64(poly), M, list(tags), tex, list(ao), moving

    def world(self, p=None):
        p = self.poly if p is None else p
        return (self.M @ np.c_[p, np.ones(len(p))].T).T

    def normal(self):
        n = np.cross(self.M[:, 0], self.M[:, 1])
        return n / (np.linalg.norm(n) + 1e-12)


FLAT = np.array([[1, 0, 0], [0, 1, 0], [0, 0, 0.0]])


def _area(p):
    x, y = p[:, 0], p[:, 1]
    return 0.5 * abs(np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1)))


def _clip(poly, tags, g, new):
    """Keep the part of a convex polygon where g . (u, v, 1) >= 0. The new edge gets the tag `new`."""
    d = poly @ g[:2] + g[2]
    d[np.abs(d) < 1e-7] = 0
    out, tg = [], []
    n = len(poly)
    for i in range(n):
        j = (i + 1) % n
        if d[i] >= 0:
            out.append(poly[i]), tg.append(tags[i])
        if d[i] * d[j] < 0:
            out.append(poly[i] + (poly[j] - poly[i]) * d[i] / (d[i] - d[j]))
            tg.append(new if d[i] > 0 else tags[i])
        elif d[i] == 0 and d[j] < 0 and tg:
            tg[-1] = new
    if len(out) < 3:
        return None, None
    a = np.float64(out)
    return (a, tg) if _area(a) > 1e-6 else (None, None)


def _turn(p0, m, a, za, deg, toward):
    """World rotation about the horizontal axis through p0 (direction a) at height za, side m swinging by deg."""
    c, s = np.cos(np.radians(deg)), np.sin(np.radians(deg)) * toward
    A, B, Z = np.append(a, 0), np.append(m, 0), np.array([0, 0, 1.0])
    R = np.outer(A, A) + np.outer(c * B + s * Z, B) + np.outer(c * Z - s * B, Z)
    o = np.append(p0, za)
    return R, o - R @ o


# ---------------------------------------------------------------- renderer
def _nearest_fill(img):
    """Colour under the transparent part of a cut-out = colour of the nearest solid pixel (no dark fringes)."""
    a = img[..., 3]
    if a.min() >= 200:
        return img[..., :3].copy(), None
    solid = a >= 128
    _, lab = cv2.distanceTransformWithLabels((~solid).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    ys, xs = np.nonzero(solid)
    lut = np.zeros((lab.max() + 1, 3), np.uint8)
    lut[lab[ys, xs]] = img[ys, xs, :3]
    rgb = lut[lab]
    rgb[solid] = img[..., :3][solid]
    return rgb, a.copy()


def paper_back(img, cream=CREAM_BGR, bleed=0.5, seed=3, ink=(132, 112, 172)):
    """The plain back of a picture: warm cream paper with the ink of the front bleeding faintly through."""
    h, w = img.shape[:2]
    f = img[..., :3].astype(np.float32) / 255
    soft = cv2.GaussianBlur(f, (0, 0), h / 900)
    lum = soft @ np.float32([0.114, 0.587, 0.299])
    wide = cv2.GaussianBlur(lum, (0, 0), h / 60)
    rng = np.random.default_rng(seed)
    fib = cv2.GaussianBlur(rng.standard_normal((h, w)).astype(np.float32), (0, 0), 2.2, sigmaY=0.7)
    blot = cv2.resize(cv2.GaussianBlur(rng.standard_normal((max(h // 40, 4), max(w // 40, 4))).astype(np.float32), (0, 0), 1.2),
                      (w, h), interpolation=cv2.INTER_CUBIC)
    line = np.clip((wide - lum) * 2.4, 0, 1) + 0.45 * np.clip(0.55 - wide, 0, 1)
    c = np.float32(cream) / 255 * (1 + 0.055 * fib + 0.035 * blot)[..., None]
    a = bleed * np.clip(line, 0, 1)[..., None]
    c = (c * (1 - a) + a * np.float32(ink) / 255) * (1 - 0.14 * (soft.max(2, keepdims=True) - soft))
    out = np.clip(c * 255, 0, 255).astype(np.uint8)
    return np.dstack([out, img[..., 3]]) if img.shape[2] == 4 else out


def _hatching(h, w, seed=11):
    """Loose diagonal pen strokes with uneven weight and gaps, 0-255, one picture in size."""
    rng = np.random.default_rng(seed)
    m = np.zeros((h, w), np.uint8)
    gap, u = h / 170, h / 2048
    v, n = np.array([0.80, -0.60]), np.array([0.60, 0.80])
    for off in np.arange(-w, h + w, gap):
        s = -h * 1.0 + rng.uniform(0, h / 8)
        while s < h + w:
            ln = rng.uniform(h / 26, h / 7)
            p = n * (off + rng.normal(0, gap * 0.12)) + v * s
            q = p + v * ln + n * rng.normal(0, gap * 0.10)
            i, j = (tuple(int(c * 16) for c in t) for t in (p, q))
            cv2.line(m, i, j, int(rng.uniform(110, 255)), max(1, round(rng.uniform(1.0, 2.3) * u)), cv2.LINE_AA, 4)
            s += ln + rng.uniform(h / 120, h / 22)
    wash = cv2.resize(rng.random((9, 6)).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC)
    return (m * np.clip(wash * 1.5 - 0.1, 0.15, 1)).astype(np.uint8)


class _Texture:
    def __init__(self, front, back, alpha=None):
        self.levels, self.alpha = {True: [front], False: [back]}, alpha

    def get(self, front, scale):
        lv = self.levels[front]
        k = int(np.clip(np.floor(np.log2(max(scale, 1e-3)) + 0.25), 0, 7))
        while len(lv) <= k and min(lv[-1].shape[:2]) > 8:
            lv.append(cv2.resize(lv[-1], None, fx=0.5, fy=0.5, interpolation=cv2.INTER_AREA))
        k = min(k, len(lv) - 1)
        t, b = lv[k], lv[0]
        return t, np.diag([b.shape[1] / t.shape[1], b.shape[0] / t.shape[0], 1.0])      # level px -> picture px


class Scene:
    """Draws a list of Facets. You normally use Paper or Panels, not this."""

    def __init__(self, pic, back=None, thickness=2.0, size=(1080, 1920), ss=2, light=None, under=None, bg=(0, 0, 0),
                 ink=1.0, edge=CREAM_BGR, ground_gap=0.0):
        self.h, self.w = pic.shape[:2]
        alpha = None
        if pic.shape[2] == 4:
            pic, alpha = _nearest_fill(pic)
        self.pic = pic
        back = paper_back(pic) if back is None else back
        if isinstance(back, tuple):
            back = np.full_like(pic, back)
        if back.shape[2] == 4:
            back = _nearest_fill(back)[0]
        if back.shape[:2] != (self.h, self.w):
            back = cv2.resize(back, (self.w, self.h), interpolation=cv2.INTER_AREA)
        self.back, self.tex, self.alpha, self.done = back, _Texture(pic, back, alpha), alpha, ([], pic, back)
        self.plain = self.tex                                        # without crease marks: the paper wrapped round a fold
        self.th, self.size, self.ss = thickness, size, ss
        self.light = light or Light()
        self.under = under if under is None else under[..., :3]
        self.utex = None if under is None else _Texture(self.under, self.under)
        self.hatch = None
        self.bg, self.ink, self.edge, self.gap = bg, ink, np.float32(edge) / 255, ground_gap

    def retexture(self, marks):
        """Draw crease marks [(uv0, uv1, t)] into the front and back of the sheet. Finished ones are kept."""
        keep, f, b = self.done
        old = [m for m in marks if m[2] >= 1]
        if keep != old[:len(keep)]:
            keep, f, b = [], self.pic, self.back
        for m in old[len(keep):] + [m for m in marks if m[2] < 1]:
            if m[2] < 1 and self.done[0] != old:
                self.done = (old, f, b)
            if np.linalg.norm(np.subtract(m[1], m[0])) > 2 and m[2] > 0:
                f, b = crease(f, *m, shade=0.8), crease(b, *m, shade=0.8, valley=False)
        if len(old) == len(marks):
            self.done = (old, f, b)
        self.tex = _Texture(f, b, self.alpha)

    # -- one projected polygon
    def _raster(self, H, poly, near):
        """Clip to the near plane, project, return (x0, y0, x1, y1, mask, screen polygon) or None."""
        g = np.array([H[2, 0], H[2, 1], H[2, 2] - near])
        poly, tags = _clip(poly, list(range(len(poly))), g, -1)
        if poly is None:
            return None
        q = (H @ np.c_[poly, np.ones(len(poly))].T).T
        q = q[:, :2] / q[:, 2:]
        W, Ht = self.W, self.H
        x0, y0 = np.floor(np.clip(q.min(0), 0, [W, Ht])).astype(int)
        x1, y1 = np.ceil(np.clip(q.max(0) + 1, 0, [W, Ht])).astype(int)
        if x1 - x0 < 1 or y1 - y0 < 1:
            return None
        m = np.zeros((y1 - y0, x1 - x0), np.uint8)
        fix = np.clip((q - [x0, y0] - 0.5) * (1 << _SH), -2e8, 2e8)
        cv2.fillPoly(m, [np.round(fix).astype(np.int32)], 255, cv2.LINE_8, _SH)
        return x0, y0, x1, y1, m, q, tags, fix

    def _warp(self, src, H, x0, y0, x1, y1, interp, border=cv2.BORDER_REPLICATE, pre=np.eye(3)):
        off = np.array([[1, 0, -x0 - 0.5], [0, 1, -y0 - 0.5], [0, 0, 1.0]])
        half = np.array([[1, 0, 0.5], [0, 1, 0.5], [0, 0, 1.0]])
        return cv2.warpPerspective(src, off @ H @ pre @ half, (x1 - x0, y1 - y0), flags=interp, borderMode=border)

    def _shadow(self, P, plane_pt, n, casters, box, near, me):
        """0-1 mask: how much of the box on this plane is in the cast shadow of the casters (exact projection)."""
        x0, y0, x1, y1 = box
        L = self.light.v
        nl = n @ L
        if nl < 0.03:
            return None
        acc, far = None, 0.0
        S = np.eye(3) - np.outer(L, n) / nl                          # slides points along the light onto the plane
        o = L * (plane_pt @ n) / nl
        for c in casters:
            if c is me:
                continue
            g = n @ c.M                                              # height above the receiving plane, linear in (u, v)
            g[2] -= plane_pt @ n + 0.35 * self.th + 0.02
            poly, _ = _clip(c.poly, c.tags, g, 0)
            if poly is None:
                continue
            M = S @ c.M
            M[:, 2] += o
            r = self._raster(P @ np.vstack([M, [0, 0, 1]]), poly, near)
            if r is None:
                continue
            a0, b0, a1, b1, m = r[:5]
            u0, v0, u1, v1 = max(a0, x0), max(b0, y0), min(a1, x1), min(b1, y1)
            if u1 <= u0 or v1 <= v0:
                continue
            if self.tex.alpha is not None and c.tex == "sheet":
                m = cv2.min(m, self._warp(self.tex.alpha, P @ np.vstack([M, [0, 0, 1]]), a0, b0, a1, b1, cv2.INTER_LINEAR,
                                          cv2.BORDER_CONSTANT))
            if acc is None:
                acc = np.zeros((y1 - y0, x1 - x0), np.uint8)
            t = acc[v0 - y0:v1 - y0, u0 - x0:u1 - x0]
            np.maximum(t, m[v0 - b0:v1 - b0, u0 - a0:u1 - a0], out=t)
            far = max(far, float((np.c_[poly, np.ones(len(poly))] @ g).max()))
        if acc is None:
            return None
        k = int(self.light.soft * self.ss * min(1.0, 0.12 + far / (0.35 * self.h))) | 1
        if k > 1:
            acc = cv2.blur(cv2.blur(acc, (k, k), borderType=cv2.BORDER_REPLICATE), (k, k), borderType=cv2.BORDER_REPLICATE)
        return acc.astype(np.float32) / 255

    def render(self, facets, cam=None, alpha=False):
        cam = cam or Camera()
        ss = self.ss
        self.W, self.H = W, H = self.size[0] * ss, self.size[1] * ss
        P, eye, near = cam.matrix(self.w, self.h, W, H)
        self.near = near
        view = np.array([0, 0, 1.0])
        col = np.empty((H, W, 3), np.uint8)
        col[:] = self.bg
        cov = np.zeros((H, W), np.uint8)
        zb = np.zeros((H, W), np.float32)
        sheet = [f for f in facets if f.tex == "sheet"]
        casters = sheet
        if len(sheet) > 40:                                          # deep stacks: an even sample of the layers casts
            sheet = sorted(sheet, key=lambda f: f.world()[:, 2].mean())
            casters = [sheet[i] for i in np.unique(np.linspace(0, len(sheet) - 1, 40).astype(int))]
        zmin = min((f.world()[:, 2].min() for f in facets), default=0)
        # -- the surface underneath
        g0 = np.array([0, 0, min(0.0, zmin) - self.th / 2 - self.gap - 0.05])
        uh, uw = (self.under.shape[:2] if self.under is not None else (self.h * 3, self.w * 3))
        ox, oy = (self.w - uw) / 2, (self.h - uh) / 2
        Mg = np.array([[1, 0, ox], [0, 1, oy], [0, 0, g0[2]]])
        Hg = P @ np.vstack([Mg, [0, 0, 1]])
        r = self._raster(Hg, np.float64([[0, 0], [uw, 0], [uw, uh], [0, uh]]), near)
        if r is not None:
            x0, y0, x1, y1, m = r[:5]
            sh = self._shadow(P, g0, view, casters, (x0, y0, x1, y1), near, None)
            on = m > 0
            if self.under is not None:
                c = self._warp(self.under, Hg, x0, y0, x1, y1, cv2.INTER_LINEAR)
                if sh is not None:
                    c = np.clip(c * (1 + sh[..., None] * (self.light.shadow - 1)) + 0.5, 0, 255).astype(np.uint8)
                col[y0:y1, x0:x1][on] = c[on]
                cov[y0:y1, x0:x1][on] = 255
            elif sh is not None and alpha:
                a = 1 - float(self.light.shadow.mean())
                col[y0:y1, x0:x1][on] = (60, 22, 34)
                cov[y0:y1, x0:x1] = (sh * a * 255 * on).astype(np.uint8)
        # -- panels
        for f in facets:
            self._panel(f, P, eye, near, view, col, cov, zb, casters)
        if alpha:
            a = cov.astype(np.float32)[..., None] / 255
            pm = cv2.resize(col * a, self.size, interpolation=cv2.INTER_AREA)
            a = cv2.resize(a, self.size, interpolation=cv2.INTER_AREA)[..., None]
            return np.clip(np.dstack([pm / np.maximum(a, 1e-4), a * 255]) + 0.5, 0, 255).astype(np.uint8)
        return cv2.resize(col, self.size, interpolation=cv2.INTER_AREA) if ss > 1 else col

    def _put(self, box, m, iz, rgb, col, cov, zb):
        x0, y0, x1, y1 = box
        z = zb[y0:y1, x0:x1]
        on = (m > 127) & (iz > z)
        z[on] = iz[on]
        col[y0:y1, x0:x1][on] = rgb[on] if isinstance(rgb, np.ndarray) and rgb.ndim == 3 else rgb
        cov[y0:y1, x0:x1][on] = 255

    def _iz(self, H, box, poly):
        """1 / depth over the box, held inside the polygon's own range (edge-on panels would overshoot at the rim)."""
        x0, y0, x1, y1 = box
        q = np.linalg.inv(H)[2]
        e = 1 / np.maximum(np.c_[poly, np.ones(len(poly))] @ H[2], self.near)
        return np.clip((np.arange(x0, x1) + 0.5)[None].astype(np.float32) * np.float32(q[0]) + \
            ((np.arange(y0, y1) + 0.5)[:, None] * q[1] + q[2]).astype(np.float32), e.min(), e.max())

    @staticmethod
    def _field(g, Hi, box):
        """g . (u, v, 1) at every pixel of the box."""
        x0, y0, x1, y1 = box
        q, w = np.float64(g) @ Hi, Hi[2]
        xs, ys = np.arange(x0, x1) + 0.5, (np.arange(y0, y1) + 0.5)[:, None]
        den = (w[0] * xs + w[1] * ys + w[2]).astype(np.float32)
        return (q[0] * xs + q[1] * ys + q[2]).astype(np.float32) / np.where(np.abs(den) < 1e-9, 1e-9, den)

    def _panel(self, f, P, eye, near, view, col, cov, zb, casters):
        n = f.normal()
        mid = f.world().mean(0)
        front = n @ (eye - mid) > 0
        nv = n if front else -n
        M = f.M.copy()
        M[:, 2] += nv * self.th / 2
        Hm = P @ np.vstack([M, [0, 0, 1]])
        if abs(np.linalg.det(Hm)) < 1e-9:
            return
        mul, add, dim = self.light.panel(nv, view)
        # paper thickness: cut-outs get stacked slices, sheets get real side walls
        if self.th > 0.2 and f.tex == "sheet":
            tone = tuple(int(v) for v in np.clip(self.edge * (0.55 + 0.45 * mul) * 255, 0, 255))
            if self.tex.alpha is not None:
                for k in (-0.5, -0.17, 0.17):
                    Mk = f.M.copy()
                    Mk[:, 2] += nv * self.th * k
                    Hk = P @ np.vstack([Mk, [0, 0, 1]])
                    r = self._raster(Hk, f.poly, near)
                    if r is not None:
                        x0, y0, x1, y1, m = r[:5]
                        a = self._warp(self.tex.alpha, Hk, x0, y0, x1, y1, cv2.INTER_LINEAR, cv2.BORDER_CONSTANT)
                        self._put((x0, y0, x1, y1), cv2.min(m, a), self._iz(Hk, (x0, y0, x1, y1), f.poly), tone, col, cov, zb)
            else:
                X = f.world()
                for i, tag in enumerate(f.tags):
                    if tag != "cut":
                        continue
                    a, b = X[i] - n * self.th / 2, X[(i + 1) % len(X)] - n * self.th / 2
                    Mw = np.c_[b - a, n * self.th, a]
                    Hw = P @ np.vstack([Mw, [0, 0, 1]])
                    if abs(np.linalg.det(Hw)) < 1e-9:
                        continue
                    unit = np.float64([[0, 0], [1, 0], [1, 1], [0, 1]])
                    r = self._raster(Hw, unit, near)
                    if r is None:
                        continue
                    e = r[5] - np.roll(r[5], -1, 0)                  # a wall seen edge-on is thinner than a pixel: skip it
                    if _area(r[5]) > 1.2 * np.linalg.norm(e, axis=1).max():
                        self._put(r[:4], r[4], self._iz(Hw, r[:4], unit), tone, col, cov, zb)
        r = self._raster(Hm, f.poly, near)
        if r is None:
            return
        x0, y0, x1, y1, m, q, tags, fix = r
        box = (x0, y0, x1, y1)
        scale = np.sqrt(_area(f.poly) / max(_area(q), 1e-3)) if len(q) > 2 else 1
        t, pre = self.tex.get(bool(front), scale) if f.tex == "sheet" else self.plain.get(bool(front), max(scale, 4))
        c = self._warp(t, Hm, *box, cv2.INTER_CUBIC, pre=pre).astype(np.float32)
        if self.tex.alpha is not None:
            m = cv2.min(m, self._warp(self.tex.alpha, Hm, *box, cv2.INTER_LINEAR, cv2.BORDER_CONSTANT))
        k = np.ones(c.shape[:2], np.float32)[..., None] * mul
        Hi = np.linalg.inv(Hm)
        # nearer the light = a breath brighter, so a big raised panel is never one dead tone
        if abs(nv[2]) < 0.999 and f.tex == "sheet":
            k *= 1 + np.clip((self._field(M[2], Hi, box) / self.h), -0.5, 0.6)[..., None] * np.float32([0.10, 0.22, 0.30])
        if dim > 0.15 and self.light.hatch and f.tex == "sheet":
            if self.hatch is None:
                self.hatch = _hatching(self.h, self.w)
            hm = self._warp(self.hatch, Hm, *box, cv2.INTER_LINEAR).astype(np.float32)[..., None] / 255
            k *= 1 - hm * dim * self.light.hatch * (0.45 if front else 1.0) * np.float32([0.42, 0.62, 0.55])
        # the inside of a closing fold gets darker towards the crease
        for g, amount in f.ao:
            if amount <= 0.01 or (front != (g[3] > 0)):
                continue
            d = np.abs(self._field(g[:3], Hi, box))
            k *= 1 + (np.exp(-d / (0.05 * self.h)) * amount * 0.5)[..., None] * (self.light.shadow - 1)
        sh = self._shadow(P, M @ np.append(f.poly.mean(0), 1), nv, casters, box, near, f) if f.tex == "sheet" else None
        if sh is not None:                                           # a panel already in shade takes less extra shadow
            k *= 1 + sh[..., None] * (self.light.shadow - 1) * float(np.clip(nv @ self.light.v / self.light.v[2], 0, 1))
        c *= k
        if add:
            c += (255 - c) * add * np.float32([0.7, 0.92, 1.0])
        # drawn edges: a lit paper hairline, then ink
        if self.ink > 0 and self.tex.alpha is None and f.tex == "sheet":
            lit, line = np.zeros_like(m), np.zeros_like(m)
            u = max(1, round(self.size[1] / 1920 * self.ss))
            for i, tag in enumerate(tags):
                s = 1.0 if tag == -1 else f.tags[tag]
                s = (1.0 if f.moving or self._loose(q[i], q[(i + 1) % len(q)]) else 0.0) if s == "cut" else s
                if s <= 0 or self._on_border(q[i], q[(i + 1) % len(q)]):
                    continue
                a, b = (tuple(int(v) for v in np.round(p)) for p in (fix[i], fix[(i + 1) % len(fix)]))
                cv2.line(lit, a, b, int(255 * s), 6 * u, cv2.LINE_AA, _SH)
                cv2.line(line, a, b, int(255 * s), 3 * u - 1, cv2.LINE_AA, _SH)
            e = lit[..., None].astype(np.float32) / 255 * 0.5 * self.ink
            c += (self.edge * 255 * np.minimum(mul, 1.1) - c) * e
            e = line[..., None].astype(np.float32) / 255 * 0.9 * self.ink
            c += (np.float32([30, 16, 22]) - c) * e
        self._put(box, m, self._iz(Hm, box, f.poly), np.clip(c + 0.5, 0, 255).astype(np.uint8), col, cov, zb)

    def _on_border(self, a, b):
        e = 3 * self.ss
        return any(max(a[k], b[k]) <= e or min(a[k], b[k]) >= lim - e for k, lim in ((0, self.W), (1, self.H)))

    def _loose(self, a, b):
        return not self._on_border(a, b)


# ---------------------------------------------------------------- one sheet, folded again and again
class Paper:
    """A sheet folded step by step, all layers together, the way a letter is folded.

        p = Paper(pic, under=desk)
        p.fold((0, 1024), (1152, 1024), side="below")      # step 0
        p.fold((576, 0), (576, 1024), side="right")        # step 1, in the coordinates of the already folded sheet
        frame = p.frame(1, 75)                             # step 0 done, step 1 at 75 degrees

    side    which part moves: "left", "right", "above", "below", or a point (x, y) on that part
    toward  True: swings up towards the viewer and lands on top. False: swings away and lands behind
    Unfolding = the same frames backwards. All keyword arguments of Scene work here (size, ss, light, thickness...)."""

    def __init__(self, pic, back=None, poly=None, marks=True, **kw):
        self.scene = Scene(pic, back, **kw)
        h, w = pic.shape[:2]
        poly = [(0, 0), (w, 0), (w, h), (0, h)] if poly is None else poly
        self.states = [[Facet(poly, FLAT.copy(), ["cut"] * len(poly))]]
        self.steps, self.marks, self.on, self._key = [], [], marks, None

    def bounds(self, k=None):
        """x0, y0, x1, y1 of the flat packet after k steps (default: all of them)."""
        X = np.vstack([f.world() for f in self.states[-1 if k is None else k]])
        return (*X[:, :2].min(0), *X[:, :2].max(0))

    def fold(self, p0, p1, side="below", toward=True):
        p0, p1 = np.float64(p0), np.float64(p1)
        a = (p1 - p0) / np.linalg.norm(p1 - p0)
        m = np.array([-a[1], a[0]])
        way = {"left": (-1, 0), "right": (1, 0), "above": (0, -1), "below": (0, 1)}
        s = m @ np.float64(way[side]) if isinstance(side, str) else m @ (np.float64(side) - p0)
        if abs(s) < 1e-9:
            raise ValueError(f"side {side!r} is parallel to the crease; give a point (x, y) on the moving part")
        m = m * np.sign(s)
        self.steps.append((p0, a, m, 1 if toward else -1))
        state, marks = self._apply(self.states[-1], self.steps[-1], 180.0)
        self.states.append(state), self.marks.append(marks)
        return self

    def halves(self, n, first=None, outside=False):
        """Fold in half n times, always across the longer side (first="below" or "right" to force the first one).
        outside=True: the first fold goes behind, so the picture (the coat cloth) stays on the outside of the packet."""
        for i in range(n):
            up = not (outside and i == 0)
            x0, y0, x1, y1 = self.bounds()
            tall = (y1 - y0) >= (x1 - x0) if not (i == 0 and first) else first in ("below", "above")
            if tall:
                self.fold((x0, (y0 + y1) / 2), (x1, (y0 + y1) / 2), first if i == 0 and first else "below", up)
            else:
                self.fold(((x0 + x1) / 2, y0), ((x0 + x1) / 2, y1), first if i == 0 and first else "right", up)
        return self

    def _apply(self, facets, step, deg):
        p0, a, m, tw = step
        th = max(self.scene.th, 0.02)
        still, move, marks, pairs = [], [], [], []
        for f in facets:
            g = np.r_[m, 0] @ f.M
            g[2] -= m @ p0
            pm, tm = _clip(f.poly, f.tags, g, "new")
            ps, ts = _clip(f.poly, f.tags, -g, "new")
            if pm is not None:
                move.append(Facet(pm, f.M, tm, f.tex, f.ao, True))
            if ps is not None:
                still.append(Facet(ps, f.M, ts, f.tex, f.ao))
            if pm is not None and ps is not None and "new" in ts:
                i = ts.index("new")
                c0, c1 = ps[i], ps[(i + 1) % len(ps)]
                if f.tex == "sheet":                                 # a wrap folded again has no area once shut: no wrap
                    pairs.append((f, c0, c1, g))
                    marks.append((c0, c1))
        if not move:
            raise ValueError("this fold line leaves nothing on the moving side")
        z = lambda fs: [tw * f.world()[:, 2].max() if tw > 0 else -f.world()[:, 2].min() for f in fs]
        zs, zm = max(z(still), default=0), max(z(move))
        za = tw * (max(zs, zm) + zm + th) / 2 if still else 0
        R, T = _turn(p0, m, a, za, deg, tw)
        if deg >= 180:
            R = np.round(R, 12)
        part = float(min(1, deg / 60))
        close = float(np.clip(deg / 180, 0, 1))
        for f in still + move:
            f.tags = [part if t == "new" else t for t in f.tags]
        for f in move:
            f.M = R @ f.M
            f.M[:, 2] += T
        # inside of the closing fold: darker towards the crease, on both walls
        if 0 < deg < 180:
            for f in still + move:
                if f.tex != "sheet":
                    continue
                M0 = f.M if not f.moving else self._unturn(f.M, R, T)
                g = np.r_[m, 0] @ M0
                g[2] -= m @ p0
                up = np.sign(np.cross(M0[:, 0], M0[:, 1])[2]) * tw
                f.ao = f.ao + [(np.r_[g, up], close)]
        # the paper that wraps round the crease
        bridges = []
        for f, c0, c1, g in pairs:
            X0, X1 = f.world(np.array([c0, c1]))
            Y0 = R @ X0 + T
            if np.linalg.norm(Y0 - X0) < 0.05:
                continue
            q = g[:2] / np.linalg.norm(g[:2]) * 1.5
            src = np.array([np.r_[c0 - q, 1], np.r_[c1 - q, 1], np.r_[c0 + q, 1]]).T
            M = np.c_[X0, X1, Y0] @ np.linalg.inv(src)
            bridges.append(Facet([c0 - q, c1 - q, c1 + q, c0 + q], M, [0.0] * 4, "bridge", (), True))
        return still + move + bridges, marks

    @staticmethod
    def _unturn(M, R, T):
        M = M.copy()
        M[:, 2] -= T
        return R.T @ M

    def frame(self, k=None, deg=180.0, cam=None, draw=1.0, alpha=False, track=0.0):
        """Steps before k are folded, step k stands at `deg` degrees (0-180).
        draw   0-1: how much of step k's crease has drawn itself (use it with deg=0 before the fold starts)
        track  0-1: the camera re-centres on the shrinking packet by this much
        alpha  True: BGRA with clear background and the cast shadow, to lay over anything"""
        if k is None or k >= len(self.steps):
            k, deg = len(self.steps) - 1, 180.0
        key = (k, round(draw, 4)) if self.on else None
        if self.on and key != self._key:
            done = [(*map(tuple, m), 1.0) for ms in self.marks[:k] for m in ms]
            self.scene.retexture(done + [(*map(tuple, m), draw) for m in (self.marks[k] if k >= 0 else [])])
            self._key = key
        if k < 0 or deg <= 0:
            facets = self.states[max(k, 0)]
        else:
            facets = self.states[k + 1] if deg >= 180 else self._apply(self.states[k], self.steps[k], deg)[0]
        for f in facets:
            f.moving = f.moving and 0 < deg < 180
        if track and k >= 0:
            c = lambda b: np.array([(b[0] + b[2]) / 2, (b[1] + b[3]) / 2])
            e = deg / 180
            now = c(self.bounds(k)) * (1 - e) + c(self.bounds(k + 1)) * e
            cam = cam or Camera()
            mid = np.float64(cam.center if cam.center is not None else (self.scene.w / 2, self.scene.h / 2))
            cam = Camera(tuple(mid + (now - mid) * track), cam.zoom, cam.dist, cam.pitch, cam.yaw, cam.roll)
        return self.scene.render(facets, cam, alpha)


# ---------------------------------------------------------------- many panels hinged together
class Panels:
    """A picture cut into flat panels that swing on hinges, any number at once (the room, a box, a fan of sky).

        r = Panels(room, under=...)
        r.add("back",  [(300, 500), (850, 500), (850, 1300), (300, 1300)])             # stays
        r.add("floor", [(300, 1300), (850, 1300), (1152, 2048), (0, 2048)], hinge=((300, 1300), (850, 1300)), on="back")
        frame = r.frame({"floor": 60})

    Angles are degrees, + towards the viewer, - away. A panel carries everything hinged on it. layer = landing order when
    several panels fold flat onto the same one (1 lands first)."""

    def __init__(self, pic, back=None, **kw):
        self.scene, self.parts, self.order = Scene(pic, back, **kw), {}, []

    def add(self, name, poly, hinge=None, on=None, layer=1):
        poly = np.float64(poly)
        if hinge is None and on is not None:
            raise ValueError("a panel that hangs on another needs a hinge")
        if on is not None and on not in self.parts:
            raise ValueError(f"add {on!r} before {name!r}")
        self.parts[name] = (poly, None if hinge is None else np.float64(hinge), on, layer)
        self.order.append(name)
        return self

    def rest(self, name="_rest"):
        """The whole picture as one still sheet behind the panels (where nothing has been cut yet)."""
        h, w = self.scene.h, self.scene.w
        return self.add(name, [(0, 0), (w, 0), (w, h), (0, h)])

    def frame(self, angles, cam=None, alpha=False):
        th = max(self.scene.th, 0.02)
        Rs, facets = {}, []
        for name in self.order:
            poly, hinge, on, layer = self.parts[name]
            Rp, Tp = Rs[on] if on else (np.eye(3), np.zeros(3))
            deg = float(angles.get(name, 0.0))
            ao = []
            if hinge is not None:
                a = (hinge[1] - hinge[0]) / np.linalg.norm(hinge[1] - hinge[0])
                m = np.array([-a[1], a[0]])
                m = m * (np.sign(m @ (poly.mean(0) - hinge[0])) or 1)
                tw = 1 if deg >= 0 else -1
                R, T = _turn(hinge[0], m, a, tw * layer * th / 2 * min(1, abs(deg) / 20), abs(deg), tw)
                Rp, Tp = Rp @ R, Rp @ T + Tp
                g = np.r_[m, -m @ hinge[0], tw]
                ao = [(g, min(1, abs(deg) / 180))] if abs(deg) < 180 else []
                for f in facets:
                    if f.tex == "sheet" and f.name == on and ao:
                        f.ao.append((g, min(1, abs(deg) / 180)))
            Rs[name] = Rp, Tp
            tags = []
            for i in range(len(poly)):
                s = (poly[i], poly[(i + 1) % len(poly)])
                live = [abs(angles.get(k, 0.0)) for k, v in self.parts.items() if v[1] is not None and _same(s, v[1])]
                tags.append(min(1.0, max(live) / 60) if live else "cut")
            f = _Named(poly, np.c_[Rp[:, 0], Rp[:, 1], Tp], tags, "sheet", ao, abs(deg) > 0.01)
            f.name = name
            facets.append(f)
        return self.scene.render(facets, cam, alpha)


class _Named(Facet):
    __slots__ = ("name",)


def _same(a, b, tol=1.0):
    """Do two straight edges lie on the same line and overlap?"""
    a, b = np.float64(a), np.float64(b)
    v = (b[1] - b[0]) / np.linalg.norm(b[1] - b[0])
    off, along = (a - b[0]) @ np.array([-v[1], v[0]]), sorted((a - b[0]) @ v)
    return np.abs(off).max() < tol and along[0] < np.linalg.norm(b[1] - b[0]) - tol and along[1] > tol


# ---------------------------------------------------------------- shortcuts
def fold(pic, p0, p1, deg, side="below", toward=True, **kw):
    """One fold, one frame: fold(picture, (0, 846), (1152, 846), 70, side="below", under=back)."""
    cam = kw.pop("cam", None)
    alpha = kw.pop("alpha", False)
    return Paper(pic, **kw).fold(p0, p1, side, toward).frame(0, deg, cam, alpha=alpha)


def play(paper, times, fps=24, step=2, cam=None, track=0.0, hold=0):
    """Frames of a whole folding sequence. times = [(draw_frames, fold_frames, rest_frames), ...] one per step.
    step=2 holds every drawing for two frames, like cel animation. cam may be a Camera or a function of the frame number."""
    plan = []
    for k, (a, b, c) in enumerate(times):
        plan += [(k, 0.0, (i + 1) / a) for i in range(a)]
        plan += [(k, 180 * ease_fold((i + 1) / b), 1.0) for i in range(b)]
        plan += [(k, 180.0, 1.0)] * c
    plan += [plan[-1]] * hold
    last = None
    for i in range(len(plan)):
        j = twos(i, step)
        key = (*plan[j], j if callable(cam) else 0)
        if last is None or key != last[0]:
            k, deg, draw = plan[j]
            last = (key, paper.frame(k, deg, cam(j) if callable(cam) else cam, draw, track=track))
        yield last[1]


def write(frames, path, fps=24, crf=10):
    """Save frames as an mp4 (H.264, visually lossless) or, for .mov, ProRes 4444 with alpha."""
    p = None
    for f in frames:
        if p is None:
            h, w = f.shape[:2]
            mov = str(path).endswith(".mov")
            codec = ["-c:v", "prores_ks", "-profile:v", "4444", "-pix_fmt", "yuva444p10le"] if mov else \
                ["-c:v", "libx264", "-preset", "medium", "-crf", str(crf), "-pix_fmt", "yuv420p", "-movflags", "+faststart",
                 "-vf", "scale=out_color_matrix=bt709:out_range=tv", "-colorspace", "bt709", "-color_primaries", "bt709",
                 "-color_trc", "bt709"]
            p = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt",
                                  "bgra" if f.shape[2] == 4 else "bgr24", "-s", f"{w}x{h}", "-r", str(fps), "-i", "-", *codec,
                                  str(path)], stdin=subprocess.PIPE)
        p.stdin.write(np.ascontiguousarray(f).tobytes())
    if p is None:
        raise ValueError("no frames")
    p.stdin.close()
    if p.wait():
        raise RuntimeError("ffmpeg failed")
    return path


def main():
    import argparse
    a = argparse.ArgumentParser(description="Fold a picture along one line and save a still or a clip.")
    a.add_argument("img"), a.add_argument("out", help=".png/.jpg = one frame at --deg, .mp4 = the whole fold")
    a.add_argument("--line", type=float, nargs=4, required=True, metavar=("X0", "Y0", "X1", "Y1"))
    a.add_argument("--side", default="below", choices=["left", "right", "above", "below"])
    a.add_argument("--away", action="store_true", help="swing behind instead of towards the viewer")
    a.add_argument("--deg", type=float, default=60), a.add_argument("--under"), a.add_argument("--back")
    a.add_argument("--draw", type=int, default=12), a.add_argument("--frames", type=int, default=16)
    a.add_argument("--rest", type=int, default=12), a.add_argument("--step", type=int, default=2)
    a.add_argument("--thickness", type=float, default=2), a.add_argument("--dist", type=float, default=2.2)
    o = a.parse_args()
    rd = lambda p: None if p is None else cv2.imread(p, cv2.IMREAD_UNCHANGED)
    pic = rd(o.img)
    if pic is None:
        sys.exit(f"cannot read {o.img}")
    p = Paper(pic, rd(o.back), under=rd(o.under), thickness=o.thickness).fold(o.line[:2], o.line[2:], o.side, not o.away)
    cam = Camera(dist=o.dist)
    if o.out.endswith((".png", ".jpg")):
        cv2.imwrite(o.out, p.frame(0, o.deg, cam))
    else:
        write(play(p, [(o.draw, o.frames, o.rest)], step=o.step, cam=cam), o.out)


if __name__ == "__main__":
    main()
