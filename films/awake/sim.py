#!/usr/bin/env python3
"""The blanket. A cloth of points a couple of centimetres apart is laid over you in the bed and left to settle; then the
film is played to it. It never sees what climbs on: only that the mattress is pressed down here and there, that
something pushes it from above, and later that something lifts it from underneath. Nothing in it is animated by hand.

    blender -b --factory-startup -P sim.py -- --cell=0.016        (or any Python with numpy: python3 sim.py --cell=0.016)

Writes cache/blanket.pc2 (every point of the cloth on every frame), cache/blanket.json (its grid), and
cache/mattress.pc2 + .json (the mattress, with the same hollows pressed into it), which the build reads.
Options: --cell (metres between points)  --end (seconds to simulate)  --sub (steps a frame)  --settle (seconds before the film)
"""
import json
import math
import os
import struct
import sys
import time
import numpy as np

ROOT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ROOT)
from scene import story as ST  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
args = dict(a.lstrip('-').split('=', 1) if '=' in a else (a.lstrip('-'), '1') for a in argv if a.startswith('--'))
CELL = float(args.get('cell', 0.02))
T_END = float(args.get('end', ST.T_TITLE))
SUB = int(args.get('sub', 12))
SETTLE = float(args.get('settle', 9.0))
PASSES = int(args.get('passes', 3))             # how many times a step the cloth is pulled back to its own measure
HOLD = 5.5                                    # for this long of the settling, the top hem is held where you pulled it up to
NAME = args.get('name', 'blanket')
TH = ST.TH
X0, X1, Y0, Y1 = ST.BED
ZT = ST.BED_TOP
G = -9.81
DT = 1.0 / (ST.FPS * SUB)
DAMP = math.exp(-3.0 * DT)                    # a heavy quilt: the air and its own stuffing slow it
MU_BED = 0.85                                 # it does not slide about on the sheet
K_PULL, K_PUSH = 1.0, 0.12                    # it will not stretch, but it gives a little when pushed together
K_SHEAR, K_SHEAR_IN = 0.6, 0.08
K_BEND = 0.35                                 # a quilt folds in broad folds, not sharp creases
RE = 0.04                                     # the mattress has a rounded edge
STICK = 0.0005                                # a point at rest on something stays put unless it is really pulled

# ---- the cloth: a grid in its own flat measure (u across the bed, s from the top hem towards the foot)
nx = int(round((ST.BL_X1 - ST.BL_X0) / CELL)) + 1
ny = int(round(ST.BL_LEN / CELL)) + 1
u = np.linspace(ST.BL_X0, ST.BL_X1, nx)
s = np.linspace(0.0, ST.BL_LEN, ny)
cu, cs = float(u[1] - u[0]), float(s[1] - s[0])
P = np.empty((ny, nx, 3))                     # it starts flat in the air above you, its end out past the foot of the bed
P[:, :, 0] = u[None, :]
P[:, :, 1] = (ST.BL_TOP_Y + s)[:, None]
P[:, :, 2] = 0.97
V = np.zeros_like(P)
Pf = P.reshape(-1, 3)
N = Pf.shape[0]
touch = np.zeros(N, bool)


def pair(A, B, rest, k_pull, k_push):
    """Bring two sets of points (views into the cloth, no point in both) towards the distance they should keep."""
    d = B - A
    L = np.sqrt((d * d).sum(-1)) + 1e-9
    C = L - rest
    k = np.where(C > 0, k_pull, k_push)
    corr = (0.5 * k * C / L)[..., None] * d
    A += corr
    B -= corr


