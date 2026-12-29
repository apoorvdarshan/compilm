"""s09b, the whole shot: a commuter notices the crease in her dress, smooths it, bows along it and is folded to a square.
  python shot.py pick            all frames, 1080x1920, to work/fr/ and pick.mp4
  python shot.py test 0 12 30    those frames at 540x960, one sheet: work/test_N.jpg"""
import os
import subprocess
import sys
sys.path[:0] = ["shots/s09/b/src", "art/lib/dust_light"]
import cv2
import numpy as np
import stand
from stand import W0, S, TX, TY, rd, Light
from fold import _Texture, ease_fold
from crease import crease, light_line
import layers as ly
import dust_light as dl

cv2.setNumThreads(2)
CY0 = 1023.5                                     # the crease, in cut-out px (exactly half of her)
XL, XR = 236.0, 916.0                            # where the crease leaves the skirt
N = 90
mode = sys.argv[1]
FULL = mode == "pick"
stand.OUT = OUT = (1080, 1920) if FULL else (540, 960)
Q = OUT[0] / 1080

# ------------------------------------------------------------------ timing (frames of the shot, 24 a second)
DRAW = (0, 9)                                    # the crease draws itself across the skirt
LOOK = 7                                         # she sees it
HANDS = [(10, -11), (12, -5), (14, 4), (16, 12), (18, 17)]       # both hands on it, smoothing outwards
BACK = 20                                        # it is there again
UP = 23                                          # hands folded, eyes to us
SHUT = 27                                        # eyes shut
FOLDS = [(29, 9), (40, 4), (45, 4), (50, 5)]     # start and length of the four folds
LAND = 55
WOBBLE = {55: 5.0, 56: 5.0, 57: -2.6, 58: -2.6, 59: 1.2, 60: 1.2}
TIP = 72                                         # after the picked window: it falls flat, like the others
ANG = {9: [9, 24, 46, 74, 104, 133, 157, 173, 180], 4: [38, 98, 152, 180], 5: [26, 72, 118, 158, 180]}


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def camera(f):
    """Plate px -> output px. Close and still while she is a person; it steps back as she bows."""
    e = smooth(28, 46, f)
    z = 1.50 + (1.17 - 1.50) * e + 0.012 * smooth(46, 90, f)
    cx = 563 + (590 - 563) * e                   # plate point that sits in the middle of the frame ...
    py, sy = 1018.0 + (1581 - 1018) * e, 1092.0 + (1560 - 1092) * e          # ... and plate y -> its height on a 2048 frame
    k = OUT[0] / 1152
    return np.array([[k * z, 0, k * (576 - z * cx)], [0, k * z, k * (sy - z * py)], [0, 0, 1]])


# ------------------------------------------------------------------ drawings
clean = rd(W0 + "clean_v.png")
back = rd(W0 + "back_fit.png")
base, down, shut = rd(W0 + "cut_v.png"), rd(W0 + "face_down.png"), rd(W0 + "face_shut.png")
body, sleeves, arm = rd(W0 + "body.png"), rd(W0 + "sleeves.png"), ly.load_arms()
ONE = np.ones(base.shape[:2], np.float32)
yy, xx = np.mgrid[0:2048, 0:1152].astype(np.float32)


def crop_alpha(im):
    """No half-transparent haze round the curls: the model's cut leaves a pale veil there."""
    a = im[..., 3].astype(np.float32) / 255
    im = im.copy()
    im[..., 3] = (np.clip((a - .30) / .55, 0, 1) * 255 + .5).astype(np.uint8)
    return im


def creased(im, t, hide=None, cloth=None):
    """The crease on the cloth: a dead-straight line, and the half below it a touch turned from the light.
    hide = half width (px from the middle) that her hands have just smoothed away."""
    if t <= 0:
        return im
    m = im[..., 3].astype(np.float32) / 255
    if cloth is not None:
        m = m * cloth
    if hide:
        m = m * np.clip((np.abs(xx - 576) - hide) / 10, 0, 1)
    out = im.copy()
    tip = XL + (XR - XL) * t
    d = yy - CY0
    fall = (d > 0) * np.exp(-np.maximum(d, 0) / 70) * np.clip((tip - xx) / 24, 0, 1) * m
    k = 1 - fall[..., None] * np.float32([.30, .56, .50])
    lift = (d <= 0) * np.exp(np.minimum(d, 0) / 20) * np.clip((tip - xx) / 24, 0, 1) * m
    c = out[..., :3].astype(np.float32) * k
    c = c + (np.float32([150, 226, 255]) - c) * (lift * .42)[..., None]
    out[..., :3] = np.clip(c + .5, 0, 255).astype(np.uint8)
    out = crease(out, (XL, CY0), (XR, CY0), t, width=4.2, strength=1.0, shade=1.0, mask=m, seed=4)
    if t < 1:                                    # it draws itself with a point of light
        g = light_line(out, (XL, CY0), (XR, CY0), t, core=1.4, glow=.5, tip=1.0)
        out[..., :3] = np.clip(out[..., :3] + (g[..., :3].astype(np.float32) - out[..., :3]) * np.maximum(m, .0)[..., None] + .5,
                               0, 255).astype(np.uint8)
    return out


