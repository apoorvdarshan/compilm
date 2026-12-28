"""wide layers -> frame/ layers lying exactly on art/bg_town.png (1152x2048), calm sea and the 24 glitter drawings.
Run from films/folded:  uv run --with numpy --with opencv-python-headless python art/lib/town/src/export.py [layers|glitter]"""
import cv2, numpy as np, os, sys
cv2.setNumThreads(3); B = 'art/lib/town/'; os.makedirs(B + 'frame/glitter', exist_ok=True); F = np.float32
W, H = 1152, 2048
# bg_town.png -> 1440x2560 canvas, measured by features (288 inliers, median error 0.4 px), then x1.5 to the wide canvas
M = np.array([[9.97226086e-01, -4.55813205e-04, 1.45529688e+02], [1.65574955e-03, 1.00064613, 2.54536271e+02], [1.30655192e-06, -4.74953567e-07, 1]])
M = np.diag([1.5, 1.5, 1]) @ M @ np.diag([.5, .5, 1])          # from a 2x frame, for clean averaging


def pre(p): a = cv2.imread(p, -1).astype(F); a[..., :3] *= a[..., 3:] / 255; return a


def write(p, a):
    k = a[..., 3:]; c = np.where(k > .5, a[..., :3] * 255 / np.maximum(k, .5), 0)
    if (k < 250).any():                                       # paint spread under the empty area: no dark fringe when resized
        w = (k > 128).astype(F); f = cv2.GaussianBlur(c * w, (0, 0), 3); g = cv2.GaussianBlur(w, (0, 0), 3)[..., None]; c = np.where(k > .5, c, f / np.maximum(g, 1e-4) * (g > 1e-3))
    cv2.imwrite(p, np.dstack([np.clip(c, 0, 255), np.clip(k, 0, 255)]).round().astype(np.uint8), [cv2.IMWRITE_PNG_COMPRESSION, 6])


def frame(a): return cv2.resize(cv2.warpPerspective(a, M, (2 * W, 2 * H), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE), (W, H), interpolation=cv2.INTER_AREA)


what = sys.argv[1:] or ['layers', 'glitter']
if 'layers' in what:
    for n in sorted(os.listdir(B + 'wide')):
        if n.endswith('.png'): write(B + 'frame/' + n, frame(pre(B + 'wide/' + n))); print(n, flush=True)

if 'glitter' in what:
    ss = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)).astype(F)
    s = cv2.imread(B + 'frame/05_sea.png', -1).astype(F); al = s[..., 3:]; c = s[..., :3]; hz = int(np.argmax(al[:, W // 2, 0] > 127))
    L = cv2.cvtColor(c.astype(np.uint8), cv2.COLOR_BGR2LAB).astype(F)
    med = np.array([np.median(r[r[:, 0] <= np.percentile(r[:, 0], 60)], 0) for r in L])      # the water's own tone per row
    med = cv2.blur(med.reshape(-1, 1, 3).astype(F), (1, 41)).reshape(-1, 3)
    d = (L[..., 2] - med[:, None, 2]) * .8 + (L[..., 0] - med[:, None, 0]) * .45
    fleck = ss(cv2.GaussianBlur(d, (0, 0), .5), 14, 34) * (al[..., 0] > 127)
    # calm water: the paint between the flecks closed over them
    k = 1 - fleck; k = np.where(k > .9, k, 0).astype(F) * (al[..., 0] > 127); calm = np.zeros_like(c); w = np.zeros((H, W), F)
    for sx, sy in ((2, 1), (7, 2), (24, 5), (90, 10)):
        g = cv2.GaussianBlur(k, (0, 0), sigmaX=sx, sigmaY=sy); h = cv2.GaussianBlur(c * k[..., None], (0, 0), sigmaX=sx, sigmaY=sy)
        t = np.clip(g * 12, 0, 1) * (1 - w); calm += h / np.maximum(g, 1e-5)[..., None] * t[..., None]; w += t
    calm /= np.maximum(w, 1e-5)[..., None]; calm = c * k[..., None] + calm * (1 - k[..., None])
    write(B + 'frame/05_sea_calm.png', np.dstack([calm * al / 255, al]))
    # twinkle: long flat cells in perspective (hair-thin at the horizon), each with its own rhythm; hard gates, like drawings
    rng = np.random.default_rng(72); y = np.arange(H, dtype=F); z = np.maximum(y - hz, 0) + 6
    row = 26 * np.log(z / 6)                                 # rows of cells get taller towards us
    ri = np.floor(row).astype(int); xx = np.arange(W, dtype=F)
    N = 24; per = rng.choice([1, 2, 2, 3], size=(400, 700)); ph = rng.random((400, 700)); duty = rng.uniform(.58, .9, (400, 700)); off = rng.random(400) * 50
    cw = 9 + z * .075; ci = np.floor((xx[None] - W / 2) / cw[:, None] + off[ri][:, None] + 300 + .35 * np.sin(row[:, None] * 6.28 + xx[None] / cw[:, None] * 1.7)).astype(int) % 700
    P, S, U = per[ri[:, None], ci], ph[ri[:, None], ci], duty[ri[:, None], ci]
    for i in range(N):
        u = (i / N * P + S) % 1; on = (u < U).astype(F); hot = (u < .5 / 6).astype(F)       # hot: the first drawing of a gleam is paler
        a = fleck * cv2.GaussianBlur(on, (0, 0), .6); col = c + (np.array([190, 235, 255], F) - c) * (hot * .55)[..., None]
        a8 = a[..., None] * 255; write(B + f'frame/glitter/{i:02d}.png', np.dstack([col * a[..., None], a8]))
    print('glitter', hz, 'fleck cover', float(fleck[hz:].mean()))
