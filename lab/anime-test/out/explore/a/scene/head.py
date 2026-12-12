"""The head, as a function.

The head is lofted from horizontal slices.  At every height the slice is drawn from four numbers taken from the
three silhouettes of the design (front outline, profile of the face, profile of the back) and a "side line":

    half width a      the outline seen from the front;
    front yf          the profile of the face (a smooth plane: lips, chin and nose are added afterwards);
    widest yw         where, in depth, the slice is at its widest (the jaw line, the cheekbone, the temple...);
    back yb           the back of the head, or under the jaw the closing of the jaw.

In front of the widest point the slice is a "bowed box": a boxy corner (a superellipse with a high exponent)
under a gentle parabolic bow, so the eyes lie on a nearly even curve and the face turns into its side plane
at the temple, the way a drawn anime face does.  Behind the widest point it is a plain superellipse.

On top of that come the forms that only exist near the middle of the face: the nose, the lips and the chin,
the eye sockets, the cheeks.  Because the profile of the base is smooth, none of them can print through to
the far contour of a three-quarter view.

Because the surface is a function, anything can be laid on it exactly: `front(x, z)` gives the depth of the
face at a point of the front view, so a feature drawn flat in the front view lands on the skin.
"""
import numpy as np
from . import geo


def pchip(table):
    """A smooth function through (position, value) points that never overshoots them (monotone cubic)."""
    t = np.asarray(table, dtype=float)
    x, y = t[:, 0], t[:, 1]
    h = np.diff(x)
    d = np.diff(y) / h
    m = np.zeros_like(y)
    same = d[:-1] * d[1:] > 0
    m[1:-1][same] = 2.0 * d[:-1][same] * d[1:][same] / (d[:-1][same] + d[1:][same])
    m[0], m[-1] = d[0], d[-1]

    def f(q):
        q = np.clip(np.asarray(q, dtype=float), x[0], x[-1])
        i = np.clip(np.searchsorted(x, q) - 1, 0, len(x) - 2)
        s = (q - x[i]) / h[i]
        return ((1 + 2 * s) * (1 - s) ** 2 * y[i] + s * (1 - s) ** 2 * h[i] * m[i]
                + s * s * (3 - 2 * s) * y[i + 1] + s * s * (s - 1) * h[i] * m[i + 1])
    return f


def _bell(r):
    r = np.clip(r, 0.0, 1.0)
    return (1.0 - r * r) ** 2


def _smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


