"""Loose hair strands as ink layers, for the clerk in "Folded".

A strand is a curve that keeps its exact length. Wind only bends it: the root never moves and the tip moves most.
Phase t runs 0..1 and closes exactly, so 8 phases (t = i/8) loop.

    from hair import Strand, render, save
    s = Strand([(x, y), ...], width=3.2, lock="temple_L", light=1.0)     # points from root to tip, in pixels
    rgba = render([s], (1152, 2048), t=0.25, wind="breeze")

Run:  uv run --with numpy --with opencv-python-headless --with pillow python your_script.py
"""
import math
import zlib
from dataclasses import dataclass, field

import cv2
import numpy as np

# amp: swing of the tip in radians. k: how far the wave lags along the strand. lean: steady push (radians, + = to the right).
# lift: 0..1, how far the strand turns from hanging towards floating outwards and up.
# pull: 0..1, how far it turns towards the point `to` (picture coordinates), as if the air there was sucked away.
WINDS = {
    "still":  dict(amp=0.00, k=0.0, lean=0.00, lift=0.0),
    "breath": dict(amp=0.07, k=0.45, lean=0.00, lift=0.0),
    "breeze": dict(amp=0.20, k=0.60, lean=0.10, lift=0.0),
    "lift":   dict(amp=0.10, k=0.55, lean=0.00, lift=0.8),
    "pull":   dict(amp=0.12, k=0.80, lean=0.00, lift=0.0, pull=0.8, to=None),
}


def blend(a, b, k):
    """A wind between two winds: blend("breath", "lift", 0.4)."""
    a, b = [WINDS[w] if isinstance(w, str) else w for w in (a, b)]
    out = {n: a.get(n, 0.0) * (1 - k) + b.get(n, 0.0) * k for n in ("amp", "k", "lean", "lift", "pull")}
    out["to"] = b.get("to") or a.get("to")
    return out


# colours are RGB
INK = (19, 13, 17)
PLUM = (60, 44, 56)
AMBER = (226, 122, 46)
GOLD = (255, 200, 86)
PALE = (255, 228, 128)
MAUVE = (172, 122, 116)
SS = 4  # supersampling


@dataclass
class Strand:
    pts: list
    width: float = 3.0
    lock: str = "loose"
    light: float = 0.0            # 1 = lit gold by the window, 0 = violet-black ink
    side: int = 0                 # -1 left of the head, +1 right: which way "out" is for lift
    stiff: float = 1.0            # above 1 moves less
    seed: int = field(default=None)

    def __post_init__(self):
        if self.seed is None:
            self.seed = zlib.crc32(repr([tuple(np.round(p, 2)) for p in self.pts]).encode()) & 0xFFFFFF


def curve(pts, step):
    """Smooth centripetal Catmull-Rom through the points, resampled at an even step along its length."""
    p = np.asarray(pts, float)
    if len(p) == 2:
        p = np.array([p[0], (p[0] + p[1]) / 2, p[1]])
    p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    for a, b, c, d in zip(p[:-3], p[1:-2], p[2:-1], p[3:]):
        t0 = 0.0
        t1 = t0 + max(np.linalg.norm(b - a), 1e-6) ** 0.5
        t2 = t1 + max(np.linalg.norm(c - b), 1e-6) ** 0.5
        t3 = t2 + max(np.linalg.norm(d - c), 1e-6) ** 0.5
        t = np.linspace(t1, t2, 40, endpoint=False)[:, None]
        a1 = (t1 - t) / (t1 - t0) * a + (t - t0) / (t1 - t0) * b
        a2 = (t2 - t) / (t2 - t1) * b + (t - t1) / (t2 - t1) * c
        a3 = (t3 - t) / (t3 - t2) * c + (t - t2) / (t3 - t2) * d
        b1 = (t2 - t) / (t2 - t0) * a1 + (t - t0) / (t2 - t0) * a2
        b2 = (t3 - t) / (t3 - t1) * a2 + (t - t1) / (t3 - t1) * a3
        out.append((t2 - t) / (t2 - t1) * b1 + (t - t1) / (t2 - t1) * b2)
    q = np.vstack(out + [p[-2][None]])
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
    n = max(12, int(s[-1] / step))
    u = np.linspace(0, s[-1], n)
    return np.c_[np.interp(u, s, q[:, 0]), np.interp(u, s, q[:, 1])]


