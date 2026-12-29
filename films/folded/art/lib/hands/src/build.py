"""raw/ drawings -> clean, registered cut-outs next to index.md.   uv run --with numpy --with opencv-python-headless python art/lib/hands/src/build.py [names]"""
import sys
from pathlib import Path
import cv2
import numpy as np
cv2.setNumThreads(2)
sys.path.insert(0, str(Path(__file__).resolve().parent))
from tones import tones
L = Path(__file__).resolve().parents[1]; RAW = L / "raw"
W, H = 1152, 2048
SRC = {"L01_rest": "L01_rest", "L02_pinch": "L02_pinch", "L03_lift": "L03_lift", "L04_press": "L04_press", "L05_claw": "L05_claw", "L06_raised_back": "L06_raised_back",
       "L07_raised_palm": "L07_raised_palm", "L08_caught": "L08_caught", "R01_rest": "R01b_rest", "R02_string": "R02_string", "R03_pinch_open": "R03_pinch_open",
       "R04_pinch_shut": "R04_pinch_shut", "R05_ours_open": "R05_ours_open", "R05b_ours_shut": "R05b_ours_shut", "R06_smooth": "R06_smooth",
       "M01_open": "M01_open", "M02_back": "M02_back", "M06_press": "M06b_press"}
REG = {"L02_pinch": "L01_rest", "L03_lift": "L01_rest", "L04_press": "L01_rest", "L05_claw": "L01_rest", "R02_string": "R01_rest", "R03_pinch_open": "R01_rest",
       "R06_smooth": "R01_rest", "R04_pinch_shut": "R03_pinch_open", "R05b_ours_shut": "R05_ours_open"}


def clean(im):
    a = im[..., 3].astype(np.float32)
    a = np.clip((a - 10) / 236, 0, 1)
    n, lab, st, _ = cv2.connectedComponentsWithStats((a > .02).astype(np.uint8), connectivity=8)
    if n > 2:
        big = st[1:, 4].max()
        for i in range(1, n):
            if st[i, 4] < big * .002: a[lab == i] = 0
    # colour of half-transparent edge pixels comes from the ink just inside, so no halo of the old background is left
    c = im[..., :3].astype(np.float32); solid = (a > .97).astype(np.float32)
    k = cv2.GaussianBlur(solid, (0, 0), 1.2)[..., None]; s = cv2.GaussianBlur(c * solid[..., None], (0, 0), 1.2) / np.maximum(k, 1e-4)
    edge = (a < .97)[..., None] & (k > .004)
    c = np.where(edge, s, c); c[a == 0] = 0
    return np.dstack([np.clip(c, 0, 255), a * 255 + .5]).astype(np.uint8)


SKIN, NAVY = np.array([240, 172, 146.0]), np.array([50, 41, 67.0])                 # RGB: one skin and one cloth for the whole set


def match(im):
    """Gentle gain so every drawing of hers has the same skin and the same navy: no colour flicker between key drawings."""
    skin, navy = tones(im); lum = cv2.GaussianBlur(im[..., :3].astype(np.float32).mean(2), (0, 0), 1.0)
    w = np.clip((lum - 60) / 70, 0, 1)[..., None]
    gs = (SKIN / skin)[::-1] if skin else np.ones(3); gn = (NAVY / navy)[::-1] if navy else np.ones(3)
    o = im.copy(); o[..., :3] = np.clip(im[..., :3] * (gn * (1 - w) + gs * w) + .5, 0, 255); return o


def grey(im, fill=128):
    a = im[..., 3:4] / 255.0
    return cv2.cvtColor((im[..., :3] * a + fill * (1 - a)).astype(np.uint8), cv2.COLOR_BGR2GRAY)


def register(im, ref, rows):
    """Similarity transform that lays im's arm (rows y0:y1) exactly on ref's arm."""
    y0, y1 = rows
    m = np.zeros((H, W), np.uint8); m[y0:y1] = 255
    m &= cv2.dilate(ref[..., 3], np.ones((25, 25), np.uint8))
    M = np.eye(2, 3, dtype=np.float32)
    try:
        for s in (13, 5):
            cc, M = cv2.findTransformECC(grey(ref), grey(im), M, cv2.MOTION_EUCLIDEAN, (3, 300, 1e-7), m, s)
    except cv2.error as e:
        return im, None, None
    p = im.astype(np.float32); p[..., :3] *= p[..., 3:4] / 255
    o = cv2.warpAffine(p, M, (W, H), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderValue=(0, 0, 0, 0))
    a = np.clip(o[..., 3:4], 0, 255)
    return np.dstack([np.clip(o[..., :3] * 255 / np.maximum(a, 1), 0, 255), a]).astype(np.uint8), cc, M


