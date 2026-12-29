#!/usr/bin/env -S uv run --no-project --with numpy --with opencv-python-headless python
"""Dust and light for Folded: loopable layers with alpha, made in code to match the paint in art/look/.

Every layer loops seamlessly over 96 frames (4 s at 24 fps) and can be drawn at any size, angle and place.

  D=art/lib/dust_light/dust_light.py                                               (run it directly, it fetches what it needs)
  $D apply --in key.png --out x.mp4 --layers beams:0.6,dust_beam --seconds 2.5     put layers on a still or a clip
  $D build [--only dust_beam]                                                      write the ProRes 4444 files
  $D sheet                                                                         write sheet.jpg
  $D check                                                                         measure loop seams, alpha, flashes

In Python:
  import sys; sys.path.insert(0, "art/lib/dust_light"); import dust_light as dl
  out = dl.comp(bgr_uint8, f, "dust_beam:0.9,beams:0.5", mask=None, lit="auto")    # one finished frame
  colour, alpha, mode = dl.layer("dust_beam", f, 1080, 1920, angle=38)             # straight RGB 0..1, alpha 0..1
"""
import argparse, functools, os, subprocess, sys
import cv2
import numpy as np

T = 96                      # frames in a loop
FPS = 24
HERE = os.path.dirname(os.path.abspath(__file__))
ANGLE = 38.0                # the film's light falls from upper left to lower right at about this many degrees

# Paint, sampled from art/look/hook.png (RGB 0..1)
GOLD = np.array([1.00, 0.80, 0.40], np.float32)      # the bright motes
CREAM = np.array([1.00, 0.93, 0.72], np.float32)     # the few brightest
EMBER = np.array([0.93, 0.52, 0.20], np.float32)     # faint far motes
AMBER = np.array([1.00, 0.62, 0.22], np.float32)     # light in the air
ROSE = np.array([0.98, 0.50, 0.42], np.float32)      # outer edge of a glow
LIT = np.array([2.25, 2.14, 0.94], np.float32)       # shadowed wood times this = sunlit wood
SUNNY = np.array([1.30, 1.24, 1.06], np.float32)   # sunlit paint in still more sun
COOL = np.array([1.58, 1.46, 1.36], np.float32)      # the same sun on navy, teal and black hair: they keep their hue
COOL_SUNNY = np.array([1.20, 1.15, 1.08], np.float32)
SHADE = np.array([0.51, 0.45, 0.86], np.float32)     # sunlit wood times this = violet shadow


# ---------------------------------------------------------------- small tools
def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


@functools.lru_cache(maxsize=64)
def noise1(n, sigma, seed):
    """1D noise, mean 0, rms 1, wraps round."""
    r = np.random.default_rng(seed).standard_normal(n)
    k = np.fft.rfftfreq(n)
    v = np.fft.irfft(np.fft.rfft(r) * np.exp(-2 * (np.pi * k * sigma) ** 2), n)
    return (v / v.std()).astype(np.float32)


@functools.lru_cache(maxsize=32)
def noise2(h, w, sy, sx, seed):
    """2D noise, mean 0, rms 1, wraps round."""
    r = np.random.default_rng(seed).standard_normal((h, w))
    ky, kx = np.fft.fftfreq(h)[:, None], np.fft.rfftfreq(w)[None]
    v = np.fft.irfft2(np.fft.rfft2(r) * np.exp(-2 * np.pi ** 2 * ((ky * sy) ** 2 + (kx * sx) ** 2)), (h, w))
    return (v / v.std()).astype(np.float32)