def solve():
    for c in (0, 1):                                            # along the rows and the columns
        pair(P[:, c:nx - 1:2], P[:, c + 1:nx:2], cu, K_PULL, K_PUSH)
        pair(P[c:ny - 1:2, :], P[c + 1:ny:2, :], cs, K_PULL, K_PUSH)
    dg = math.hypot(cu, cs)
    for c in (0, 1):                                            # across the diagonals
        pair(P[c:ny - 1:2, 0:nx - 1], P[c + 1:ny:2, 1:nx], dg, K_SHEAR, K_SHEAR_IN)
        pair(P[c:ny - 1:2, 1:nx], P[c + 1:ny:2, 0:nx - 1], dg, K_SHEAR, K_SHEAR_IN)
    for c in range(4):                                          # every second point: this is what resists folding
        pair(P[:, c:nx - 2:4], P[:, c + 2:nx:4], 2 * cu, 0.0, K_BEND)
        pair(P[c:ny - 2:4, :], P[c + 2:ny:4, :], 2 * cs, 0.0, K_BEND)
    for c in range(8):                                          # and every fourth, for the broad folds
        pair(P[:, c:nx - 4:8], P[:, c + 4:nx:8], 4 * cu, 0.0, K_BEND * 0.5)
        pair(P[c:ny - 4:8, :], P[c + 4:ny:8, :], 4 * cs, 0.0, K_BEND * 0.5)


def dent(x, y, dl):
    """How far the mattress is pressed down at (x, y): under each hand and knee a pit of its own shape, in a broad hollow."""
    D = np.zeros_like(x)
    for kind, cx, cy, d in dl:
        if kind == 'h':
            r2 = (x - cx) ** 2 + (y - cy) ** 2
            rho2 = ((x - cx) / (ST.HAND_R[0] + TH)) ** 2 + ((y - cy) / (ST.HAND_R[1] + TH)) ** 2
            D += d * ((1.0 - ST.HAND_PIT) * np.exp(-r2 / (2 * 0.16 ** 2)) + ST.HAND_PIT * np.maximum(0.0, 1.0 - rho2))
        else:                                                   # a knee, and the shin lying behind it
            ty = np.clip((y - cy) / ST.SHIN, 0.0, 1.0)
            r2 = (x - cx) ** 2 + (y - (cy + ty * ST.SHIN)) ** 2
            D += d * (1.0 - 0.5 * ty) * ((1.0 - ST.KNEE_PIT) * np.exp(-r2 / (2 * 0.17 ** 2)) + ST.KNEE_PIT * np.maximum(0.0, 1.0 - r2 / (ST.KNEE_R + TH) ** 2))
    return D


def grip(idx, n, moved, mu):
    """Friction: a point resting on something goes where that thing goes, not where it was sliding to."""
    d = Pf[idx] - Pp[idx] - moved
    d -= (d * n).sum(1, keepdims=True) * n
    L = np.sqrt((d * d).sum(1, keepdims=True))
    Pf[idx] -= np.where(L < STICK, 1.0, mu) * d
    touch[idx] = True


MC = np.array([0.5 * (X0 + X1), 0.5 * (Y0 + Y1), ZT - 0.6])     # the mattress and the base it sits on: a box with rounded edges
MH = np.array([0.5 * (X1 - X0), 0.5 * (Y1 - Y0), 0.6]) - RE


