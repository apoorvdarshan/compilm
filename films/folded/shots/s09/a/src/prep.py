"""prep: cut the drawings into figures (front, back in the same outline), packets, props, the old woman. Writes work/cut/*.png (BGRA)."""
import sys
from pathlib import Path
import cv2
import numpy as np

A = Path(__file__).resolve().parent.parent
G, C = A / "gen", A / "work" / "cut"
C.mkdir(parents=True, exist_ok=True)


def rd(p):
    im = cv2.imread(str(p), cv2.IMREAD_UNCHANGED)
    assert im is not None and im.shape[2] == 4, p
    return im


def pieces(im, n):
    """the n widest-separated figures of a sheet, left to right, tight boxes"""
    a = (im[..., 3] > 40).astype(np.uint8)
    k, lab, st, _ = cv2.connectedComponentsWithStats(a)
    big = sorted(sorted(range(1, k), key=lambda i: -st[i, 4])[:n], key=lambda i: st[i, 0])
    out = []
    for i in big:
        x, y, w, h, _ = st[i]
        p = 6
        x0, y0 = max(x - p, 0), max(y - p, 0)
        c = im[y0:y + h + p, x0:x + w + p].copy()
        l = lab[y0:y + h + p, x0:x + w + p]
        keep = cv2.dilate((l == i).astype(np.uint8), np.ones((9, 9)))
        c[..., 3] = c[..., 3] * keep
        out.append(tight(c))
    return out


def tight(c, th=60):
    a = c[..., 3] > th
    ys, xs = np.where(a.any(1))[0], np.where(a.any(0))[0]
    return c[ys[0]:ys[-1] + 1, xs[0]:xs[-1] + 1]


def bleed(c, r=40):
    """spread the colours outward so an edge never samples emptiness"""
    m = (c[..., 3] < 250).astype(np.uint8)
    s = 0.25
    sm = cv2.resize(c, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
    w = (sm[..., 3:] / 255.0).astype(np.float32) ** 4
    num, den = sm[..., :3].astype(np.float32) * w, w
    acc_n, acc_d = num.copy(), den.copy()
    for k in (5, 15, 45, 135):
        acc_n += cv2.blur(num, (k, k)) * 1e-3 / k
        acc_d += cv2.blur(den, (k, k)).reshape(den.shape) * 1e-3 / k
    fill = cv2.resize(acc_n / np.maximum(acc_d, 1e-9), (c.shape[1], c.shape[0]))
    o = c.copy()
    al = c[..., 3:].astype(np.float32) / 255
    o[..., :3] = np.clip(np.where(m[..., None] > 0, c[..., :3] * al + fill * (1 - al), c[..., :3]), 0, 255)
    return o


def match_back(front, back):
    """back view flipped into paper coordinates and stretched row by row into the front's own outline"""
    h, w = front.shape[:2]
    b = cv2.resize(cv2.flip(bleed(back), 1), (w, h), interpolation=cv2.INTER_AREA)
    ba = cv2.resize(cv2.flip(back, 1), (w, h), interpolation=cv2.INTER_AREA)[..., 3]

    def span(a):
        l, r = np.zeros(h), np.zeros(h)
        for y in range(h):
            xs = np.where(a[y] > 100)[0]
            l[y], r[y] = (xs[0], xs[-1]) if len(xs) else (np.nan, np.nan)
        for v in (l, r):
            g = np.isnan(v)
            v[g] = np.interp(np.where(g)[0], np.where(~g)[0], v[~g])
        k = max(3, h // 180) | 1
        ker = np.ones(k) / k
        return np.convolve(np.pad(l, k // 2, "edge"), ker, "valid"), np.convolve(np.pad(r, k // 2, "edge"), ker, "valid")

    fl, fr = span(front[..., 3])
    bl, br = span(ba)
    xs = np.arange(w, dtype=np.float32)[None]
    t = (xs - fl[:, None]) / np.maximum(fr - fl, 1)[:, None]
    mx = (bl[:, None] + t * (br - bl)[:, None]).astype(np.float32)
    my = np.repeat(np.arange(h, dtype=np.float32)[:, None], w, 1)
    o = cv2.remap(b, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    o[..., 3] = front[..., 3]
    return o


def ink_edge(c, px):
    """redraw a clean black pen line just inside the outline"""
    a = (c[..., 3] > 128).astype(np.uint8)
    d = cv2.distanceTransform(cv2.copyMakeBorder(a, 1, 1, 1, 1, cv2.BORDER_CONSTANT), cv2.DIST_L2, 5)[1:-1, 1:-1]
    k = np.clip((px - d) / max(px * 0.4, 1) + 0.6, 0, 1)[..., None]
    o = c.copy()
    o[..., :3] = c[..., :3] * (1 - k) + np.array([22, 14, 20]) * k
    return o


def main():
    fr = pieces(rd(G / "five_front.png"), 5)
    bk = pieces(rd(G / "five_back.png"), 5)
    names = ["old_suit", "dress", "post", "farmer", "cook"]
    for n, f, b in zip(names, fr, bk):
        if n == "old_suit":
            continue
        m = ink_edge(match_back(f, b), 4)
        cv2.imwrite(str(C / f"{n}_f.png"), bleed(f)); cv2.imwrite(str(C / f"{n}_b.png"), m)
        print(n, f.shape, b.shape)
    if (G / "gent.png").exists():
        f, b = pieces(rd(G / "gent.png"), 2)
        m = ink_edge(match_back(f, b), 4)
        cv2.imwrite(str(C / "gent_f.png"), bleed(f)); cv2.imwrite(str(C / "gent_b.png"), m)
        print("gent", f.shape, b.shape)
    for n, p in zip(["gent", "dress", "post", "farmer", "cook"], pieces(rd(G / "packets.png"), 5)):
        if n == "gent":  # his cloth is a colder charcoal than the first office man's
            g = p[..., :3].astype(np.float32)
            hsv = cv2.cvtColor(p[..., :3], cv2.COLOR_BGR2HSV)
            brown = np.clip((95 - hsv[..., 1].astype(np.float32)) / 30, 0, 1)[..., None]
            grey = g.mean(2, keepdims=True) * np.array([1.06, 0.97, 0.99])
            p[..., :3] = np.clip(g * (1 - .75 * brown) + grey * .75 * brown, 0, 255)
        cv2.imwrite(str(C / f"{n}_p.png"), bleed(p)); print("packet", n, p.shape)
    if (G / "props.png").exists():
        for n, p in zip(["case", "basket"], pieces(rd(G / "props.png"), 2)):
            cv2.imwrite(str(C / f"{n}.png"), bleed(p)); print(n, p.shape)


if __name__ == "__main__":
    main()
