"""The head, as a function.

The head is lofted from horizontal slices.  At every height the slice is a rounded superellipse: its half
width comes from the outline drawn from the front, its front and back from the profile drawn from the side,
and an exponent says how square it is (the front of a face is much flatter than an ellipse).  On top of that
come a few soft forms: the nose wedge, the eye sockets, the cheeks, the lips.

Because the surface is a function, anything can be laid on it exactly: `front(x, z)` gives the depth of the
face at a point of the front view, so a feature drawn flat in the front view lands on the skin.
"""
import numpy as np
from . import geo


def _curve(points, n=600):
    """A smooth curve through (value, height) control points whose ends are the poles of the head: the
    reflected neighbours make the curve leave each pole at right angles to the axis, so the caps are round."""
    c = np.asarray(points, dtype=float)
    return geo.spline(c, n)


def _interp_table(table):
    t = np.asarray(table, dtype=float)
    return lambda z: np.interp(z, t[:, 0], t[:, 1])


def _bell(r):
    r = np.clip(r, 0.0, 1.0)
    return (1.0 - r * r) ** 2


class Head:
    def __init__(self, d):
        self.d = d
        self.H = d['height']
        # dense samples of the three silhouettes, as functions of height
        o = self._pole_curve(d['outline'], mirror_axis=0)
        f = self._pole_curve(d['front'])
        b = self._pole_curve(d['back'])
        self._oz, self._ox = o[:, 1], np.maximum(o[:, 0], 0.0)
        self._fz, self._fy = f[:, 1], f[:, 0]
        self._bz, self._by = b[:, 1], b[:, 0]
        self._widest = _interp_table(d['widest'])
        self._nf = _interp_table(d['square_front'])
        self._nb = _interp_table(d['square_back'])
        nose = np.asarray(d['nose'], dtype=float)[::-1]            # ascending height
        self._nz, self._nh, self._nw = nose[:, 0], nose[:, 1], nose[:, 2]

    @staticmethod
    def _pole_curve(points, mirror_axis=None, n=1200):
        c = np.asarray(points, dtype=float)
        # reflect the neighbours of the two end points through the poles so the spline is round there
        first = c[1].copy()
        last = c[-2].copy()
        if mirror_axis == 0:
            first[0] = -first[0]
            last[0] = -last[0]
        else:
            first[1] = 2 * c[0, 1] - first[1]
            last[1] = 2 * c[-1, 1] - last[1]
        ext = np.concatenate([[first], c, [last]])
        segs = len(ext) - 3
        s = np.linspace(0.0, segs, n)
        i = np.minimum(s.astype(int), segs - 1)
        t = (s - i)[:, None]
        p0, p1, p2, p3 = ext[i], ext[i + 1], ext[i + 2], ext[i + 3]
        return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t
                      + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t)

    # -- the slices
    def half_width(self, z):
        return np.interp(z, self._oz, self._ox)

    def y_front(self, z):
        return np.interp(z, self._fz, self._fy)

    def y_back(self, z):
        return np.interp(z, self._bz, self._by)

    def y_widest(self, z):
        yf, yb = self.y_front(z), self.y_back(z)
        return yf + (yb - yf) * self._widest(z)

    # -- soft forms, as a push along -y (out of the face) at a point of the front view
    def relief(self, x, z):
        d = self.d
        ax = np.abs(x)
        out = np.zeros_like(ax + z)
        # nose
        h = np.interp(z, self._nz, self._nh, left=0.0, right=0.0)
        w = np.interp(z, self._nz, self._nw)
        r = np.clip(ax / w, 0.0, 1.0)
        out = out + h * (1.0 - r ** d['nose_sharp']) ** 2
        for key in ('socket', 'cheek', 'temple', 'lips'):
            cx, cz, rx, rz, push = d[key]
            rr = np.sqrt(((ax - cx) / rx) ** 2 + ((z - cz) / rz) ** 2)
            out = out + push * _bell(rr)
        return out

    def front(self, x, z):
        """Depth (y) of the face at the front-view point (x, z)."""
        a = np.maximum(self.half_width(z), 1e-6)
        yw = self.y_widest(z)
        df = yw - self.y_front(z)
        n = self._nf(z)
        k = np.clip(1.0 - np.clip(np.abs(x) / a, 0.0, 1.0) ** n, 0.0, 1.0) ** (1.0 / n)
        return yw - df * k - self.relief(x, z)

    def place(self, x, z, lift=0.0):
        """Front-view points -> points on the skin and their outward normals."""
        x = np.asarray(x, dtype=float)
        z = np.asarray(z, dtype=float)
        e = 2e-4
        y = self.front(x, z)
        yx = (self.front(x + e, z) - self.front(x - e, z)) / (2 * e)
        yz = (self.front(x, z + e) - self.front(x, z - e)) / (2 * e)
        nrm = np.stack([yx, -np.ones_like(y), yz], axis=-1)
        nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True)
        p = np.stack([x, y, z], axis=-1)
        lift = np.asarray(lift, dtype=float)
        return p + nrm * (lift[..., None] if lift.ndim else lift), nrm

    def polar(self, phi, z, relief=True):
        """Points of the head at angle phi from the front (positive toward her left) and height z."""
        phi = np.asarray(phi, dtype=float)
        z = np.asarray(z, dtype=float)
        a = np.maximum(self.half_width(z), 1e-6)
        yw = self.y_widest(z)
        df = yw - self.y_front(z)
        db = self.y_back(z) - yw
        sp, cp = np.abs(np.sin(phi)), np.cos(phi)
        front = cp >= 0.0
        dd = np.where(front, df, db)
        nn = np.where(front, self._nf(z), self._nb(z))
        rho = (np.power(sp / a, nn) + np.power(np.abs(cp) / np.maximum(dd, 1e-6), nn)) ** (-1.0 / nn)
        x = rho * np.sin(phi)
        y = yw - rho * cp
        if relief:
            facing = np.clip((cp - 0.05) / 0.35, 0.0, 1.0)
            facing = facing * facing * (3.0 - 2.0 * facing)
            y = y - self.relief(x, z) * facing
        return np.stack([x, y, z + 0.0 * x], axis=-1)

    def smooth_normal(self, p):
        """The outward direction of a smooth ellipsoid around the skull, at points p."""
        c = np.asarray(self.d['centre'])
        r = np.array([0.074, 0.094, 0.110])
        n = (np.asarray(p) - c) / (r * r)
        return n / np.linalg.norm(n, axis=-1, keepdims=True)

    # -- the mesh
    def mesh(self, n_around=288, n_up=220):
        """Returns verts, faces, shading normals, and the grid shape.  Columns are denser at the front of the
        face and rows are denser over the features, where the silhouette needs it."""
        # rows: heights, spaced evenly ALONG the front outline (so the caps at the chin and the crown are
        # round, not a flat fan), with extra rows between the chin and the brow
        oz, ox = self._oz, self._ox
        seg = np.hypot(np.diff(ox), np.diff(oz))
        mid = 0.5 * (oz[1:] + oz[:-1])
        dens = 1.0 + 1.6 * np.exp(-((mid - 0.060) / 0.050) ** 2)
        cum = np.concatenate([[0.0], np.cumsum(seg * dens)])
        zs = np.interp(np.linspace(0.0, cum[-1], n_up), cum, oz)
        zs = zs[1:-1]                                              # the two poles are single points
        # columns: angle from the front, denser near the front
        u = np.linspace(-1.0, 1.0, n_around, endpoint=False)
        phi = np.pi * (0.55 * u + 0.45 * u ** 3)
        a = np.maximum(self.half_width(zs), 1e-6)[:, None]
        yw = self.y_widest(zs)[:, None]
        df = yw - self.y_front(zs)[:, None]
        db = self.y_back(zs)[:, None] - yw
        nf = self._nf(zs)[:, None]
        nb = self._nb(zs)[:, None]
        sp, cp = np.abs(np.sin(phi))[None, :], np.cos(phi)[None, :]
        front = cp >= 0.0
        dd = np.where(front, df, db)
        nn = np.where(front, nf, nb)
        rho = (np.power(sp / a, nn) + np.power(np.abs(cp) / np.maximum(dd, 1e-6), nn)) ** (-1.0 / nn)
        x = rho * np.sin(phi)[None, :]
        y = yw - rho * cp
        z = np.repeat(zs[:, None], n_around, axis=1)
        # the soft forms only act on the front of the face
        facing = np.clip((cp - 0.05) / 0.35, 0.0, 1.0)
        facing = facing * facing * (3.0 - 2.0 * facing)
        y = y - self.relief(x, z) * facing
        grid = np.stack([x, y, z], axis=2)
        nrows = len(zs)
        verts = np.concatenate([grid.reshape(-1, 3),
                                [[0.0, self.y_front(0.0), 0.0]],
                                [[0.0, self.y_front(self.H), self.H]]])
        faces = geo.grid_faces(n_around, nrows, wrap_u=True).tolist()
        bottom, top = nrows * n_around, nrows * n_around + 1
        for i in range(n_around):
            j = (i + 1) % n_around
            faces.append([bottom, j, i])
            faces.append([top, (nrows - 1) * n_around + i, (nrows - 1) * n_around + j])
        return verts, faces, (nrows, n_around)

    def shading_normals(self, verts, mesh_normals):
        """Normals for the toon shading: the true normals pulled most of the way toward those of a smooth
        ellipsoid, so the form shadow has one clean edge instead of following every bump."""
        d = self.d
        c = np.asarray(d['centre'])
        r = np.array([0.074, 0.094, 0.110])
        s = (verts - c) / (r * r)
        s /= np.linalg.norm(s, axis=1, keepdims=True)
        k = d['round_normals']
        n = mesh_normals * (1.0 - k) + s * k
        return n / np.linalg.norm(n, axis=1, keepdims=True)