def collide(t):
    x, y, z = Pf[:, 0], Pf[:, 1], Pf[:, 2]
    # ---- the mattress, with the hollows pressed into it
    m = TH + 0.002
    idx = np.nonzero((x > X0 - m) & (x < X1 + m) & (y > Y0 - m) & (y < Y1 + m) & (z < ZT + m))[0]
    if len(idx):
        p = Pf[idx] - MC
        p[:, 2] += dent(x[idx], y[idx], ST.dents(t))            # measured as if it were not pressed in
        q = np.abs(p) - MH
        qo = np.maximum(q, 0.0)
        lo = np.sqrt((qo * qo).sum(1))
        d = lo + np.minimum(q.max(1), 0.0) - RE                 # how far outside its surface
        hit = d < TH
        if hit.any():
            ii, p, q, qo, lo, d = idx[hit], p[hit], q[hit], qo[hit], lo[hit], d[hit]
            n = np.zeros_like(p)
            inside = lo < 1e-9
            n[~inside] = qo[~inside] / lo[~inside, None]
            n[inside, q[inside].argmax(1)] = 1.0
            n *= np.sign(p)
            Pf[ii] += n * (TH - d)[:, None]
            grip(ii, n, 0.0, MU_BED)
    low = z < TH                                                # the floor
    if low.any():
        Pf[low, 2] = TH
    # ---- 'under': you and the pillows. The cloth was laid over these and stays outside them.
    # ---- 'dome':  what is under the blanket with you: a mound rising out of the mattress, that lifts the cloth.
    # ---- 'over':  its hands and knees, and the weight on your chest. The cloth is always underneath those.
    now, was = ST.colliders(t), ST.colliders(t - DT)
    for a, b in zip(now, was):
        side = a[-1]
        if a[0] in 'ep':
            c, r, mu = np.array(a[1]), np.array(a[2]), a[3]
            if r[2] <= 1e-4:
                continue
            R = r + TH
            mv = c - np.array(b[1])
            if side == 'under':
                idx = np.nonzero((x > c[0] - R[0]) & (x < c[0] + R[0]) & (y > c[1] - R[1]) & (y < c[1] + R[1]) & (z > c[2] - R[2]) & (z < c[2] + R[2]))[0]
                if not len(idx):
                    continue
                q = (Pf[idx] - c) / R
                if a[0] == 'p':                                 # a pillow: squarer in plan
                    k = np.sqrt((np.abs(q[:, 0]) ** ST.PILLOW_P + np.abs(q[:, 1]) ** ST.PILLOW_P) ** (2.0 / ST.PILLOW_P) + q[:, 2] ** 2)
                else:
                    k = np.sqrt((q * q).sum(1))
                ins = k < 1.0
                if not ins.any():
                    continue
                ii, q, k = idx[ins], q[ins], np.maximum(k[ins], 1e-6)[:, None]
                Pf[ii] = c + q / k * R
                n = q / R
                n /= np.sqrt((n * n).sum(1, keepdims=True)) + 1e-9
                grip(ii, n, mv, mu)
                continue
            idx = np.nonzero((x > c[0] - R[0]) & (x < c[0] + R[0]) & (y > c[1] - R[1]) & (y < c[1] + R[1]))[0]
            if not len(idx):
                continue
            qx, qy = (x[idx] - c[0]) / R[0], (y[idx] - c[1]) / R[1]
            rho2 = qx * qx + qy * qy
            k = rho2 < 1.0
            if not k.any():
                continue
            idx, qx, qy, rho2 = idx[k], qx[k], qy[k], rho2[k]
            zi = z[idx]
            if side == 'dome':
                e = 1.0 - rho2
                on_bed = np.clip((Y1 - 0.02 - y[idx]) / 0.12, 0.0, 1.0) * np.clip((X1 - 0.03 - np.abs(x[idx])) / 0.10, 0.0, 1.0)
                zs = c[2] + R[2] * e ** 0.7 * on_bed * on_bed * (3.0 - 2.0 * on_bed)     # it is a mound on the bed, not past its edges
                bad = (zi < zs) & (on_bed > 0.0)
                if bad.any():
                    ii = idx[bad]
                    Pf[ii, 2] = zs[bad]
                    g = 1.4 * R[2] * np.maximum(e[bad], 1e-3) ** -0.3
                    n = np.stack([g * qx[bad] / R[0], g * qy[bad] / R[1], np.ones(len(ii))], 1)
                    n /= np.sqrt((n * n).sum(1, keepdims=True))
                    grip(ii, n, mv, mu)
                continue
            h = R[2] * (1.0 - rho2)                             # its underside is rounded, with no sharp edge to it
            cap = zi <= c[2]                                    # under the palm
            bad = cap & (zi > c[2] - h)
            if bad.any():
                ii = idx[bad]
                Pf[ii, 2] = (c[2] - h)[bad]
                n = np.stack([2.0 * R[2] * qx[bad] / R[0], 2.0 * R[2] * qy[bad] / R[1], -np.ones(len(ii))], 1)
                n /= np.sqrt((n * n).sum(1, keepdims=True)) + 1e-9
                grip(ii, n, mv, mu)
            sd = ~cap                                           # beside it, above its widest part: the cloth goes round
            if sd.any():
                ii, f = idx[sd], 1.0 / np.maximum(np.sqrt(rho2[sd]), 1e-6)
                Pf[ii, 0], Pf[ii, 1] = c[0] + R[0] * qx[sd] * f, c[1] + R[1] * qy[sd] * f
                n = np.stack([qx[sd] / R[0], qy[sd] / R[1], np.zeros(len(ii))], 1)
                n /= np.sqrt((n * n).sum(1, keepdims=True)) + 1e-9
                grip(ii, n, mv, mu)
        else:
            pa, pb, rad, mu = np.array(a[1]), np.array(a[2]), a[3], a[4]
            if rad <= 1e-4:
                continue
            R = rad + TH
            lo, hi = np.minimum(pa, pb) - R, np.maximum(pa, pb) + R
            ab = pb - pa
            if side == 'under':
                idx = np.nonzero((x > lo[0]) & (x < hi[0]) & (y > lo[1]) & (y < hi[1]) & (z > lo[2]) & (z < hi[2]))[0]
                if not len(idx):
                    continue
                hh = np.clip(((Pf[idx] - pa) @ ab) / (ab @ ab), 0.0, 1.0)[:, None]
                d = Pf[idx] - (pa + hh * ab)
                L = np.sqrt((d * d).sum(1))
                ins = L < R
                if not ins.any():
                    continue
                ii, d, L, hh = idx[ins], d[ins], np.maximum(L[ins], 1e-6)[:, None], hh[ins]
                Pf[ii] = pa + hh * ab + d / L * R
                grip(ii, d / L, (pa - np.array(b[1])) * (1 - hh) + (pb - np.array(b[2])) * hh, mu)
                continue
            idx = np.nonzero((x > lo[0]) & (x < hi[0]) & (y > lo[1]) & (y < hi[1]))[0]
            if not len(idx):
                continue
            hh = np.clip(((x[idx] - pa[0]) * ab[0] + (y[idx] - pa[1]) * ab[1]) / (ab[0] ** 2 + ab[1] ** 2), 0.0, 1.0)
            dx, dy = x[idx] - (pa[0] + hh * ab[0]), y[idx] - (pa[1] + hh * ab[1])
            d2 = dx * dx + dy * dy
            k = d2 < R * R
            if not k.any():
                continue
            idx, hh, dx, dy, dd = idx[k], hh[k], dx[k], dy[k], np.sqrt(d2[k])
            h = (R * R - d2[k]) / R
            za = pa[2] + hh * ab[2]
            zi = z[idx]
            cap = zi <= za
            bad = cap & (zi > za - h)
            mv = (pa - np.array(b[1]))[None, :] * (1 - hh[:, None]) + (pb - np.array(b[2]))[None, :] * hh[:, None]
            if bad.any():
                ii = idx[bad]
                Pf[ii, 2] = (za - h)[bad]
                n = np.stack([2.0 * dx[bad] / R, 2.0 * dy[bad] / R, -np.ones(len(ii))], 1)
                n /= np.sqrt((n * n).sum(1, keepdims=True))
                grip(ii, n, mv[bad], mu)
            sd = ~cap
            if sd.any():
                ii, f = idx[sd], R / np.maximum(dd[sd], 1e-6)
                Pf[ii, 0] += dx[sd] * (f - 1.0)
                Pf[ii, 1] += dy[sd] * (f - 1.0)
                n = np.stack([dx[sd], dy[sd], np.zeros(len(ii))], 1) / np.maximum(dd[sd], 1e-6)[:, None]
                grip(ii, n, mv[sd], mu)

