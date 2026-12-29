"""s09b layers, all in cut-out pixels (1152x2048), made from drawings that already exist:
body.png  the woman without arms      arm_l.png arm_r.png  straight arms out of key_v-2.png, pivoted in the sleeve
sleeves.png  lies over the arms        face_down.png face_shut.png  the cut-out with other eyelids"""
import cv2
import numpy as np

cv2.setNumThreads(2)
W = "shots/s09/b/work/"
rd = lambda n: cv2.imread(W + n, cv2.IMREAD_UNCHANGED)
INK = np.float32([30, 20, 24])


def skin(bgr):
    b, g, r = (bgr[..., i].astype(np.int32) for i in range(3))
    return (r > 196) & (g > 128) & (b > 70) & (r - g > 38) & (g - b > 18) & (r - b < 175)


def biggest(m, seeds):
    n, lab = cv2.connectedComponents(m.astype(np.uint8), connectivity=4)
    keep = np.zeros_like(m)
    for x, y in seeds:
        if lab[y, x]:
            keep |= lab == lab[y, x]
    return keep


def close(m, k):
    e = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))
    return cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_CLOSE, e) > 0


def poly(pts, soft=0.0, shape=(2048, 1152)):
    m = np.zeros(shape, np.uint8)
    cv2.fillPoly(m, [np.round(np.float64(pts) * 16).astype(np.int32)], 255, cv2.LINE_AA, 4)
    return cv2.GaussianBlur(m, (0, 0), soft) if soft else m


def stroke(img, pts, w0, w1, color=INK, alpha=1.0, ss=4):
    """A pen stroke through pts (smooth), width w0 -> w1, painted into BGR(A) in place."""
    p = np.float64(pts)
    t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    q = np.linspace(0, t[-1], max(8, int(t[-1] * 2)))
    if len(p) > 2:                                              # Catmull-Rom through the points
        P = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
        i = np.clip(np.searchsorted(t, q, side="right") - 1, 0, len(p) - 2)
        u = ((q - t[i]) / (t[i + 1] - t[i]))[:, None]
        a, b, c, d = P[i], P[i + 1], P[i + 2], P[i + 3]
        s = 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u ** 2 + (3 * b - a - 3 * c + d) * u ** 3)
    else:
        s = np.c_[np.interp(q, t, p[:, 0]), np.interp(q, t, p[:, 1])]
    x0, y0 = np.floor(s.min(0) - 8).astype(int)
    x1, y1 = np.ceil(s.max(0) + 8).astype(int)
    m = np.zeros(((y1 - y0) * ss, (x1 - x0) * ss), np.uint8)
    for k, (x, y) in enumerate(s):
        r = (w0 + (w1 - w0) * k / (len(s) - 1)) / 2
        cv2.circle(m, (int((x - x0) * ss * 16), int((y - y0) * ss * 16)), max(1, int(r * ss * 16)), 255, -1, cv2.LINE_AA, 4)
    m = cv2.resize(m, (x1 - x0, y1 - y0), interpolation=cv2.INTER_AREA).astype(np.float32)[..., None] / 255 * alpha
    r = img[y0:y1, x0:x1, :3]
    r[:] = np.clip(r * (1 - m) + np.float32(color) * m + 0.5, 0, 255).astype(np.uint8)
    if img.shape[2] == 4:
        a = img[y0:y1, x0:x1, 3]
        a[:] = np.maximum(a, (m[..., 0] * 255).astype(np.uint8))


def over(dst, src, mask):
    """src BGRA over dst BGRA with an extra 0-1 mask (straight alpha)."""
    a = src[..., 3:].astype(np.float32) / 255 * mask[..., None]
    b = dst[..., 3:].astype(np.float32) / 255
    o = a + b * (1 - a)
    c = (src[..., :3] * a + dst[..., :3] * b * (1 - a)) / np.maximum(o, 1e-4)
    return np.clip(np.dstack([c, o * 255]) + 0.5, 0, 255).astype(np.uint8)


