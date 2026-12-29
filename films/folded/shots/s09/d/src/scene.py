"""s09d: six commuters fold flat along one crease of light, back to front; the last one looks at us.
usage: scene.py OUTDIR [frames like 0,12,30 or all]
"""
import sys
from pathlib import Path
import cv2
import numpy as np
sys.path.insert(0, str(Path(__file__).parent))
from engine import *  # noqa

D = Path(__file__).resolve().parent.parent
RAW = D / "raw"
N = 66
cv2.setNumThreads(3)

# ---------------------------------------------------------------- plate
plate = cv2.resize(cv2.imread(str(RAW / "plate2.png")), (W, H), interpolation=cv2.INTER_AREA).astype(np.float32)


def poly(pts, soft=0.0):
    m = np.zeros((H, W), np.uint8)
    cv2.fillPoly(m, [np.round(np.array(pts, np.float32) * 16).astype(np.int32)], 255, cv2.LINE_AA, 4)
    m = m.astype(np.float32) / 255
    return cv2.GaussianBlur(m, (0, 0), soft) if soft else m


SKY = poly([(0, 0), (250, 0), (297, 47), (352, 110), (402, 165), (452, 222), (492, 268), (537, 324), (585, 382), (612, 418),
            (640, 442), (720, 444), (720, 484), (640, 492), (560, 505), (500, 516), (486, 500), (440, 490), (392, 466),
            (388, 432), (300, 408), (270, 396), (266, 364), (212, 327), (126, 318), (120, 278), (32, 220), (0, 214)])
SEA = poly([(528, 545), (640, 545), (700, 562), (776, 566), (776, 662), (700, 668), (528, 668)])
# things that stand in front of the floor on the right: no shadow falls on them
POST1_PTS = [(935, 0), (1004, 0), (1012, 1140), (1012, 1300), (930, 1296), (930, 1120)]
STOP = np.maximum.reduce([
    poly([(848, 0), (896, 0), (896, 952), (848, 945)]), poly([(795, 0), (832, 0), (832, 818), (795, 818)]), poly(POST1_PTS),
    poly([(886, 870), (1080, 780), (1080, 1100), (920, 1082), (884, 1004)]),
    poly([(1080, 1130), (1040, 1130), (998, 1180), (968, 1230), (1010, 1300), (930, 1345), (916, 1390), (912, 1460), (944, 1500),
          (944, 1600), (965, 1625), (940, 1680), (1000, 1760), (1036, 1810), (1036, 1920), (1080, 1920)])])
EDGE = poly([(552, 712), (0, 1212), (0, 1920), (1080, 1920), (1080, 712)])
FLOOR = np.clip(EDGE - STOP, 0, 1)
POST1 = poly(POST1_PTS)

# ---------------------------------------------------------------- the crease: one dead straight line on the ground
A, B = np.array([948.0, 1000.0]), np.array([212.0, 1631.0])
SL = (A[0] - B[0]) / (A[1] - B[1])


def on_line(y):
    return B[0] + (y - B[1]) * SL


def straight(img, p0, p1, w, col, op=1.0, mask=None):
    m = np.zeros(img.shape[:2], np.uint8)
    cv2.line(m, tuple(np.round(np.array(p0) * 16).astype(int).tolist()), tuple(np.round(np.array(p1) * 16).astype(int).tolist()), 255,
             max(1, int(round(w))), cv2.LINE_AA, 4)
    k = m.astype(np.float32) / 255 * op
    if mask is not None:
        k = k * mask
    img[:] = img * (1 - k[..., None]) + np.array(col, np.float32) * k[..., None]


def sky_crease(img):
    """the sky was already creased by the shot before: a hairline, and the clouds no longer quite meet"""
    p0, p1 = np.array([-20.0, 92.0]), np.array([760.0, 470.0])
    d = (p1 - p0) / np.linalg.norm(p1 - p0)
    sh = cv2.warpAffine(img, np.float32([[1, 0, d[0] * 9], [0, 1, d[1] * 9]]), (W, H), borderMode=cv2.BORDER_REPLICATE)
    up = poly([p0, p1, (760, -50), (-20, -50)]) * SKY
    out = img * (1 - up[..., None]) + np.clip(sh * 1.05 + 4, 0, 255) * up[..., None]
    n = np.array([-d[1], d[0]])
    SK = SKY.copy()
    SK[:, 622:] = 0                                  # it ends behind the roof, no stray tick beyond it
    straight(out, p0 + n * 2.2, p1 + n * 2.2, 2, (120, 70, 120), 0.55, SK)
    straight(out, p0, p1, 3, (225, 246, 255), 0.95, SK)
    glow = cv2.GaussianBlur(poly([p0 - n * 3, p1 - n * 3, p1 + n * 3, p0 + n * 3]), (0, 0), 7) * SK
    return out + glow[..., None] * np.array([40, 60, 70], np.float32)