def step(t, hold):
    """One step of time, ending at film time t."""
    global Pp
    V[:, :, 2] += G * DT
    np.multiply(V, DAMP, out=V)
    Pp = Pf.copy()
    np.add(P, V * DT, out=P)
    touch[:] = False
    for _ in range(PASSES):
        solve()
        if hold:
            P[0, :, 1] = ST.BL_TOP_Y
        collide(t)
    Vf = V.reshape(-1, 3)
    Vf[:] = (Pf - Pp) / DT
    Vf[touch] *= 0.5                                            # what lies on something does not bounce on it
    sp = np.sqrt((Vf * Vf).sum(-1))
    Vf[sp < 0.004] = 0.0                                        # what is all but still, is still
    np.clip(V, -6.0, 6.0, out=V)


f_first = 1 - int(round(SETTLE * ST.FPS))
f_last = ST.F(T_END)
frames = f_last
out = np.empty((frames, N, 3), np.float32)
print(f'blanket: {nx} x {ny} = {N} points, {cu * 100:.1f} cm apart; {SUB} steps a frame; frames {f_first}..{f_last}', flush=True)
t_wall = time.time()
Pp = Pf.copy()
for f in range(f_first, f_last + 1):
    if f >= 1:
        out[f - 1] = Pf
    if f == f_last:
        break
    t0 = (f - 1) / ST.FPS
    for k in range(SUB):
        step(max(0.0, t0 + (k + 1) * DT), hold=(f - f_first) < HOLD * ST.FPS)
    if not np.isfinite(Pf).all():
        raise SystemExit(f'the blanket blew up at frame {f}')
    if f % int(args.get('every', 240)) == 0 or f == 0:
        sp = np.sqrt((V * V).sum(-1))
        jj = int(sp.argmax())
        eu = np.sqrt(((P[:, 1:] - P[:, :-1]) ** 2).sum(-1)) / cu
        es = np.sqrt(((P[1:] - P[:-1]) ** 2).sum(-1)) / cs
        if 'debug' in args:
            ja, ia = np.unravel_index(int(eu.argmax()), eu.shape)
            jb, ib = np.unravel_index(int(es.argmax()), es.shape)
            print(f'    across: {eu.max():.2f} between {np.round(P[ja, ia], 3)} and {np.round(P[ja, ia + 1], 3)} (row {ja} of {ny})', flush=True)
            print(f'    along:  {es.max():.2f} between {np.round(P[jb, ib], 3)} and {np.round(P[jb + 1, ib], 3)} (row {jb} of {ny})', flush=True)
        print(f'  frame {f:5d}  t={max(0.0, t0):5.1f}s  fastest {sp.max():.3f} m/s at ({Pf[jj, 0]:.2f}, {Pf[jj, 1]:.2f}, {Pf[jj, 2]:.2f})  moving {int((sp > 0.01).sum()):5d}  mean {sp.mean() * 1000:.1f} mm/s  z {Pf[:, 2].min():.3f}..{Pf[:, 2].max():.3f}  hem y {P[0, :, 1].min():.3f}..{P[0, :, 1].max():.3f}  stretch {eu.mean():.3f}/{eu.max():.2f} {es.mean():.3f}/{es.max():.2f}  {time.time() - t_wall:.0f}s', flush=True)

