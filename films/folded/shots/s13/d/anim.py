"""s13d: the room folds in. 96 frames: drawings change on twos, camera and dust move on ones.
Every surface is a painting (work/k1b, k2, k3, k5, k7, k8); this file only folds them.

uv run --with numpy --with opencv-python-headless python anim.py OUTDIR [--small] [--frames a:b:s] [--part i/n]"""
import sys
from rig import *
sys.path.insert(0, os.path.join(ROOT, "art/lib/dust_light"))
import dust_light as dl
from crease import crease

VP2, FOC2 = (589.0, 900.0), 900.0
YP = 635.0                                       # the shelves pleat here before they tuck under

# ---------------------------------------------------------------- the exposure sheet (one entry per drawing)
# left wall, right wall, ceiling, counter: degrees swung
WALLS = [(0, (0, 0, 0, 0)), (8, (5, 3, 9, 6)), (10, (17, 12, 30, 24)), (12, (36, 28, 56, 46)), (14, (52, 44, 73, 60)), (16, (59, 51, 79, 65)),
         (18, (61, 53, 81, 67)), (20, (72, 65, 87, 80)), (22, (85, 81, 90, 90)), (24, (90, 90, 90, 90))]
# counter, left wing, right wing, ceiling, shelves: degrees tucked away underneath
STRIP = [(24, (0, 0, 0, 0, 0)), (32, (28, 0, 0, 0, 0)), (34, (112, 12, 9, 0, 0)), (36, (180, 34, 29, 0, 0)), (38, (180, 44, 38, 0, 0)),
         (42, (180, 46, 40, 0, 0)), (46, (180, 82, 74, 0, 0)), (48, (180, 180, 180, 34, 0)), (50, (180, 180, 180, 118, 0)),
         (52, (180, 180, 180, 180, 58)), (54, (180, 180, 180, 180, 180))]
FLAP = [(54, 0), (66, 16), (68, 58), (70, 97), (72, 109), (74, 111), (76, 112), (80, 146), (82, 180)]      # navy cloth over her face
TIE = [(82, 0), (86, 1), (88, 2), (90, 3)]                                                                 # neckerchief drawings
ZOOM = [(0, 1.0), (8, 1.0), (24, 1.50), (32, 1.54), (38, 1.70), (46, 1.74), (56, 2.95), (66, 3.05), (82, 3.05), (95, 3.12)]
CENT = [(0, (576, 1024)), (8, (576, 1024)), (24, (603, 997)), (32, (603, 997)), (38, (589, 880)), (46, (589, 880)), (56, (589, 1078)),
        (66, (589, 1074)), (82, (589, 985)), (95, (589, 981))]

TEAR = (464, 494, 391, 495)                      # x0 x1 y0 y1 in her panel's texture
PUP = [(346, 361, 8), (479, 360, 8)]             # pupils there
PACK = [(138, 588), (1006, 588), (1012, 592), (1030, 604), (1030, 1484), (150, 1484), (146, 1462), (138, 1452)]     # navy square in k7


