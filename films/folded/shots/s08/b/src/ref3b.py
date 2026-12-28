"""s3 with a better train block and the harbour's own boats turned upside down, for a second, local repaint."""
import cv2, numpy as np
s3 = cv2.imread("work/s3.png").astype(np.float32); s2 = cv2.imread("work/s2.png").astype(np.float32)
# water patch over the old boats, then the real boat upside down
def feather(h, w, r): 
    m = np.zeros((h, w), np.float32); cv2.rectangle(m, (r, r), (w - r, h - r), 1, -1); return cv2.GaussianBlur(m, (0, 0), r * .5)[..., None]
for x0, x1, dx in ((100, 345, -88), (800, 1048, 100)):
    y0, y1 = 118, 385
    h, w = y1 - y0, x1 - x0
    src = cv2.flip(s3[0:118, x0:x1], 0); src = np.vstack([src, cv2.flip(src, 0), src])[:h]
    m = feather(h, w, 10); s3[y0:y1, x0:x1] = s3[y0:y1, x0:x1] * (1 - m) + src * m
b = s2[728:862, 728:912]; b = cv2.resize(cv2.rotate(b, cv2.ROTATE_180), None, fx=1.32, fy=1.32, interpolation=cv2.INTER_CUBIC)
for cx, flip in ((222, 0), (930, 1)):
    q = cv2.flip(b, 1) if flip else b
    h, w = q.shape[:2]; m = feather(h, w, 14); y, x = 255 - h // 2, cx - w // 2
    s3[y:y + h, x:x + w] = s3[y:y + h, x:x + w] * (1 - m) + q * m
# roof: rounded metal, narrowing towards the far end
top, bot = 585, 1362
for y in range(top, bot):
    t = (bot - y) / (bot - top); hw = 113 - 15 * t
    e = min(1, (y - top) / 26); hw = hw - 16 * (1 - np.sqrt(1 - (1 - e) ** 2))
    xs = np.arange(int(578.5 - 116), int(578.5 + 117)); u = (xs - 578.5) / hw
    c = np.array([188, 222, 238], np.float32)[None] * (1 - 0.30 * np.clip(np.abs(u) - .55, 0, 1)[:, None] * 2) * np.where(u > 0, .93, 1)[:, None]
    c = np.where((np.abs(u) > .90)[:, None], np.array([45, 90, 215], np.float32), c)
    ins = np.abs(u) <= 1
    s3[y, xs[ins]] = c[ins]
    out = ~ins
    s3[y, xs[out]] = s3[y, xs[out]] * 0 + np.array([70, 45, 60], np.float32)
im = np.clip(s3, 0, 255).astype(np.uint8)
for y in np.linspace(top + 60, bot - 60, 7).astype(int):
    t = (bot - y) / (bot - top); hw = 113 - 15 * t
    cv2.line(im, (int(578.5 - hw * .88), y), (int(578.5 + hw * .88), y), (120, 155, 178), 2, cv2.LINE_AA)
for y in (690, 850, 1010, 1170, 1290):
    k = .8 + .2 * (y - 585) / 777
    cv2.rectangle(im, (int(578 - 30 * k), int(y - 17 * k)), (int(578 + 30 * k), int(y + 17 * k)), (150, 175, 190), -1)
    cv2.rectangle(im, (int(578 - 30 * k), int(y - 17 * k)), (int(578 + 30 * k), int(y + 17 * k)), (40, 40, 60), 3)
cv2.imwrite("work/ref3b.png", im)
cv2.imwrite("work/ref3b_v1.jpg", cv2.resize(im, None, fx=.6, fy=.6, interpolation=cv2.INTER_AREA))
cv2.imwrite("work/boatref.png", s2[690:1180, 60:920].astype(np.uint8))