plate = sky_crease(plate)

# ---------------------------------------------------------------- people, back to front
M = dict
SPEC = [  # name, file, metres, px per metre
    ("farmer", "f_farm", 1.74, 326), ("cook", "f_cook", 1.66, 352), ("postman", "f_post", 1.77, 390), ("woman", "f_girl", 1.62, 446),
    ("gent", "f_man2", 1.72, 562), ("old", "f_old", 1.50, 704)]
PEOPLE = []
for i, (n, f, h, px) in enumerate(SPEC):
    ex = {"look": str(RAW / "old_look.png"), "shut": str(RAW / "old_shut.png")} if n == "old" else None
    PEOPLE.append(Person(n, str(RAW / f"{f}.png"), h, F / px, on_line(CY + CAM * px), ex, hw=0.085 if n == "old" else 0.096, seed=11 + i))
BY = {p.name: p for p in PEOPLE}

pk = load(str(RAW / "packets.png"))
CELLS = {"cook": (0, 0), "farmer": (1, 0), "postman": (0, 1), "woman": (1, 1), "gent": (0, 2), "old": (1, 2)}
ROWS = [(200, 745), (770, 1300), (1340, 1920)]
PACK = {}
for n, (cx, cy) in CELLS.items():
    c = pk[ROWS[cy][0]:ROWS[cy][1], cx * 576:(cx + 1) * 576]
    ys, xs = np.where(c[..., 3] > 0.6)
    PACK[n] = c[ys.min():ys.max() + 1, xs.min():xs.max() + 1]

# ---------------------------------------------------------------- timing: counted from the moment the crease reaches the feet
FULL = [("crease", 2), ("a60", 1), ("strip", 3), ("b50", 1), ("b130", 1), ("half", 2), ("c125", 1), ("tip", 1), ("pack0", 1), ("pack", 999)]
GENT = [(k, 3 if k == "half" else n) for k, n in FULL]
FAST = [("crease", 1), ("strip", 2), ("b130", 1), ("half", 1), ("tip", 1), ("pack0", 1), ("pack", 999)]
START = {"farmer": 1, "cook": 4, "postman": 9, "woman": 20, "gent": 30}
OLD = [("base", 46), ("shut", 2), ("look", 11), ("lookcrease", 2), ("looka60", 1), ("lookstrip", 999)]
STATE = {"a60": M(a=60), "strip": M(a=180), "b50": M(a=180, b=48), "b130": M(a=180, b=128), "half": M(a=180, b=180),
         "c125": M(a=180, b=180, c=125), "tip": M(a=180, b=180, c=180, tip=48)}


def state(name, f):
    seq = OLD if name == "old" else [("base", START[name])] + (FAST if name in ("cook", "farmer") else GENT if name == "gent" else FULL)
    for s, n in seq:
        if f < n:
            return s, f
        f -= n


def sway(t, k, seed):
    """hair and hem move, drawn on threes; the paper-still moment comes when the crease arrives"""
    h, w = t.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    v = yy / h
    hem = np.clip((v - 0.52) / 0.3, 0, 1) * np.clip((0.93 - v) / 0.06, 0, 1)
    hair = np.clip((0.17 - v) / 0.05, 0, 1) * np.clip(np.abs(xx / w - 0.5) / 0.16 - 0.35, 0, 1)
    ph = k * 2 * np.pi / 6 + seed
    amp = h * 0.0032
    dx = amp * (hem * np.sin(ph + v * 9) * np.clip(np.abs(xx / w - 0.5) * 3, 0.1, 1) + 0.9 * hair * np.sin(ph + v * 40))
    return cv2.remap(t, xx - dx, yy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)