def wind(im, f):
    """Curls and hem move on threes; the air leaves her when she bows."""
    amp = 1 - smooth(SHUT - 2, SHUT + 2, f)
    if amp <= 0:
        return im
    p = 2 * np.pi * (f // 3 * 3) / 30
    r = np.hypot((xx - 572) * 1.0, (yy - 200) * .92)
    hair = smooth(112, 178, r) * (1 - smooth(300, 345, yy)) * np.where(yy > 285, .4, 1)
    dx = hair * (7.0 * np.sin(p + yy / 46) + 3.0 * np.sin(2 * p + yy / 21))
    dy = hair * 3.0 * np.sin(p + 1.1 + xx / 40)
    hem = smooth(1080, 1560, yy) * smooth(120, 420, np.abs(xx - 576)) * (yy < 1640)
    dx = dx + hem * (9.0 * np.sin(p - .6 + xx / 170))
    dy = dy + hem * (6.0 * np.sin(p + .7 + xx / 120))
    q = im.astype(np.float32)
    q[..., :3] *= q[..., 3:] / 255
    q = cv2.remap(q, np.float32(xx + dx * amp), np.float32(yy + dy * amp), cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT)
    a = np.clip(q[..., 3:], 0, 255)
    return np.clip(np.dstack([q[..., :3] / np.maximum(a / 255, 1e-3), a]) + .5, 0, 255).astype(np.uint8)


NOT_ARMS = 1 - cv2.GaussianBlur(((body.astype(int) - base.astype(int)).__abs__().sum(2) > 30).astype(np.uint8) * 255, (0, 0), .8) / 255.


def drawing(f):
    """Her front, frame f, before the bow."""
    f = f // 2 * 2 if f < UP else f
    hand = [d for a, d in HANDS if f >= a] if f < UP else []
    if f < BACK:
        t = float(np.clip((f + 1.6 - DRAW[0]) / (DRAW[1] - DRAW[0]), 0, 1))
    else:
        t = 1.0
    if hand:
        d = hand[-1]
        reach = 576 - 443 + np.sin(np.radians(d)) * 470
        hide = None if f >= BACK or d < -8 else max(0, reach - 20)
        im = creased(body, t, hide=hide)
        a, b = down[..., 3:] / 255., 0
        im[:345] = down[:345]
        for s in "lr":
            im = ly.over(im, ly.arm_layer(arm[s], s, d), ONE)
        im = ly.over(im, sleeves, ONE)
    else:
        src = base if f < LOOK else down if f < UP else base if f < SHUT else shut
        im = creased(src, t, cloth=NOT_ARMS if f < SHUT else None)
    return wind(crop_alpha(im), f)


# ------------------------------------------------------------------ the sheet
stand.LIGHT = Light(toward=(-0.62, -0.56, 0.55), shade=(0.94, 0.60, 0.70), warm=(1.00, 1.18, 1.30), shadow=(0.80, 0.46, 0.56), soft=2,
                    through=0.0, glint=0.0, hatch=0.7)
fold_front = creased(crop_alpha(shut), 1.0)
P = stand.paper(fold_front, crop_alpha(back), ss=2 if FULL else 1, th=4.0)
P.scene.edge = np.float32([46, 30, 36]) / 255    # paper edge in ink: no pale fringe round the curls
P.scene.pen_w = 1.7 * Q
FRONT_TEX = None


def figure(f, A):
    sc = P.scene
    sc.lean = stand.lean(0)
    if f < FOLDS[0][0]:
        im = drawing(f)
        fs = [__import__("copy").copy(x) for x in P.states[0]]
        for x in fs:
            x.M = x.M.copy()
        keep = sc.tex
        P._key = None
        sc.tex = _Texture(im[..., :3], sc.back, im[..., 3])
        r = sc.draw(fs, A)
        sc.tex = keep
        return r
    k, deg = 0, 0
    for i, (a, n) in enumerate(FOLDS):
        if f >= a:
            k, deg = i, ANG[n][min(f - a, n - 1)]
    if f in WOBBLE:
        sc.lean = stand.lean(WOBBLE[f])
    if f >= TIP:
        g = [4, 11, 22, 38, 60, 90]
        sc.lean = stand.lean(g[min(f - TIP, 5)])
    return sc.draw(stand.facets(P, k, deg), A)


# ------------------------------------------------------------------ the world behind
def sea(im, f):
    """The water glitters on threes: rows of the painting slide a little against each other, flecks flare and die."""
    x0, y0, x1, y1 = 556, 492, 840, 672
    p = f // 3
    r = im[y0:y1, x0:x1].astype(np.float32)
    h, w = r.shape[:2]
    Y, X = np.mgrid[0:h, 0:w].astype(np.float32)
    ph = 2 * np.pi * p / 8
    dx = (1.2 + 2.6 * Y / h) * np.sin(Y * .55 + ph + 1.7 * np.sin(X / 37))
    m = cv2.remap(r, np.float32(X + dx), np.float32(Y + .5 * np.sin(X / 9 + ph)), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    b, g, rr = r[..., 0], r[..., 1], r[..., 2]
    water = ((b > rr - 6) | ((rr > 205) & (g > 150))).astype(np.float32)             # blue, or a gold fleck on it
    zone = np.zeros((h, w), np.uint8)
    cv2.fillPoly(zone, [np.int32([(1, 13), (170, 13), (180, 40), (236, 48), (280, 50), (280, 118), (1, 126)])], 255)
    zone = cv2.GaussianBlur(zone, (0, 0), 3).astype(np.float32) / 255
    water = cv2.GaussianBlur(cv2.erode(cv2.dilate(water, np.ones((5, 5))), np.ones((5, 5))), (0, 0), 1) * zone
    rng = np.random.default_rng(100 + p % 8)
    fl = cv2.resize((rng.random((h // 5, w // 11)) > .8).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC)
    gold = np.clip((m[..., 2] - 175) / 60, 0, 1) * np.clip(fl, 0, 1) * .55
    m = m + (np.float32([196, 238, 255]) - m) * gold[..., None]
    out = im.copy()
    out[y0:y1, x0:x1] = np.clip(r + (m - r) * water[..., None] + .5, 0, 255).astype(np.uint8)
    return out


def frame(f):
    A = camera(f)
    bg = cv2.warpPerspective(sea(clean, f), A, OUT, flags=cv2.INTER_CUBIC)
    if A[0, 0] / Q > 1.0:                                      # the plate is enlarged here: give its pen lines their edge back
        g = cv2.GaussianBlur(bg, (0, 0), 1.6 * Q)
        bg = cv2.addWeighted(bg, 1.45, g, -.45, 0)
    pm, a, sh = figure(f, A)
    im = stand.compose(bg, pm, a, sh)
    spec = [("dust_fine", .8)]
    opts = {}
    land = LAND if f < TIP else TIP + 5
    if f >= land:
        gy = (A @ np.array([TX + 576 * S, TY + stand.G * S, 1]))[:2] / OUT
        spec.append(("dust_puff", .9))
        opts["dust_puff"] = {"at": (float(gy[0]), float(gy[1])), "width": .30, "step": 1, "start": 0}
        im = dl.comp(im, f + 20, [spec[0]])
        return dl.comp(im, f - land, [spec[1]], opts=opts)
    return dl.comp(im, f + 20, spec)


if __name__ == "__main__":
    if FULL:
        d = W0 + "fr/"
        os.makedirs(d, exist_ok=True)
        todo = range(N) if len(sys.argv) < 3 else range(int(sys.argv[2]), int(sys.argv[3]))
        for f in todo:
            cv2.imwrite(d + f"{f:03d}.png", frame(f))
            print(f, flush=True)
    else:
        fs = [int(v) for v in sys.argv[3:]]
        ims = [np.ascontiguousarray(frame(f)) for f in fs]
        for f, i in zip(fs, ims):
            cv2.putText(i, str(f), (10, 40), 0, 1.1, (255, 255, 255), 5), cv2.putText(i, str(f), (10, 40), 0, 1.1, (0, 0, 0), 2)
        c = 8 if len(ims) > 8 else len(ims)
        while len(ims) % c:
            ims.append(np.zeros_like(ims[0]))
        cv2.imwrite(W0 + sys.argv[2], np.vstack([np.hstack(ims[i:i + c]) for i in range(0, len(ims), c)]))
