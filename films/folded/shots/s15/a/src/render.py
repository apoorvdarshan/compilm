"""s15a: pull back from her packet to the shelves; eyes open one after another; stillness; our hand takes the corner.
Camera move: Veo clip pull_1 (two source frames per film frame). Shelves, eyes, counter and hand: my drawn plates, laid on in code.
usage: render.py OUTDIR [scale] [f0,f1,...]      frames are written as PNG
"""
import cv2, numpy as np, sys, json, os
cv2.setNumThreads(2)
_rm = cv2.remap
def remap(i, x, y, *a, **k): return _rm(i, np.asarray(x, np.float32), np.asarray(y, np.float32), *a, **k)
W = 'shots/s15/a/work/'; K = 1.024; N = 72
out = sys.argv[1]; SC = float(sys.argv[2]) if len(sys.argv) > 2 else 1.0
frames = [int(x) for x in sys.argv[3].split(',')] if len(sys.argv) > 3 else range(N)
os.makedirs(out, exist_ok=True)
rd = lambda n: cv2.imread(W + n).astype(np.float32)
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
S, H, O, HL = rd('E_shut_1.png'), rd('E_half_1.png'), rd('E_open_1.png'), rd('H_L2.png')

# ------------------------------------------------------------------ shelf cells and eyes
XS = [303, 418, 535, 651, 765, 880, 990]; YS = [152, 303, 458, 618, 778, 933, 1080, 1222]
def cell(r, c): return [int(v * K) for v in (XS[c - 1] + 5, YS[r - 2] + 6, XS[c] - 5, YS[r - 1] - 5)]
M = np.load(W + 'eye_masks.npy', allow_pickle=True).item(); TM = M['42'][2]         # one tight slit shape, same in every cell
def tmask(w, h, dy=0): return cv2.resize(TM, (w, h), interpolation=cv2.INTER_LINEAR)

# his parcel: cloth of the open drawing in all three states, grey iris, same spectacle rim
x0, y0, x1, y1 = cell(4, 3); cs, co = S[y0:y1, x0:x1].copy(), O[y0:y1, x0:x1].copy(); h, w = co.shape[:2]
yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); ex, ey = 620 - x0, 554 - y0; ix, iy = 610 - x0, 555 - y0
iris = 1 - ss(12.5, 16, np.hypot(xx - ix, yy - iy)); gr = co.mean(2, keepdims=True)
co = co * (1 - iris[..., None]) + iris[..., None] * (co * .25 + gr * .75 * np.array([1.12, 1.03, .96]))
m = tmask(w, h)[..., None]
ring = np.abs(np.hypot((xx - ex) / 29.7, (yy - ey) / 24.0) - 1) * 26; ring = (1 - ss(1.6, 3.4, ring)) * (yy < ey + 14); ring = ring[..., None]
shut = co * (1 - m) + cs * m; shut = shut * (1 - ring) + co * ring
lid = iy - 2.5 + ((xx - ix) / 30) ** 2 * 7; up = np.clip((lid - yy) / 1.5 + .5, 0, 1)
half = co * (1 - m) + (cs * up[..., None] + co * (1 - up[..., None])) * m
ln = (np.clip(1.9 - np.abs(yy - lid - .6), 0, 1) * (np.abs(xx - ix) < 27))[..., None] * m; half = half * (1 - ln) + np.array([30, 20, 28]) * ln
half = half * (1 - ring) + co * ring
MAN = {'s': shut, 'h': half, 'o': co}
ST = {'s': S.copy(), 'h': H.copy(), 'o': O.copy()}
a = cell(4, 3); b = cell(7, 3)                                   # he moves to the pigeonhole right behind her
for q, P in ST.items():
    knit = P[b[1]:b[3], b[0]:b[2]].copy()
    P[a[1]:a[3], a[0]:a[2]] = cv2.resize(knit, (a[2] - a[0], a[3] - a[1]), interpolation=cv2.INTER_CUBIC)
    P[b[1]:b[3], b[0]:b[2]] = cv2.resize(MAN[q].astype(np.float32), (b[2] - b[0], b[3] - b[1]), interpolation=cv2.INTER_AREA)
base = ST['s']
cells = [(r, c) for r in range(3, 9) for c in range(1, 7)]
rng = np.random.default_rng(7)
order = sorted([q for q in cells if q != (7, 3)], key=lambda q: np.hypot((q[0] - 7) * 1.25, q[1] - 3.2) + rng.uniform(-.75, .75))
T0 = {(7, 3): 19}
for i, q in enumerate(order): T0[q] = int(round(23 + 15 * ((i + 1) / len(order)) ** .62))
def shelf(t):
    P = base.copy()
    for (r, c), t0 in T0.items():
        if t < t0: continue
        X0, Y0, X1, Y1 = cell(r, c); k = 'h' if t < t0 + 2 else 'o'; m = tmask(X1 - X0, Y1 - Y0)[..., None]
        P[Y0:Y1, X0:X1] = P[Y0:Y1, X0:X1] * (1 - m) + ST[k][Y0:Y1, X0:X1] * m
    return P

