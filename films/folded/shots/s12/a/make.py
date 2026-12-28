"""s12a "paper": her eyes open, a dead-straight crease comes down through one iris, the halves slip, and at that
instant everything in her stops mid-air. Only one tear still moves, exactly along the crease. 1080x1920, 24 fps, 60 frames.

usage: make.py OUTDIR [--frames 0,12,24]     needs work/v3a_f/%03d.png (gust) and work/v2_f/%03d.png (eyelids)"""
import argparse, os
import numpy as np, cv2
W, H, N = 1080, 1920, 60
cv2.setNumThreads(2)
IRIS = np.float64([749.5, 790.5])        # pupil centre in the clip
EYE_L = np.float64([257.0, 917.0])       # her other pupil
LEAN = 7.2                               # degrees off vertical: iris -> corner of the lips -> chin
SLIP, TURN, SHADOW = 23.0, 11.0, 15.0    # px along the crease, degrees the right panel turns away, px of cast shadow
T_LINE, T_SLIP, T_TEAR = 10, 26, 30
FREEZE = 22                              # frame of the gust that is held for ever
u = np.float64([-np.sin(np.radians(LEAN)), np.cos(np.radians(LEAN))])   # down the crease
n = np.float64([u[1], -u[0]])                                           # to the right of it
CREAM = np.float32([0.70, 0.91, 1.0]); INK = np.float32([0.21, 0.09, 0.13]); LUM = np.float32([0.114, 0.587, 0.299])
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
S = ((xx - IRIS[0]) * u[0] + (yy - IRIS[1]) * u[1]).astype(np.float32)  # along, 0 at the pupil
D = ((xx - IRIS[0]) * n[0] + (yy - IRIS[1]) * n[1]).astype(np.float32)  # across, + right
STOP, SBOT = float(S[0].min()) - 20, float(S[-1].max()) + 20

def noise1(s, cell, seed):
    k = np.random.default_rng(seed).random(4096).astype(np.float32)
    q = np.asarray(s) / cell + 2000; i = np.floor(q).astype(int); f = (q - i).astype(np.float32); f = f * f * (3 - 2 * f)
    return k[i % 4096] * (1 - f) + k[(i + 1) % 4096] * f
def ease(x): x = np.clip(x, 0, 1); return x * x * (3 - 2 * x)
def keys(f, ks): fs, vs = zip(*ks); return float(np.interp(f, fs, vs))
def over(img, a, col): a = a[..., None]; return img * (1 - a) + a * np.float32(col)