def loop_noise(u, phase, sigma, seed, n=8192):
    """1D noise at u that changes with time and comes back exactly after phase 1."""
    i = np.clip(u + n // 2, 0, n - 2)
    j = i.astype(np.int32)
    fr = (i - j).astype(np.float32)
    c, s = np.cos(2 * np.pi * phase), np.sin(2 * np.pi * phase)
    v = noise1(n, sigma, seed) * c + noise1(n, sigma, seed + 1) * s
    return v[j] * (1 - fr) + v[j + 1] * fr


@functools.lru_cache(maxsize=8)
def _uv(w, h, angle, ox, oy):
    """u across the light, v along it, in pixels of a 1080-wide frame, from the point (ox, oy)."""
    s = w / 1080.0
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    x, y = (x + .5) / s - ox, (y + .5) / s - oy
    a = np.radians(angle)
    return -x * np.sin(a) + y * np.cos(a), x * np.cos(a) + y * np.sin(a)


@functools.lru_cache(maxsize=8)
def _brush(w, h, angle):
    """Dry-brush streaks that lie along the light and stay still on the picture (rms 1)."""
    u, v = _uv(w, h, angle, 0, 0)
    tile = noise2(1024, 1024, 1.6, 34, 5) * .75 + noise2(1024, 1024, 5, 90, 6) * .65
    return cv2.remap(tile, np.mod(v * .5, 1023).astype(np.float32), np.mod(u, 1023).astype(np.float32),
                     cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)


@functools.lru_cache(maxsize=8)
def _grain(w, h):
    """Wood-like horizontal grain: breaks the edge of light lying on a surface, as in the paintings."""
    s = w / 1080.0
    big = noise2(1920, 1080, 1.3, 26, 11) * .8 + noise2(1920, 1080, 6, 14, 12) * .5
    return cv2.resize(big, (w, h), interpolation=cv2.INTER_LINEAR) if s != 1 or h != 1920 else big


# ---------------------------------------------------------------- dust
@functools.lru_cache(maxsize=1)
def _stamps():
    """Hand-made dabs: 10 blobs, 6 lint strokes, 4 soft out-of-focus dabs, each at four sizes."""
    rng = np.random.default_rng(3)
    out = {"dab": [], "lint": [], "soft": []}

    def levels(img):
        res = []
        for n in (64, 32, 16, 8):
            res.append(cv2.resize(img, (n, n), interpolation=cv2.INTER_AREA))
        return res

    n = 256
    for i in range(10):
        k = rng.integers(7, 11)
        a = np.sort(rng.uniform(0, 2 * np.pi, k) * .25 + np.arange(k) * 2 * np.pi / k)
        r = rng.uniform(.72, 1.05, k) * n * .33
        asp = rng.uniform(.62, 1.0)
        p = np.stack([n / 2 + np.cos(a) * r, n / 2 + np.sin(a) * r * asp], 1)
        m = np.zeros((n, n), np.float32)
        cv2.fillPoly(m, [np.round(p * 16).astype(np.int32)], 1.0, cv2.LINE_AA, 4)
        m = cv2.GaussianBlur(m, (0, 0), n * .045)
        out["dab"].append(levels(np.clip(smooth(.28, .62, m), 0, 1)))
    for i in range(6):
        t = np.linspace(-1, 1, 40)
        bend, hook = rng.uniform(.25, .7), rng.uniform(-.35, .35)
        x, y = n / 2 + t * n * .40, n / 2 + (t * t - .5) * n * .3 * bend + t ** 3 * n * .18 * hook
        m = np.zeros((n, n), np.float32)
        for j in range(39):
            th = max(2, int(n * .075 * (1 - .75 * abs(t[j]))))
            cv2.line(m, (int(x[j] * 16), int(y[j] * 16)), (int(x[j + 1] * 16), int(y[j + 1] * 16)), 1.0, th, cv2.LINE_AA, 4)
        out["lint"].append(levels(cv2.GaussianBlur(m, (0, 0), 2)))
    yy, xx = np.mgrid[0:n, 0:n].astype(np.float32)
    for i in range(4):
        e = rng.uniform(.86, 1.0)
        ang = rng.uniform(0, np.pi)
        dx, dy = (xx - n / 2) / (n * .36), (yy - n / 2) / (n * .36)
        q = np.hypot(dx * np.cos(ang) + dy * np.sin(ang), (-dx * np.sin(ang) + dy * np.cos(ang)) / e)
        disc = 1 - smooth(.70, 1.12, q)
        rim = np.exp(-((q - .80) / .13) ** 2) * .28
        out["soft"].append(levels(np.clip(disc * .72 + rim, 0, 1).astype(np.float32)))
    return out


@functools.lru_cache(maxsize=4)
def _flow(seed):
    """Still air currents: a smooth field without sinks (curl of noise), rms speed 1, on a 270 x 480 grid."""
    psi = noise2(720, 540, 62, 62, seed) + .42 * noise2(720, 540, 24, 24, seed + 1)
    vy, vx = -np.gradient(psi, axis=1), np.gradient(psi, axis=0)
    k = np.sqrt((vx ** 2 + vy ** 2).mean())
    return vx / k, vy / k


KINDS = {
    # n motes, share of (far, mid, near), radius ranges, drift px per frame, own motion, life in loops, how tight in the beam
    "dust_beam":  dict(n=340, mix=(.54, .43, .03), r=((1.2, 2.4), (2.4, 6.4), (8, 14)), wind=(.22, -.05), own=.50, life=2, tight=.75, seed=21),
    "dust_fine":  dict(n=460, mix=(.84, .16, .00), r=((.9, 1.7), (1.6, 3.4), (4, 6)), wind=(.12, -.05), own=.30, life=2, tight=.70, seed=22),
    "dust_close": dict(n=150, mix=(.40, .43, .17), r=((1.4, 2.8), (3.0, 7.6), (11, 26)), wind=(.34, -.12), own=.72, life=2, tight=.45, seed=23),
}


@functools.lru_cache(maxsize=8)
def _motes(kind, count, seed, angle, region):
    k = KINDS[kind]
    rng = np.random.default_rng(k["seed"] + 100 * seed)
    n = int(round(k["n"] * count / k["life"]))                         # generations overlap, so the screen holds n
    L = k["life"] * T
    x0, y0, x1, y1 = region
    a = np.radians(angle)
    p = np.stack([rng.uniform(x0 - 60, x1 + 60, n), rng.uniform(y0 - 60, y1 + 60, n)], 1)
    # pull a share of them towards the centre lines of the light, so they gather in the shafts
    pull = rng.random(n) < k["tight"]
    u = -p[:, 0] * np.sin(a) + p[:, 1] * np.cos(a)
    c = np.array([s[0] for s in SLATS])
    near = c[np.abs(u[:, None] - c[None]).argmin(1)]
    du = (near + rng.normal(0, 46, n) - u) * pull * .8
    p += np.stack([-np.sin(a) * du, np.cos(a) * du], 1)
    layer = rng.choice(3, n, p=k["mix"])
    lo, hi = np.array(k["r"])[layer].T
    rad = lo + (hi - lo) * rng.random(n) ** 2.1
    par = np.array([.65, 1.0, 1.7])[layer]
    fx, fy = _flow(40 + seed)
    path = np.empty((L, n, 2), np.float32)
    q = p.copy()
    q -= np.array(k["wind"]) * par[:, None] * L / 2
    vel = np.zeros_like(q)
    for t in range(L):
        ix = np.mod(q[:, 0] / 4, 539).astype(int)
        iy = np.mod(q[:, 1] / 4, 719).astype(int)
        want = np.stack([fx[iy, ix], fy[iy, ix]], 1) * k["own"] + np.array(k["wind"])
        vel += (want * par[:, None] - vel) * (1.0 if t == 0 else .08)
        path[t] = q
        q = q + vel
    lint = (rng.random(n) < .11) & (layer == 1)
    return dict(L=L, path=path, r=rad * np.where(lint, 2.6, 1), layer=layer, lint=lint, birth=rng.integers(0, L, n),
                stamp=rng.integers(0, 1000, n), spin=rng.uniform(-.03, .03, n), rot=rng.uniform(0, 6.28, n),
                asp=rng.uniform(.7, 1, n), tone=rng.random(n), glint=rng.uniform(0, 6.28, (n, 2)),
                rate=rng.uniform(.6, 1.7, n), pow=rng.random(n))


def _paste(L, A, st, x, y, r, rot, asp, col, a):
    """Paint one dab over premultiplied L, A."""
    h, w = A.shape
    R = int(np.ceil(r * 1.6)) + 2
    xi, yi = int(np.floor(x)), int(np.floor(y))
    X0, Y0, X1, Y1 = max(xi - R, 0), max(yi - R, 0), min(xi + R + 1, w), min(yi + R + 1, h)
    if X0 >= X1 or Y0 >= Y1:
        return
    m = next((s for s in reversed(st) if s.shape[0] >= 2.4 * r), st[0])
    n = m.shape[0]
    g = 2 * r / (n * .72)                                  # one stamp pixel in picture pixels
    c, s = np.cos(rot) / g, np.sin(rot) / g
    M = np.array([[c, s, 0], [-s / asp, c / asp, 0]], np.float32)
    ox, oy = X0 - x + .5, Y0 - y + .5
    M[0, 2] = M[0, 0] * ox + M[0, 1] * oy + n / 2 - .5
    M[1, 2] = M[1, 0] * ox + M[1, 1] * oy + n / 2 - .5
    d = cv2.warpAffine(m, M, (X1 - X0, Y1 - Y0), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP) * a
    A[Y0:Y1, X0:X1] = A[Y0:Y1, X0:X1] * (1 - d) + d
    L[Y0:Y1, X0:X1] = L[Y0:Y1, X0:X1] * (1 - d[..., None]) + d[..., None] * col


def _finish(L, A, spark, s):
    """Add the little breath of light round the brightest motes, then return straight colour and alpha."""
    if spark is not None and spark.max() > 0:
        g = cv2.GaussianBlur(spark, (0, 0), 2.6 * s) * 26 * s * s + cv2.GaussianBlur(spark, (0, 0), 7 * s) * 48 * s * s
        g = np.clip(cv2.resize(g, (A.shape[1], A.shape[0]), interpolation=cv2.INTER_LINEAR), 0, .5) * (1 - A)
        L = L + g[..., None] * AMBER
        A = A + g
    col = np.where(A[..., None] > 1e-4, L / np.maximum(A, 1e-4)[..., None], GOLD)
    return np.clip(col, 0, 1).astype(np.float32), np.clip(A, 0, 1).astype(np.float32)


def _look(tone, layer, bright):
    if layer == 0:
        return EMBER * (1 - tone * .8) + GOLD * tone * .8
    if layer == 2:
        return AMBER * (1 - tone * .5) + CREAM * tone * .5
    return GOLD * (1 - bright) + CREAM * bright


def _sample(lit, x, y, w, h):
    if lit is None:
        return 1.0
    i = min(max(int(y / h * lit.shape[0]), 0), lit.shape[0] - 1)
    j = min(max(int(x / w * lit.shape[1]), 0), lit.shape[1] - 1)
    return float(lit[i, j])


def dust(kind, f, w, h, angle=ANGLE, count=1.0, seed=0, lit=None, gate=True, size=1.0, speed=1.0, **_):
    """Motes in the air. lit: a small map 0..1 of where light falls; motes brighten as they cross it."""
    s = w / 1080.0
    m = _motes(kind, count, seed, angle, (0, 0, 1080, int(h / s)))
    L = np.zeros((h, w, 3), np.float32)
    A = np.zeros((h, w), np.float32)
    sp = np.zeros((h // 4 + 1, w // 4 + 1), np.float32)
    S = _stamps()
    a0 = np.radians(angle)
    gens = [(i, g) for i in np.argsort(m["layer"], kind="stable") for g in range(m["L"] // T)]
    for i, gen in gens:                                                # a mote older than one loop is met again by its younger self
        age = (f + m["birth"][i] + gen * T) % m["L"]
        z = age / m["L"]
        fade = min(1, z / .16, (1 - z) / .16)
        if fade <= 0:
            continue
        x, y = m["path"][age, i]
        if speed != 1:
            x, y = m["path"][m["L"] // 2, i] + (m["path"][age, i] - m["path"][m["L"] // 2, i]) * speed
        lay, r = m["layer"][i], m["r"][i] * size
        # tumbling: each mote turns its flat side to the sun now and then
        q = age / 24 * m["rate"][i]
        g = .5 + .5 * np.sin(q * 1.9 + m["glint"][i, 0]) * np.cos(q * .83 + m["glint"][i, 1])
        bright = g ** 3
        a = {0: .50 + .45 * g, 1: .62 + .38 * g, 2: .15 + .10 * g}[int(lay)] * (.62 + .38 * m["pow"][i])
        if gate:
            u = -x * np.sin(a0) + y * np.cos(a0)
            v = x * np.cos(a0) + y * np.sin(a0)
            inside = max(np.exp(-((u - c) / (wd * .62)) ** 4) * k for c, wd, k in SLATS)
            a *= .20 + .80 * inside * float(1 - .55 * smooth(900, 2100, v))
        a *= .10 + .90 * _sample(lit, x * s, y * s, w, h) if lit is not None else 1
        a *= smooth(0, 1, fade)
        if a < .02:
            continue
        bank = S["lint" if m["lint"][i] else "soft" if lay == 2 else "dab"]
        rot = m["rot"][i] + m["spin"][i] * age
        _paste(L, A, bank[m["stamp"][i] % len(bank)], x * s, y * s, max(r * s, .55), rot, m["asp"][i],
               _look(m["tone"][i], lay, bright), a * min(1, (r * s / .55)))
        if lay == 1 and not m["lint"][i]:
            X, Y = int(x * s / 4), int(y * s / 4)
            if 0 <= X < sp.shape[1] and 0 <= Y < sp.shape[0]:
                sp[Y, X] += a * bright * r / 3.0
    return (*_finish(L, A, sp, s), "over")


def dust_pull(f, w, h, at=(.5, .72), count=1.0, seed=0, lit=None, size=1.0, **_):
    """The air is drawn towards one point (at, as fractions of the frame): slow, then quick, thin streaks near the end."""
    s, HH = w / 1080.0, h / (w / 1080.0)
    rng = np.random.default_rng(900 + seed)
    n = int(300 * count)
    cx, cy = at[0] * 1080, at[1] * HH
    ang, R0 = rng.uniform(0, 2 * np.pi, n), 160 + 1250 * rng.random(n) ** .7
    birth, life = rng.integers(0, T, n), rng.choice([T // 2, T], n, p=[.45, .55])
    rad, tone, st, curl = (1.7 + 3.6 * rng.random(n) ** 1.8) * size, rng.random(n), rng.integers(0, 10, n), rng.uniform(.15, .55, n)
    L, A = np.zeros((h, w, 3), np.float32), np.zeros((h, w), np.float32)
    sp = np.zeros((h // 4 + 1, w // 4 + 1), np.float32)
    S = _stamps()["dab"]

    def pos(i, z):
        k = 1 - .86 * z ** 2.4
        b = ang[i] + curl[i] * z ** 2
        return cx + np.cos(b) * R0[i] * k, cy + np.sin(b) * R0[i] * k

    for i in range(n):
        z = ((f + birth[i]) % life[i]) / life[i]
        a = min(1, z / .22, (1 - z) / .12) * (.62 + .38 * tone[i])
        x, y = pos(i, z)
        x2, y2 = pos(i, max(z - 1.6 / life[i], 0))
        if lit is not None:
            a *= .50 + .50 * _sample(lit, x * s, y * s, w, h)
        if a < .02:
            continue
        d = np.hypot(x - x2, y - y2)
        r = rad[i]
        stretch = max(1, min(1.5 * d / (2 * r), 11))              # drawn as a short streak once it is quick
        _paste(L, A, S[st[i]], (x + x2) / 2 * s, (y + y2) / 2 * s, max(r * stretch * s, .55), np.arctan2(y - y2, x - x2),
               1 / stretch, GOLD * (1 - tone[i] * .7) + CREAM * tone[i] * .7, a)
        X, Y = int(x * s / 4), int(y * s / 4)
        if 0 <= X < sp.shape[1] and 0 <= Y < sp.shape[0]:
            sp[Y, X] += a * tone[i] ** 3 * .3
    return (*_finish(L, A, sp, s), "over")


def dust_puff(f, w, h, at=(.5, .62), width=.42, tilt=0, count=1.0, seed=0, lit=None, size=1.0, start=4, **_):
    """Something flat has just landed: a low puff leaves both ends of a line (centre at, width as a fraction). Once per loop."""
    s, HH = w / 1080.0, h / (w / 1080.0)
    rng = np.random.default_rng(700 + seed)
    n = int(330 * count)
    side = rng.choice([-1, 1], n)
    along = rng.random(n) ** .32
    ct, st_ = np.cos(np.radians(tilt)), np.sin(np.radians(tilt))
    run = side * along * width * 540
    x0, y0 = at[0] * 1080 + run * ct, at[1] * HH + run * st_ + rng.normal(0, 5, n)
    out, up = side * rng.gamma(2.0, 9.5, n) * (.15 + along ** 3), -rng.gamma(1.8, 3.0, n)
    vx, vy = out * ct, out * st_ + up
    delay, life = rng.integers(0, 4, n), rng.uniform(26, 78, n)
    rad, tone, st = (1.4 + 4.0 * rng.random(n) ** 2.4) * size, rng.random(n), rng.integers(0, 10, n)
    fx, fy = _flow(77)
    L, A = np.zeros((h, w, 3), np.float32), np.zeros((h, w), np.float32)
    sp = np.zeros((h // 4 + 1, w // 4 + 1), np.float32)
    S = _stamps()["dab"]
    for i in range(n):
        t = f - start - delay[i]
        if t < 0 or t >= life[i]:
            continue
        z, drag = t / life[i], 1 - np.exp(-t / 7.0)
        j, k = int(y0[i] / 4) % 719, int(x0[i] / 4) % 539
        x = x0[i] + vx[i] * 7 * drag + fx[j, k] * t * .35 + .12 * t
        y = y0[i] + vy[i] * 7 * drag - .10 * t + fy[j, k] * t * .25
        a = min(1, (t + 1) / 2) * (1 - z) ** .8 * (.5 + .5 * tone[i])
        if lit is not None:
            a *= .55 + .45 * _sample(lit, x * s, y * s, w, h)
        if a < .02:
            continue
        v = np.hypot(vx[i], vy[i]) * np.exp(-t / 7.0)
        stretch = max(1, min(v / (2 * rad[i]), 4))
        _paste(L, A, S[st[i]], x * s, y * s, max(rad[i] * stretch * s, .55), np.arctan2(vy[i], vx[i]) if stretch > 1.05 else st[i],
               1 / stretch, GOLD * (1 - tone[i] * .6) + CREAM * tone[i] * .6, a)
        X, Y = int(x * s / 4), int(y * s / 4)
        if 0 <= X < sp.shape[1] and 0 <= Y < sp.shape[0]:
            sp[Y, X] += a * .05
    return (*_finish(L, A, sp, s), "over")


# ---------------------------------------------------------------- light
# Shafts from the window panes: centre across the light (px of a 1080-wide frame, 0 = through the top-left corner), width, strength
SLATS = ((-250, 120, .55), (-60, 170, .95), (150, 130, 1.0), (330, 96, .75), (505, 150, .85), (700, 84, .45), (905, 130, .35))


def beams(f, w, h, angle=ANGLE, at=(0, 0), reach=1500, **_):
    """Light standing in the dusty air: parallel shafts from the upper left, brushed, slowly breathing."""
    W, H = w, h
    if w > 700:
        w, h = w // 2, h // 2
    HH = h / (w / 1080.0)
    u, v = _uv(w, h, angle, at[0] * 1080, at[1] * HH)
    ph = f / T
    out = np.zeros((h, w), np.float32)
    soft = 9 + .030 * np.clip(v, 0, None)
    for i, (c, wd, k) in enumerate(SLATS):
        live = 1 + .13 * np.sin(2 * np.pi * (ph + i * .37)) + .06 * np.sin(2 * np.pi * (2 * ph + i * .61))
        d = np.abs(u - c) - wd / 2
        band = 1 - smooth(-1, 1, d / soft)
        core = 1 - smooth(-1, 1, (d + wd * .22) / (soft * .8))         # a second, brighter tone inside, like two coats of paint
        out = np.maximum(out, (band * .62 + core * .38) * k * live)
    streak = 1 + .13 * loop_noise(u, ph, 5, 60) + .10 * loop_noise(u, ph, 22, 64)
    fall = np.exp(-np.clip(v, 0, None) / reach) * (.72 + .28 * smooth(-150, 260, v))
    a = _up(out * streak * fall, W, H) * (.62 + .062 * _brush(W, H, angle))
    a = np.clip(a, 0, 1)
    t = smooth(.0, .5, a)[..., None]
    return (AMBER * (1 - t) + (AMBER * .45 + GOLD * .55) * t).astype(np.float32), a.astype(np.float32), "air"


def _up(a, w, h):
    return a if a.shape == (h, w) else cv2.resize(a.astype(np.float32), (w, h), interpolation=cv2.INTER_LINEAR)


def _panes(u, v, soft):
    """The window's light on a surface: four panes across, bars between, one cross bar every 620 px."""
    a = np.zeros_like(u)
    for c, wd in ((-285, 150), (-95, 168), (110, 178), (300, 140)):
        a = np.maximum(a, 1 - smooth(-soft, soft, np.abs(u - c) - wd / 2))
    x = np.abs(np.mod(v + 310, 620) - 310) - 15
    return a * smooth(-soft, soft, x)


def _on_surface(a, w, h, rough):
    """Break the edge of a patch of light with the grain it lies on; flat light inside, no airbrush."""
    if rough <= 0:
        return a
    return np.clip(smooth(.18, .82, a + _grain(w, h) * .13 * rough * (4 * a * (1 - a))), 0, 1) * (1 + .05 * rough * _grain(w, h)).clip(.8, 1.1)


def window_sweep(f, w, h, angle=ANGLE, progress=None, rough=1.0, soft=9, **_):
    """The window's light passes once over the whole picture. Empty at both ends. progress 0..1 overrides the frame."""
    HH = h / (w / 1080.0)
    p = f / T if progress is None else progress
    a = np.radians(angle)
    lo, hi = -1080 * np.sin(a) - 420, HH * np.cos(a) + 420
    u, v = _uv(w, h, angle, 0, 0)
    m = _on_surface(_panes(u - (lo + (hi - lo) * p), v, soft), w, h, rough)
    return np.broadcast_to(AMBER, (h, w, 3)), np.clip(m, 0, 1).astype(np.float32), "light"


def window_swing(f, w, h, angle=ANGLE, at=(0, .1), swing=24, rough=1.0, soft=9, **_):
    """The window's light swings round the window as if the wall were turning, and comes back. For the folding room."""
    HH = h / (w / 1080.0)
    th = angle + swing * np.sin(2 * np.pi * f / T)
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    s = w / 1080.0
    x, y = (x + .5) / s - at[0] * 1080, (y + .5) / s - at[1] * HH
    t = np.radians(th)
    u, v = -x * np.sin(t) + y * np.cos(t), x * np.cos(t) + y * np.sin(t)
    k = .55 + np.clip(v, 0, None) / 1500                               # panes spread as they leave the window
    m = _on_surface(_panes(u / k, v / k, soft / k), w, h, rough) * smooth(-40, 160, v)
    return np.broadcast_to(AMBER, (h, w, 3)), np.clip(m, 0, 1).astype(np.float32), "light"


def _leaf(cx, cy, r, rot):
    """One ivy leaf outline, heart-shaped with a point, like the plant on the shelf."""
    t = np.linspace(0, 2 * np.pi, 28)
    x = .95 * np.sin(t) ** 3
    y = -(0.82 * np.cos(t) - .30 * np.cos(2 * t) - .12 * np.cos(3 * t) - .04 * np.cos(4 * t))
    y = np.where(y > 0, y * 1.25, y)
    c, s = np.cos(rot), np.sin(rot)
    return np.stack([cx + r * (x * c - y * s), cy + r * (x * s + y * c)], 1)


@functools.lru_cache(maxsize=4)
def _vines(seed):
    rng = np.random.default_rng(50 + seed)
    out = []
    for x, y, n in ((90, -120, 13), (300, -160, 10), (520, -190, 8), (-60, 160, 11)):
        out.append(dict(x=x, y=y, seg=rng.uniform(46, 66, n), bend=rng.normal(0, .16, n), r=rng.uniform(24, 44, n) * np.linspace(1.1, .7, n),
                        side=np.where(np.arange(n) % 2 == 0, 1, -1), tilt=rng.uniform(.5, 1.1, n), ph=rng.uniform(0, 1)))
    return out


def ivy_shadow(f, w, h, angle=ANGLE, at=(0, 0), seed=0, **_):
    """Shadows of the hanging ivy, swaying in a small wind, thrown along the light on wall and counter."""
    s = w / 1080.0
    HH = h / s
    m = np.zeros((h, w), np.float32)
    lean = np.radians(90 - angle) * .45                                # hanging things throw their shadow down the light
    for v in _vines(seed):
        x, y, th = v["x"] + at[0] * 1080, v["y"] + at[1] * HH, -lean
        ph = 2 * np.pi * (f / T)
        pts = [(x, y)]
        for j in range(len(v["seg"])):
            sway = .020 * (1 + j * .35) * (np.sin(ph - j * .42 + v["ph"] * 6.28) + .45 * np.sin(2 * ph - j * .7 + v["ph"] * 9))
            d = th + v["bend"][j] + sway
            x, y = x - np.sin(d) * v["seg"][j], y + np.cos(d) * v["seg"][j]
            pts.append((x, y))
            q = d + v["side"][j] * v["tilt"][j] + sway * 2.2
            r = v["r"][j]
            lx, ly = x + np.sin(-q) * r * .95, y + np.cos(q) * r * .95
            cv2.line(m, (int(x * s * 16), int(y * s * 16)), (int(lx * s * 16), int(ly * s * 16)), 1.0, max(1, int(2 * s)), cv2.LINE_AA, 4)
            cv2.fillPoly(m, [np.round(_leaf(lx, ly, r, q) * s * 16).astype(np.int32)], 1.0, cv2.LINE_AA, 4)
        cv2.polylines(m, [np.round(np.array(pts) * s * 16).astype(np.int32)], False, 1.0, max(1, int(3 * s)), cv2.LINE_AA, 4)
    m = cv2.GaussianBlur(m, (0, 0), 3.2 * s)
    return np.broadcast_to(np.array([.24, .13, .30], np.float32), (h, w, 3)), np.clip(m, 0, 1), "shade"


def glow_window(f, w, h, at=(-.04, .12), **_):
    """Low sun coming round the window frame: a wide warm glow from the left edge, barely breathing."""
    W, H, w, h = w, h, max(270, w // 4), max(1, round(h * max(270, w // 4) / w))
    HH = h / (w / 1080.0)
    u, v = _uv(w, h, 0, at[0] * 1080, at[1] * HH)                      # u down, v right
    b = 1 + .05 * np.sin(2 * np.pi * f / T) + .02 * np.sin(4 * np.pi * f / T + 1)
    d = np.sqrt((v / 620) ** 2 + (u / 1050) ** 2)
    a = np.clip((np.exp(-(d * 1.35) ** 2) * .40 + np.exp(-(d * 3.0) ** 2) * .28) * b, 0, 1)
    a = _up(a, W, H)
    t = smooth(.0, .42, a)[..., None]
    return (ROSE * (1 - t) + GOLD * t).astype(np.float32), a.astype(np.float32), "air"


def glow_spot(f, w, h, at=(.5, .5), radius=.22, **_):
    """A soft round glow to put behind or on one thing: the lamp, the bell, an eye, the lit edge of a fold."""
    W, H, w, h = w, h, max(270, w // 4), max(1, round(h * max(270, w // 4) / w))
    HH = h / (w / 1080.0)
    u, v = _uv(w, h, 0, at[0] * 1080, at[1] * HH)
    b = 1 + .05 * np.sin(2 * np.pi * f / T) + .03 * np.sin(6 * np.pi * f / T + 2)
    d = np.hypot(u, v) / (radius * 1080)
    a = np.clip((np.exp(-(d * 1.5) ** 2) * .34 + np.exp(-(d * 4.2) ** 2) * .46) * b, 0, 1)
    a = _up(a, W, H)
    t = smooth(.02, .55, a)[..., None]
    return (AMBER * (1 - t) + CREAM * t).astype(np.float32), a.astype(np.float32), "air"


LAYERS = {
    "dust_beam": functools.partial(dust, "dust_beam"), "dust_fine": functools.partial(dust, "dust_fine"),
    "dust_close": functools.partial(dust, "dust_close"), "dust_pull": dust_pull, "dust_puff": dust_puff,
    "beams": beams, "window_sweep": window_sweep, "window_swing": window_swing, "ivy_shadow": ivy_shadow,
    "glow_window": glow_window, "glow_spot": glow_spot,
}
ON_ONES = {"window_sweep", "window_swing", "dust_pull", "dust_puff"}   # quick things move on every frame, the rest on twos
STRENGTH = {"beams": .75, "window_sweep": .85, "window_swing": .85, "ivy_shadow": .9, "glow_window": .7, "glow_spot": .8}


def layer(name, f, w=1080, h=1920, step=None, **kw):
    """(straight RGB 0..1, alpha 0..1, mode) of a layer at frame f. mode: over, air, light or shade (see blend)."""
    step = step or (1 if name in ON_ONES else 2)
    f = int(f) % T
    return LAYERS[name](f - f % step, w, h, **kw)


def _sunny(peak):
    """0 in shadow, 1 in sunlight, by neighbourhood, so grain, hatching and ink keep their full contrast."""
    h, w = peak.shape
    q = cv2.resize(peak, (max(1, w // 6), max(1, h // 6)), interpolation=cv2.INTER_AREA)
    q = smooth(.36, .74, cv2.GaussianBlur(q, (0, 0), 2.2 * w / 1080 + .3))
    return cv2.resize(q.astype(np.float32), (w, h), interpolation=cv2.INTER_LINEAR)


def blend(rgb, lay, k=1.0, mask=None):
    """Put a layer on a picture (float RGB 0..1). Light multiplies the paint, so ink lines stay black and nothing goes milky."""
    col, a, mode = lay
    a = np.clip(a * k, 0, 1)
    if mask is not None:
        a = a * mask
    a = a[..., None]
    if mode == "over":
        return rgb * (1 - a) + col * a
    peak = rgb.max(2, keepdims=True)
    sunny = _sunny(peak[..., 0])[..., None]                            # places already in the sun gain little more
    if mode == "shade":                                                # and only places in the sun can lose it
        return rgb * (1 - a * (.12 + .88 * sunny) * (1 - SHADE))
    gain = LIT * (1 - sunny) + SUNNY * sunny
    warm = smooth(.01, .13, rgb[..., :1] - rgb[..., 2:3])             # wood, skin, mustard and paper take the amber;
    gain = gain * warm + (COOL * (1 - sunny) + COOL_SUNNY * sunny) * (1 - warm)   # navy, black hair and teal eyes only get brighter
    if mode == "light":
        x = rgb * (1 - a + a * gain)
    else:                                                              # air: a glaze that lifts the paint, with a little veil
        x = rgb * (1 + a * (gain - 1) * .62) + (1 - rgb) * col * a * .20
    # round off what gets too bright on all three channels together, so mustard stays mustard and paper stays cream
    top = np.maximum(x.max(2, keepdims=True), 1e-4)
    knee = .78
    new = np.where(top > knee, knee + (1 - knee) * (1 - np.exp(-(top - knee) / (1 - knee))), top)
    new = np.maximum(new, np.minimum(top, peak))
    x = x * new / top
    hot = np.clip(top - .95, 0, 1) * .34
    return x * (1 - hot) + CREAM * hot


def light_map(bgr):
    """Small map 0..1 of where warm light falls in a picture; motes use it to flare as they cross painted light."""
    im = cv2.resize(bgr, (135, max(1, round(135 * bgr.shape[0] / bgr.shape[1]))), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    v = cv2.GaussianBlur(.75 * im[..., 2] + .45 * im[..., 1] - .30 * im[..., 0], (0, 0), 2.6)
    lo, hi = np.percentile(v, (22, 88))
    return smooth(lo, hi, v).astype(np.float32)


def parse(spec):
    out = []
    for part in spec.split(","):
        n, _, k = part.strip().partition(":")
        if n not in LAYERS:
            sys.exit(f"no layer called {n!r}; there are: {', '.join(LAYERS)}")
        out.append((n, float(k) if k else STRENGTH.get(n, 1.0)))
    return out


def _clear(w, h, spot):
    """1 everywhere but 0 in a soft circle (x, y, radius as shares of width, height, width)."""
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    return smooth(.8, 1.25, np.hypot(x - spot[0] * w, (y - spot[1] * h) * .85) / (spot[2] * w)).astype(np.float32)


def comp(bgr, f, layers="dust_beam", mask=None, lit="auto", opts=None, clear=None, float_out=False):
    """Finished frame: picture (BGR uint8) with layers at frame f. mask: 0..1, white where layers may show.
    clear: (x, y, radius), a face to keep free of dust."""
    h, w = bgr.shape[:2]
    if isinstance(lit, str):
        lit = light_map(bgr) if lit == "auto" else None
    x = bgr[..., ::-1].astype(np.float32) / 255
    free = _clear(w, h, clear) if clear else None
    for n, k in (parse(layers) if isinstance(layers, str) else layers):
        o = dict((opts or {}).get("all", {}))
        o.update((opts or {}).get(n, {}))
        if n.startswith("dust"):
            o.setdefault("lit", lit)
            if lit is not None and n in KINDS:
                o.setdefault("gate", False)
        m = mask
        if free is not None and n.startswith("dust"):
            m = free if mask is None else mask * free
        x = blend(x, layer(n, f, w, h, **o), k, m)
    return x if float_out else (np.clip(x, 0, 1) * 255 + .5).astype(np.uint8)[..., ::-1]


# ---------------------------------------------------------------- files
def _writer(path, w, h, fps=FPS, alpha=False):
    if alpha:
        v = ["-pix_fmt", "rgba64le"], ["-c:v", "prores_ks", "-profile:v", "4444", "-pix_fmt", "yuva444p10le", "-alpha_bits", "16", "-qscale:v", "5"]
    elif path.endswith(".mov"):
        v = ["-pix_fmt", "bgr24"], ["-c:v", "prores_ks", "-profile:v", "3", "-pix_fmt", "yuv422p10le"]
    else:
        v = ["-pix_fmt", "bgr24"], ["-c:v", "libx264", "-crf", "12", "-preset", "medium", "-pix_fmt", "yuv420p", "-movflags", "+faststart"]
    col = ["-vf", "scale=out_color_matrix=bt709:out_range=tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"]
    return subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", *v[0], "-s", f"{w}x{h}", "-r", str(fps), "-i", "-", *col, *v[1], path],
                            stdin=subprocess.PIPE)


def _close(p):
    p.stdin.close()
    if p.wait():
        sys.exit("ffmpeg failed")


def _frames(path):
    """Frames of a picture (for ever) or of a clip, 24 fps, BGR."""
    if os.path.splitext(path)[1].lower() in (".png", ".jpg", ".jpeg", ".webp"):
        im = cv2.imread(path, cv2.IMREAD_COLOR)
        if im is None:
            sys.exit(f"cannot read {path}")
        while True:
            yield im
    q = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", path],
                       capture_output=True, text=True, check=True).stdout.strip().split(",")
    w, h = int(q[0]), int(q[1])
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-i", path, "-vf", f"fps={FPS},scale={w}:{h}:in_color_matrix=bt709", "-f", "rawvideo", "-pix_fmt", "bgr24", "-"],
                         stdout=subprocess.PIPE)
    while True:
        b = p.stdout.read(w * h * 3)
        if len(b) < w * h * 3:
            return
        yield np.frombuffer(b, np.uint8).reshape(h, w, 3)


def fit(im, w, h):
    """Scale and crop from the centre to w x h."""
    k = max(w / im.shape[1], h / im.shape[0])
    if (im.shape[1], im.shape[0]) == (w, h):
        return im
    r = cv2.resize(im, (round(im.shape[1] * k), round(im.shape[0] * k)), interpolation=cv2.INTER_AREA if k < 1 else cv2.INTER_LANCZOS4)
    y, x = (r.shape[0] - h) // 2, (r.shape[1] - w) // 2
    return r[y:y + h, x:x + w]


def cmd_apply(a):
    w, h = (int(v) for v in a.size.split("x"))
    opts = {"all": {k: v for k, v in dict(angle=a.angle, count=a.count, seed=a.seed, size=a.mote).items() if v is not None}}
    if a.tilt:
        opts.setdefault("dust_puff", {})["tilt"] = a.tilt
    if a.radius:
        opts.setdefault("glow_spot", {})["radius"] = a.radius
    for spec in a.at or []:
        name, _, xy = spec.rpartition("=")
        for n_ in [name] if name else ("dust_pull", "dust_puff", "glow_spot", "window_swing"):
            opts.setdefault(n_, {})["at"] = tuple(float(v) for v in xy.split(","))
    if a.step:
        opts["all"]["step"] = a.step
    clear = tuple(float(v) for v in a.clear.split(",")) if a.clear else None
    mask = None
    if a.mask:
        m = cv2.imread(a.mask, cv2.IMREAD_UNCHANGED)
        if m is None:
            sys.exit(f"cannot read {a.mask}")
        m = m[..., 3] if m.ndim == 3 and m.shape[2] == 4 else m if m.ndim == 2 else m[..., 0]
        mask = fit(m, w, h).astype(np.float32) / (65535 if m.dtype == np.uint16 else 255)
        mask = 1 - mask if a.behind else mask
    n = round(a.seconds * FPS) if a.seconds else (None if a.input.endswith((".mp4", ".mov")) else T)
    lays = parse(a.layers)
    still = a.input.lower().endswith((".png", ".jpg", ".jpeg", ".webp"))
    out, lit, base, last, seq = None, None, None, None, "%" in a.out
    for i, im in enumerate(_frames(a.input)):
        if n is not None and i >= n:
            break
        if base is None or not still:
            base = fit(im, w, h)
        if lit is None or (not still and i % 12 == 0):
            new = light_map(base) if a.lit == "auto" else None
            lit = new if lit is None or new is None else lit * .5 + new * .5
        key = tuple((a.start + i) % T // (a.step or (1 if n_ in ON_ONES else 2)) for n_, _ in lays) if still else None
        if key is None or key != last:
            x, last = comp(base, a.start + i, lays, mask, lit, opts, clear), key
        if a.out.endswith(".png"):
            cv2.imwrite(a.out % i if seq else a.out, x)
            if not seq:
                break
            continue
        out = out or _writer(a.out, w, h)
        out.stdin.write(x.tobytes())
    if out:
        _close(out)
    print(a.out)


def cmd_build(a):
    from concurrent.futures import ProcessPoolExecutor
    names = a.only.split(",") if a.only else list(LAYERS)
    with ProcessPoolExecutor(2) as ex:
        for r in ex.map(_build, names):
            print(r, flush=True)


def _build(name):
    cv2.setNumThreads(2)
    path = os.path.join(HERE, name + ".mov")
    p = _writer(path, 1080, 1920, alpha=True)
    for f in range(T):
        col, a, _ = layer(name, f)
        a = np.clip(a * STRENGTH.get(name, 1.0), 0, 1)
        p.stdin.write((np.dstack([col, a]) * 65535 + .5).astype(np.uint16).tobytes())
    _close(p)
    return f"{name}.mov {os.path.getsize(path) / 1e6:.0f} MB"


def cmd_check(a):
    ok = True
    for name in (a.only.split(",") if a.only else LAYERS):
        step = 1 if name in ON_ONES else 2
        al = [layer(name, f, 540, 960)[1] for f in range(0, T, step)]
        d = np.array([np.abs(al[i] - al[i - 1]).mean() for i in range(len(al))])       # d[0] is the seam, last to first
        mean = np.array([x.mean() for x in al])
        rest = d[1:]
        seam = d[0] <= max(rest.max() * 1.02, 1e-6)
        same = np.array_equal(layer(name, 0, 540, 960)[1], layer(name, T, 540, 960)[1])
        # flashes: swings of the whole picture's light bigger than 10 %, counted as direction changes
        turn = np.sum(np.diff(np.sign(np.diff(mean))) != 0) / 2 / (T / FPS)
        big = (mean.max() - mean.min()) * STRENGTH.get(name, 1)
        ok &= seam and same
        print(f"{name:13s} seam {d[0]:.5f}  usual {np.median(rest):.5f}  most {rest.max():.5f}  {'loops' if seam and same else 'JUMPS'}"
              f"   mean alpha {mean.mean():.3f}, swing {big:.3f}, {turn:.1f} swings a second")
    print("all loops are clean" if ok else "SOMETHING JUMPS")
    sys.exit(0 if ok else 1)


def cmd_sheet(a):
    look = os.path.join(HERE, "..", "..")
    hook, clerk, wide = (cv2.imread(os.path.join(look, p)) for p in ("look/hook.png", "look/clerk.png", "bg_office_wide.png"))
    cells = [("as painted", hook, "", 0), ("dust_beam", hook, "dust_beam", 40), ("beams", clerk, "beams", 20), ("dust_close", clerk, "dust_close", 30),
             ("dust_fine", wide, "dust_fine", 10), ("glow_window", clerk, "glow_window", 0), ("dust_pull", clerk, "dust_pull", 30),
             ("dust_puff", hook, "dust_puff", 11), ("window_sweep", hook, "window_sweep", 52), ("window_swing", wide, "window_swing", 24),
             ("ivy_shadow", hook, "ivy_shadow", 0), ("glow_spot", wide, "glow_spot", 0)]
    W, H = 540, 960
    rows = []
    for i, (t, im, spec, f) in enumerate(cells):
        im = fit(im, 1080, 1920)
        o = {"glow_spot": {"at": (.5, .165), "radius": .3}, "dust_puff": {"at": (.36, .605), "tilt": 17}}
        x = comp(im, f, spec, opts=o, clear=(.50, .58, .22) if spec == "dust_close" else None) if spec else im
        x = cv2.resize(x, (W, H), interpolation=cv2.INTER_AREA)
        cv2.rectangle(x, (0, 0), (W, 34), (20, 12, 16), -1)
        cv2.putText(x, t, (10, 25), cv2.FONT_HERSHEY_SIMPLEX, .75, (190, 230, 255), 2, cv2.LINE_AA)
        rows.append(x)
    cv2.imwrite(a.out or os.path.join(HERE, "sheet.jpg"), np.vstack([np.hstack(rows[i:i + 4]) for i in range(0, 12, 4)]), [cv2.IMWRITE_JPEG_QUALITY, 90])


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    s = p.add_subparsers(dest="cmd", required=True)
    q = s.add_parser("apply", help="put layers on a picture or a clip")
    q.add_argument("--in", dest="input", required=True)
    q.add_argument("--out", required=True, help=".mp4, .mov (ProRes HQ), one .png, or a sequence like f/%%04d.png")
    q.add_argument("--layers", default="dust_beam", help="names in order, bottom first, each with an optional strength: beams:0.5,dust_beam")
    q.add_argument("--seconds", type=float, help="default: the whole clip, or 4 s of a picture")
    q.add_argument("--start", type=int, default=0, help="frame of the loop to begin on")
    q.add_argument("--size", default="1080x1920")
    q.add_argument("--angle", type=float, help=f"direction of the light in degrees below horizontal (default {ANGLE:.0f})")
    q.add_argument("--at", action="append", help="x,y as fractions of the frame: where dust_pull, dust_puff, glow_spot and window_swing sit; "
                   "name=x,y places one layer only (beams, ivy_shadow and glow_window can be moved too); may be given again")
    q.add_argument("--radius", type=float, help="size of glow_spot as a share of the width")
    q.add_argument("--count", type=float, help="how many motes, 1 = normal")
    q.add_argument("--mote", type=float, help="size of the motes, 1 = normal")
    q.add_argument("--seed", type=int, help="another arrangement of motes or leaves")
    q.add_argument("--step", type=int, choices=(1, 2, 3), help="hold each drawing this many frames")
    q.add_argument("--clear", help="x,y,radius: a face to keep free of dust, for example 0.52,0.58,0.22")
    q.add_argument("--tilt", type=float, help="slant of the line dust_puff leaves, in degrees")
    q.add_argument("--mask", help="picture, white (or opaque) where the layers may show")
    q.add_argument("--behind", action="store_true", help="turn the mask round: layers go behind the masked figure")
    q.add_argument("--lit", choices=("auto", "off"), default="auto", help="auto: motes flare where the picture itself is sunlit")
    q.set_defaults(fn=cmd_apply)
    for n, fn in (("build", cmd_build), ("check", cmd_check), ("sheet", cmd_sheet)):
        q = s.add_parser(n)
        q.add_argument("--only")
        q.add_argument("--out")
        q.set_defaults(fn=fn)
    a = p.parse_args()
    cv2.setNumThreads(2)                                               # many jobs share this Mac
    a.fn(a)


if __name__ == "__main__":
    main()
