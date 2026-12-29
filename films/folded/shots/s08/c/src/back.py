"""The plain back of any picture in Folded: warm cream paper with the front's ink bleeding through.

    from back import make_back, load, save
    back = make_back(load("shots/s11/b/key.png"))          # RGB or RGBA in, same size and channels out
    save("shots/s11/b/key_back.png", back)

    uv run --with numpy --with opencv-python-headless python art/lib/paper_back/back.py FRONT.png OUT.png \
        [--paper plain|skin|cloth] [--strength 1.0] [--ink 1.0] [--stain 1.0] [--seed 1]

REGISTRATION: the result is in FRONT registration. Pixel (x, y) of the back lies exactly behind pixel (x, y) of the front.
Texture the reverse of a turning panel with the SAME coordinates as its front; the 180 degree turn mirrors it by itself.
Only when you show a whole back as a flat still (nothing turned it) flip it once: back[:, ::-1].

How it works: heavy ink lines soak through (thin ones do not), broken by the paper's own mottling, with pooled dots; colour
soaks through as a blurred stain with a faint tide line at its border; everything is multiplied into a drawn sheet of paper.
Deterministic: same input and seed, same pixels, so it never shimmers between frames.
"""
import argparse
from pathlib import Path

import cv2
import numpy as np

HERE = Path(__file__).resolve().parents[4] / "art/lib/paper_back"
PAPERS = {"plain": "plain_back.png", "skin": "skin_back.png", "cloth": "plain_back.png"}
INK = np.array([0.30, 0.17, 0.25], np.float32)  # what black turns into on the far side: sepia violet (RGB)


def load(path):
    a = cv2.imread(str(path), cv2.IMREAD_UNCHANGED)
    if a is None:
        raise FileNotFoundError(path)
    if a.ndim == 2:
        a = cv2.cvtColor(a, cv2.COLOR_GRAY2BGR)
    if a.dtype == np.uint16:
        a = (a / 257).astype(np.uint8)
    return cv2.cvtColor(a, cv2.COLOR_BGRA2RGBA if a.shape[2] == 4 else cv2.COLOR_BGR2RGB)


def save(path, a):
    a = np.asarray(a)
    if a.dtype != np.uint8:
        a = np.clip(a * 255 + 0.5, 0, 255).astype(np.uint8)
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(path), cv2.cvtColor(a, cv2.COLOR_RGBA2BGRA if a.shape[2] == 4 else cv2.COLOR_RGB2BGR))


def _noise(h, w, cell, rng, octaves=3):
    """Smooth noise 0..1, feature size about `cell` px."""
    out, amp, tot = np.zeros((h, w), np.float32), 1.0, 0.0
    for o in range(octaves):
        c = max(1.5, cell / 2**o)
        g = rng.random((int(h / c) + 3, int(w / c) + 3)).astype(np.float32)
        out += amp * cv2.resize(g, (w, h), interpolation=cv2.INTER_CUBIC)
        tot += amp
        amp *= 0.55
    out /= tot
    lo, hi = (float(v) for v in np.percentile(out, [1, 99]))
    return np.clip((out - lo) / (hi - lo + 1e-6), 0, 1).astype(np.float32)


def _smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def _cover(img, h, w):
    """Resize to cover h x w and crop to the centre."""
    s = max(h / img.shape[0], w / img.shape[1])
    if s != 1:
        img = cv2.resize(img, (int(np.ceil(img.shape[1] * s)), int(np.ceil(img.shape[0] * s))),
                         interpolation=cv2.INTER_CUBIC if s > 1 else cv2.INTER_AREA)
    y, x = (img.shape[0] - h) // 2, (img.shape[1] - w) // 2
    return img[y:y + h, x:x + w]