# ------------------------------------------------------------------ hand layer (plate pixels, crop 0..420 x 1440..2048 plus room below)
HY = 1440; HW = 420; HHt = 608
hm = (cv2.imread(W + 'hand_gc.png', 0) > 0).astype(np.uint8)
poly = lambda p: (np.array(p) / 2).round().astype(np.int32)
cv2.fillPoly(hm, [poly([(412, 206), (455, 202), (500, 216), (548, 243), (533, 268), (528, 300), (506, 332), (497, 360), (462, 378), (435, 366), (412, 330), (400, 260)])], 1)
hm = cv2.morphologyEx(hm, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
gap = np.zeros_like(hm); cv2.fillPoly(gap, [poly([(470, 196), (590, 212), (556, 240), (500, 212)])], 1)
hm[gap > 0] = 0
solid = cv2.dilate(hm, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
HA = cv2.GaussianBlur(solid.astype(np.float32), (0, 0), .8); HC = HL[HY:2048, 0:HW].copy()
SR = S[HY:2048, 0:HW]; bl = lambda i, s: cv2.GaussianBlur(i, (0, 0), s)
far = cv2.dilate(solid, np.ones((9, 9), np.uint8)) > 0                                    # shadow: how much darker the drawing is than the bare counter
lum = lambda i: i.mean(2) + 6
wgt = (~far).astype(np.float32); rat = (bl(lum(HC) * wgt, 5) / np.maximum(bl(wgt, 5), 1e-3)) / np.maximum(bl(lum(SR) * wgt, 5) / np.maximum(bl(wgt, 5), 1e-3), 1)
dark = np.clip((.88 - rat) / .22, 0, 1)
zone = np.zeros((HHt, HW), np.uint8); cv2.fillPoly(zone, [poly([(470, 470), (560, 330), (600, 330), (720, 520), (600, 660), (520, 760), (470, 900), (400, 1216), (230, 1216), (380, 700)])], 1)
dark = np.where(far, 1, dark) * bl(zone.astype(np.float32), 3); dark = bl(dark.astype(np.float32), 1.5)
SH = dark                                                                                # 0..1

def limb(im, al, piv, ang, axis, r0, r1):
    """turn a finger round its joint; the turn fades in along the finger so the skin line stays whole"""
    yy, xx = np.mgrid[0:im.shape[0], 0:im.shape[1]].astype(np.float32); dx, dy = xx - piv[0], yy - piv[1]
    k = ss(r0, r1, dx * axis[0] + dy * axis[1]) * np.radians(ang); c, s = np.cos(k), np.sin(k)
    mx, my = (piv[0] + c * dx + s * dy).astype(np.float32), (piv[1] - s * dx + c * dy).astype(np.float32)
    return remap(im, mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE), remap(al, mx, my, cv2.INTER_LINEAR)
ixp = np.zeros((HHt, HW), np.uint8); cv2.fillPoly(ixp, [poly([(436, 90), (640, 90), (640, 172), (598, 214), (540, 212), (456, 208), (452, 150)])], 1)
thp = np.zeros((HHt, HW), np.uint8); cv2.fillPoly(thp, [poly([(600, 178), (690, 150), (690, 330), (560, 480), (505, 520), (440, 372), (470, 372), (512, 332), (540, 268)])], 1)
sf = lambda p: bl(p.astype(np.float32), .7)
def hand(op):
    """op 1 = finger and thumb apart, 0 = closed on the corner. returns colour, alpha"""
    if op <= 0: return HC, HA
    A0 = HA * (1 - sf(ixp)) * 1.0; C = HC.copy(); A = np.where(thp > 0, HA, A0)
    # base without the far half of the index, thumb still in place near its root
    ct, at = limb(HC, HA * sf(thp), (240, 200), 9 * op, (.62, -.78), 6, 60)
    ci, ai = limb(HC, HA * sf(ixp), (222, 82), -13 * op, (.97, .22), -4, 16)
    keep = 1 - ss(6, 60, (np.mgrid[0:HHt, 0:HW][1] - 240) * .62 - (np.mgrid[0:HHt, 0:HW][0] - 200) * .78) * (thp > 0)
    A = A0 * keep
    for c, al in ((ci, ai), (ct, at)):
        o = al + A * (1 - al); C = np.where(o[..., None] > 1e-4, (c * al[..., None] + C * (A * (1 - al))[..., None]) / np.maximum(o, 1e-4)[..., None], C); A = o
    return C, A

# the packet's near corner, pulled up between finger and thumb (from the hand drawing)
CX0, CX1, CY0, CY1 = 285, 520, 1400, 1640
CL_ = HL[CY0:CY1, CX0:CX1].copy(); hsv = cv2.cvtColor(np.clip(CL_, 0, 255).astype(np.uint8), cv2.COLOR_BGR2HSV).astype(int)
navy = ((CL_[..., 0] > CL_[..., 2] * .95) | (CL_.mean(2) < 45)).astype(np.uint8)
cz = np.zeros(navy.shape, np.uint8); cv2.fillPoly(cz, [np.array([(300, 1532), (322, 1512), (372, 1450), (520, 1400), (520, 1640), (420, 1600), (330, 1560), (312, 1545)]) - (CX0, CY0)], 1)
hmF = np.zeros((2048, 1152), np.uint8); hmF[HY:2048, 0:HW] = hm
navy = cv2.morphologyEx(navy * cz * (1 - hmF[CY0:CY1, CX0:CX1]), cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8)); n, lab, st, _ = cv2.connectedComponentsWithStats(navy)
CA = bl((lab == 1 + np.argmax(st[1:, 4])).astype(np.float32), .8)
CA = CA * (1 - ss(400, 470, np.mgrid[0:CY1 - CY0, 0:CX1 - CX0][1] + CX0))
def corner(P, lift):
    """lift 0..1: the top layer slides out and up along one straight fold"""
    if lift <= 0: return P
    d = (1 - lift) * np.array([30., 4.]); yy, xx = np.mgrid[0:CY1 - CY0, 0:CX1 - CX0].astype(np.float32)
    k = 1 - ss(300, 440, xx + CX0); mx, my = xx - d[0] * k, yy - d[1] * k
    c = remap(CL_, mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE); al = remap(CA.astype(np.float32), mx, my, cv2.INTER_LINEAR)[..., None]
    P[CY0:CY1, CX0:CX1] = P[CY0:CY1, CX0:CX1] * (1 - al) + c * al; return P

# her eye: a glance to the hand and back
IX, IY, IR = 654, 1433, 22
def glance(P, dx, dy, pup=1.0):
    if abs(dx) + abs(dy) < .1 and pup == 1: return P
    a0, b0, a1, b1 = IX - 60, IY - 40, IX + 60, IY + 40; R = P[b0:b1, a0:a1].copy(); yy, xx = np.mgrid[b0:b1, a0:a1].astype(np.float32)
    k = 1 - ss(IR * .7, IR * 1.55, np.hypot(xx - IX - dx * .5, (yy - IY - dy * .5) * 1.25))
    P[b0:b1, a0:a1] = remap(R, xx - a0 - dx * k, yy - b0 - dy * k, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE); return P

# (first film frame, travel 0..1, finger opening, corner lift, glance) held until the next line: drawn on twos
KEYS = [(48, .86, 1, 0, 0), (50, .52, 1, 0, 0), (52, .27, 1, 0, 1), (54, .11, 1, 0, 1), (56, .03, .8, 0, 1), (58, 0, 0, .02, 1), (61, 0, 0, .3, 1), (63, 0, 0, .75, 0), (65, 0, 0, 1.0, 0)]
TRAVEL = np.array([-215., 480.])
def place(P, img, al, ox, oy, mul=None):
    """lay a layer on the plate at a shifted place, sub-pixel"""
    Mx = np.float32([[1, 0, ox], [0, 1, oy]]); h, w = P.shape[:2]
    a = cv2.warpAffine(al.astype(np.float32), Mx, (w, h), flags=cv2.INTER_LINEAR)[..., None]
    if mul is not None: P *= 1 - a * (1 - np.array(mul, np.float32)); return P
    c = cv2.warpAffine(img, Mx, (w, h), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE); return P * (1 - a) + c * a
def counter(P, t):
    k = [q for q in KEYS if q[0] <= t]
    if not k: return P
    _, u, op, lift, gl = k[-1]
    P = glance(P, -5.5 * gl, 2.5 * gl)
    lo = 1400; sub = P[lo:].copy(); off = TRAVEL * u + (1 - lift) * np.array([30., 4.])
    sub = place(sub, None, SH, off[0] + 10 * u, HY - lo + off[1] + 14 * u, mul=(.50, .33, .30))
    P[lo:] = sub; P = corner(P, lift) if lift > .02 else P
    c, al = hand(op); P[lo:] = place(P[lo:], c, al, off[0], HY - lo + off[1]); return P

# ------------------------------------------------------------------ camera
R = np.load(W + 'wall_raw.npy'); kk, s_, tx, ty, n_, er = R.T; ok = kk <= 73; wt = np.sqrt(n_[ok])
gs = np.polyfit(kk[ok], np.log(np.maximum(s_[ok] - 1, 2e-4)), 6, w=wt * np.clip((s_[ok] - 1) * 40, .02, 1))
px = np.polyfit(s_[ok] - 1, tx[ok], 3, w=wt); py = np.polyfit(s_[ok] - 1, ty[ok], 3, w=wt); px[-1] = py[-1] = 0
Q1 = np.sort(s_[ok] - 1)[-3]
def wall(k):
    lo = 25.                                                     # below the first good tracks: carry the same zoom on, straight in log scale
    g_ = np.polyval(gs, k) if k >= lo else np.polyval(gs, lo) + np.polyval(np.polyder(gs), lo) * (k - lo)
    s = 1 + np.exp(g_) * (1 - ss(69, 73, k)); q = s - 1
    if q <= Q1: return s, np.polyval(px, q), np.polyval(py, q)
    return s, *(np.polyval(p_, Q1) + np.polyval(np.polyder(p_), Q1) * (q - Q1) for p_ in (px, py))
FL = np.load(W + 'flow.npz')
VF = lambda k: cv2.imread(W + f'pf1/{k:03d}.png').astype(np.float32)
END = np.array([48., 408., 892.]) * .9375                         # final view in clip pixels: x, y, width
def view(t):
    e = ss(-4, 40, t); e = (e - ss(-4, 40, 0)) / (1 - ss(-4, 40, 0)); w = 1080 ** (1 - e) * END[2] ** e
    f = (1080 - w) / (1080 - END[2]); return END[0] * f, END[1] * f, w
OW, OH = int(1080 * SC), int(1920 * SC); U, V_ = np.meshgrid((np.arange(OW) + .5) / OW, (np.arange(OH) + .5) / OH * 1920 / 1080)
IP = cv2.INTER_CUBIC if SC >= 1 else cv2.INTER_LINEAR
def sharpen(i, a): return i + a * (i - cv2.GaussianBlur(i, (0, 0), 1.1))

if __name__ == '__main__':
    for t in frames:
        k = 11 + 2 * t; vx, vy, vw = view(t); X = (vx + U * vw - .5).astype(np.float32); Y = (vy + V_ * vw - .5).astype(np.float32)
        P = shelf(t); g = 1.0
        if k >= 73:
            P = counter(P, t); F = remap(P, (X + .5) / .9375 - .5, (Y + .5) / .9375 - .5, IP)
        else:
            VV = VF(k); F = remap(VV, X, Y, IP, borderMode=cv2.BORDER_REPLICATE)
            if k >= 61:                                             # counter: the plate takes over while the move settles
                f = cv2.resize(FL[str(k)], (1080, 1920), interpolation=cv2.INTER_CUBIC); fx = remap(f, X, Y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
                q = remap(P, (X + fx[..., 0] + .5) / .9375 - .5, (Y + fx[..., 1] + .5) / .9375 - .5, IP, borderMode=cv2.BORDER_REPLICATE)
                F = F + (q - F) * float(ss(60, 72, k))
            s, a_, b_ = wall(k); wx, wy = ((X + .5 - a_) / s), ((Y + .5 - b_) / s)      # clip pixel -> still-frame pixel
            q = remap(P, wx / .9375 - .5, wy / .9375 - .5, IP, borderMode=cv2.BORDER_REPLICATE)
            soft = float(1 - ss(26, 46, k))
            if soft > .02: q = cv2.GaussianBlur(q, (0, 0), 2.6 * soft * SC + .01)
            e = lambda z, lo, hi, f_: ss(lo - f_, lo + f_, z) * (1 - ss(hi - f_, hi + f_, z))
            m = (e(wx, 287, 946, 1.5) * (1 - ss(1158, 1163, wy)))[..., None]
            if m.max() > 0:
                ga = np.array([(F * m)[..., c].sum() / max((q * m)[..., c].sum(), 1) for c in range(3)]); ga = 1 + (np.clip(ga, .75, 1.2) - 1) * float(1 - ss(56, 72, k))
                F = F * (1 - m) + q * ga * m
        F = sharpen(F, .35 if SC >= 1 else 0)
        cv2.imwrite(f'{out}/{t:03d}.png', np.clip(F, 0, 255).astype(np.uint8)); print(t, 'src', k, 'view %.0f %.0f %.0f' % (vx, vy, vw), flush=True)
