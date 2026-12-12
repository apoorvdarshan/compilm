"""Neck, shoulders and her top: a plain dark top with a pale round collar.

The torso is lofted from horizontal slices like the head (a width, a depth and a squareness at each height).
The neck is a tube whose upper rings lean with the head.  The collar is a flat band laid on the shoulders
around the neck, open at the front.  All heights are in the head's frame (0 = the tip of the chin, with the
head upright), so the shoulders are at about -0.13.
"""
import math
import numpy as np
from . import geo
from .hair import head_matrix

# (height, half width, half depth, centre y, squareness)
TORSO = [(-0.420, 0.190, 0.100, 0.035, 2.4), (-0.300, 0.196, 0.102, 0.034, 2.4), (-0.190, 0.198, 0.098, 0.032, 2.4),
         (-0.152, 0.192, 0.090, 0.031, 2.3), (-0.132, 0.176, 0.080, 0.030, 2.2), (-0.118, 0.146, 0.070, 0.028, 2.1),
         (-0.107, 0.110, 0.062, 0.025, 2.0), (-0.098, 0.082, 0.057, 0.021, 2.0), (-0.090, 0.062, 0.054, 0.018, 2.0),
         (-0.084, 0.052, 0.052, 0.016, 2.0)]
NECK_BASE = (-0.096, 0.0500, 0.0530, 0.016)      # height, half width, half depth, centre y
NECK_TOP = (0.048, 0.0455, 0.0490, -0.002)


