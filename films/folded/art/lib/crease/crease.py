"""Dead-straight paper creases drawn on any picture. See index.md.

Pictures are numpy uint8, BGR or BGRA (cv2 order), any size. Points are (x, y) in picture pixels. Nothing here is
random from frame to frame: the same seed gives the same crease, so the line grows without shimmering.
"""
import sys
import cv2
import numpy as np

CREAM = (0.72, 0.90, 1.00)      # BGR 0-1, the lit paper fibre
VIOLET = (0.50, 0.26, 0.30)     # BGR 0-1, the shadow line


def extend(p0, p1, w, h):
    """The same line, stretched until it touches the borders of a w x h picture (keeps the p0 -> p1 direction)."""
    p0, p1 = np.float64(p0), np.float64(p1)
    v = (p1 - p0) / np.linalg.norm(p1 - p0)
    lo, hi = -np.inf, np.inf
    for k, m in ((0, w), (1, h)):
        if abs(v[k]) > 1e-9:
            a, b = sorted(((0 - p0[k]) / v[k], (m - p0[k]) / v[k]))
            lo, hi = max(lo, a), min(hi, b)
    if lo >= hi:
        raise ValueError("line does not cross the picture")
    return tuple(p0 + v * lo), tuple(p0 + v * hi)


def fields(h, w, p0, p1):
    """s = pixels along the line from p0, d = signed pixels away from it (+ is the right-hand side of p0 -> p1
    as you see it on screen), L = length."""
    p0, p1 = np.float64(p0), np.float64(p1)
    L = float(np.linalg.norm(p1 - p0))
    vx, vy = (p1 - p0) / L
    x = np.arange(w, dtype=np.float32)[None] + 0.5 - np.float32(p0[0])
    y = np.arange(h, dtype=np.float32)[:, None] + 0.5 - np.float32(p0[1])
    return x * np.float32(vx) + y * np.float32(vy), y * np.float32(vx) - x * np.float32(vy), L


def noise1(s, cell, seed):
    """Smooth 0-1 noise along s, one knot every `cell` pixels."""
    knots = np.random.default_rng(seed).random(4096).astype(np.float32)
    q = np.maximum(s, -8 * cell) / cell + 16
    i = np.floor(q).astype(np.int32)
    f = q - i
    f = f * f * (3 - 2 * f)
    return knots[i % 4096] * (1 - f) + knots[(i + 1) % 4096] * f


def _grown(s, L, t, grow, taper):
    """1 where the crease already exists, sharpening to a point at the running tip."""
    if grow == "p1":
        s = L - s
    elif grow == "mid":
        s = np.abs(s - L / 2) * 2
    a = np.clip((t * (L + taper) - s) / max(taper, 1e-3), 0, 1)
    return a * ((s >= -0.5) & (s <= L + 0.5) if grow != "mid" else (s <= L + 0.5))


def crease(img, p0, p1, t=1.0, width=None, strength=1.0, shade=1.0, breaks=1.0, grow="p0", valley=True,
           light=(-0.75, -0.65), mask=None, seed=7, taper=None, hi=CREAM, lo=VIOLET):
    """Draw a crease from p0 to p1. t 0-1 = how much of it has drawn itself.

    width    half width of the hairline in px (default: picture height / 1250, about 1.6 px on a 2K plate)
    strength of the two hairlines; shade = the soft tone beside them; breaks = how much the ink cracks along it
    grow     "p0", "p1" or "mid": where it starts
    valley   True: the far side of the groove catches the light. False: a ridge (mountain fold), light on the near side
    light    2D direction TOWARDS the light on screen (the film's window is upper left)
    mask     optional HxW 0-1 or uint8: crease only inside it (a wrist, a face, a coat)
    """
    if t <= 0 or strength <= 0:
        return img.copy()
    h, w = img.shape[:2]
    r = width or h / 1250
    taper = taper or 30 * r
    s, d, L = fields(h, w, p0, p1)
    s = np.broadcast_to(s, (h, w))
    band = np.abs(d) < 16 * r
    ys, xs = np.nonzero(band)
    s, d = s[ys, xs], np.broadcast_to(d, (h, w))[ys, xs]
    on = _grown(s, L, t, grow, taper) * strength
    if mask is not None:
        m = mask[ys, xs].astype(np.float32)
        on = on * (m / 255 if mask.dtype == np.uint8 else m)
    v = np.float64(p1) - np.float64(p0)
    lit = np.sign(-v[1] * light[0] + v[0] * light[1]) or 1.0     # which side of the line faces the light
    side = d * (-lit if valley else lit)                          # + = the lit wall of the crease
    px = img[ys, xs, :3].astype(np.float32) / 255
    lum = px @ np.float32([0.114, 0.587, 0.299])
    ink = np.clip((0.34 - lum) / 0.22, 0, 1)
    n1, n2 = noise1(s, 9 * r, seed), noise1(s, 34 * r, seed + 1)
    fine = np.where(noise1(s, 3.2 * r, seed + 2) > 0.52, 1.0, 0.0).astype(np.float32)
    # soft tone: one wall a touch darker, the other a touch lighter, dying off within 14 half-widths
    fall = np.exp(-np.abs(d) / (4.5 * r)) * shade * on * (0.75 + 0.25 * n2)
    dark = np.where(side < 0, fall * 0.42, fall * 0.10)[:, None]
    lite = np.where(side > 0, fall * 0.16, 0)[:, None]
    px = px * (1 - dark * (1 - np.float32([0.78, 0.55, 0.62])))
    px = px + lite * (np.float32(hi) - px) * 0.8
    # hairlines: shadow on one side of the exact line, light on the other, each `r` wide with a clean edge
    aa = lambda c, half: np.clip(half + 0.5 - np.abs(side - c), 0, 1)
    a_lo = aa(-0.75 * r, 0.62 * r) * on * (0.62 + 0.38 * n1)
    px = px * (1 - a_lo[:, None]) + a_lo[:, None] * px * np.float32(lo)
    crack = ink * fine * breaks
    a_hi = aa(0.55 * r, 0.60 * r) * on * np.clip(0.55 + 0.40 * n1 - 0.35 * ink + 0.75 * crack, 0, 0.96)
    # where the crease crosses ink, tiny flakes are missing a little wider than the line itself
    a_hi = np.maximum(a_hi, aa(0.2 * r, (0.5 + 1.1 * n1) * r) * on * crack * 0.8)[:, None]
    px = px * (1 - a_hi) + a_hi * np.float32(hi)
    out = img.copy()
    out[ys, xs, :3] = np.clip(px * 255 + 0.5, 0, 255).astype(np.uint8)
    return out