def arms():
    k = rd("key_v-2.png")[..., :3]
    o = lambda x, y: (366 + x / 3, 830 + y / 3)
    zone = {"l": [(100, 215), (215, 235), (216, 430), (205, 560), (175, 700), (156, 830), (158, 915), (190, 1000), (186, 1160),
                  (168, 1175), (178, 1262), (150, 1250), (126, 1226), (92, 1178), (66, 1122), (59, 1066), (60, 1015), (69, 950),
                  (76, 880), (79, 800), (79, 700), (81, 600), (87, 520), (98, 430), (105, 330)],
            "r": [(632, 240), (755, 212), (752, 420), (775, 520), (780, 850), (790, 930), (806, 1030), (800, 1130), (770, 1185),
                  (722, 1258), (692, 1262), (700, 1170), (680, 1150), (672, 1000), (700, 905), (702, 820), (680, 690), (650, 540),
                  (632, 420)]}
    seed = {"l": (150, 600), "r": (710, 600)}
    out = {}
    for s in "lr":
        z = poly([o(*p) for p in zone[s]]) > 128
        b, g, r = (k[..., i].astype(int) for i in range(3))
        light = (r > 165) & (r - b > 40) & (r - g < 125) & z                  # skin, its rim light and its shade
        x, y = (int(v) for v in o(*seed[s]))
        m = biggest(light, [(x, y)])
        hand = z & (np.arange(k.shape[0])[:, None] > o(0, 890)[1]) & light
        m = close(m | biggest(close(hand | m, 3), [(x, y)]), 5)
        # fill holes, then take the pen outline with it
        h, w = m.shape
        f = np.zeros((h + 2, w + 2), np.uint8)
        inv = m.astype(np.uint8).copy()
        cv2.floodFill(inv, f, (0, 0), 1)
        m = m | (inv == 0)
        m = cv2.dilate(m.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))) * (z.astype(np.uint8))
        a = cv2.GaussianBlur(m * 255, (0, 0), 0.7)
        out[s] = np.dstack([k, a])
        cv2.imwrite(W + f"arm_{s}_raw.png", out[s])
    return out