def make_back(front, paper="plain", strength=1.0, ink=1.0, stain=1.0, seed=1, weave=0.0, blank=()):
    """front: HxWx3 or x4 uint8 or 0..1 float RGB(A). paper: a name in PAPERS, a path, or an RGB array.
    strength scales everything, ink only the lines, stain only the colour. weave 0..1 presses a cloth imprint in.
    blank: boxes (x0, y0, x1, y1) as 0..1 fractions where nothing may come through (written words, faces)."""
    f = np.asarray(front)
    f = f.astype(np.float32) / 255 if f.dtype == np.uint8 else f.astype(np.float32)
    h, w = f.shape[:2]
    alpha = f[..., 3] if f.shape[2] == 4 else None
    rgb = f[..., :3]
    u = min(h, w) / 1152  # one unit: a pixel of the 1152 px masters
    rng = np.random.default_rng(seed)
    if alpha is not None:  # do not let whatever hides under the cut-away part bleed in
        m = np.maximum(cv2.GaussianBlur(alpha, (0, 0), 12 * u), 1e-3)[..., None]
        fill = cv2.GaussianBlur(rgb * alpha[..., None], (0, 0), 12 * u) / m
        rgb = rgb * alpha[..., None] + fill * (1 - alpha[..., None])

    if not isinstance(paper, np.ndarray):
        paper = load(HERE / PAPERS[paper] if paper in PAPERS else paper)[..., :3]
    sheet = _cover(paper, h, w)
    sheet = sheet.astype(np.float32) / 255 if sheet.dtype == np.uint8 else sheet.astype(np.float32)

    # the ink wanders a little along the fibres before it comes out on the far side
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    wob = 2.2 * u
    dx = (_noise(h, w, 22 * u, rng) - 0.5) * 2 * wob
    dy = (_noise(h, w, 22 * u, rng) - 0.5) * 2 * wob
    soak = cv2.remap(rgb, xx + dx, yy + dy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    luma = soak @ np.array([0.299, 0.587, 0.114], np.float32)

    # 1. ink: how much darker than its surroundings, plus really black masses at lower weight
    around = cv2.GaussianBlur(luma, (0, 0), 16 * u)
    line = _smooth(around - luma, 0.07, 0.34) * _smooth(0.62 - luma, 0.0, 0.34)
    mass = _smooth(0.24 - cv2.GaussianBlur(luma, (0, 0), 3 * u), 0.0, 0.2)
    heavy = cv2.GaussianBlur(line, (0, 0), 1.6 * u)          # thin hatching fades here, heavy contours survive
    heavy = _smooth(heavy, 0.16, 0.78)
    halo = cv2.GaussianBlur(heavy, (0, 0), 6 * u)
    mott = _noise(h, w, 34 * u, rng, 4)
    grit = _noise(h, w, 3.2 * u, rng, 2)
    through = _smooth(mott, 0.22, 0.72) * (0.55 + 0.45 * _smooth(grit, 0.25, 0.7))   # broken where the paper held
    # pooled dots: random seeds that only show where there was a lot of ink
    seeds = (rng.random((h, w)) < 0.0011 / (u * u)).astype(np.float32)
    dots = cv2.GaussianBlur(seeds, (0, 0), 1.5 * u)
    dots = _smooth(dots, 0.018 / (u * u), 0.05 / (u * u)) * _smooth(cv2.GaussianBlur(line, (0, 0), 5 * u), 0.16, 0.42)
    k = 0.40 * heavy * (0.25 + 0.75 * through) + 0.16 * halo + 0.12 * mass * (0.5 + 0.5 * mott) + 0.34 * dots
    keep = np.ones((h, w), np.float32)
    for x0, y0, x1, y1 in blank:
        keep[int(y0 * h):int(np.ceil(y1 * h)), int(x0 * w):int(np.ceil(x1 * w))] = 0
    keep = cv2.GaussianBlur(keep, (0, 0), 7 * u) if len(blank) else keep
    k = k * ink * strength * keep

    # 2. colour: only the hue soaks, not the darkness
    c = cv2.GaussianBlur(soak, (0, 0), 9 * u)
    c = c / (c.max(axis=2, keepdims=True) + 0.05)
    dens = -np.log(np.clip(c, 0.27, 1.0))                    # absorbance per channel
    sat = dens.max(axis=2)
    dens *= _smooth(sat, 0.15, 1.1)[..., None]               # weak colour never makes it through
    # blue and green have to fight the warm paper, orange disappears into it: even them out
    dens *= np.array([0.74, 0.86, 0.55], np.float32)
    dens[..., 2] += 0.10 * dens[..., 0]                      # blue comes out dusty, towards lilac, never cyan
    pool = 0.15 + 1.1 * _smooth(_noise(h, w, 170 * u, rng, 4), 0.2, 0.85)   # uneven: some areas stay clean paper
    wide = cv2.GaussianBlur(sat, (0, 0), 7 * u)
    tide = cv2.magnitude(cv2.Sobel(wide, cv2.CV_32F, 1, 0), cv2.Sobel(wide, cv2.CV_32F, 0, 1)) * u
    tide = _smooth(tide, 0.035, 0.16) * _smooth(_noise(h, w, 60 * u, rng, 3), 0.45, 0.85)
    a = dens * ((0.21 * pool + 0.14 * tide) * (0.35 + 0.65 * keep))[..., None] * stain * strength

    out = sheet * np.exp(-a) * np.exp(np.log(INK) * np.clip(k, 0, 1.2)[..., None])

    if weave > 0:                                            # the imprint of woven cloth pressed into the paper
        p = 5.0 * u
        t = np.sin(2 * np.pi * (xx + yy) / p) * np.sin(2 * np.pi * (xx - yy) / p)
        out *= 1 - weave * 0.10 * (0.4 + 0.6 * mott[..., None]) * np.clip(t, 0, 1)[..., None]

    out = np.clip(out, 0, 1)
    if alpha is not None:
        out = np.dstack([out, alpha])
    return np.clip(out * 255 + 0.5, 0, 255).astype(np.uint8)


if __name__ == "__main__":
    p = argparse.ArgumentParser(description="plain back of a picture, ink bleeding through, in front registration")
    p.add_argument("front")
    p.add_argument("out")
    p.add_argument("--paper", default="plain")
    p.add_argument("--strength", type=float, default=1.0)
    p.add_argument("--ink", type=float, default=1.0)
    p.add_argument("--stain", type=float, default=1.0)
    p.add_argument("--weave", type=float, default=0.0)
    p.add_argument("--seed", type=int, default=1)
    p.add_argument("--mirror", action="store_true", help="flip left-right: for showing the whole back as a flat still")
    a = p.parse_args()
    b = make_back(load(a.front), a.paper, a.strength, a.ink, a.stain, a.seed, a.weave)
    save(a.out, b[:, ::-1] if a.mirror else b)
    print(a.out, b.shape)