def paper_rim(im, w=5):
    """The pale cut edge of the flat man: a thin cream rim outside the ink line, brighter towards the window."""
    a = im[..., 3].astype(np.float32) / 255
    d = cv2.distanceTransform((a < .5).astype(np.uint8), cv2.DIST_L2, 5)
    rim = np.clip(w + .5 - d, 0, 1)
    blur = cv2.GaussianBlur(a, (0, 0), 6)
    gx, gy = cv2.Sobel(blur, cv2.CV_32F, 1, 0), cv2.Sobel(blur, cv2.CV_32F, 0, 1)
    g = (gx * .78 + gy * .62) / np.maximum(np.hypot(gx, gy), 1e-5)                 # +1 on the side that faces the upper left
    lit, dark = np.array([150, 214, 252.0]), np.array([84, 124, 190.0])
    t = np.clip(g * .5 + .5, 0, 1)[..., None]
    rng = np.random.default_rng(7); nz = cv2.GaussianBlur(rng.normal(0, 1, (H, W)).astype(np.float32), (0, 0), 2.2); nz = nz / nz.std()
    col = (dark + (lit - dark) * t) * (1 + .035 * nz[..., None])
    o = im[..., :3] * a[..., None] + col * (1 - a[..., None])
    al = np.maximum(a, rim)
    return np.dstack([np.clip(o, 0, 255), al * 255 + .5]).astype(np.uint8)


GRID_Y, GRID_X = (168, 404, 543, 685, 816, 955, 1080, 1213, 1341, 1456, 1582, 1700, 1826, 1950), (205, 399, 497, 593, 714, 842)


def ungrid(im):
    """Take the pale printed creases out of a drawing (they are ruled in again, exactly, where M01 has them): each hairline is bridged straight across,
    so the ink strokes that cross it stay whole."""
    a = im[..., 3] > 200; o = im[..., :3].astype(np.float32); found = {}
    grey_ = cv2.cvtColor(im[..., :3], cv2.COLOR_BGR2GRAY).astype(np.float32)
    for ax in (1,):                                               # vertical lines only: the row fit bends them; the horizontal ones stay straight and stay drawn
        t = (lambda m: m) if ax == 0 else (lambda m: m.swapaxes(0, 1))
        g_, a_, o_ = t(grey_), t(a), t(o)
        ridge = ((g_ - np.maximum(np.roll(g_, 7, 0), np.roll(g_, -7, 0))) > 5) & a_
        frac = cv2.dilate(ridge.astype(np.uint8), np.ones((3, 1), np.uint8)).sum(1) / np.maximum(a_.sum(1), 90)
        rows = []
        for i in np.argsort(-frac):
            if frac[i] < .55: break
            if all(abs(i - j) > 40 for j in rows): rows.append(int(i))
        found[ax] = sorted(rows); w = 3
        for r in rows:
            if r - w - 4 < 0 or r + w + 4 >= o_.shape[0]: continue
            c = r + int(np.argmax([ridge[r + d].sum() for d in range(-3, 4)])) - 3
            top, bot = o_[c - w - 1].copy(), o_[c + w + 1].copy(); ok = (a_[c - w - 1] & a_[c + w + 1])[:, None]
            for d in range(-w, w + 1):
                u = (d + w + 1) / (2 * w + 2); o_[c + d] = np.where(ok, top * (1 - u) + bot * u, o_[c + d])
    print("vertical creases found at", found[1])
    r = im.copy(); r[..., :3] = np.clip(o, 0, 255); return r


def rule_grid(img, rows=True):
    """The printed creases, dead straight: a pale hairline with tiny ink breaks and a soft violet line under it."""
    o = img.astype(np.float32); rng = np.random.default_rng(11)
    for ax, vals in ((0, GRID_Y if rows else ()), (1, GRID_X)):
        for v in vals:
            n = W if ax == 0 else H
            t = np.clip(.80 + .5 * cv2.GaussianBlur(rng.normal(0, 1, (n, 1)).astype(np.float32), (1, 0 + 9), 2.5).ravel(), .25, 1)[:, None]
            for off, col, k in ((-1, (150, 205, 248), .55), (0, (170, 222, 253), .95), (1, (150, 205, 248), .55), (3, (92, 70, 110), .30)):
                q = v + off
                if ax == 0: o[q] = o[q] * (1 - k * t) + np.array(col, np.float32) * k * t
                else: o[:, q] = o[:, q] * (1 - k * t) + np.array(col, np.float32) * k * t
    return o