def light_line(img, p0, p1, t=1.0, core=None, glow=1.0, grow="p0", color=(0.80, 0.95, 1.0), fade=1.0, tip=1.0):
    """The straight line of LIGHT that crosses the sky (s08): white core, warm bloom, a brighter running tip."""
    if t <= 0 or fade <= 0:
        return img.copy()
    h, w = img.shape[:2]
    r = core or h / 1100
    s, d, L = fields(h, w, p0, p1)
    on = _grown(s, L, t, grow, 60 * r) * fade
    ad = np.abs(d)
    a = np.clip(r + 0.5 - ad, 0, 1) + glow * (0.42 * np.exp(-ad / (5 * r)) + 0.16 * np.exp(-ad / (34 * r)))
    a = a * on
    if tip and t < 1:
        q = {"p0": s - t * L, "p1": (L - s) - t * L, "mid": np.abs(s - L / 2) * 2 - t * L}[grow]
        rr = np.sqrt((q * (0.5 if grow == "mid" else 1)) ** 2 + ad ** 2)
        a = a + tip * fade * (0.8 * np.exp(-rr / (7 * r)) + 0.25 * np.exp(-rr / (45 * r)))
    a = np.clip(a, 0, 1)[..., None]
    out = img.copy()
    c = img[..., :3].astype(np.float32) / 255
    c = 1 - (1 - c) * (1 - a * np.float32(color))                  # screen
    out[..., :3] = np.clip(c * 255 + 0.5, 0, 255).astype(np.uint8)
    return out


def slip(img, p0, p1, px, gap=0.0, shadow=0.35, side=1):
    """The two halves slide out of line by `px` pixels along p0 -> p1 (s12). side = which half moves (+1 = the
    right-hand side of p0 -> p1 on screen, -1 = the other). gap opens a dark slit of that many px. Exact to 1/32 px."""
    h, w = img.shape[:2]
    s, d, L = fields(h, w, p0, p1)
    v = (np.float64(p1) - np.float64(p0)) / L
    moved = cv2.warpAffine(img, np.float32([[1, 0, v[0] * px], [0, 1, v[1] * px]]), (w, h), flags=cv2.INTER_CUBIC,
                           borderMode=cv2.BORDER_REPLICATE)
    d = d * side
    a = np.clip(d + 0.5, 0, 1)[..., None]
    out = img.astype(np.float32) * (1 - a) + moved.astype(np.float32) * a
    r = h / 1500
    dark = np.clip(gap / 2 + 0.5 - np.abs(d), 0, 1) if gap > 0 else 0
    soft = shadow * min(1, abs(px) / (3 * r)) * np.exp(-np.maximum(-d, 0) / (3 * r)) * (d < 0)
    k = (1 - np.maximum(dark * 0.92, soft))[..., None]
    out[..., :3] *= k
    return np.clip(out + 0.5, 0, 255).astype(np.uint8)


def main():
    import argparse
    a = argparse.ArgumentParser(description="Draw one crease on a picture.")
    a.add_argument("img"), a.add_argument("out")
    a.add_argument("--line", type=float, nargs=4, required=True, metavar=("X0", "Y0", "X1", "Y1"))
    a.add_argument("--t", type=float, default=1), a.add_argument("--width", type=float)
    a.add_argument("--strength", type=float, default=1), a.add_argument("--ridge", action="store_true")
    a.add_argument("--extend", action="store_true", help="stretch the line to the picture's borders")
    a.add_argument("--slip", type=float, default=0)
    o = a.parse_args()
    im = cv2.imread(o.img, cv2.IMREAD_UNCHANGED)
    if im is None:
        sys.exit(f"cannot read {o.img}")
    p0, p1 = o.line[:2], o.line[2:]
    if o.extend:
        p0, p1 = extend(p0, p1, im.shape[1], im.shape[0])
    if o.slip:
        im = slip(im, p0, p1, o.slip)
    cv2.imwrite(o.out, crease(im, p0, p1, o.t, o.width, o.strength, valley=not o.ridge))


if __name__ == "__main__":
    main()