class Body:
    def __init__(self):
        t = np.array(TORSO, dtype=float)
        self.tz, self.tw, self.td, self.tc, self.tn = t[:, 0], t[:, 1], t[:, 2], t[:, 3], t[:, 4]

    # -- the torso as a function
    def _at(self, z):
        return (np.interp(z, self.tz, self.tw), np.interp(z, self.tz, self.td), np.interp(z, self.tz, self.tc),
                np.interp(z, self.tz, self.tn))

    def radius(self, ang, z):
        """Distance of the torso's surface from its axis (x = 0, y = centre) in direction `ang`
        (0 = front, positive toward her left) at height z."""
        w, d, _, n = self._at(z)
        s, c = np.abs(np.sin(ang)), np.abs(np.cos(ang))
        return (np.power(s / w, n) + np.power(c / d, n)) ** (-1.0 / n)

    def shoulder_height(self, ang, r):
        """Height of the top surface of the shoulders at distance r from the axis in direction `ang`."""
        zs = np.linspace(self.tz[-1], -0.20, 80)
        rr = np.array([self.radius(ang, z) for z in zs])          # grows as z goes down
        return np.array([np.interp(ri, rr[:, i], zs) for i, ri in enumerate(np.atleast_1d(r))])

    def push_out(self, p, margin):
        """Keep points (hair) outside the neck and the torso: anything inside is moved straight outward."""
        p = np.array(p, dtype=float)
        margin = np.broadcast_to(np.asarray(margin, dtype=float), (len(p),))
        z = p[:, 2]
        # torso
        w, d, c, n = self._at(np.clip(z, self.tz[0], self.tz[-1]))
        dx, dy = p[:, 0], p[:, 1] - c
        r = np.hypot(dx, dy)
        ang = np.arctan2(dx, -dy)
        s_, c_ = np.abs(np.sin(ang)), np.abs(np.cos(ang))
        rt = (np.power(s_ / w, n) + np.power(c_ / d, n)) ** (-1.0 / n)
        # above the neck base the torso closes: its radius shrinks to nothing over 8 mm
        rt = rt * np.clip((self.tz[-1] + 0.008 - z) / 0.008, 0.0, 1.0)
        need = rt + margin
        inside = (r < need) & (z < self.tz[-1] + 0.008)
        k = np.where(inside, need / np.maximum(r, 1e-6), 1.0)
        p[:, 0] = dx * k
        p[:, 1] = dy * k + c
        # neck (a straight tube between its base and its top)
        f = np.clip((z - NECK_BASE[0]) / (NECK_TOP[0] - NECK_BASE[0]), 0.0, 1.0)
        nw = NECK_BASE[1] + (NECK_TOP[1] - NECK_BASE[1]) * f
        nd = NECK_BASE[2] + (NECK_TOP[2] - NECK_BASE[2]) * f
        nc = NECK_BASE[3] + (NECK_TOP[3] - NECK_BASE[3]) * f
        dx, dy = p[:, 0], p[:, 1] - nc
        q = np.sqrt((dx / (nw + margin)) ** 2 + (dy / (nd + margin)) ** 2)
        inside = (q < 1.0) & (z > NECK_BASE[0]) & (z < NECK_TOP[0] - 0.02)
        k = np.where(inside, 1.0 / np.maximum(q, 1e-6), 1.0)
        p[:, 0] = dx * k
        p[:, 1] = dy * k + nc
        return p

    # -- meshes
    def torso_arrays(self, n_around=96, n_up=60):
        zs = np.interp(np.linspace(0.0, 1.0, n_up), np.linspace(0.0, 1.0, len(self.tz)), self.tz)
        zs = np.sort(np.unique(np.concatenate([zs, np.linspace(-0.16, self.tz[-1], 40)])))
        ang = np.linspace(-np.pi, np.pi, n_around, endpoint=False)
        rows = []
        for z in zs:
            r = self.radius(ang, z)
            _, _, c, _ = self._at(z)
            rows.append(np.stack([r * np.sin(ang), c - r * np.cos(ang), np.full(n_around, z)], axis=1))
        v = np.concatenate(rows)
        f = geo.grid_faces(n_around, len(zs), wrap_u=True).tolist()
        top = len(v)
        v = np.concatenate([v, [[0.0, self.tc[-1], self.tz[-1] + 0.002]]])
        last = (len(zs) - 1) * n_around
        for i in range(n_around):
            f.append([top, last + i, last + (i + 1) % n_around])
        return v, f

    def neck_arrays(self, head_angles=(0.0, 0.0, 0.0), n_around=48, n_up=18):
        """The neck; its upper rings take up to half of the head's turn, nod and tilt."""
        yaw, pitch, roll = head_angles
        ang = np.linspace(-np.pi, np.pi, n_around, endpoint=False)
        rows = []
        for i in range(n_up):
            f = i / (n_up - 1.0)
            z = NECK_BASE[0] + (NECK_TOP[0] - NECK_BASE[0]) * f
            w = NECK_BASE[1] + (NECK_TOP[1] - NECK_BASE[1]) * f
            d = NECK_BASE[2] + (NECK_TOP[2] - NECK_BASE[2]) * f
            c = NECK_BASE[3] + (NECK_TOP[3] - NECK_BASE[3]) * f
            ring = np.stack([w * np.sin(ang), -d * np.cos(ang), np.zeros(n_around)], axis=1)
            k = 0.5 * f * f
            m = head_matrix(yaw * k, pitch * k, roll * k)
            centre = np.array([0.0, c, z])
            # the upper neck also swings a little about the base with the nod
            lean = head_matrix(0.0, pitch * 0.18 * f, roll * 0.18 * f)
            centre = np.array([0.0, NECK_BASE[3], NECK_BASE[0]]) + lean @ (centre - np.array([0.0, NECK_BASE[3], NECK_BASE[0]]))
            rows.append(centre + ring @ m.T)
        return np.concatenate(rows), geo.grid_faces(n_around, n_up, wrap_u=True)

    def collar_arrays(self, n=121, rows=7, thick=0.0026):
        """A flat round collar lying on the shoulders: two lobes that meet at the front."""
        a = np.linspace(-np.pi, np.pi, n)
        front = np.abs(a)
        # width of the band: nothing at the very front (the opening), full lobes beside it, narrower behind
        lobe = np.clip((front - math.radians(4.0)) / math.radians(20.0), 0.0, 1.0) ** 0.55
        back = np.clip((front - math.radians(75.0)) / math.radians(60.0), 0.0, 1.0)
        width = (0.050 - 0.016 * back * back * (3.0 - 2.0 * back)) * lobe
        # behind the neck there is no collar to see: the hair lies there.  The band narrows to nothing and sinks away
        gone = np.clip((front - math.radians(98.0)) / math.radians(34.0), 0.0, 1.0)
        gone = gone * gone * (3.0 - 2.0 * gone)
        width = width * (1.0 - gone)
        r_in = self.radius(a, np.full(n, self.tz[-1])) + 0.0015 - 0.0075 * gone
        k = np.linspace(0.0, 1.0, rows)
        top, bottom = [], []
        for kk in k:
            r = r_in + width * kk
            z = self.shoulder_height(a, r)
            c = np.interp(z, self.tz, self.tc)
            p = np.stack([r * np.sin(a), c - r * np.cos(a), z], axis=1)
            p[:, 2] -= 0.012 * gone
            top.append(p + [0.0, 0.0, 0.0035 + thick])
            bottom.append(p + [0.0, 0.0, 0.0035])
        top = np.array(top).reshape(-1, 3)
        bottom = np.array(bottom).reshape(-1, 3)
        f_top = geo.grid_faces(n, rows)
        f_bot = geo.grid_faces(n, rows, flip=True) + n * rows
        faces = [f_top, f_bot]
        # walls along the outer and inner edge
        for row, flip in ((rows - 1, False), (0, True)):
            i = np.arange(n - 1) + row * n
            w = np.stack([i, i + 1, i + 1 + n * rows, i + n * rows], axis=1)
            faces.append(w[:, ::-1] if flip else w)
        return np.concatenate([top, bottom]), np.concatenate(faces)
