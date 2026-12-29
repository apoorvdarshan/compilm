"""Two boats moored by the causeway, at one place on the harbour panel: pasted into s2 (wall) and, by the exact projection, into s3 (ceiling)."""
import sys, cv2, numpy as np
sys.path.insert(0, "src")
import world as w
s2 = cv2.imread("work/s2.png"); s3 = cv2.imread("work/s3b.png").astype(np.float32)
Q = 5                                                          # sprite is drawn at 5x
raw = cv2.resize(s2[722:868, 728:912], None, fx=Q, fy=Q, interpolation=cv2.INTER_CUBIC)
raw = cv2.bilateralFilter(raw, 9, 28, 7).astype(np.float32)
raw = np.clip(raw + 0.9 * (raw - cv2.GaussianBlur(raw, (0, 0), 5)), 0, 255)
H, W_ = raw.shape[:2]
pt = lambda *p: np.int32(p) * 16
fill = lambda im, p, c: cv2.fillPoly(im, [pt(*p)], c, cv2.LINE_AA, 4)
ln = lambda im, a, b, c, t: cv2.line(im, tuple(np.int32(a) * 16), tuple(np.int32(b) * 16), c, t, cv2.LINE_AA, 4)
# bare cabin roof
roof = [(392, 352), (572, 350), (577, 414), (390, 416)]
k = np.zeros((H, W_), np.float32); fill(k, roof, 1.0); k = cv2.GaussianBlur(k, (0, 0), 1.5)[..., None]
yy = np.linspace(0, 1, H)[:, None, None]
raw = raw * (1 - k) + (np.float32([176, 226, 246]) - 40 * np.clip((yy * H - 392) / 30, 0, 1)) * k
m = np.zeros((H, W_), np.float32)
fill(m, [(40, 468), (52, 446), (95, 430), (180, 414), (374, 424), (379, 344), (580, 341), (587, 427), (790, 430), (806, 478), (838, 484), (840, 510),
         (817, 520), (768, 630), (636, 646), (612, 660), (592, 646), (400, 642), (300, 636), (280, 643), (258, 628), (112, 594), (70, 502)], 1.0)
MAST = [((419, 70), (419, 352), 9), ((284, 205), (284, 560), 8), ((360, 176), (492, 158), 6), ((365, 178), (302, 250), 5), ((284, 255), (402, 336), 5),
        ((598, 215), (598, 428), 6), ((598, 262), (640, 292), 5), ((640, 292), (694, 430), 4), ((244, 292), (190, 412), 5), ((419, 80), (598, 228), 3)]
for a, b, t in MAST:
    ln(raw, a, b, (38, 30, 44), t + 5); ln(m, a, b, 1.0, t + 5)
for a, b, t in MAST:
    ln(raw, a, b, (96, 178, 226), max(2, t - 1))
m = cv2.GaussianBlur(m, (0, 0), 1.2)
sh = np.zeros_like(m); cv2.ellipse(sh, (450, 640), (400, 62), 0, 0, 360, .6, -1); sh = cv2.GaussianBlur(sh, (0, 0), 22)
hsv = cv2.cvtColor(raw.astype(np.uint8), cv2.COLOR_BGR2HSV)
tarp = ((hsv[..., 0] > 92) & (hsv[..., 0] < 122) & (hsv[..., 1] > 85) & (hsv[..., 2] > 70)).astype(np.uint8)
tarp[:, :400] = 0; tarp[:480] = 0
h2 = hsv.copy(); h2[..., 0] = np.where(tarp > 0, 4, hsv[..., 0])
raw2 = cv2.cvtColor(h2, cv2.COLOR_HSV2BGR).astype(np.float32)
KEEL = 650
BOATS = [dict(x=-3.95, s=2.7, u=.0172 / Q, flip=True, img=raw), dict(x=4.05, s=3.5, u=.0150 / Q, flip=False, img=raw2)]


def lay(img, state, b):
    pts, dirs = w.joints(state)
    q1 = []
    for px, py in ((0, H), (W_, H), (W_, 0), (0, 0)):
        s = b["s"] + (KEEL - py) * b["u"]; wx = b["x"] + (px - W_ / 2) * b["u"]
        z, y = pts[1][0] + s * dirs[1][0], pts[1][1] + s * dirs[1][1]
        q1.append((w.CX + w.F * wx / z, w.CY - w.F * y / z))
    q1 = np.float32(q1)
    src = np.dstack([b["img"] * m[..., None], m, sh])
    if b["flip"]: src = src[:, ::-1].copy()
    k = min(1.0, 1.25 * float(abs(q1[1][0] - q1[0][0])) / W_)
    rs = lambda q: cv2.resize(q, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)
    src = np.dstack([rs(src[..., :4].copy()), rs(src[..., 4].copy())])
    h, wd = src.shape[:2]
    M = cv2.getPerspectiveTransform(np.float32([(0, h), (wd, h), (wd, 0), (0, 0)]), q1)
    o = np.clip(cv2.warpPerspective(src, M, (w.W, w.H), flags=cv2.INTER_LINEAR), 0, 255)
    img[:] = img * (1 - o[..., 4:5] * (1 - np.float32([.62, .50, .45])))
    a = np.clip(o[..., 3:4], 0, 1); img[:] = img * (1 - a) + o[..., :3]


a = s2.astype(np.float32)
for b in BOATS: lay(a, (0, 90, 90), b)
cv2.imwrite("work/s2b.png", np.clip(a, 0, 255).astype(np.uint8))


def feather(h, wd, r):
    k = np.zeros((h, wd), np.float32); cv2.rectangle(k, (r, r), (wd - r, h - r), 1, -1); return cv2.GaussianBlur(k, (0, 0), r * .5)[..., None]
for x0, x1 in ((96, 350), (798, 1052)):                        # clean water over the first pair
    y0, y1 = 165, 372; h, wd = y1 - y0, x1 - x0
    src = np.vstack([cv2.flip(s3[60:172, x0:x1], 0), s3[60:172, x0:x1]])[:h]
    k = feather(h, wd, 10); s3[y0:y1, x0:x1] = s3[y0:y1, x0:x1] * (1 - k) + src * k
for b in BOATS: lay(s3, (90, 90, 90), b)
o = np.clip(s3, 0, 255).astype(np.uint8); cv2.imwrite("work/s3c.png", o)
cv2.imwrite("work/z_boats3.jpg", np.vstack([o[0:470], np.clip(a, 0, 255).astype(np.uint8)[1000:1330]]))