# ---- a cloth at rest still trembles by a fraction of a millimetre: smooth that away in time, and only that. Where it
# ---- really moves, it is left exactly as it was simulated, so that a hand coming down is as sudden as it was.
w = np.array([0.06, 0.24, 0.40, 0.24, 0.06], np.float32)
sm = np.zeros_like(out)
for k, wk in enumerate(w):
    sm += wk * out[np.clip(np.arange(frames) + k - 2, 0, frames - 1)]
mv = np.zeros((frames, N), np.float32)
mv[1:] = np.sqrt(((out[1:] - out[:-1]) ** 2).sum(-1))
mv[:-1] = np.maximum(mv[:-1], mv[1:])
mv[1:] = np.maximum(mv[1:], mv[:-1])
keep = np.clip((mv - 0.0008) / 0.0040, 0.0, 1.0)[..., None]
sm += (out - sm) * (keep * keep * (3.0 - 2.0 * keep))
os.makedirs(os.path.join(ROOT, 'cache'), exist_ok=True)

# ---- the mattress: its top is pressed down by the same hollows the blanket was laid into
ZB, MCELL = 0.30, 0.025
prof = []                                                       # its cross-section: (x, z, how much of a hollow it takes)
for k in range(8):
    zz = ZB + (ZT - RE - ZB) * k / 8
    prof.append((X0, zz, ST.smooth((zz - ZB) / (ZT - RE - ZB))))