def ease(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def track(f, keys, smooth=True):
    """Value at frame f through [(frame, value), ...]."""
    ks, vs = [k for k, _ in keys], [np.float64(v) for _, v in keys]
    if f <= ks[0]:
        return vs[0]
    for i in range(len(ks) - 1):
        if f <= ks[i + 1]:
            t = (f - ks[i]) / (ks[i + 1] - ks[i])
            return vs[i] + (vs[i + 1] - vs[i]) * (ease(t) if smooth else t)
    return vs[-1]


def step(f, table):
    """Held drawings: the value whose start frame is the last one <= f."""
    v = table[0][1]
    for k, x in table:
        if f >= k:
            v = x
    return v


def tone(a, ref):
    """Give paper a the mean and contrast of paper ref."""
    a, ref = a.astype(np.float32), ref.astype(np.float32)
    k = np.clip(ref.std((0, 1)) / a.std((0, 1)), .6, 1.8)
    return np.clip((a - a.mean((0, 1))) * k + ref.mean((0, 1)), 0, 255).astype(np.uint8)


def sized(im, like):
    return cv2.resize(im, (like.shape[1], like.shape[0]), interpolation=cv2.INTER_CUBIC)


def feather(shape, box, s):
    m = np.zeros(shape[:2], np.float32)
    x0, y0, x1, y1 = (int(v) for v in box)
    m[max(y0, 0):y1, max(x0, 0):x1] = 1
    return cv2.GaussianBlur(m, (0, 0), s)[..., None]


def lay(a, b, m):
    return np.clip(a * (1 - m) + b * m, 0, 255).astype(np.uint8)


def mix(a, b, t):
    return a if t <= 0 else b if t >= 1 else cv2.addWeighted(a, 1 - t, b, t, 0)


def pupils(im, k):
    """Shrink the pupils in place: k = 0 as painted, 1 = pinned to points."""
    if k <= 0:
        return im
    out = im.copy()
    for x, y, r in PUP:
        R = int(r * 2)
        yy, xx = np.mgrid[-R:R + 1, -R:R + 1].astype(np.float32)
        d = np.hypot(xx, yy) + 1e-3
        g = np.minimum(1 + 1.2 * k * (1 - np.clip(d / R, 0, 1)) ** 1.5, R / d)              # sample further out near the centre
        p = cv2.remap(im, xx * g + x, yy * g + y, cv2.INTER_CUBIC)
        s = out[y - R:y + R + 1, x - R:x + R + 1]
        s[:] = np.where((d <= R)[..., None], p, s)
    return out


def teal(im, eyes, r):
    """Her irises are teal blue-green, never lime: pull greener pixels round the given points to the sheet's hue (172 degrees)."""
    hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)
    for x, y in eyes:
        q = hsv[y - r:y + r + 1, x - r:x + r + 1]
        m = (q[..., 0] > 38) & (q[..., 0] < 100) & (q[..., 1] > 40)
        q[..., 0][m] = 87
    return cv2.cvtColor(hsv, cv2.COLOR_HSV2BGR)