class Head:
    def __init__(self, d):
        self.d = d
        # dense samples of the three silhouettes, as functions of height
        o = self._pole_curve(d['outline'])
        f = self._pole_curve(d['front'])
        b = self._pole_curve(d['back'])
        self.z0, self.H = float(o[0, 1]), float(o[-1, 1])
        self._oz, self._ox = np.maximum.accumulate(o[:, 1]), np.maximum(o[:, 0], 0.0)
        self._fz, self._fy = np.maximum.accumulate(f[:, 1]), f[:, 0]
        self._bz, self._by = np.maximum.accumulate(b[:, 1]), b[:, 0]
        self._pole_y = (float(f[0, 0]), float(f[-1, 0]))
        self._side = pchip([(z, y) for y, z in d['side']])
        self._nf = pchip(d['square_front'])
        self._nb = pchip(d['square_back'])
        self._bow = pchip(d['bow'])
        nose = np.asarray(d['nose'], dtype=float)[::-1]            # ascending height
        self._nose_h = pchip(nose[:, [0, 1]])
        self._nose_w = pchip(nose[:, [0, 2]])
        self._nose_z = (nose[0, 0], nose[-1, 0])
        self.turn = 0.0            # how far the head is turned from the camera (-1 .. 1): drives the cheats

    @staticmethod
    def _pole_curve(points, n=2400):
        """A smooth curve through (value, height) control points whose two ends are poles of the head: the
        neighbour of each end is mirrored through the pole's axis, so the curve passes each pole level and the
        caps are round (no pinch at the crown or the chin)."""
        c = np.asarray(points, dtype=float)
        first, last = c[1].copy(), c[-2].copy()
        first[0] = 2.0 * c[0, 0] - first[0]
        last[0] = 2.0 * c[-1, 0] - last[0]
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
        return np.clip(self._side(z), yf + 0.30 * (yb - yf), yb - 0.07 * (yb - yf))

    @staticmethod
    def section(s, n, bow):
        """The front of a slice: depth (1 at the middle of the face, 0 at the widest point) at the share s of
        the half width.  A boxy corner under a parabolic bow."""
        s = np.clip(s, 0.0, 1.0)
        return (1.0 - bow) * np.clip(1.0 - s ** n, 0.0, 1.0) ** (1.0 / n) + bow * (1.0 - s * s)

    # -- forms near the middle of the face, as a push along -y (out of the face) at a point of the front view
    def nose(self, x, z):
        """The nose: a ridge with a rounded crest."""
        ax = np.abs(x)
        inside = (z > self._nose_z[0]) & (z < self._nose_z[1])
        h = np.where(inside, self._nose_h(z), 0.0)
        r = np.clip(ax / self._nose_w(z), 0.0, 1.0)
        return h * (1.0 - r ** self.d['nose_sharp']) ** 2

    def relief(self, x, z):
        d = self.d
        ax = np.abs(x)
        out = self.nose(x, z) + np.zeros_like(ax + z)
        for cx, cz, rx, rz, push in d['forms']:
            rr = np.sqrt(((ax - cx) / rx) ** 2 + ((z - cz) / rz) ** 2)
            out = out + push * _bell(rr)
        return out

    @staticmethod
    def _fade(s):
        """The forms above only act on the front of the face: they fade out toward the widest point."""
        return 1.0 - _smooth(0.80, 0.98, s)

    def front(self, x, z):
        """Depth (y) of the face at the front-view point (x, z)."""
        a = np.maximum(self.half_width(z), 1e-6)
        yw = self.y_widest(z)
        df = yw - self.y_front(z)
        s = np.clip(np.abs(x) / a, 0.0, 1.0)
        return yw - df * self.section(s, self._nf(z), self._bow(z)) - self.relief(x, z) * self._fade(s)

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
        return p + nrm * lift, nrm

    # -- the mesh
    def rows(self, n_up=240):
        """Heights of the rows: spaced evenly ALONG the front outline (so the caps at the chin and the crown
        are round, not a flat fan), with extra rows between the chin and the brow."""
        oz, ox = self._oz, self._ox
        seg = np.hypot(np.diff(ox), np.diff(oz))
        mid = 0.5 * (oz[1:] + oz[:-1])
        dens = 1.0 + 1.6 * np.exp(-((mid - 0.055) / 0.050) ** 2)
        cum = np.concatenate([[0.0], np.cumsum(seg * dens)])
        zs = np.interp(np.linspace(0.0, cum[-1], n_up), cum, oz)
        return zs[1:-1]                                            # the two poles are single points

    def mesh(self, n_around=336, n_up=240):
        """Returns verts, faces and the grid shape.  Columns are denser at the front of the face and rows are
        denser over the features, where the silhouette needs it."""
        zs = self.rows(n_up)
        u = np.linspace(-1.0, 1.0, n_around, endpoint=False)
        phi = np.pi * (0.62 * u + 0.38 * u ** 3)                   # angle from the front, denser near the front
        a = np.maximum(self.half_width(zs), 1e-6)[:, None]
        yw = self.y_widest(zs)[:, None]
        df = yw - self.y_front(zs)[:, None]
        db = self.y_back(zs)[:, None] - yw
        nf = self._nf(zs)[:, None]
        bow = self._bow(zs)[:, None]
        nb = self._nb(zs)[:, None]
        sp, cp = np.abs(np.sin(phi))[None, :], np.cos(phi)[None, :]
        front = np.cos(phi) >= 0.0
        # the back of each slice: a superellipse, in closed form
        rho = (np.power(sp / a, nb) + np.power(np.abs(cp) / np.maximum(db, 1e-6), nb)) ** (-1.0 / nb)
        x = rho * np.sin(phi)[None, :]
        y = yw - rho * cp
        # the front of each slice: find, for every column's angle, the share s of the half width
        sk = 1.0 - (1.0 - np.linspace(0.0, 1.0, 1400)) ** 3
        gk = self.section(sk[None, :], nf, bow)
        ang = np.arctan2(a * sk[None, :], np.maximum(df, 1e-6) * gk)
        target = np.abs(phi[front])
        s = np.stack([np.interp(target, ang[i], sk) for i in range(len(zs))])
        g = self.section(s, nf, bow)
        xf = a * s * np.sign(phi[front])[None, :]
        zz = np.repeat(zs[:, None], int(front.sum()), axis=1)
        x[:, front] = xf
        y[:, front] = yw - df * g - self.relief(xf, zz) * self._fade(s)
        z = np.repeat(zs[:, None], n_around, axis=1)
        grid = np.stack([x, y, z], axis=2)
        nrows = len(zs)
        share = np.ones((nrows, n_around))                         # share of the half width (1 behind the widest point)
        share[:, front] = s
        self.grid = dict(zs=zs, front=front, share=share)
        verts = np.concatenate([grid.reshape(-1, 3),
                                [[0.0, self._pole_y[0], self.z0]],
                                [[0.0, self._pole_y[1], self.H]]])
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
        r = np.asarray(d['radii'])
        s = (verts - c) / (r * r)
        s /= np.linalg.norm(s, axis=1, keepdims=True)
        k = d['round_normals']
        n = mesh_normals * (1.0 - k) + s * k
        return n / np.linalg.norm(n, axis=1, keepdims=True)