def eyes():
    cut = rd("cut_v.png")
    e = lambda x, y: (448 + x / 5, 110 + y / 5)                   # points read off a 5x crop
    S = lambda *c: np.float32(c[::-1])
    skin_t, lid, lidsh = S(246, 160, 104), S(240, 152, 98), S(196, 118, 80)
    base = cut.copy()
    # paint both eyes out with skin
    for pts in ([(262, 395), (290, 330), (350, 306), (430, 305), (505, 345), (540, 405), (505, 440), (420, 470), (330, 475),
                 (285, 430)],
                [(1025, 398), (1000, 335), (940, 306), (860, 305), (785, 345), (745, 405), (785, 440), (870, 474), (960, 474),
                 (1000, 430)]):
        m = poly([e(*p) for p in pts], 1.0).astype(np.float32)[..., None] / 255
        base[..., :3] = np.clip(base[..., :3] * (1 - m) + skin_t * m + .5, 0, 255).astype(np.uint8)
    # hair strands that ran over the left and right corner stay as they were
    keep = poly([e(*p) for p in [(235, 200), (300, 200), (262, 395), (270, 470), (235, 470)]]) + \
        poly([e(*p) for p in [(1060, 200), (985, 200), (1024, 395), (1015, 470), (1060, 470)]])
    k = keep.astype(np.float32)[..., None] / 255
    base[..., :3] = np.clip(base[..., :3] * (1 - k) + cut[..., :3] * k + .5, 0, 255).astype(np.uint8)
    out = {}
    for name in ("down", "shut"):
        im = base.copy()
        for side in (0, 1):
            X = (lambda x: x) if side == 0 else (lambda x: 1290 - x)
            P = lambda pts: [e(X(x), y) for x, y in pts]
            if name == "down":
                # a sliver of white and the lower half of the iris under a heavy lid
                low = [(318, 432), (360, 448), (415, 454), (470, 446), (512, 424)]
                up = [(288, 420), (340, 414), (410, 412), (470, 412), (524, 418)]
                a = poly(P(up + low[::-1]))
                iris = poly([e(X(424) + 50 * np.cos(t), 420 + 40 * np.sin(t)) for t in np.linspace(0, 2 * np.pi, 40)])
                w = a.astype(np.float32)[..., None] / 255
                im[..., :3] = np.clip(im[..., :3] * (1 - w) + S(214, 196, 190) * w + .5, 0, 255).astype(np.uint8)
                w = (np.minimum(a, iris)).astype(np.float32)[..., None] / 255
                im[..., :3] = np.clip(im[..., :3] * (1 - w) + S(84, 46, 34) * w + .5, 0, 255).astype(np.uint8)
                stroke(im, P(low), .5, .7, INK, .7)
                lash = up
                crease = [(300, 372), (350, 344), (420, 334), (485, 350), (522, 382)]
            else:
                lash = [(286, 408), (330, 432), (405, 446), (475, 438), (524, 412)]
                crease = [(306, 376), (352, 354), (418, 346), (480, 358), (516, 384)]
            stroke(im, P(crease), .5, .7, S(120, 62, 46), .75)
            stroke(im, P(lash[:3]), 2.4, 3.0)
            stroke(im, P(lash[2:]), 3.0, 1.2)
            # lashes: longer at the outer corner, following the fall of the lid
            L = np.float64(lash)
            for u, ln, dx in [(0.0, 34, -26), (0.10, 34, -20), (0.20, 32, -14), (0.32, 28, -8), (0.45, 25, -3), (0.60, 20, 2),
                              (0.75, 15, 4)]:
                q = u * (len(L) - 1)
                i = min(int(q), len(L) - 2)
                x, y = L[i] + (L[i + 1] - L[i]) * (q - i)
                stroke(im, P([(x, y), (x + dx * .4, y + ln * .6), (x + dx, y + ln)]), 1.3, .4)
        out[name] = im
    # the smallest polite smile for the bow, lips closed
    im = out["shut"]
    m = poly([e(*p) for p in [(585, 738), (640, 722), (712, 738), (690, 750), (640, 752), (600, 748)]], .5).astype(np.float32)[..., None] / 255
    im[..., :3] = np.clip(im[..., :3] * (1 - m) + S(214, 104, 82) * m + .5, 0, 255).astype(np.uint8)
    stroke(im, [e(*p) for p in [(548, 730), (585, 741), (648, 747), (712, 741), (752, 730)]], .9, .9, S(96, 34, 34))
    im = out["down"]
    m = poly([e(*p) for p in [(585, 738), (640, 722), (712, 738), (690, 750), (640, 752), (600, 748)]], .5).astype(np.float32)[..., None] / 255
    im[..., :3] = np.clip(im[..., :3] * (1 - m) + S(214, 104, 82) * m + .5, 0, 255).astype(np.uint8)
    stroke(im, [e(*p) for p in [(556, 744), (600, 742), (648, 745), (700, 742), (744, 744)]], .9, .9, S(96, 34, 34))
    for n, im in out.items():
        cv2.imwrite(W + f"face_{n}.png", im)
    return out


RIM = {"l": [(6, 50), (50, 58), (90, 64), (190, 86), (243, 105)], "r": [(716, 108), (770, 88), (865, 66), (908, 60)]}   # 2.4x crop


