"""s09b: a flat person standing upright on the platform, folded by exact geometry. Uses art/lib/crease (Paper, Scene).

World = pixels of the cut-out (x right, y down, z to the viewer). The sheet stands at z = 0, its lowest edge on the ground
y = G. The camera is the painting's own: eye on the sea horizon, so the paving, the sheet and its shadow agree."""
import sys
sys.path.insert(0, "art/lib/crease")
import cv2
import numpy as np
from fold import Paper, Scene, Light, _hatching, _area

W0 = "shots/s09/b/work/"
S, TX, TY = 0.55536, 237.0, 450.3                # cut-out px -> plate px
OUT = (1080, 1920)
CX, CY, D = 740.0, 499.0, 2300.0                 # eye, in plate px
G = 2036.0                                       # ground, in cut-out px
SUN = np.float64([0.945, 0.62, 1.0])             # the way sunlight travels: right, down, to us


def rd(p):
    a = cv2.imread(p, cv2.IMREAD_UNCHANGED)
    assert a is not None, p
    return a


def place(zoom=1.0, at=(576, 1024)):
    """3x3: plate px -> output px. `at` keeps its place on screen."""
    k = OUT[0] / 1152
    a = np.float64(at)
    return np.array([[k * zoom, 0, k * a[0] * (1 - zoom)], [0, k * zoom, k * a[1] * (1 - zoom)], [0, 0, 1]])


class Stand(Scene):
    pen_w = 1.7
    lean = np.eye(4)                              # extra rigid motion of the whole packet (the wobble)

    def cam(self, A):
        ss = self.ss
        cx, cy, d = (CX - TX) / S, (CY - TY) / S, D / S
        P = np.array([[d, 0, -cx, 0], [0, d, -cy, 0], [0, 0, -1, d]])
        T = np.diag([ss, ss, 1.0]) @ A @ np.array([[S, 0, TX], [0, S, TY], [0, 0, 1]])
        return T @ P, np.array([cx, cy, d]), 0.12 * d

    def draw(self, facets, A):
        """figure BGRA (premultiplied float) and the ground shadow mask, both at output size."""
        ss = self.ss
        self.W, self.H = W, H = OUT[0] * ss, OUT[1] * ss
        P, eye, near = self.cam(A)
        self.near = near
        L = self.lean
        for f in facets:
            f.M = L[:3, :3] @ f.M
            f.M[:, 2] += L[:3, 3]
        col, cov = np.zeros((H, W, 3), np.uint8), np.zeros((H, W), np.uint8)
        zb = np.zeros((H, W), np.float32)
        sheet = [f for f in facets if f.tex == "sheet"]
        # ground shadow
        sh = np.zeros((H, W), np.uint8)
        for f in sheet:
            K = np.eye(3) - np.outer(SUN, [0, 1, 0]) / SUN[1]
            M = K @ f.M
            M[:, 2] += SUN * G / SUN[1]
            Hs = P @ np.vstack([M, [0, 0, 1]])
            if abs(np.linalg.det(Hs)) < 1e-9:
                continue
            r = self._raster(Hs, f.poly, near)
            if r is None:
                continue
            x0, y0, x1, y1, m = r[:5]
            if self.tex.alpha is not None:
                m = cv2.min(m, self._warp(self.tex.alpha, Hs, x0, y0, x1, y1, cv2.INTER_LINEAR, cv2.BORDER_CONSTANT))
            t = sh[y0:y1, x0:x1]
            np.maximum(t, m, out=t)
        view = np.array([0, 0, 1.0])
        for f in facets:
            self._panel(f, P, eye, near, view, col, cov, zb, sheet)
        for f in facets:
            self._fold_ink(f, P, near, col, zb)
        a = cov.astype(np.float32)[..., None] / 255
        pm = cv2.resize(col * a, OUT, interpolation=cv2.INTER_AREA)
        a = cv2.resize(a, OUT, interpolation=cv2.INTER_AREA)[..., None]
        return pm, a, cv2.resize(sh, OUT, interpolation=cv2.INTER_AREA).astype(np.float32) / 255

    def _fold_ink(self, f, P, near, col, zb):
        """Pen line on every folded edge, drawn only where that edge is in front and cloth is there."""
        if f.tex != "sheet":
            return
        n = f.normal()
        eye = np.array([(CX - TX) / S, (CY - TY) / S, D / S])
        nv = n if n @ (eye - f.world().mean(0)) > 0 else -n
        for i, tag in enumerate(f.tags):
            if tag == "cut" or tag <= 0.05:
                continue
            a, b = f.poly[i], f.poly[(i + 1) % len(f.poly)]
            k = max(2, int(np.linalg.norm(b - a) / 3))
            uv = a + (b - a) * np.linspace(0, 1, k)[:, None]
            inn = f.poly.mean(0) - (a + b) / 2                      # sample alpha a little inside
            inn = inn / np.linalg.norm(inn) * 3
            al = self.tex.alpha[np.clip((uv[:, 1] + inn[1]).astype(int), 0, self.h - 1),
                                np.clip((uv[:, 0] + inn[0]).astype(int), 0, self.w - 1)] > 100
            X = (f.M @ np.c_[uv, np.ones(k)].T).T + nv * self.th * 0.6
            q = (P @ np.c_[X, np.ones(k)].T).T
            iz = 1 / q[:, 2]
            q = q[:, :2] / q[:, 2:]
            w = np.interp(np.linspace(0, 1, k), np.linspace(0, 1, 23), self.pen.uniform(0.75, 1.25, 23)) * self.pen_w * self.ss
            for j in range(k - 1):
                x, y = int(q[j, 0]), int(q[j, 1])
                if not (al[j] and al[j + 1]) or not (0 <= x < self.W and 0 <= y < self.H):
                    continue
                y0, y1, x0, x1 = max(y - 3, 0), y + 4, max(x - 3, 0), x + 4
                if np.median(zb[y0:y1, x0:x1]) > iz[j] * 1.004:
                    continue
                cv2.line(col, tuple(np.round(q[j] * 16).astype(int).tolist()), tuple(np.round(q[j + 1] * 16).astype(int).tolist()),
                         (34, 20, 26), max(1, int(round(w[j]))), cv2.LINE_AA, 4)

    @property
    def pen(self):
        return np.random.default_rng(5)


