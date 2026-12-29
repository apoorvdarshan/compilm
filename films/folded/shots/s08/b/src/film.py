"""s08b, every frame. Frame 0 is the first frame of the window; handles run from -6 to 96.

  line of light 3-11   fold 14-22   (horizon stands up)
  line of light 27-33  fold 36-44   (harbour stands up, the horizon becomes a ceiling)
  line of light 49-55  fold 58-66   (town stands up, the train with it)

Folds are drawn on twos and stop dead. Everything that lived (clouds, gulls, leaves) stops when the first line has crossed;
afterwards only the wind of each landing panel moves leaves, lamp and petals.
"""
import argparse
import math
import sys
from multiprocessing import Pool
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, "src")
import world as w
import paint
import refs

T0, T1 = -6, 96
FREEZE = 11
LINES = [(3, 11), (27, 33), (49, 55)]
FOLDS = [(14, (6, 24, 52, 80)), (36, (5, 22, 50, 79)), (58, (4, 19, 46, 77))]
LAND = [22, 44, 66]
ROWS = (w.ROW3, w.ROW2, w.ROW1)
ST = [(0, 0, 0), (0, 0, 90), (0, 90, 90), (90, 90, 90)]
D = None
ss_ = lambda x: x * x * (3 - 2 * x)
clamp = lambda x, a=0.0, b=1.0: max(a, min(b, x))
warp = lambda im, mx, my, *a, **k: cv2.remap(im, np.asarray(mx, np.float32), np.asarray(my, np.float32), *a, **k)


class Tex(paint.Panel):
    def __init__(self, tex, ppu, hw):
        self.ppu, self.hw, self.tex = ppu, hw, tex
        self.pyr = [tex]
        while min(self.pyr[-1].shape[:2]) > 64:
            self.pyr.append(cv2.pyrDown(self.pyr[-1]))


def valid(state, idx, ppu, hw, cut=None):
    n, m = int(round(w.LEN[idx] * ppu)), int(round(2 * hw * ppu))
    s, x = (np.arange(n) + .5) / ppu, np.abs((np.arange(m) + .5) / ppu - hw)
    pts, dirs = w.joints(state)
    lim = 0.565 * np.maximum(pts[idx][0] + s * dirs[idx][0], 0)
    v = np.clip((lim[:, None] - x[None]) / 1.2, 0, 1)
    if cut:
        v *= np.clip((cut - s) / 0.8, 0, 1)[:, None]
    return v.astype(np.float32)[..., None]


def wide(painting, state, idx, ppu, hw, sea=None):
    """Panel texture from the painting; beyond what the frame showed it goes on with the straight-down map, in the same colours."""
    A = paint.Panel(painting, state, idx, ppu, hw).tex
    n, m = A.shape[:2]
    s = ((np.arange(n) + .5) / ppu).astype(np.float32)
    x = np.repeat(((np.arange(m) + .5) / ppu - hw).astype(np.float32)[None], n, 0)
    B = refs.sample(idx, s, x)
    if sea is not None:                                     # past the breakwater there is only open water
        k = np.clip((-18.4 - x) / 1.0, 0, 1)[..., None]
        sm = cv2.resize(sea, (m, n), interpolation=cv2.INTER_AREA)
        sm = np.roll(sm, int(-10 * ppu), axis=1)
        B = np.clip(B * (1 - k) + sm * k, 0, 255).astype(np.uint8)
    v = valid(state, idx, ppu, hw)[..., 0]
    la, lb = (cv2.cvtColor(q, cv2.COLOR_BGR2LAB).astype(np.float32) for q in (A, B))
    k = v > .9
    for c in range(3):
        lb[..., c] = (lb[..., c] - lb[..., c][k].mean()) / lb[..., c][k].std() * la[..., c][k].std() + la[..., c][k].mean()
    B = cv2.cvtColor(np.clip(lb, 0, 255).astype(np.uint8), cv2.COLOR_LAB2BGR)
    return np.clip(A * v[..., None] + B.astype(np.float32) * (1 - v[..., None]), 0, 255).astype(np.uint8)