# ---------------------------------------------------------------- what plays when (drawn on twos)
LIDS = {0: 13, 2: 15, 4: 17, 6: 18, 8: 19}                # shot frame -> eyelid drawing in v2 (0-based)
def gust(i): return int(round(min(i // 2 * 2, T_SLIP) * FREEZE / T_SLIP))
def state(i):
    f = i // 2 * 2
    tip = None if f < T_LINE else keys(f, [(T_LINE, STOP + 230), (T_LINE + 4, -66), (T_LINE + 6, -66), (T_LINE + 10, SBOT + 60)])
    slip = 0.0 if f < T_SLIP else (0.5 if f == T_SLIP else 1.0)
    glint = {T_SLIP: 1.0, T_SLIP + 2: 0.45, T_SLIP + 4: 0.15}.get(f, 0.0)
    swell = float(ease((i - T_TEAR) / 7.0))
    run = keys(i, [(36, 0), (39, 26), (42, 110), (44, 150), (47, 172), (50, 330), (54, 640), (58, 850), (59, 880)])
    return dict(tip=tip, slip=slip, glint=glint, swell=swell, run=run, f=f)

# ---------------------------------------------------------------- the living drawing underneath
def soft(polys, blur):
    m = np.zeros((H, W), np.uint8)
    for p in polys: cv2.fillPoly(m, [np.int32(p)], 255)
    return (cv2.GaussianBlur(m, (0, 0), blur).astype(np.float32) / 255)[..., None]
EYES = soft([[(70, 880), (150, 810), (260, 770), (370, 800), (425, 900), (425, 960), (330, 1040), (170, 1085), (60, 1040)],
             [(600, 850), (640, 740), (740, 665), (880, 670), (985, 720), (1000, 800), (960, 880), (800, 925), (650, 900)]], 9)
def read(p): return cv2.imread(p).astype(np.float32) / 255
def tremble(img, i):
    """The one part of her that is still alive: the whole iris shivers by a hair, on twos."""
    f = i // 2; dx, dy = [(0, 0), (1.6, 0.3), (-0.6, -0.4), (1.1, 0.8), (-1.5, 0.2), (0.4, -0.7), (1.7, 0.1), (-0.9, 0.5)][f % 8]
    r = np.hypot(xx - EYE_L[0], yy - EYE_L[1]); w = np.clip((74 - r) / 22, 0, 1); w = w * w * (3 - 2 * w)
    x0, x1, y0, y1 = 160, 360, 820, 1020
    out = img.copy()
    out[y0:y1, x0:x1] = cv2.remap(img, (xx - dx * w)[y0:y1, x0:x1].astype(np.float32), (yy - dy * w)[y0:y1, x0:x1].astype(np.float32), cv2.INTER_CUBIC)
    return np.clip(out, 0, 1)
def teal(img):
    """Pull any leaf-green in the irises back to her teal blue-green; amber flecks and everything else stay."""
    b, g, r = img[..., 0], img[..., 1], img[..., 2]
    w = np.clip((g - np.maximum(b, r)) * 14, 0, 1) * EYES[..., 0] * np.clip((g - r) * 9, 0, 1)
    out = img.copy(); out[..., 0] = b + w * np.maximum(g * 0.97 - b, 0) * 0.85
    return out
def living(i):
    img = read(f"work/v3a_f/{gust(i) + 1:03d}.png")
    k = LIDS.get(i // 2 * 2)
    if k is not None: img = img * (1 - EYES) + read(f"work/v2_f/{k + 1:03d}.png") * EYES
    elif i >= T_LINE + 4: img = tremble(img, i)
    return teal(img)

# ---------------------------------------------------------------- the right-hand panel: a rigid sheet
PAD = 60                                                   # the clip is laid on a wider sheet so no edge shows
def panel_h(k, slip=SLIP):
    th, c, dist = np.radians(TURN * k), np.float64([W / 2, H / 2]), 2.2 * H
    src, dst = [], []
    for s, d in ((-900, 0), (1300, 0), (-900, 500), (1300, 500)):
        q = IRIS + (s + slip * k) * u + d * np.cos(th) * n
        src.append(IRIS + s * u + d * n); dst.append(c + (q - c) * dist / (dist + d * np.sin(th)))
    return cv2.getPerspectiveTransform(np.float32(src), np.float32(dst))
rng = np.random.default_rng(12)
def hatch_layer():
    """Pen hatching on the shaded panel: fine, close, even strokes leaving the crease. Drawn once, it sticks to the paper."""
    k = 3; m = np.zeros((H * k, W * k), np.uint8); s = STOP
    while s < SBOT:
        s += rng.uniform(4.6, 6.6)
        if rng.random() < 0.06: continue
        L = 30 + 26 * noise1(np.float32([s]), 210, 9)[0] + rng.uniform(-7, 9)
        ang = np.radians(rng.uniform(33, 36)); dr = n * np.cos(ang) + u * np.sin(ang)
        a = IRIS + s * u; b = a + L * dr; mid = (a + b) / 2 + rng.uniform(-0.8, 0.8) * u
        pts = [((1 - t) ** 2 * a + 2 * t * (1 - t) * mid + t * t * b) for t in np.linspace(0, 1, 14)]
        for j in range(13):
            w = max(1, int(round(k * (1.35 - 0.95 * j / 13))))
            cv2.line(m, tuple(int(v * k * 16) for v in pts[j]), tuple(int(v * k * 16) for v in pts[j + 1]), 255, w, cv2.LINE_AA, 4)
    return cv2.resize(m, (W, H), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
HATCH = hatch_layer()
BGM = soft([[(1090, 1360), (1040, 1440), (985, 1520), (945, 1600), (948, 1720), (1030, 1750), (1090, 1810)]], 12)[..., 0]
IRM = np.clip((58 - np.hypot(xx - IRIS[0], yy - IRIS[1])) / 3 + 0.5, 0, 1).astype(np.float32)

def fold(img, k):
    M = panel_h(k)
    right = np.clip(cv2.warpPerspective(img, M, (W, H), flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE), 0, 1)
    iris = cv2.warpPerspective(IRM, M, (W, H), flags=cv2.INTER_LINEAR)
    lit = ((1 - 0.9 * BGM) * k)[..., None]
    tone = np.float32([0.98, 0.70, 0.74]) * (1 - iris[..., None]) + np.float32([0.88, 0.86, 0.60]) * iris[..., None]
    right = right * (1 + (tone - 1) * lit) + np.float32([0.045, 0.010, 0.018]) * lit
    lum = right @ LUM
    right = over(right, HATCH * 0.50 * k * np.clip(lum * 2.4 - 0.15, 0, 1), INK)
    sh = np.clip(SHADOW * k - D + 0.5, 0, 1) * (0.92 * k ** 0.5)             # hard cel shadow of the raised edge
    right = right * (1 - sh[..., None] * (1 - np.float32([0.74, 0.47, 0.55])))
    left = img * (1 + (np.float32([0.98, 1.03, 1.045]) - 1) * k)
    rim = np.exp(-np.maximum(-D, 0) / 16.0) * 0.20 * k                       # the lit edge turns up to the sun
    left = left + rim[..., None] * (np.float32([0.52, 0.86, 1.0]) - left) * np.clip(left @ LUM * 1.6, 0.25, 1)[..., None]
    a = np.clip(D + 0.5, 0, 1)[..., None]
    return left * (1 - a) + right * a

def crease(img, st):
    k = st["slip"]; g = np.clip((st["tip"] - S) / 46.0, 0, 1); ln1, ln2 = noise1(S, 11, 3), noise1(S, 47, 4)
    fall = np.exp(-np.abs(D) / 9.0) * g * (0.7 + 0.3 * ln2) * (1 - 0.6 * k)
    img = img * (1 - (np.where(D > 0, 0.42, 0.04) * fall)[..., None] * (1 - np.float32([0.80, 0.52, 0.60])))
    img = img + (np.where(D < 0, 0.22, 0.0) * fall)[..., None] * (CREAM - img)
    aa = lambda c, half: np.clip(half + 0.5 - np.abs(D - c), 0, 1)
    img = over(img, aa(1.8 + 0.3 * k, 1.5 + 0.5 * k) * g * (0.74 + 0.26 * ln1), INK)
    img = over(img, aa(-0.8 - 0.2 * k, 1.25 + 0.25 * k) * g * np.clip(0.66 + 0.4 * ln1, 0, 1), CREAM)
    if st["tip"] < SBOT:
        r = np.sqrt((S - st["tip"] + 26) ** 2 * 0.30 + D ** 2)
        img = 1 - (1 - img) * (1 - (0.85 * np.exp(-r / 5) + 0.30 * np.exp(-r / 26))[..., None] * CREAM)
    if st["glint"]:
        q = st["glint"] * (0.50 * np.exp(-np.abs(D) / 3) + 0.14 * np.exp(-np.abs(D) / 34))
        img = 1 - (1 - np.clip(img, 0, 1)) * (1 - q[..., None] * CREAM)
    return np.clip(img, 0, 1)

LID = 60.0          # where the crease meets the water on her lower lid
WARM, COOL = np.float32([0.80, 0.93, 1.0]), np.float32([1.0, 0.86, 0.90])
def tear(img, st):
    """Clear water: it bends the drawing behind it, takes amber from the lit panel and violet from the shaded one."""
    sw, run = st["swell"], st["run"]
    if sw <= 0: return img
    R = 5 + 14.5 * sw; sb = LID + 3 + R * 0.35 * sw + run; go = np.clip(run / 110, 0, 1)
    side = np.clip(D / 6 + 0.5, 0, 1)[..., None]; water = WARM * (1 - side) + COOL * side
    if run > 8:                                                              # wet trail, exactly on the crease
        tr = np.clip((S - LID) / 8, 0, 1) * np.clip((sb - S) / 6, 0, 1); hw = 5.0 + 1.8 * noise1(S, 70, 8)
        img = img + (np.clip(hw + 0.5 - np.abs(D), 0, 1) * tr * 0.20)[..., None] * (water - img)
        img = over(img, np.clip(0.95 - np.abs(np.abs(D) - hw), 0, 1) * tr * np.clip(noise1(S, 41, 11) * 1.5 - 0.35, 0, 1) * 0.55, INK * 1.5)
        img = over(img, np.clip(1.25 - np.abs(D - hw * 0.45), 0, 1) * tr * np.clip((noise1(S, 26, 13) - 0.50) * 7, 0, 1) * 0.95, [1, 1, 1])
    ds = S - sb; tail = R * (1.10 + 1.45 * go)
    q = np.where(ds >= 0, ds / R, ds / tail)
    half = np.sqrt(np.clip(1 - q * q, 0, 1)) * R * np.where(ds < 0, np.clip(1 + q * 0.62, 0, 1), 1)
    ins = np.where(np.abs(q) < 1, half - np.abs(D), -9.0); a = np.clip(ins + 0.5, 0, 1)
    cx, cy = IRIS + sb * u
    x0, x1, y0, y1 = int(max(cx - 95, 0)), int(min(cx + 95, W)), int(max(cy - 95, 0)), int(min(cy + 60, H))
    if y1 <= y0: return img
    box = (slice(y0, y1), slice(x0, x1))
    sh = np.clip(1 - np.abs(np.hypot(D - 4, ds - 3) - R + 1) / 5, 0, 1) * (ins < 0) * (D + ds > R * 0.2)
    img = over(img, sh * 0.30, INK * 1.3)                                    # the small shadow it drags along
    sx = xx - (D * 1.7) * n[0] - (ds * 0.9) * u[0]; sy = yy - (D * 1.7) * n[1] - (ds * 0.9) * u[1]   # flipped, like a real drop
    lens = img.copy(); lens[box] = cv2.remap(img, sx[box].astype(np.float32), sy[box].astype(np.float32), cv2.INTER_LINEAR)
    v = np.clip((ds / R + 1) / 2, 0, 1)[..., None]
    drop = lens + (0.10 + 0.34 * v ** 2) * (np.float32([0.78, 0.94, 1.0]) - lens)      # light collects in the belly
    drop = drop * (1 - 0.16 * (1 - v))
    img = img * (1 - a[..., None]) + np.clip(drop, 0, 1) * a[..., None]
    img = over(img, np.clip(1.05 - np.abs(ins - 0.3), 0, 1) * (0.55 + 0.25 * (D + ds > 0)), INK * 1.15)
    inner = np.clip(1 - np.abs(ins - R * 0.20) / 1.6, 0, 1) * (ds > R * 0.05) * np.clip(np.abs(D) / R + 0.2, 0, 1)
    img = over(img, inner * 0.75, [0.93, 0.99, 1.0])                                   # bright inner rim along the bottom
    h1 = np.clip(1.7 - np.sqrt(((D + R * 0.38) / (R * 0.15)) ** 2 + ((ds + R * 0.25) / (R * 0.36)) ** 2), 0, 1)
    h2 = np.clip(1.5 - np.sqrt(((D + R * 0.20) / (R * 0.10)) ** 2 + ((ds - R * 0.30) / (R * 0.10)) ** 2), 0, 1)
    return over(img, np.clip(h1 + h2, 0, 1) * a, [1, 1, 1])

# ---------------------------------------------------------------- air and camera
mr = np.random.default_rng(5)
MOTES = [(mr.uniform(-60, 520), mr.uniform(250, 1850), mr.uniform(2.0, 4.6), mr.uniform(1.0, 2.6), mr.uniform(-1.3, -0.3), mr.uniform(0, 6.3)) for _ in range(15)]
def dust(img, i):
    """Dust in the window light. It keeps drifting when she stops: the air is still alive, she is not."""
    a = np.zeros((H, W), np.float32)
    for x, y, r, vx, vy, ph in MOTES:
        X, Y = x + vx * i + 5 * np.sin(ph + i * 0.09), y + vy * i + 4 * np.cos(ph * 2 + i * 0.07)
        x0, x1, y0, y1 = [int(v) for v in (max(X - 24, 0), min(X + 24, W), max(Y - 24, 0), min(Y + 24, H))]
        if x1 <= x0 or y1 <= y0: continue
        q = np.hypot(xx[y0:y1, x0:x1] - X, yy[y0:y1, x0:x1] - Y)
        tw = 0.65 + 0.35 * np.sin(ph * 3 + i * 0.21)
        a[y0:y1, x0:x1] = np.maximum(a[y0:y1, x0:x1], tw * (0.55 * np.clip((r - q) / 1.6 + 0.5, 0, 1) + 0.34 * np.exp(-q / (r * 1.7))))
    return 1 - (1 - img) * (1 - a[..., None] * np.float32([0.30, 0.72, 1.0]))
def camera(img, i):
    z = 1.040 + 0.022 * (i / (N - 1)); cx, cy = 505.0, 905.0                 # a slow, even push towards the cut eye
    A = np.float32([[z, 0, W / 2 - z * cx - 22 * 1.0], [0, z, H / 2 - z * cy - 38]])
    A[0, 2] = np.clip(A[0, 2], W - z * W, 0); A[1, 2] = np.clip(A[1, 2], H - z * H, 0)
    A[0, 2] = max(A[0, 2], -6)                                              # keep the bleed on the right-hand side
    return np.clip(cv2.warpAffine(img, A, (W, H), flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE), 0, 1)

def frame(i):
    st = state(i); img = living(i)
    if st["slip"] > 0: img = fold(img, st["slip"])
    if st["tip"] is not None: img = crease(img, st)
    return camera(dust(tear(img, st), i), i)

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("out"); ap.add_argument("--frames"); o = ap.parse_args(); os.makedirs(o.out, exist_ok=True)
    for i in ([int(x) for x in o.frames.split(",")] if o.frames else range(N)):
        cv2.imwrite(f"{o.out}/f{i:03d}.png", np.clip(frame(i) * 255 + 0.5, 0, 255).astype(np.uint8))
if __name__ == "__main__": main()