def reverse_sides(front, back):
    """Back of M01_open: the drawn back of the hand (M02, turned over), fitted finger by finger into M01's own outline, and a plain cream paper back."""
    b = ungrid(back)[:, ::-1].copy()
    fa, ba = front[..., 3] > 128, b[..., 3] > 128

    def runs(row):
        d = np.diff(np.concatenate([[0], row.astype(np.int8), [0]])); return list(zip(np.where(d == 1)[0], np.where(d == -1)[0]))

    def comp(mask, y1):
        up = mask.astype(np.uint8).copy(); up[y1:] = 0
        n, lab, st, _ = cv2.connectedComponentsWithStats(up, connectivity=8)
        ids = sorted((i for i in range(1, n) if st[i, 4] > 9000 and st[i, 1] < 500), key=lambda i: st[i, 0])
        return [lab == i for i in ids]
    # one affine for everything, from the silhouettes, then a row fit per finger
    M = np.eye(2, 3, dtype=np.float32)
    cc, M = cv2.findTransformECC(cv2.GaussianBlur(fa.astype(np.uint8) * 255, (0, 0), 9), cv2.GaussianBlur(ba.astype(np.uint8) * 255, (0, 0), 9), M, cv2.MOTION_AFFINE, (3, 400, 1e-7), None, 5)
    p = b.astype(np.float32); p[..., :3] *= p[..., 3:4] / 255
    b = cv2.warpAffine(p, M, (W, H), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP)
    b[..., :3] = b[..., :3] * 255 / np.maximum(b[..., 3:4], 1); b = np.clip(b, 0, 255).astype(np.uint8)
    print("reverse affine cc %.4f" % cc)
    ba = b[..., 3] > 128
    mx, my = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))
    ff, bf = comp(fa, 650), comp(ba, 650)
    print("fingers", len(ff), len(bf))
    for f, g in zip(ff, bf):
        fy, by = np.where(f.any(1))[0], np.where(g.any(1))[0]
        f0, f1, b0, b1 = fy.min(), fy.max(), by.min(), by.max()
        ys = np.arange(f0, f1 + 1); yb = np.interp(ys, [f0, f1], [b0, b1])
        fl = np.array([np.where(f[y])[0].min() for y in ys], float); fr = np.array([np.where(f[y])[0].max() for y in ys], float)
        gl = np.array([np.where(g[int(round(y))])[0].min() if g[int(round(y))].any() else np.nan for y in yb]); gr = np.array([np.where(g[int(round(y))])[0].max() if g[int(round(y))].any() else np.nan for y in yb])
        ok = ~np.isnan(gl); gl, gr = np.interp(ys, ys[ok], gl[ok]), np.interp(ys, ys[ok], gr[ok])
        sm = lambda v: cv2.GaussianBlur(v.astype(np.float32).reshape(-1, 1), (1, 0 + 9), 2.0).ravel()
        fl, fr, gl, gr = map(sm, (fl, fr, gl, gr))
        for i, y in enumerate(ys):
            x0, x1 = max(0, int(fl[i]) - 9), min(W, int(fr[i]) + 10)
            xs = np.arange(x0, x1); u = (xs - fl[i]) / max(fr[i] - fl[i], 1)
            mx[y, x0:x1] = gl[i] + u * (gr[i] - gl[i]); my[y, x0:x1] = yb[i]
    # palm, thumb and wrist: row by row, every edge of the turned back goes to the matching edge of M01
    edges = lambda row: [e for r in runs(row) if r[1] - r[0] > 8 for e in r]
    def web(m):                                                   # lowest row where the thumb is still separate: (y, x of the gap)
        y = max(y for y in range(760, 1100) if len(edges(m[y])) >= 4); e = edges(m[y]); return y, (e[1] + e[2]) / 2
    (wy, wx), (vy, vx) = web(fa), web(ba)
    print("web front", wy, wx, "back", vy, vx)
    F, B = {}, {}
    for y in range(650, 1600):
        a_ = [e for e in edges(fa[y])]; b_ = [e for e in edges(ba[y])]
        if y <= min(wy, vy): a_, b_ = a_[2:] if len(a_) >= 4 else a_, b_[2:] if len(b_) >= 4 else b_      # palm only, the thumb is fitted by itself
        if len(a_) == len(b_) and len(a_): F[y], B[y] = a_, b_
    keys = sorted(F)
    for y in range(650, 1600):
        k = min(keys, key=lambda q: abs(q - y)); f, g = list(F[k]), list(B[k])
        x = np.arange(W, dtype=np.float32)
        mx[y] = x + np.interp(x, f, np.array(g, float) - np.array(f, float))
    dx = mx - np.arange(W, dtype=np.float32); z = dx.copy(); z[650:1600] = cv2.GaussianBlur(dx, (1, 21), 0, sigmaY=4)[650:1600]; mx = z + np.arange(W, dtype=np.float32)
    tf, tb = fa.copy(), ba.copy()
    for m, (y_, x_) in ((tf, (wy, wx)), (tb, (vy, vx))): m[y_ + 1:] = 0; m[:600] = 0; m[:, int(x_):] = 0
    def biggest(m):
        n, lab, st, _ = cv2.connectedComponentsWithStats(m.astype(np.uint8), connectivity=8); return lab == 1 + int(np.argmax(st[1:, 4]))
    tf, tb = biggest(tf), biggest(tb)
    fy, by = np.where(tf.any(1))[0], np.where(tb.any(1))[0]
    ys = np.arange(fy.min(), wy + 1); yb = np.interp(ys, [fy.min(), wy], [by.min(), vy])
    lr = lambda m, y: (np.where(m[y])[0].min(), np.where(m[y])[0].max())
    P = np.array([(*lr(tf, y), *lr(tb, int(round(v)))) for y, v in zip(ys, yb)], np.float32); P = cv2.GaussianBlur(P, (1, 9), 0, sigmaY=2)
    for i, y in enumerate(ys):
        x1 = int(min(P[i, 1] + 14, wx)); xs = np.arange(0, x1); u = (xs - P[i, 0]) / max(P[i, 1] - P[i, 0], 1)
        mx[y, :x1] = P[i, 2] + u * (P[i, 3] - P[i, 2]); my[y, :x1] = yb[i]
    # fade the finger fit into the plain affine over the web zone
    r = cv2.remap(b, mx, my, cv2.INTER_CUBIC)
    # fill any sliver where M01 has colour and the turned back has none, from its nearest colour; then take M01's outline exactly
    hole = (r[..., 3] < 200).astype(np.uint8)
    col = r[..., :3].copy()
    d, lab = cv2.distanceTransformWithLabels(hole, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    ys, xs = np.where(hole == 0); lut = np.zeros((lab.max() + 1, 3), np.uint8); lut[lab[ys, xs]] = r[ys, xs, :3]
    col[hole > 0] = lut[lab[hole > 0]]
    # the ink outline of M01 on top (a narrow band inside its edge), so both sides have one and the same contour
    inside = cv2.distanceTransform((front[..., 3] > 128).astype(np.uint8), cv2.DIST_L2, 5)
    ink = np.clip((5.5 - inside) / 1.6, 0, 1)[..., None]
    edge = np.array([20, 16, 24.0])
    skin = np.dstack([np.clip(rule_grid(col, rows=False) * (1 - ink) + edge * ink, 0, 255), front[..., 3]]).astype(np.uint8)
    # plain back: warm cream, the drawing shining through mirror-true, printed creases kept
    g = cv2.GaussianBlur(cv2.cvtColor(front[..., :3], cv2.COLOR_BGR2GRAY).astype(np.float32), (0, 0), 1.6) / 255
    base = np.array([182, 220, 243.0]); rng = np.random.default_rng(3)
    fib = cv2.GaussianBlur(rng.normal(0, 1, (H, W)).astype(np.float32), (0, 0), 1.1); fib /= fib.std()
    thru = np.clip((.62 - g) / .62, 0, 1)[..., None] * .34
    pl = base * (1 + .018 * fib[..., None]); pl = pl * (1 - thru) + np.array([120, 110, 150.0]) * thru
    pl = rule_grid(pl)
    plain = np.dstack([np.clip(pl * (1 - ink) + edge * ink, 0, 255), front[..., 3]]).astype(np.uint8)
    return skin, plain


if __name__ == "__main__":
    want = sys.argv[1:] or list(SRC); done = {}
    for n in SRC:
        f = RAW / f"{SRC[n]}.png"
        if not f.exists(): print("-- waiting for", n); continue
        if n not in want and n not in ("L01_rest", "R01_rest", "R03_pinch_open", "R05_ours_open", "M01_open", "M02_back"): continue
        im = clean(cv2.imread(str(f), cv2.IMREAD_UNCHANGED)); note = ""
        if n in REG and REG[n] in done:
            rows = (60, 940) if n[0] in "LR" and "ours" not in n else (1250, 2000)
            im2, cc, M = register(im, done[REG[n]], rows)
            if cc: im = im2; note = "arm on %s: cc %.4f, shift %.1f %.1f, turn %.2f deg" % (REG[n], cc, M[0, 2], M[1, 2], np.degrees(np.arctan2(M[1, 0], M[0, 0])))
            else: note = "REGISTRATION FAILED"
        done[n] = im
        if n in want and n[0] != "M": cv2.imwrite(str(L / f"{n}.png"), match(im))
        print(n, note)
    if "M01_open" in done and "M02_back" in done:
        s, p = reverse_sides(done["M01_open"], done["M02_back"])
        for n, im in (("M01_reverse_skin", s), ("M01_reverse_plain", p)): cv2.imwrite(str(L / f"{n}.png"), paper_rim(im))
    for n in ("M01_open", "M02_back", "M06_press"):
        if n in done: cv2.imwrite(str(L / f"{n}.png"), paper_rim(done[n]))