for k in range(6):
    a = math.pi * (1.0 - 0.5 * k / 6)
    prof.append((X0 + RE + RE * math.cos(a), ZT - RE + RE * math.sin(a), 1.0))
nt = int(round((X1 - X0 - 2 * RE) / MCELL))
for k in range(nt + 1):
    prof.append((X0 + RE + (X1 - X0 - 2 * RE) * k / nt, ZT, 1.0))
prof += [(X0 + X1 - xx, zz, ww) for xx, zz, ww in reversed(prof[:14])]
prof = np.array(prof)
mnx, mny = len(prof), int(round((Y1 - Y0) / MCELL)) + 1
MX = np.repeat(prof[None, :, 0], mny, 0).ravel()
MY = np.repeat(np.linspace(Y0, Y1, mny)[:, None], mnx, 1).ravel()
MZ = np.repeat(prof[None, :, 1], mny, 0).ravel()
MW = np.repeat(prof[None, :, 2], mny, 0).ravel()
mframes = ST.F(ST.T_TITLE)
mat = np.empty((mframes, mnx * mny, 3), np.float32)
mat[:, :, 0], mat[:, :, 1] = MX, MY
for f in range(1, mframes + 1):
    mat[f - 1, :, 2] = MZ - MW * dent(MX, MY, ST.dents((f - 1) / ST.FPS))
with open(os.path.join(ROOT, 'cache', 'mattress.pc2'), 'wb') as fh:
    fh.write(struct.pack('<12siiffi', b'POINTCACHE2\0', 1, mnx * mny, 1.0, 1.0, mframes))
    mat.tofile(fh)
with open(os.path.join(ROOT, 'cache', 'mattress.json'), 'w') as fh:
    json.dump(dict(nx=mnx, ny=mny, frames=mframes, points=mnx * mny, zb=ZB), fh)

path = os.path.join(ROOT, 'cache', NAME + '.pc2')
with open(path, 'wb') as fh:
    fh.write(struct.pack('<12siiffi', b'POINTCACHE2\0', 1, N, 1.0, 1.0, frames))
    sm.tofile(fh)
with open(os.path.join(ROOT, 'cache', NAME + '.json'), 'w') as fh:
    json.dump(dict(nx=nx, ny=ny, cu=cu, cs=cs, x0=ST.BL_X0, len=ST.BL_LEN, frames=frames, cell=CELL, points=N), fh)
d = np.sqrt(((sm[1:] - sm[:-1]) ** 2).sum(-1))
worst = d.max(1)
for f0 in range(0, frames - 1, 24):
    k = int(worst[f0:f0 + 24].argmax()) + f0
    if worst[k] > 0.03:
        j = int(d[k].argmax())
        print(f'  fast: {worst[k] * 100:.1f} cm in a frame at t={k / ST.FPS:.2f}s near ({sm[k, j, 0]:.2f}, {sm[k, j, 1]:.2f}, {sm[k, j, 2]:.2f}); {int((d[k] > 0.03).sum())} points', flush=True)
still = d[:ST.F(15.0)].max()
print(f'SIM OK {frames} frames, {N} points, {os.path.getsize(path) / 1e6:.0f} MB in {time.time() - t_wall:.0f}s; most a point moves in one frame: {d.max() * 100:.1f} cm; in the first 15 s: {still * 1000:.2f} mm', flush=True)