def setup():
    global D
    z = np.load("work/plates.npz")
    D = {k: z[k] for k in z.files}
    P = paint.Panel
    D["P3a"], D["P3b"] = wide(D["c1"], ST[1], 2, 40, 36), P(D["c2"], ST[2], 2, 40, 36).tex
    D["P2b"], D["P2c"] = wide(D["c2"], ST[2], 1, 50, 30, sea=D["P3a"]), P(D["c3"], ST[3], 1, 50, 30).tex
    D["P1c"] = Tex(wide(D["c3"], ST[3], 0, 80, 17), 80, 17)
    D["v3b"], D["v2c"] = valid(ST[2], 2, 40, 36), valid(ST[3], 1, 50, 30, cut=5.7)
    yy, xx = np.mgrid[0:w.H, 0:w.W].astype(np.float32)
    D["xx"], D["yy"] = xx, yy
    # where leaves may move: strongest at the outer upper parts, nothing on track, platform or pole top
    left = np.clip((330 - xx) / 150, 0, 1) * np.clip((yy - 1500) / 90, 0, 1)
    right = np.clip((xx - 905) / 120, 0, 1) * np.clip((yy - 1655) / 90, 0, 1)
    D["wl"], D["wr"] = ss_(left), ss_(right)
    # water that shimmers: four drawings, each row pushed sideways a little differently, brightness wandering softly
    rng = np.random.default_rng(8)
    noise = []
    for _ in range(4):
        n = cv2.GaussianBlur(rng.standard_normal((w.H // 4, w.W // 4)).astype(np.float32), (0, 0), sigmaX=9, sigmaY=1.6)
        noise.append(cv2.resize(n / n.std(), (w.W, w.H), interpolation=cv2.INTER_CUBIC))
    D["noise"] = noise
    D["rowph"] = rng.uniform(0, 6.28, (4, 3))
    box = lambda x0, y0, x1, y1: ((xx >= x0) & (xx < x1) & (yy >= y0) & (yy < y1)).astype(np.float32)
    grow = lambda m: cv2.dilate((m > .1).astype(np.float32), np.ones((13, 13), np.uint8))
    m2 = D["m2"].copy(); m2[1300:] = 0
    reg = [box(120, 1056, 530, 1192) * (1 - grow(D["m1"] * (yy < 1198))),
           box(0, 890, 530, 1190) * (1 - grow(D["m1"] * (yy < 1198))),
           box(0, 170, 440, 622) + box(262, 648, 505, 1110) * (1 - grow(m2)),
           box(110, 0, 385, 118) + box(118, 318, 330, 368) + box(770, 0, 1152, 58) + box(770, 58, 868, 330)]
    for i, r in enumerate(reg):
        D[f"gl{i}"] = cv2.GaussianBlur(cv2.erode(r, np.ones((9, 9), np.uint8)), (0, 0), 5)


# ---------------------------------------------------------------- light

def light_line(img, y, t=1.0, power=1.0, tip=0.0, mask=None, core=1.6, x_tip=None):
    """White-gold line across the picture at row y (screen blend). mask: per column, 1 = line visible."""
    r0, r1 = max(0, int(y) - 150), min(w.H, int(y) + 150)
    if r1 <= r0 or power <= 0:
        return
    d = np.abs(D["yy"][r0:r1] + 0.5 - y)
    x = D["xx"][r0:r1]
    on = np.clip((t * (w.W + 60) - 30 - x) / 26 + .5, 0, 1) if t < 1 else 1.0
    a = np.clip(core + .5 - d, 0, 1) + 0.50 * np.exp(-d / 5.5) + 0.20 * np.exp(-d / 34)
    a = a * on * power
    if mask is not None:
        m = np.asarray(mask, np.float32)[None]
        a = a * (m + (1 - m) * 0.12)
    if tip and t < 1:
        rr = np.hypot(x - (t * (w.W + 60) - 30), d)
        a = a + tip * (np.exp(-rr / 9) + 0.38 * np.exp(-rr / 60))
    a = np.clip(a, 0, 1)[..., None]
    c = img[r0:r1] / 255
    img[r0:r1] = 255 * (1 - (1 - c) * (1 - a * np.float32([0.70, 0.93, 1.0])))


def rim(img, y):
    """The free edge of the sheet: cream paper thickness with ink under it."""
    if y is None or y < -6 or y > w.H:
        return
    r0, r1 = max(0, int(y) - 12), min(w.H, int(y) + 14)
    d = D["yy"][r0:r1, :, None] + .5 - y
    lay = lambda a, c: img.__setitem__(slice(r0, r1), img[r0:r1] * (1 - a) + np.float32(c) * a)
    lay(np.clip(1.4 - np.abs(d - 3.6), 0, 1) * .55, (60, 35, 50))
    lay(np.clip(2.6 - np.abs(d), 0, 1), (196, 238, 255))


def glitter(img, k, t):
    since = t - (LAND[k - 1] if k else T0)
    d = (since // 3) % 4
    if d == 0:
        return
    r = D[f"gl{k}"]
    p = D["rowph"][d]
    dx = (4.5 * np.sin(D["yy"] * .41 + p[0]) + 3.0 * np.sin(D["yy"] * .19 + p[1])) * r
    out = warp(img, D["xx"] + dx, D["yy"], cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT_101)
    img[:] = out * (1 + np.clip(D["noise"][d] * .16, -.3, .3) * r)[..., None]


# ---------------------------------------------------------------- living things

GULLS = [(425, 250, .185, 3.6, -.6, 1), (243, 300, .115, 2.6, -.4, 4), (492, 455, .080, 2.0, -.2, 6)]
BEAT = [0, 1, 2, 3, 4, 3, 2, 1]


def paste(img, sprite, cx, cy, scale, rot=0.0):
    h, wd = sprite.shape[:2]
    M = cv2.getRotationMatrix2D((wd / 2, h / 2), rot, scale)
    sw, sh = int(wd * scale) + 6, int(h * scale) + 6
    M[0, 2] += sw / 2 - wd / 2 + (cx % 1)
    M[1, 2] += sh / 2 - h / 2 + (cy % 1)
    s = sprite.astype(np.float32)
    s[..., :3] *= s[..., 3:] / 255
    s = cv2.GaussianBlur(s, (0, 0), max(0.01, .42 / scale)) if scale < .6 else s
    s = cv2.warpAffine(s, M, (sw, sh), flags=cv2.INTER_LINEAR)
    x0, y0 = int(cx) - sw // 2, int(cy) - sh // 2
    X0, Y0, X1, Y1 = max(0, x0), max(0, y0), min(w.W, x0 + sw), min(w.H, y0 + sh)
    if X1 <= X0 or Y1 <= Y0:
        return
    s = s[Y0 - y0:Y1 - y0, X0 - x0:X1 - x0]
    img[Y0:Y1, X0:X1] = img[Y0:Y1, X0:X1] * (1 - s[..., 3:] / 255) + s[..., :3]


def sky(t):
    """First painting with drifting clouds and three gulls, all of it stopped dead from FREEZE on."""
    u = min(t, FREEZE)
    img = D["f0"].astype(np.float32)
    off = -0.7 * (FREEZE - u)
    if off:
        k = ss_(np.clip((1000 - D["yy"][:1010]) / 210, 0, 1))
        img[:1010] = warp(img, D["xx"][:1010] - off * k, D["yy"][:1010], cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT_101)
    for x, y, sc, vx, vy, p in GULLS:
        v = u - (u % 2)
        i = BEAT[((u + 60) // 3 + p) % 8]
        bob = {0: 5, 1: 3, 2: 0, 3: -4, 4: -6, 5: 0}[i] * sc * 6
        paste(img, D["gulls"][i], x + vx * (v - FREEZE + 1), y + vy * (v - FREEZE + 1) + bob, sc, 3)
    return img


def wind(t):
    """Push of air after each landing: a quick shove, then it swings out."""
    a = 0.0
    for k, l in enumerate(LAND):
        dt = t - l
        if 0 <= dt < 26:
            a += (0.75, 1.0, 1.25)[k] * math.exp(-dt / 7.5) * math.cos(dt * 0.52) * min(1, (dt + 1) / 2)
    return a


def leaves(img, t):
    if t < FREEZE:
        q = (t + 60) // 3 * 3
        a, b = 2.6 * math.sin(q * .30), 1.8 * math.sin(q * .30 + 1.1)
    else:
        q = t - t % 2
        a = b = 0.0
        a, b = -11 * wind(q), 9 * wind(q)
    if abs(a) + abs(b) < .05:
        return img
    dx = D["wl"] * a + D["wr"] * -a
    dy = (D["wl"] + D["wr"]) * abs(b) * .55
    r0 = 1490
    img[r0:] = warp(img, (D["xx"] - dx)[r0:], (D["yy"] - dy)[r0:], cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    return img


LAMP = np.int32([(1013, 1270), (1019, 1270), (1020, 1299), (1027, 1301), (1031, 1318), (1049, 1335), (1050, 1345), (1030, 1349), (1016, 1352),
                 (1002, 1349), (983, 1345), (984, 1335), (1001, 1318), (1005, 1301), (1012, 1299)])


def lamp(img, t):
    if t < LAND[0]:
        return
    q = t - t % 2
    th = 0.0
    for k, l in enumerate(LAND):
        dt = q - l
        if dt >= 0:
            th += (5, 7, 9)[k] * math.exp(-dt / 13) * math.sin((dt + 1) * .5)
    if abs(th) < .15:
        return
    x0, y0, x1, y1 = 940, 1240, 1096, 1380
    c = np.clip(img[y0:y1, x0:x1], 0, 255).astype(np.uint8)
    m = np.zeros(c.shape[:2], np.uint8)
    cv2.fillPoly(m, [LAMP - (x0, y0)], 255)
    bg = cv2.inpaint(c, cv2.dilate(m, np.ones((5, 5), np.uint8)), 5, cv2.INPAINT_TELEA).astype(np.float32)
    M = cv2.getRotationMatrix2D((1016 - x0, 1268 - y0), th, 1)
    a = cv2.GaussianBlur(m, (0, 0), .7).astype(np.float32) / 255
    s = cv2.warpAffine(np.dstack([c.astype(np.float32) * a[..., None], a]), M, (x1 - x0, y1 - y0), flags=cv2.INTER_CUBIC)
    img[y0:y1, x0:x1] = bg * (1 - s[..., 3:]) + s[..., :3]


def sepal(col, dark):
    """One hydrangea sepal, 160 px, two flat tones, ink line and vein."""
    im = np.zeros((160, 160, 4), np.float32)
    th = np.linspace(0, 2 * np.pi, 90, endpoint=False)
    r = 58 * (1 + .16 * np.cos(2 * th)) * (1 - .17 * np.abs(np.sin(th * 2)) ** 3)
    p = np.stack([80 + r * np.cos(th) + 7 * np.cos(th) ** 3, 80 + r * .86 * np.sin(th)], 1)
    I = lambda q: np.int32(q * 16)
    cv2.fillPoly(im, [I(p)], (*col, 255), cv2.LINE_AA, 4)
    low = p.copy(); low[:, 1] = np.maximum(low[:, 1], 84 + 6 * np.sin(low[:, 0] * .09))
    cv2.fillPoly(im, [I(low)], (*dark, 255), cv2.LINE_AA, 4)
    cv2.polylines(im, [I(p)], True, (52, 24, 58, 255), 9, cv2.LINE_AA, 4)
    cv2.line(im, (28, 80), (112, 80), tuple(.55 * c for c in dark) + (255,), 4, cv2.LINE_AA)
    return im


SEPALS = [sepal((205, 170, 255), (190, 118, 232)), sepal((245, 178, 196), (222, 128, 150)), sepal((196, 188, 255), (170, 120, 240))]


def petals(img, t):
    """Sepals torn from the two bushes by the wind of each landing; they fly up past us and sink again."""
    q = t - t % 2
    for k, l in enumerate(LAND):
        dt = q - l
        if not 2 <= dt < 34:
            continue
        rng = np.random.default_rng(41 + k)
        for i in range((8, 11, 14)[k]):
            side = 1 if i % 2 else -1                       # -1: left bush, flies right
            x0 = rng.uniform(40, 270) if side < 0 else rng.uniform(960, 1130)
            y0 = rng.uniform(1600, 1800) if side < 0 else rng.uniform(1740, 1880)
            vx, vy = -side * rng.uniform(-2, 17), -rng.uniform(20, 52)
            grow, spin, ang, wob = rng.uniform(.10, .19), rng.uniform(-14, 14), rng.uniform(0, 360), rng.uniform(.25, .5)
            drag = 9 * (1 - math.exp(-dt / 9))
            x, y = x0 + vx * drag + 7 * math.sin(dt * .33 + i), y0 + vy * drag + .22 * dt * dt
            sq = .3 + .7 * abs(math.cos(dt * wob + i))
            s_ = SEPALS[i % 3]
            s_ = cv2.warpAffine(s_, np.float32([[1, 0, 0], [0, sq, 80 * (1 - sq)]]), (160, 160), flags=cv2.INTER_AREA)
            s_[..., 3] *= clamp((34 - dt) / 5) * clamp(dt / 3)
            with np.errstate(divide="ignore", invalid="ignore"):
                paste(img, s_, x, y, grow * (1 + dt / 45), ang + spin * dt)


def rock(img, t):
    """The two boats overhead rock once when the last panel lands."""
    dt = (t - t % 2) - LAND[2]
    if dt < 0:
        return
    for cx, cy, sg in ((188, 250, 1), (1012, 190, -1)):
        th = sg * 3.4 * math.exp(-dt / 12) * math.sin((dt + 1) * .42)
        if abs(th) < .1:
            continue
        x0, x1, y0, y1 = max(0, cx - 185), min(w.W, cx + 185), max(0, cy - 160), cy + 100
        X, Y = D["xx"][y0:y1, x0:x1], D["yy"][y0:y1, x0:x1]
        f = np.clip(1.35 - np.hypot((X - cx) / 180, (Y - cy + 30) / 125) * 1.0, 0, 1)
        a = math.radians(th) * ss_(np.clip(f * 1.6, 0, 1))
        dx, dy = X - cx, Y - cy
        img[y0:y1, x0:x1] = warp(img, cx + dx * np.cos(a) + dy * np.sin(a), cy - dx * np.sin(a) + dy * np.cos(a), cv2.INTER_CUBIC,
                                      borderMode=cv2.BORDER_REFLECT_101)


# ---------------------------------------------------------------- the four poses and the drawings between them

def join(sky_img, low, row):
    a = np.clip(D["yy"][..., None] - row + .5, 0, 1)
    return sky_img * (1 - a) + low.astype(np.float32) * a


def hold(k, t):
    s = sky(t) if k < 3 else None
    img = [lambda: s, lambda: join(s, D["s1"], 875), lambda: join(s, D["s2"], 150), lambda: D["s3"].astype(np.float32).copy()][k]()
    glitter(img, k, t)
    return img


def train_sprite(img, a):
    """The railcar tipping up with the wall: cab and roof of the last painting on their true positions."""
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
    p = 1 - c
    src = np.dstack([D["s3"].astype(np.float32) * D["train"][..., None], D["train"]])
    yb = 1576.0
    hc = 274 + (236 - 274) * p
    wn = (190 + (232 - 190) * p) / 2
    z = w.C1 + 13.2 * c
    yf = w.CY - w.F * (-w.CAM_H + 13.2 * s) / z - 69 * c
    wf = 104 * w.C1 / z * (1 - .18 * c)
    cx = 578.5
    quads = [([(463, 1341), (694, 1341), (682, 574), (474, 574)], [(cx - wn, yb - hc + 1), (cx + wn, yb - hc + 1), (cx + wf, yf), (cx - wf, yf)], (574, 1341)),
             ([(463, 1576), (694, 1576), (694, 1340), (463, 1340)], [(cx - wn, yb), (cx + wn, yb), (cx + wn, yb - hc), (cx - wn, yb - hc)], (1340, 1576))]
    for q0, q1, (r0, r1) in quads:
        part = np.zeros_like(src)
        part[r0:r1] = src[r0:r1]
        sq = max(1.0, (r1 - r0) / max(8.0, abs(q1[0][1] - q1[2][1])))
        if sq > 1.3:
            part = cv2.GaussianBlur(part, (1, 0 + (int(sq * 2) | 1)), .01, sigmaY=sq * .42)
        o = cv2.warpPerspective(part, cv2.getPerspectiveTransform(np.float32(q0), np.float32(q1)), (w.W, w.H), flags=cv2.INTER_LINEAR)
        img[:] = img * (1 - o[..., 3:]) + o[..., :3]


def between(k, a, t):
    """Drawing of fold k (0,1,2) at angle a."""
    p = ss_(a / 90)
    mix = lambda x, y, m: np.clip(x + (y.astype(np.float32) - x) * (m * p), 0, 255).astype(np.uint8)
    state = [(0, 0, a), (0, a, 90), (a, 90, 90)][k]
    if k == 0:
        tex = {2: Tex(D["P3a"], 40, 36)}
    elif k == 1:
        tex = {1: Tex(D["P2b"], 50, 30), 2: Tex(mix(D["P3a"].astype(np.float32), D["P3b"], D["v3b"]), 40, 36)}
    else:
        tex = {0: D["P1c"], 1: Tex(mix(D["P2b"].astype(np.float32), D["P2c"], D["v2c"]), 50, 30), 2: Tex(D["P3b"], 40, 36)}
    mid = math.sin(math.radians(2 * a))                     # the turning sheet catches the sun half way
    lit = (1 + .06 * mid, 1 + .13 * mid, 1 + .18 * mid)
    light = {k_: lit for k_ in tex}
    base = sky(t)
    img, _ = paint.draw_state(state, base, tex, light)
    rows = w.crease_rows(state)
    glow = .95
    if k == 0:
        rim(img, rows[3])
    else:
        rim(img, rows[3])
        light_line(img, rows[2] if k == 1 else (rows[1] if rows[1] else -999), power=glow)
        if k == 2 and rows[2] is not None and rows[2] > -100:
            light_line(img, rows[2], power=glow)
    if k == 2:
        train_sprite(img, a)
    prev = [base, D["s1"], D["s2"]][k].astype(np.float32)
    nxt = [D["s1"], D["s2"], D["s3"]][k].astype(np.float32)
    front = prev + (nxt - prev) * p
    m = D[("m1", "m2", "m3")[k]][..., None]
    if k == 2:                                              # the train's foot stays in front of the last crease
        pass
    img = img * (1 - m) + front * m
    light_line(img, ROWS[k], power=1.0, mask=line_mask(k))
    return img


def line_mask(k):
    m = D[("m1", "m2", "m3")[k]][int(ROWS[k]) - 4]
    return 1 - np.clip(m, 0, 1)


def picture(t):
    for k, (f, angles) in enumerate(FOLDS):
        i = (t - f) // 2
        if 0 <= i < len(angles) and t >= f:
            img = between(k, angles[i], t)
            break
    else:
        k = sum(t >= l for l in LAND)
        img = hold(k, t)
        if k < 3:
            a, b = LINES[k]
            if t >= a:
                q = clamp((t - a + 1) / (b - a))
                light_line(img, ROWS[k], t=q, power=1.0, tip=1.0, mask=line_mask(k), core=2.0)
        if k:
            dt = t - LAND[k - 1]                            # one soft bloom as the panel lands
            g = .9 * math.exp(-dt / 5)
            if g > .03:
                light_line(img, ROWS[k - 1], power=g, mask=line_mask(k - 1), core=1.2)
                top = [None, None, w.crease_rows(ST[2])[2], w.crease_rows(ST[3])[1]][k]
                if top:
                    light_line(img, top, power=g * .8, core=1.2)
    rock(img, t)
    lamp(img, t)
    petals(img, t)
    return leaves(img, t)


def shoot(img, t):
    """Slow exact push in on the vanishing point, from the whole painting."""
    s = w.W and (1080 / w.W) * (1 + 0.052 * (t - T0) / (T1 - T0))
    M = np.float64([[s, 0, 540 - 576 * s], [0, s, 1050 * (1920 / 2048) - 1050 * s]])
    return cv2.warpAffine(np.clip(img, 0, 255).astype(np.uint8), M, (1080, 1920), flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE)


def job(a):
    t, out = a
    if D is None:
        cv2.setNumThreads(2)
        setup()
    cv2.imwrite(f"{out}/{t - T0:04d}.png", shoot(picture(t), t), [cv2.IMWRITE_PNG_COMPRESSION, 1])
    return t


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("out"); ap.add_argument("--frames"); ap.add_argument("-j", type=int, default=3)
    o = ap.parse_args()
    fr = [int(x) for x in o.frames.split(",")] if o.frames else list(range(T0, T1))
    Path(o.out).mkdir(parents=True, exist_ok=True)
    with Pool(min(o.j, len(fr))) as p:
        for t in p.imap_unordered(job, [(t, o.out) for t in fr]):
            print(t, end=" ", flush=True)