def body():
    """The cut-out without its arms, and the two sleeves that lie over the new ones."""
    cut, back = rd("cut_v.png"), rd("back_fit.png")
    c = lambda pts: [(380 + x / 2.4, 560 + y / 2.4) for x, y in pts]
    zone = poly(c([(84, 60), (190, 82), (252, 104), (285, 330), (345, 520), (420, 800), (478, 905), (530, 885), (600, 640),
                   (650, 420), (690, 330), (700, 104), (770, 84), (872, 60), (870, 200), (815, 400), (770, 560), (700, 800),
                   (625, 960), (600, 1090), (606, 1300), (580, 1420), (470, 1420), (425, 1290), (385, 1230), (365, 960),
                   (290, 780), (200, 560), (140, 360), (90, 150)])) > 128
    hole = zone & skin(cut[..., :3])
    hole = biggest(close(hole, 5), [tuple(int(v) for v in p) for p in c([(170, 200), (760, 200), (400, 800), (560, 900), (530, 1050),
                                                                         (530, 1290)])])
    hole |= (poly(c([(136, 370), (205, 400), (240, 570), (196, 580), (158, 470)])) + poly(c([(834, 370), (765, 400), (732, 570), (778, 580),
                                                                                         (818, 470)]))) > 128
    hole = close(hole, 9) & (poly(c([(60, 40), (900, 40), (900, 1440), (60, 1440)])) > 128)
    hole = cv2.dilate(hole.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))) > 0
    # cloth for the hole: the back of the same skirt, in the light of the front
    near = cv2.dilate(hole.astype(np.uint8), np.ones((61, 61), np.uint8)) > 0
    yy = np.arange(2048)[:, None]
    ref = near & ~hole & (yy > 790) & (yy < 1130) & (cut[..., 3] > 250)
    A, B = cut[..., :3][ref].astype(np.float32), back[..., :3][ref].astype(np.float32)
    cloth = np.clip((back[..., :3].astype(np.float32) - B.mean(0)) * (A.std(0) / B.std(0)) + A.mean(0), 0, 255)
    # above y = 775 the back shows elbows: take the gathered cloth under the belt instead, slid outwards along the waist
    g = cut[..., :3].astype(np.float32)
    X, Y = np.meshgrid(np.arange(1152, dtype=np.float32), np.arange(2048, dtype=np.float32))
    for side in (-1, 1):
        cx = 576.0
        u = (X - cx) * side                                              # distance from the middle
        src = cx + side * np.clip(u * 0.52 + 10, 0, 90)
        up = cv2.remap(g, src, np.clip(Y, 726, 2047), cv2.INTER_LINEAR)
        t = np.clip((792 - Y) / 24, 0, 1)[..., None] * (u > 0)[..., None]
        cloth = cloth * (1 - t) + up * t
    out = cut.copy()
    skirt = poly(c([(297, 388), (270, 428), (232, 464), (188, 497), (60, 640), (60, 1440), (900, 1440), (900, 640), (782, 497),
                    (736, 464), (694, 428), (663, 388)])) > 128
    torso = poly(c([(247, 60), (247, 105), (258, 215), (272, 285), (296, 312), (297, 392), (663, 392), (660, 312), (684, 285),
                    (694, 215), (712, 105), (712, 60)])) > 128
    out[..., 3][hole & ~skirt & ~torso] = 0
    f = cv2.GaussianBlur((hole & skirt).astype(np.float32), (0, 0), 1.2)[..., None]
    out[..., :3] = np.clip(out[..., :3] * (1 - f) + cloth * f + .5, 0, 255).astype(np.uint8)
    out[..., 3][hole & skirt] = 255
    g2 = hole & torso & ~skirt                                            # thin strips of cloth along the ribs
    out[..., :3][g2] = (58, 92, 92)
    # the dark inside of the sleeves
    for r in ([(6, 50), (90, 64), (190, 86), (243, 105), (238, 112), (150, 120), (60, 108), (14, 88)],
              [(716, 108), (770, 88), (865, 66), (908, 60), (900, 100), (850, 112), (770, 120), (722, 114)]):
        m = (poly(c(r)) > 128) & hole
        out[m] = (30, 40, 40, 255)
    for pts, w in (([(297, 390), (270, 428), (232, 464), (188, 497)], 3.0), ([(663, 390), (694, 428), (736, 464), (782, 497)], 3.0),
                   ([(247, 105), (258, 215), (272, 285), (296, 312)], 2.2), ([(712, 105), (694, 215), (684, 285), (660, 312)], 2.2)):
        stroke(out, c(pts), w, w)
    sl = np.zeros(cut.shape[:2], np.uint8)
    for s, x0, x1 in (("l", -60, 243), ("r", 716, 975)):
        r = RIM[s]
        pts = [(x0 if s == "l" else r[0][0], -260)] + ([(x0, 60)] if s == "l" else []) + r + ([] if s == "l" else [(x1, 60)]) + \
            [(243 if s == "l" else x1, -260)]
        sl = cv2.max(sl, poly(c(pts)))
    sl = np.where(skin(cut[..., :3]) & (cv2.erode(sl, np.ones((3, 3))) > 0) & (yy > 583), 0, sl).astype(np.uint8)
    sleeves = cut.copy()
    sleeves[..., 3] = cv2.min(sleeves[..., 3], sl)
    for s in "lr":
        stroke(sleeves, c(RIM[s]), 2.4, 2.4)
    cv2.imwrite(W + "body.png", out)
    cv2.imwrite(W + "sleeves.png", sleeves)
    return out, sleeves