LIGHT = Light(toward=(-0.62, -0.56, 0.55), shade=(0.92, 0.56, 0.66), warm=(1.00, 1.20, 1.34), shadow=(0.80, 0.46, 0.56), soft=2,
              through=0.0, glint=0.0, hatch=0.75)


def match_back(front, back):
    """Stretch the drawn back view row by row until its outline sits on the front's outline."""
    fa, ba = front[..., 3] > 128, back[..., 3] > 128
    fy, by = np.nonzero(fa.any(1))[0], np.nonzero(ba.any(1))[0]
    h, w = fa.shape
    rows = np.arange(h)
    # heights: crown, shoulder, waist, hem, sole
    src = np.interp(rows, [fy[0], fy[-1]], [by[0], by[-1]])
    def edges(m):
        l = np.argmax(m, 1).astype(np.float64)
        r = w - 1 - np.argmax(m[:, ::-1], 1).astype(np.float64)
        ok = m.any(1)
        idx = np.arange(h)
        l, r = np.interp(idx, idx[ok], l[ok]), np.interp(idx, idx[ok], r[ok])
        k = cv2.getGaussianKernel(61, 9)
        return (cv2.filter2D(v[:, None], -1, k, borderType=cv2.BORDER_REPLICATE)[:, 0] for v in (l, r))
    fl, fr = edges(fa)
    bl, br = edges(ba)
    bl, br = np.interp(src, rows, bl), np.interp(src, rows, br)
    x = np.arange(w)[None]
    mx = bl[:, None] + (x - fl[:, None]) / (fr - fl)[:, None] * (br - bl)[:, None]
    my = np.repeat(src[:, None], w, 1)
    out = cv2.remap(back, mx.astype(np.float32), my.astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT)
    return out


def paper(front, back, ss=2, th=5.0):
    p = Paper(front, back, thickness=th, light=LIGHT, ss=ss)
    p.scene.__class__ = Stand
    y0, y1, side = 11.0, G, (G - 11.0) / 4
    cx, mid = 576.0, (y0 + y1) / 2
    p.fold((0, mid), (1152, mid), "above")
    p.fold((cx - side / 2, 0), (cx - side / 2, 2048), "left")
    p.fold((cx + side / 2, 0), (cx + side / 2, 2048), "right")
    p.fold((0, mid + side), (1152, mid + side), "above")
    return p


def facets(p, k, deg, draw=1.0):
    """Facets after k finished folds with fold k standing at deg."""
    if deg >= 180:
        k, deg = k + 1, 0
    key = (k, round(draw, 3), deg > 0)
    if key != p._key:
        done = [(*map(tuple, m), 1.0) for ms in p.marks[:k] for m in ms]
        now = p.marks[k] if k < len(p.marks) and (deg > 0 or draw < 1) else []
        p.scene.retexture(done + [(*map(tuple, m), draw) for m in now])
        p._key = key
    fs = p.states[k] if deg <= 0 else p._apply(p.states[k], p.steps[k], deg)[0]
    import copy
    fs = [copy.copy(f) for f in fs]
    for f in fs:
        f.M = f.M.copy()
        f.moving = f.moving and 0 < deg < 180
    return fs


def lean(deg):
    """Tip the packet about its lowest edge on the ground; + = towards us."""
    c, s = np.cos(np.radians(deg)), np.sin(np.radians(deg))
    R = np.array([[1, 0, 0], [0, c, s], [0, -s, c]])
    o = np.array([0, G, 0])
    M = np.eye(4)
    M[:3, :3], M[:3, 3] = R, o - R @ o
    return M


def shade_ground(bg, sh):
    """The painting's own shadow: violet, flatter than the lit paving, with a hint of its texture."""
    b = bg.astype(np.float32)
    lum = b @ np.float32([0.114, 0.587, 0.299])
    low = cv2.GaussianBlur(lum, (0, 0), 14)
    tone = np.float32([116, 66, 92]) * (0.86 + 0.14 * np.clip(lum / np.maximum(low, 1), 0.5, 1.5) ** 1.0)[..., None]
    sh = sh[..., None]
    return b * (1 - sh) + (tone * 0.8 + 0.2 * b * np.float32([0.75, 0.45, 0.5])) * sh


def compose(bg, pm, a, sh, front_layer=None):
    c = shade_ground(bg, sh)
    c = c * (1 - a) + pm
    return np.clip(c + 0.5, 0, 255).astype(np.uint8)