def creased(p, t):
    """the lines it is going to fold along"""
    t = t.copy()
    a = t[..., 3].copy()
    w = max(2.0, p.m / p.px * 1.7)
    L = [((p.xl, p.th), (p.xl, 0)), ((p.xr, p.th), (p.xr, 0))]
    if p.name != "old":
        L.append(((0, p.th / 2), (p.tw, p.th / 2)))
    c = t[..., :3].copy()
    for p0, p1 in L:
        o = (w * 0.9, 0) if p0[0] == p1[0] else (0, w * 0.9)
        straight(c, (p0[0] + o[0], p0[1] + o[1]), (p1[0] + o[0], p1[1] + o[1]), w, INK, 0.75, a)
        straight(c, p0, p1, w * 1.25, (232, 250, 255), 1.0, a)
    return np.dstack([c, a])


CACHE = {}


def person_layers(p, st, f, view=None):
    """-> list of (rgba, x, y), shadow mask"""
    k = (f // 3) % 6 if st in ("base", "shut", "look") else 0
    key = (p.name, st, k, view)
    if key in CACHE:
        return CACHE[key]
    if st.startswith("pack"):
        lift = 0.0 if st == "pack" else 0.022
        out = [packet(p, lift, view)], packet_shadow(p, lift)
    else:
        tk = "shut" if st == "shut" else "look" if st.startswith("look") else "base"
        core = st.replace("look", "") or "base"
        save = p.tex[tk]
        if core in ("base", "shut"):
            p.tex[tk] = sway(save, k, p.seed)
        elif core == "crease":
            p.tex[tk] = creased(p, save)
        P = p.panels(key=tk, **STATE.get(core, {}))
        p.tex[tk] = save
        lay = [warp_panel(t, uv, wo, sh, e, p.seed + i, line=1.1 + p.px / 720, view=view) for i, (t, uv, wo, sh, e) in enumerate(P)]
        out = lay, shadow_mask(P)
    CACHE[key] = out
    return out


PREP = {}


def prepared(name, w):
    """the packet drawing at width w, ink kept"""
    if (name, w) not in PREP:
        src = PACK[name]
        h = int(round(w * src.shape[0] / src.shape[1] * 0.80))
        sc = w / src.shape[1]
        k = max(2, int(round(0.6 / sc)))
        er = cv2.erode(src[..., :3], np.ones((k, k), np.uint8))
        amt = float(np.clip(0.14 * (1 / sc - 1), 0, 0.4))
        t = np.dstack([np.where(src[..., 3:] > 0.98, src[..., :3] * (1 - amt) + er * amt, src[..., :3]), src[..., 3:]])
        inter = cv2.INTER_AREA if sc < 1 else cv2.INTER_CUBIC
        PREP[name, w] = np.clip(grade(cv2.resize(t, (w, h), interpolation=inter), 1.12, 1.18, 4), 0, 255)
    return PREP[name, w]


def packet(p, lift, view=None):
    z, dx, dy = view or (1.0, 0.0, 0.0)
    ref = 1.0 if z < 1.02 else 1.4 if z < 1.4 else 1.94
    im = prepared(p.name, int(round(0.395 * p.px * ref)))
    k = 0.395 * p.px * z / im.shape[1]
    x, y = proj((p.X, 0, p.Z))
    X = x * z + dx - im.shape[1] * k / 2
    Y = (y + 0.05 * p.px - lift * p.px) * z + dy - im.shape[0] * k
    x0, y0 = int(np.floor(X)) - 1, int(np.floor(Y)) - 1
    w, h = int(im.shape[1] * k) + 4, int(im.shape[0] * k) + 4
    M_ = np.float32([[k, 0, X - x0], [0, k, Y - y0]])
    return cv2.warpAffine(im, M_, (w, h), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT), x0, y0


def packet_shadow(p, lift):
    w, d, h = 0.375, 0.32, 0.10
    pts = []
    for y in (lift, h + lift):
        for x, z in ((-w / 2, 0.05), (w / 2, 0.05), (w / 2, -d), (-w / 2, -d)):
            pts.append(proj((p.X + x + SUN[0] * y * 1.5, 0, p.Z - z - SUN[1] * y)))
    hull = cv2.convexHull(np.array(pts, np.float32) * 0.5)
    m = np.zeros((H // 2, W // 2), np.uint8)
    cv2.fillConvexPoly(m, np.round(hull * 16).astype(np.int32), 255, cv2.LINE_AA, 4)
    return m.astype(np.float32) / 255


# ---------------------------------------------------------------- ground crease, glitter, dust
TIP = [(0, 1012), (1, 1046), (4, 1086), (9, 1145), (20, 1232), (30, 1412), (44, 1632), (48, 1940)]


def ground_crease(img, f):
    y1 = float(np.interp(f // 2 * 2 if f < 48 else f, [a for a, _ in TIP], [b for _, b in TIP]))
    y0 = 985.0
    if y1 - y0 < 2:
        return
    p0, p1 = np.array([on_line(y0), y0]), np.array([on_line(y1), y1])
    d = (p1 - p0) / np.linalg.norm(p1 - p0)
    n = np.array([d[1], -d[0]])                      # towards lower right
    w0, w1 = 0.6, 0.6 + 1.5 * (y1 - y0) / 700        # wider towards us: a wedge with two dead straight edges
    m = poly([p0 - n * w0, p1 - n * w1, p1 + n * w1, p0 + n * w0]) * FLOOR
    dk = poly([p0 + n * w0, p1 + n * w1, p1 + n * w1 * 3.4, p0 + n * w0 * 3.4]) * FLOOR
    side = poly([p0, p1, p1 - n * 90 * (y1 - 700) / 900, p0 - n * 26]) * FLOOR * 0.20
    img *= 1 + side[..., None] * np.array([0.6, 0.9, 1.0], np.float32)
    img[:] = img * (1 - 0.7 * dk[..., None]) + np.array([92, 52, 84], np.float32) * 0.7 * dk[..., None]
    img[:] = img * (1 - m[..., None]) + np.array([214, 246, 255], np.float32) * m[..., None]
    g = cv2.GaussianBlur(cv2.resize(m, (W // 2, H // 2)), (0, 0), 5)
    img += cv2.resize(g, (W, H))[..., None] * np.array([30, 60, 75], np.float32)


rng = np.random.default_rng(9)
sea_src = plate.copy()
bright = np.clip((plate[..., 2] - 175) / 50, 0, 1) * np.clip((plate[..., 1] - 130) / 50, 0, 1) * SEA
GL = [cv2.GaussianBlur((rng.random((H // 6, W // 14)) > 0.5).astype(np.float32), (0, 0), 0.6) for _ in range(4)]
GL = [cv2.resize(g, (W, H), interpolation=cv2.INTER_LINEAR) for g in GL]


def glitter(img, f):
    k = f // 3
    sh = np.roll(sea_src, [3, -4, 5, -3][k % 4], axis=1)
    m = (GL[k % 4] * SEA * 0.85)[..., None]
    img[:] = img * (1 - m) + sh * m
    img += (bright * (GL[(k + 1) % 4] - 0.45))[..., None] * np.array([30, 62, 70], np.float32)


DUST = [(rng.uniform(0, 760), rng.uniform(560, 1750), rng.uniform(-0.5, 0.9), rng.uniform(-1.1, -0.3), rng.uniform(1.2, 3.0),
         rng.uniform(0, 6)) for _ in range(46)]


def dust(img, f):
    k = f // 2 * 2
    m = np.zeros((H, W), np.uint8)
    for x, y, vx, vy, r, ph in DUST:
        b = 0.55 + 0.45 * np.sin(ph + k * 0.28)
        cv2.circle(m, (int((x + vx * k) * 16), int((y + vy * k) * 16)), int(r * 16), int(230 * b), -1, cv2.LINE_AA, 4)
    a = (m.astype(np.float32) / 255 * 0.8)[..., None]
    img[:] = img * (1 - a) + np.array([150, 226, 255], np.float32) * a


HT = hatch((H, W), 3, angle=20, gap=6.5, width=1.5)
wob = [cv2.resize(cv2.GaussianBlur(rng.normal(0, 1, (H // 4, W // 4)).astype(np.float32), (0, 0), 1.6), (W, H)) * 7 for _ in range(2)]
gy, gx = np.mgrid[0:H, 0:W].astype(np.float32)
SMAPS = (gx + wob[0], gy + wob[1])


def lay_shadow(img, m):
    m = cv2.resize(m, (W, H), interpolation=cv2.INTER_LINEAR)
    m = cv2.remap(m, *SMAPS, cv2.INTER_LINEAR)
    m = cv2.GaussianBlur(m, (0, 0), 1.6)
    m = np.clip((m - 0.36) / 0.28, 0, 1) * FLOOR
    img *= 1 - m[..., None] * (1 - SHADOW) - (m * HT * 0.13)[..., None]


GRIT = [(rng.uniform(0.9, 1.5) * sg, rng.uniform(-0.16, 0.10), rng.uniform(0.0018, 0.0045), rng.uniform(0.6, 1.4))
        for sg in (-1, 1) for _ in range(14)]


def puff(img, p, age, view=None):
    """grit that skips away sideways when the packet lands: small, dry, gone in four drawings"""
    x, y = proj((p.X, 0, p.Z))
    y += 0.03 * p.px
    z, dx0, dy0 = view or (1.0, 0.0, 0.0)
    x, y, px = x * z + dx0, y * z + dy0, p.px * z
    m = np.zeros((H, W), np.uint8)
    for gx0, gy0, r, v in GRIT:
        X = x + px * 0.20 * gx0 * (1 + 0.55 * v * age)
        Y = y + px * (0.45 * gy0 - 0.10 * v * np.sin(np.pi * min(age + 0.2, 1)))
        L = px * 0.009 * v * (1 - age) * np.sign(gx0)
        cv2.line(m, (int(X * 16), int(Y * 16)), (int((X + L) * 16), int((Y - abs(L) * 0.25) * 16)), int(245 * (1 - 0.55 * age)),
                 max(1, int(round(r * px))), cv2.LINE_AA, 4)
    a = (m.astype(np.float32) / 255 * 0.95)[..., None]
    img[:] = img * (1 - a) + np.array([170, 232, 255], np.float32) * a


FACE = (212 - 8, 652)          # where her face stands in the wide frame
STILL = 48                     # when she looks, the sea and the dust stop


def view(f):
    """the push towards her, once she is the only one left: (zoom, dx, dy)"""
    t = float(np.clip((f - 39) / 11, 0, 1))
    if t <= 0:
        return None
    t = t * t * (3 - 2 * t)
    z = 1 + 0.88 * t + 0.06 * float(np.clip((f - 50) / 16, 0, 1))
    fx, fy = FACE[0] + (398 - FACE[0]) * t, FACE[1] + (560 - FACE[1]) * t
    return z, min(fx - FACE[0] * z, 0.0), min(fy - FACE[1] * z, 0.0)


def frame(f):
    img = plate.copy()
    g = min(f, STILL)
    glitter(img, g)
    ground_crease(img, f)
    v = view(f)
    sh = np.zeros((H // 2, W // 2), np.float32)
    todo = []
    for p in PEOPLE:
        st, age = state(p.name, f)
        lay, m = person_layers(p, st, f, v)
        sh = np.maximum(sh, m)
        todo.append((p, st, age, lay))
    lay_shadow(img, sh)
    if v:
        z = v[0]
        img = cv2.warpAffine(img, np.float32([[z, 0, v[1]], [0, z, v[2]]]), (W, H), flags=cv2.INTER_LANCZOS4)
        if z > 1.15:                                    # the painting falls a little out of focus behind her
            img = cv2.GaussianBlur(img, (0, 0), 1.1 * (z - 1))
    for p, st, age, lay in todo:
        if st == "pack" and age < 4:
            puff(img, p, age / 3, v)
        for im, x, y in lay:
            over(img, im, x, y)
        if p.name == "farmer" and not v:
            img[:] = img * (1 - POST1[..., None]) + plate * POST1[..., None]
    dust(img, g)
    return img


if __name__ == "__main__":
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    want = range(N) if len(sys.argv) < 3 or sys.argv[2] == "all" else [int(v) for v in sys.argv[2].split(",")]
    for f in want:
        cv2.imwrite(str(out / f"f_{f:03d}.png"), np.clip(frame(f), 0, 255).astype(np.uint8))
        print(f, end=" ", flush=True)