PIVOT = {"l": (443.0, 566.0), "r": (709.0, 566.0)}
ROOT = {"l": (366 + 155 / 3, 830 + 175 / 3), "r": (366 + 696 / 3, 830 + 175 / 3)}


def arm_layer(raw, s, deg, k=1.6):
    """The straight arm, hung in the sleeve and swung by deg (+ = the hand goes outwards)."""
    a = np.radians(deg) * (1 if s == "l" else -1)
    c, n = np.cos(a) * k, np.sin(a) * k
    px, py = PIVOT[s]
    rx, ry = ROOT[s]
    M = np.float64([[c, -n, px - c * rx + n * ry], [n, c, py - n * rx - c * ry]])
    p = raw.astype(np.float32)
    p[..., :3] *= p[..., 3:] / 255
    p = cv2.warpAffine(p, M, (1152, 2048), flags=cv2.INTER_CUBIC)
    al = np.clip(p[..., 3:], 0, 255)
    return np.clip(np.dstack([p[..., :3] / np.maximum(al / 255, 1e-3), al]), 0, 255).astype(np.uint8)


def load_arms():
    """Arms in the skin tone of the cut-out, lengthened a little upwards into the sleeve."""
    cut, o = rd("cut_v.png"), {}
    ref = np.float32([np.median(cut[640:700, 425:450, i]) for i in range(3)])
    for s, x in (("l", 415), ("r", 598)):
        a = rd(f"arm_{s}_raw.png").copy()
        top = np.nonzero((a[..., 3] > 200).any(1))[0][0] + 3
        a[top - 16:top] = a[top:top + 1]
        now = np.float32([np.median(a[1000:1060, x - 8:x + 8, i]) for i in range(3)])
        a[..., :3] = np.clip(a[..., :3] * (ref / now) + .5, 0, 255).astype(np.uint8)
        o[s] = a
    return o


if __name__ == "__main__":
    a = arms()
    b, sl = body()
    A = load_arms()
    M = np.uint8([200, 120, 200])
    flat = lambda i: (i[..., :3] * (i[..., 3:] / 255.) + M * (1 - i[..., 3:] / 255.)).astype(np.uint8)
    one = np.ones(b.shape[:2], np.float32)
    row = [flat(b)]
    for d in (-11, 4, 21):
        f = b
        for s in "lr":
            f = over(f, arm_layer(A[s], s, d), one)
        row.append(flat(over(f, sl, one)))
    cv2.imwrite(W + "lay3.png", np.hstack([cv2.resize(r[340:1240, 230:930], None, fx=.75, fy=.75, interpolation=cv2.INTER_AREA) for r in row]))
    raise SystemExit
    f = eyes()
    M = np.uint8([200, 120, 200])
    flat = lambda i: (i[..., :3] * (i[..., 3:] / 255.) + M * (1 - i[..., 3:] / 255.)).astype(np.uint8)
    r = [cv2.resize(flat(v)[110:310, 448:708], None, fx=2.6, fy=2.6, interpolation=cv2.INTER_CUBIC) for v in f.values()]
    r2 = [cv2.resize(flat(v)[890:1255, x:x + 90], None, fx=2.6, fy=2.6, interpolation=cv2.INTER_CUBIC) for v, x in ((a["l"], 375), (a["r"], 565))]
    h = max(i.shape[0] for i in r + r2)
    cv2.imwrite(W + "lay1.png", np.hstack([cv2.copyMakeBorder(i, 0, h - i.shape[0], 0, 8, cv2.BORDER_CONSTANT) for i in r + r2]))
    c = flat(rd("cut_v.png"))[560:1140, 380:760]
    cv2.imwrite(W + "lay2.png", cv2.resize(c, None, fx=2.4, fy=2.4, interpolation=cv2.INTER_CUBIC))
