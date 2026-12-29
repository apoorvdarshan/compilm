"""Exact fold engine for s08b.

The bay is one flat sheet lying in front of us, hinged on three dead-straight creases (C1 near, C2, C3 far).
A state is (a1, a2, a3), the angle in degrees at each crease. (0,0,0) is the normal world, (0,0,90) the horizon
standing up as a wall, (0,90,90) the harbour as wall and the horizon as ceiling, (90,90,90) the town as wall.

Camera: at the origin, looking along +z, no tilt (horizon at a fixed row), so a wall at 90 degrees is a pure scale.
Everything is ray cast per pixel, so edges and creases are straight by construction.
"""
import math
import cv2
import numpy as np

W, H = 1152, 2048            # size of the paintings; the film frame is cut from this
# Fitted to the first painting (work/f0.png): its horizon, and the rows where the three creases lie on the ground.
CX, CY = 576.0, 1050.0       # rail centre, horizon row
F, CAM_H = 1000.0, 7.0
ROW1, ROW2, ROW3 = 1580.0, 1300.0, 1200.0     # in front of the train; behind the near town; behind the breakwater
C1, C2, C3 = (F * CAM_H / (r - CY) for r in (ROW1, ROW2, ROW3))
L1, L2, L3 = C2 - C1, C3 - C2, 15.0
FAR = C3 + L3
LEN = (L1, L2, L3)


def joints(state):
    """[(z, y)] of the four panel ends, and the direction of each panel."""
    z, y, ang = C1, -CAM_H, 0.0
    pts, dirs = [(z, y)], []
    for a, ln in zip(state, LEN):
        ang += a
        d = (math.cos(math.radians(ang)), math.sin(math.radians(ang)))
        dirs.append(d)
        z, y = z + ln * d[0], y + ln * d[1]
        pts.append((z, y))
    return pts, dirs


def rays(w=W, h=H, ss=1):
    xs = ((np.arange(w * ss, dtype=np.float32) + 0.5) / ss - CX) / F
    ys = (CY - (np.arange(h * ss, dtype=np.float32) + 0.5) / ss) / F
    return xs, ys


def cast(state, ss=1, near=0.4):
    """Per pixel: which panel (0..2, -1 none), distance along the panel, x in world units, depth."""
    xs, ys = rays(ss=ss)
    h, w = len(ys), len(xs)
    depth = np.full(h, np.inf, np.float32)      # every plane is parallel to x, so depth only depends on the row
    pid = np.full(h, -1, np.int8)
    along = np.zeros(h, np.float32)
    pts, dirs = joints(state)
    for i, ((z0, y0), (dz, dy)) in enumerate(zip(pts[:-1], dirs)):
        # ray (z=t, y=ys*t); plane through (z0,y0) with direction (dz,dy)
        den = ys * dz - dy
        with np.errstate(divide="ignore", invalid="ignore"):
            t = (y0 * dz - z0 * dy) / den
        s = (t * 1 - z0) * dz + (ys * t - y0) * dy
        ok = np.isfinite(t) & (t > near) & (s >= 0) & (s <= LEN[i]) & (t < depth)
        depth[ok], pid[ok], along[ok] = t[ok], i, s[ok]
    x = xs[None, :] * np.where(np.isfinite(depth), depth, 0)[:, None]
    return pid, along, x.astype(np.float32), depth


def row_of(z, y):
    return CY - F * y / z


def crease_rows(state):
    """Image row of each crease and of the free edge (None when behind us)."""
    pts, _ = joints(state)
    return [row_of(z, y) if z > 0.4 else None for z, y in pts]