def _towards(th, goal):
    """Signed turn from each direction to the goal, the short way round for the strand as a whole."""
    d = goal - th
    return d - 2 * math.pi * np.round(d[: max(3, len(d) // 3)].mean() / (2 * math.pi))


def bend(q, st, t, w, amount=1.0):
    """Bend a resampled curve by the wind at phase t. Works on the direction of each segment, so length is kept."""
    d = np.diff(q, axis=0)
    seg = np.linalg.norm(d, axis=1)
    th = np.unwrap(np.arctan2(d[:, 1], d[:, 0]))
    u = (np.arange(len(th)) + 0.5) / len(th)
    r = np.random.default_rng(st.seed)
    ph, ph2 = r.uniform(-0.10, 0.10), r.uniform(0, 1)       # neighbours move together, never identically
    a = w["amp"] * r.uniform(0.75, 1.25) / st.stiff * amount
    grow = u ** 1.25
    tau = 2 * math.pi
    sway = np.sin(tau * (t + ph - w["k"] * u)) + 0.28 * np.sin(tau * (2 * t + ph2 - 1.3 * w["k"] * u))
    # a push to the right turns a hanging strand (pointing down) anticlockwise on screen, a rising one the other way
    push = w["lean"] * amount / st.stiff * np.sin(th)
    th2 = th - grow * (a * sway + push)
    turn = u ** 0.7 / st.stiff * amount                    # turn the whole curve, so it keeps its S and its flick
    if w.get("lift") and st.side:
        goal = math.radians(-20 if st.side > 0 else 200)   # outwards and a little up
        d = _towards(th, goal)
        most = 0.55 if st.lock in ("top", "crown_L", "crown_R") else 0.35 if st.lock == "fringe" else 1.35
        th2 = th2 + np.clip(d.mean(), -most, most) * r.uniform(0.55, 1.0) * w["lift"] * turn
        th2 = th2 + 0.12 * w["lift"] * (d - d.mean()) * turn
    if w.get("pull") and w.get("to"):
        v = np.asarray(w["to"], float) - q[0]
        d = _towards(th, math.atan2(v[1], v[0]))
        th2 = th2 + (0.45 * np.clip(d.mean(), -1.6, 1.6) + 0.45 * d) * r.uniform(0.7, 1.0) * w["pull"] * turn
    step = np.c_[np.cos(th2), np.sin(th2)] * seg[:, None]
    return np.vstack([q[0], q[0] + np.cumsum(step, axis=0)])


def _mix(a, b, k):
    k = np.clip(k, 0, 1)[:, None]
    return np.asarray(a, float)[None] * (1 - k) + np.asarray(b, float)[None] * k


def _ribbon(rgb, cov, q, half, col, off=None):
    """Paint a tapered ribbon, one quad per segment, each quad its own flat colour."""
    d = np.gradient(q, axis=0)
    d /= np.maximum(np.linalg.norm(d, axis=1), 1e-6)[:, None]
    n = np.c_[-d[:, 1], d[:, 0]]
    c = q if off is None else q + n * off[:, None]
    a, b = (c + n * half[:, None]) * 16, (c - n * half[:, None]) * 16
    a, b = np.round(a).astype(np.int32), np.round(b).astype(np.int32)
    for i in range(len(q) - 1):
        if half[i] <= 0.02 and half[i + 1] <= 0.02:
            continue
        quad = np.array([a[i], a[i + 1], b[i + 1], b[i]])
        cv2.fillConvexPoly(rgb, quad, tuple(float(v) for v in col[i]), cv2.LINE_8, 4)
        cv2.fillConvexPoly(cov, quad, 255, cv2.LINE_8, 4)


def draw(rgb, cov, st, t, w, amount=1.0, phase_id=0, origin=(0, 0)):
    q = (bend(curve(st.pts, 2.0), st, t, w, amount) - origin) * SS
    n = len(q)
    u = np.linspace(0, 1, n)
    r = np.random.default_rng(st.seed + 7)
    boil = np.random.default_rng(st.seed * 31 + phase_id)   # each phase is a fresh pen stroke: a hair of difference
    belly = r.uniform(0.30, 0.55)
    prof = np.where(u < belly, 0.40 + 0.60 * np.sin(np.clip(u / belly, 0, 1) * math.pi / 2),
                    np.clip(np.cos(np.clip((u - belly) / (1 - belly), 0, 1) * math.pi / 2), 0, 1) ** 0.75)
    knots = np.interp(u, np.linspace(0, 1, 9), 1 + r.normal(0, 0.12, 9) + boil.normal(0, 0.035, 9))
    half = np.maximum(st.width * SS / 2 * prof * knots, 0.42 * SS * np.clip((1 - u) * 12, 0, 1))
    lit = st.light
    edge = (0.50 + 0.13 * st.width) * SS * np.clip(prof * 1.6, 0, 1)
    flat = lambda c: np.repeat(np.array([c], float), n, 0)
    if lit > 0.5:
        # ink edge on the side away from the window, amber body, a thin paler line on the window side
        _ribbon(rgb, cov, q, half + edge * 0.45, _mix(INK, (104, 48, 26), u ** 2), off=edge * 0.40)
        glow = np.interp(u, np.linspace(0, 1, 7), np.clip(r.normal(0.58, 0.40, 7), 0, 1)) * np.clip((1 - u) * 2.2, 0, 1)
        body = _mix(AMBER, GOLD, glow * (1 if lit > 0.95 else lit * 1.3 - 0.55))
        dark = np.clip(1 - (u - 0.07) / 0.13, 0, 1)                      # comes out of the dark mass of hair
        for _ in range(r.integers(1, 3)):                                # stretches where a neighbour blocks the sun
            c0, hw = r.uniform(0.18, 0.62), r.uniform(0.03, 0.08)
            dark = np.maximum(dark, 0.70 * np.clip(1.6 * (1 - np.abs(u - c0) / hw), 0, 1))
        body = body * (1 - dark[:, None]) + np.array([[62, 28, 26]], float) * dark[:, None]
        _ribbon(rgb, cov, q, half, body)
        if st.width > 2.8 and lit > 0.75:
            g = half * 0.24 * np.clip(glow * 1.5 - 0.45, 0, 1) * (dark < 0.3)
            _ribbon(rgb, cov, q, g, flat(PALE), off=-half * 0.42)
        if st.width > 4.2:                                               # a wide lock is several hairs: split it with ink
            for k in (r.uniform(-0.1, 0.15), r.uniform(0.35, 0.6)):
                c0, hw = r.uniform(0.3, 0.7), r.uniform(0.18, 0.34)
                _ribbon(rgb, cov, q, 0.40 * SS * np.clip(1.5 * (1 - np.abs(u - c0) / hw), 0, 1), flat((66, 32, 26)), off=half * k)
    elif lit > 0.2:                                                      # shadow side: ink, then dusty mauve over dark cloth
        _ribbon(rgb, cov, q, half + edge * 0.40, flat(INK), off=edge * 0.35)
        _ribbon(rgb, cov, q, half * 0.92, _mix((46, 33, 42), MAUVE, np.clip((u - 0.22) / 0.30, 0, 1) * min(1, (lit - 0.2) / 0.2)))
        if st.width > 3.5:
            _ribbon(rgb, cov, q, 0.36 * SS * np.sin(u * math.pi), flat((52, 34, 48)), off=half * 0.15)
    else:
        _ribbon(rgb, cov, q, half + edge * 0.18, flat(INK))
        if st.width > 2.4:
            _ribbon(rgb, cov, q, half * 0.30 * np.sin(np.clip(u * 1.1, 0, 1) * math.pi), flat(PLUM), off=-half * 0.25)


def companions(strands, seed=5, per=1.15):
    """Real locks are never single hairs: add thin neighbours that leave the same root and part towards the tip."""
    out = []
    for i, s in enumerate(strands):
        r = np.random.default_rng(seed * 1000 + i)
        p = np.asarray(s.pts, float)
        size = np.linalg.norm(np.diff(p, axis=0), axis=1).sum()
        back, front = [], []
        for _ in range(int(per * min(s.width / 3, 1.8) + r.random())):
            u = np.linspace(0, 1, len(p))
            d = np.gradient(p, axis=0)
            nrm = np.c_[-d[:, 1], d[:, 0]] / np.maximum(np.linalg.norm(d, axis=1), 1e-6)[:, None]
            m = r.uniform(0.02, 0.10) * size * r.choice([-1, 1])
            q = p + nrm * (m * (np.sin(u * math.pi * r.uniform(0.45, 1.0)) + 0.25 * u))[:, None]
            q[0] = p[0] + r.normal(0, 1.0, 2)
            q = q[0] + (q - q[0]) * r.uniform(0.62, 1.0)                 # shorter ones keep the flick of the lock
            li = s.light
            if li > 0.5:
                li = r.choice([li, 0.7, 0.0], p=[0.45, 0.30, 0.25])
            elif li > 0.2:
                li = r.choice([li, 0.0], p=[0.6, 0.4])
            c = Strand([tuple(v) for v in q], max(1.3, s.width * r.uniform(0.30, 0.55)), s.lock, li, s.side, s.stiff * 0.9)
            (back if r.random() < 0.6 else front).append(c)
        out += back + [s] + front
    return out


def render(strands, size, t=0.0, wind="breeze", amount=1.0, phase_id=None):
    """RGBA uint8 (straight alpha). wind is a name in WINDS or a dict with the same keys."""
    w = WINDS[wind] if isinstance(wind, str) else wind
    W, H = size
    out = np.zeros((H, W, 4), np.uint8)
    if not strands:
        return out
    # only the part of the picture the strands reach is drawn
    ends = np.vstack([bend(curve(s.pts, 8.0), s, t % 1, w, amount) for s in strands])
    x0, y0 = np.clip(np.floor(ends.min(0)).astype(int) - 24, 0, (W - 1, H - 1))
    x1, y1 = np.clip(np.ceil(ends.max(0)).astype(int) + 24, (x0 + 1, y0 + 1), (W, H))
    rgb = np.zeros(((y1 - y0) * SS, (x1 - x0) * SS, 3), np.uint8)
    cov = np.zeros(rgb.shape[:2], np.uint8)
    pid = int(round((t % 1) * 1000)) if phase_id is None else phase_id
    for st in strands:
        draw(rgb, cov, st, t % 1, w, amount, pid, (x0, y0))
    size = (int(x1 - x0), int(y1 - y0))
    rgb = cv2.resize(rgb.astype(np.float32), size, interpolation=cv2.INTER_AREA)
    a = cv2.resize(cov.astype(np.float32), size, interpolation=cv2.INTER_AREA) / 255
    part = out[y0:y1, x0:x1]
    part[..., :3] = np.clip(rgb / np.maximum(a, 1e-4)[..., None], 0, 255)
    part[..., 3] = np.clip(a * 255 + 0.5, 0, 255)
    return out


def place(strands, src_eyes, dst_eyes):
    """Move a set drawn for one head onto another: src_eyes and dst_eyes are ((left x, y), (right x, y)) in the picture."""
    (a, b), (c, d) = [[complex(*p) for p in e] for e in (src_eyes, dst_eyes)]
    m = (d - c) / (b - a)
    f = lambda p: ((m * (complex(*p) - a) + c).real, (m * (complex(*p) - a) + c).imag)
    return [Strand([f(p) for p in s.pts], s.width * abs(m), s.lock, s.light, s.side, s.stiff, s.seed) for s in strands]


def over(base_rgb, rgba):
    a = rgba[..., 3:4].astype(np.float32) / 255
    return (base_rgb * (1 - a) + rgba[..., :3] * a + 0.5).astype(np.uint8)


def save(path, rgba):
    cv2.imwrite(str(path), cv2.cvtColor(rgba, cv2.COLOR_RGBA2BGRA), [cv2.IMWRITE_PNG_COMPRESSION, 9])


def load(path):
    im = cv2.imread(str(path), cv2.IMREAD_UNCHANGED)
    return cv2.cvtColor(im, cv2.COLOR_BGRA2RGBA if im.shape[2] == 4 else cv2.COLOR_BGR2RGB)