class Shot:
    def __init__(s, size=(1080, 1920), ss=2):
        s.size = size
        s.k1 = teal(load("k1b.png"), [(567, 963), (600, 961)], 13)
        s.T, s.B = lift_room(s.k1)
        s.k3 = k3 = sheets()["k3"]
        # painted backs of the walls
        s.B["left"], s.B["right"] = sized(k3.rect(SX0, YT, XL, YB, 1), s.T["left"]), sized(k3.rect(XR, YT, SX1, YB, 1), s.T["right"])
        q = k3.rect(SX0, YT + DT, SX1, YT, 1.5)
        b = tone(s.B["top"], q)
        h, w = b.shape[:2]
        x0, x1 = int((SX0 - XL) / (XR - XL) * w), int((SX1 - XL) / (XR - XL) * w)
        full = b.copy()
        full[:, x0:x1] = cv2.resize(q, (x1 - x0, h), interpolation=cv2.INTER_CUBIC)
        s.B["top"] = lay(b, full, feather(b.shape, (x0 + 14, -99, x1 - 14, h + 99), 9))
        # three paintings of the shelves with her: standing room, half shut (window light on her), shut
        s.back1 = s.T["back"]
        h, w = s.back1.shape[:2]
        M, _ = register(load("k2.png"), load("b_k2.png"))
        t = M @ np.float64([(XL - 577) * 1.06 + 576, (YT - 1016) * 1.06 + 1024, 1])
        k2 = cv2.warpAffine(load("k2.png"), np.c_[M[:, :2] * (1.06 / 2), t], (w, h), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP)
        s.back2 = lay(s.back1, k2, feather((h, w), ((398 - XL) * 2, (610 - YT) * 2, (732 - XL) * 2, h + 99), 9))
        c = cv2.resize(k3.rect(SX0, YT + DT, SX1, YB, 1), (int((SX1 - SX0) * 2), int((YB - YT - DT) * 2)), interpolation=cv2.INTER_CUBIC)
        full, y0, x0 = s.back1.copy(), h - c.shape[0], int((SX0 - XL) * 2)
        full[y0:, x0:x0 + c.shape[1]] = c
        s.back3 = lay(s.back1, full, feather((h, w), (x0 + 10, y0 + 12, x0 + c.shape[1] - 10, h + 99), 7))
        s.low3 = sized(k3.rect(XL, YB, XR, YB + DB, 1), s.T["low"])
        s.sc = wood_scene(size=size, ss=ss, thickness=4)
        # her tear, cut out so that it can run
        s.her0 = her = sheets()["her"]
        x0, x1, y0, y1 = TEAR
        roi = her[y0 - 20:y1 + 20, x0 - 20:x1 + 20]
        d = np.abs(roi.astype(np.float32) - cv2.medianBlur(roi, 31)).max(2)[20:-20, 20:-20]
        d = cv2.GaussianBlur((d > 12).astype(np.float32), (0, 0), 2)
        s.tear = np.zeros(her.shape[:2], np.uint8)
        s.tear[y0:y1, x0:x1] = (d > .15) * np.uint8(255)
        yy, xx = np.mgrid[0:her.shape[0], 0:her.shape[1]]                                    # only the drop and its track, no hair, no lashes
        s.tear[(np.abs(xx - 479) > np.where(yy > 474, 9, 6)) | (yy < 398)] = 0
        s.dry = cv2.inpaint(her, s.tear, 7, cv2.INPAINT_TELEA)
        s.neckerchief()

    def neckerchief(s):
        """k7 with only the red cloth (with its ink) of k8 on it."""
        s.k7, k8 = load("k7.png"), load("k8.png")
        M, s.cc = register(k8, s.k7)
        k8 = cv2.warpAffine(k8, M, (W, H), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP)
        hsv = cv2.cvtColor(k8, cv2.COLOR_BGR2HSV)
        red = (((hsv[..., 0] < 11) | (hsv[..., 0] > 172)) & (hsv[..., 1] > 150) & (hsv[..., 2] > 70)).astype(np.uint8)
        zone = np.zeros((H, W), np.uint8)
        zone[588:1486, 505:640] = 1
        zone[960:1092, 137:1010] = 1
        cv2.circle(zone, (568, 1022), 84, 1, -1)
        cv2.fillPoly(zone, [np.int32([(500, 1050), (650, 1050), (715, 1410), (600, 1420), (420, 1410), (320, 1350)])], 1)
        red = cv2.morphologyEx(red * zone, cv2.MORPH_CLOSE, np.ones((13, 13), np.uint8))
        n, lab, st, _ = cv2.connectedComponentsWithStats(red)
        big = np.isin(lab, [i for i in range(1, n) if st[i, 4] > 4000]).astype(np.uint8)
        s.k8r = lay(s.k7, k8, cv2.GaussianBlur(cv2.dilate(big, np.ones((9, 9), np.uint8)).astype(np.float32), (0, 0), 1.4)[..., None])

    # ------------------------------------------------------------ drawings
    def her(s, g):
        """Her panel at drawing g: the tear runs, the pupils close."""
        t = float(track(g, [(54, 0), (58, .15), (64, .75), (74, 1)], False))
        y0, y1 = TEAR[2:]
        dy = int(round((1 - t) * (y1 - y0) * .55))
        m = np.roll(cv2.GaussianBlur(s.tear, (0, 0), 1.6).astype(np.float32) / 255, -dy, 0)
        m[:y0 - 4] = 0
        h = lay(s.dry, np.roll(s.her0, -dy, 0), (m * min(1.0, .25 + 2 * t))[..., None])
        return pupils(h, float(track(g, [(64, 0), (76, 1)])))

    def strip(s, a):
        low, l, r, t1, t2 = a
        k3, fs = s.k3, []

        def add(im, x0, y0, x1, y1, hg=(0, 0, 0), ax=(1, 0, 0), d=0.0):
            if abs(d) >= 170:
                return
            q = [rot(p, hg, ax, d) for p in ((x0, y0, 0), (x1, y0, 0), (x0, y1, 0))]
            fs.append(panel(im, np.full_like(im, F.CREAM_BGR), q, d != 0, lit=1.0 if d else 0.0))

        done = t1 >= 170
        add(s.s_her if done else k3.rect(SX0, SY0, SX1, YB, 0), SX0, SY0, SX1, YB)
        add(k3.rect(SX0, YP, SX1, SY0, 0), SX0, YP, SX1, SY0, (0, SY0, 0), (1, 0, 0), t2)
        if not done:
            add(k3.rect(SX0, YT, SX1, YP, 0), SX0, YT, SX1, YP, (0, YP, 0), (1, 0, 0), t1)
        add(k3.rect(XL, YT, SX0, YB, 1), XL, YT, SX0, YB, (SX0, 0, 0), (0, 1, 0), -l)
        add(k3.rect(SX1, YT, XR, YB, 1), SX1, YT, XR, YB, (SX1, 0, 0), (0, 1, 0), r)
        add(k3.rect(XL, YB, XR, YB + DB, 1), XL, YB, XR, YB + DB, (0, YB, 0), (1, 0, 0), -low)
        return fs

    def closing(s, deg, half=False):
        """Her panel, its lower half rising over the upper one; the back of it is her navy coat."""
        up, lo = s.s_her[:864], s.s_her[864:]
        fs = [panel(up, up, ((SX0, SY0, 0), (SX1, SY0, 0), (SX0, SYM, 0)), False, lit=0.0 if half or deg == 0 else .45)]
        if half:
            return fs
        q = [rot(p, (0, SYM, .8), (1, 0, 0), deg) for p in ((SX0, SYM, .8), (SX1, SYM, .8), (SX0, YB, .8))]
        fs.append(panel(lo, sheets()["cloth"][::-1], q, deg > 0, lit=.35 if deg > 90 else .8 if deg else 0.0, th=4.5))
        return fs

    def plate(s, g):
        """The standing room; the creases run along its corners before anything moves."""
        im, t = s.k1, float(track(g, [(-2, 0), (6, 1)], False))
        cor = [(XL, YT), (XR, YT), (XR, YB), (XL, YB)]
        far = [proj((x, y, .999 * d)) for (x, y), d in zip(cor, (DL, DR, DR, DL))]
        for a, b in zip(far, cor):
            im = crease(im, a, b, min(1, t * 1.6), width=2.4, strength=.95)
        for i in range(4):
            im = crease(im, cor[i], cor[(i + 1) % 4], float(np.clip(t * 2.2 - 1.2, 0, 1)), width=2.4, strength=.95)
        return cv2.resize(im, s.size, interpolation=cv2.INTER_AREA)

    def packet(s, im, cam, tie):
        """The painted navy square laid in at its exact place; the red neckerchief closes over it in three drawings."""
        img = s.k7
        if tie == 3:
            img = s.k8r
        elif tie:
            m = np.zeros((H, W), np.float32)
            if tie == 1:                                               # both ends of the first band reach for the middle
                cv2.fillPoly(m, [np.int32([(500, 560), (640, 560), (640, 850), (570, 905), (500, 850)])], 1)
                cv2.fillPoly(m, [np.int32([(500, 1520), (640, 1520), (640, 1190), (570, 1140), (500, 1190)])], 1)
            else:                                                      # second band and knot, the ends not yet down
                m[560:1520, 500:640] = 1
                m[960:1090, 100:1060] = 1
                cv2.circle(m, (568, 1022), 78, 1, -1)
            img = lay(s.k7, s.k8r, cv2.GaussianBlur(m, (0, 0), 1.0)[..., None])
        u = s.size[0] / W * cam.zoom
        k = u / 4
        ox, oy = ((c - cc) * u + n / 2 - k * p / 2 for c, cc, n, p in zip((589, 978), cam.c, s.size, (W, H)))
        M, big = np.float32([[2 * k, 0, 2 * ox], [0, 2 * k, 2 * oy]]), (2 * s.size[0], 2 * s.size[1])
        a = np.zeros((H, W), np.uint8)
        cv2.fillPoly(a, [np.int32(PACK)], 255)
        c = cv2.resize(cv2.warpAffine(img, M, big, flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE), s.size, interpolation=cv2.INTER_AREA)
        a = cv2.resize(cv2.warpAffine(a, M, big, flags=cv2.INTER_LINEAR), s.size, interpolation=cv2.INTER_AREA)
        s.free = 1 - cv2.dilate(a, np.ones((5, 5), np.uint8)).astype(np.float32) / 255
        return lay(im, c, a.astype(np.float32)[..., None] / 255)

    # ------------------------------------------------------------ camera, air, frame
    def camera(s, f):
        vp = track(f, [(24, VP), (30, VP2), (56, VP2), (64, (589, 1086))])          # changed only while everything lies flat
        return Cam(float(track(f, ZOOM)), tuple(track(f, CENT)), tuple(vp), float(track(f, [(24, FOC), (30, FOC2)])))

    def air(s, im, f):
        if f < 24:
            out = dl.comp(im, f + 40, "dust_pull:0.8", opts={"dust_pull": dict(at=(.51, .5))})
        else:
            out = dl.comp(im, f, "dust_fine:0.8")
        for start, y, w in ((24, .95, .85), (82, .685, .62)):
            if start <= f < start + 30:
                out = dl.comp(out, f - start + 4, "dust_puff:0.9", mask=s.free if start == 82 else None, opts={"dust_puff": dict(at=(.5, y), width=w)})
        return out

    def frame(s, f):
        g, sc, cam = f - f % 2, s.sc, s.camera(f)
        s.s_her = s.her(g)
        if f < 8:
            im = s.plate(g)
        elif f < 24:
            T = dict(s.T)
            T["back"] = mix(mix(s.back1, s.back2, float(track(g, [(8, 0), (14, 1)]))), s.back3, float(track(g, [(18, 0), (24, 1)])))
            T["low"] = mix(s.T["low"], s.low3, float(track(g, [(8, 0), (22, 1)])))
            sc.gap = float(track(g, [(8, 40), (24, 22)]))
            fs = room(T, s.B, dict(zip(("left", "right", "top", "low"), step(f, WALLS))), lit=float(track(g, [(8, .15), (14, .9)])))
            fs[0].lit = float(track(g, [(8, .1), (14, .3), (22, .3), (24, 0)]))         # the shelves are painted with this light already
            fs[1].lit = float(track(g, [(8, .1), (14, .45), (22, .45), (24, 0)]))
            im = sc.render(fs, cam)
        elif f < 54:
            fs = s.strip(step(f, STRIP))
            sc.gap = max(22.0, 10 - min(p[2] for q in fs for p in q.world(np.float64([(0, 0), (q.poly[1][0], 0), (0, q.poly[3][1])]))))
            im = sc.render(fs, cam)
        elif f < 82:
            sc.gap = 22.0
            im = sc.render(s.closing(step(f, FLAP)), cam)
        else:
            sc.gap = 22.0
            im = s.packet(sc.render(s.closing(0, half=True), cam), cam, step(f, TIE))
        return s.air(im, f)


if __name__ == "__main__":
    a = sys.argv
    out = a[1]
    os.makedirs(out, exist_ok=True)
    fr = range(96)
    if "--frames" in a:
        fr = range(*[int(v) for v in a[a.index("--frames") + 1].split(":")])
    if "--part" in a:
        i, n = map(int, a[a.index("--part") + 1].split("/"))
        fr = list(fr)[i::n]
    cv2.setNumThreads(2)
    s = Shot((540, 960), 1) if "--small" in a else Shot()
    for f in fr:
        p = f"{out}/{f:03d}.png"
        if not os.path.exists(p):
            cv2.imwrite(p + ".tmp.png", s.frame(f))
            os.replace(p + ".tmp.png", p)
