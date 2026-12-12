"""The head, as a function.

The head is lofted from horizontal slices.  At every height the slice is a rounded superellipse: its half
width comes from the outline drawn from the front, its front and back from the profile drawn from the side,
and an exponent says how square it is (the front of a face is flatter than an ellipse).  On top of that
come a few soft forms: the nose wedge, the eye sockets, the cheekbones, the lips, the chin.

Because the surface is a function, anything can be laid on it exactly: `front(x, z)` gives the depth of the
face at a point of the front view, so a feature drawn flat in the front view lands on the skin.
"""
import numpy as np
from . import geo


def _table(table, flat_ends=False):
    """A smooth function through (x, value) pairs (cubic, tangents from the neighbours), constant outside."""
    t = np.asarray(table, dtype=float)
    x, y = t[:, 0].copy(), t[:, 1].copy()
    m = np.gradient(y, x)
    if flat_ends:
        m[0] = m[-1] = 0.0

    def f(q):
        q = np.clip(np.asarray(q, dtype=float), x[0], x[-1])
        i = np.clip(np.searchsorted(x, q, side='right') - 1, 0, len(x) - 2)
        h = x[i + 1] - x[i]
        s = (q - x[i]) / h
        return ((2 * s ** 3 - 3 * s ** 2 + 1) * y[i] + (s ** 3 - 2 * s ** 2 + s) * h * m[i]
                + (-2 * s ** 3 + 3 * s ** 2) * y[i + 1] + (s ** 3 - s ** 2) * h * m[i + 1])
    return f


def _bell(r):
    r = np.clip(r, 0.0, 1.0)
    return (1.0 - r * r) ** 2


def _smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def _catmull(ext, n):
    """Uniform Catmull-Rom through ext[1:-1] (ext[0] and ext[-1] only steer the end tangents)."""
    segs = len(ext) - 3
    s = np.linspace(0.0, segs, n)
    i = np.minimum(s.astype(int), segs - 1)
    t = (s - i)[:, None]
    p0, p1, p2, p3 = ext[i], ext[i + 1], ext[i + 2], ext[i + 3]
    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t
                  + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t)


class Head:
    def __init__(self, d):
        self.d = d
        self.H = d['height']
        # dense samples of the three silhouettes, as functions of height
        o = self._pole_curve(d['outline'])
        f, b = self._profile(d['front'], d['back'])
        self._oz, self._ox = o[:, 1], np.maximum(o[:, 0], 0.0)
        self._fz, self._fy = f[:, 1], f[:, 0]
        self._bz, self._by = b[:, 1], b[:, 0]
        self._widest = _table(d['widest'])
        self._nf = _table(d['square_front'])
        self._nb = _table(d['square_back'])
        nose = np.asarray(d['nose'], dtype=float)[::-1]            # ascending height
        self._nose_h = _table(nose[:, [0, 1]], flat_ends=True)
        self._nose_w = _table(nose[:, [0, 2]])
        self._nose_z = (nose[0, 0], nose[-1, 0])
        self._plane = _table(d['plane'])

    @staticmethod
    def _pole_curve(points, n=1600):
        """The front outline (half width, height): the neighbours of the two end points are mirrored across
        the centre line, so the outline crosses it at right angles and the chin and the crown are round."""
        c = np.asarray(points, dtype=float)
        first, last = c[1].copy(), c[-2].copy()
        first[0] = -first[0]
        last[0] = -last[0]
        out = _catmull(np.concatenate([[first], c, [last]]), n)
        out[:, 1] = np.maximum.accumulate(out[:, 1])
        return out

    @staticmethod
    def _profile(front, back, n=1600):
        """The side profile is one closed curve: the front and the back meet at the chin and at the crown, and
        each continues into the other there, so neither pole is pinched."""
        f = np.asarray(front, dtype=float)
        b = np.asarray(back, dtype=float)

        def run(c, other):
            g0 = np.array([other[1, 0], c[1, 1]])           # the other curve's neighbour, at this one's height
            g1 = np.array([other[-2, 0], c[-2, 1]])
            out = _catmull(np.concatenate([[g0], c, [g1]]), n)
            out[:, 1] = np.maximum.accumulate(out[:, 1])
            return out
        return run(f, b), run(b, f)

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
        inside = (z > self._nose_z[0]) & (z < self._nose_z[1])
        h = np.where(inside, self._nose_h(z), 0.0)
        w = self._nose_w(z)
        r = np.clip(ax / w, 0.0, 1.0)
        out = out + h * (1.0 - r ** d['nose_sharp']) ** 2
        for cx, cz, rx, rz, push in d['forms']:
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
        return p + nrm * lift, nrm

    # -- the mesh
    def mesh(self, n_around=336, n_up=250):
        """Returns verts, faces, and the grid shape.  Columns are much denser over the nose and the front of
        the face, rows are denser from the chin to the brow, where the silhouette and the ink line need it."""
        # rows: heights, spaced evenly ALONG the front outline (so the caps at the chin and the crown are
        # round, not a flat fan), with extra rows between the chin and the brow
        oz, ox = self._oz, self._ox
        seg = np.hypot(np.diff(ox), np.diff(oz))
        mid = 0.5 * (oz[1:] + oz[:-1])
        dens = 1.0 + 1.9 * np.exp(-((mid - 0.050) / 0.050) ** 2)
        cum = np.concatenate([[0.0], np.cumsum(seg * dens)])
        zs = np.interp(np.linspace(0.0, cum[-1], n_up), cum, oz)
        zs = zs[1:-1]                                              # the two poles are single points
        # columns: angle from the front, by a density that peaks over the centre line
        pp = np.linspace(-np.pi, np.pi, 4001)
        dens = 1.0 + 2.0 * np.exp(-(pp / 0.95) ** 2) + 4.5 * np.exp(-(pp / 0.17) ** 2)
        cdf = np.concatenate([[0.0], np.cumsum(0.5 * (dens[1:] + dens[:-1]))])
        cdf /= cdf[-1]
        phi = np.interp(np.arange(n_around) / n_around, cdf, pp)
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

    def plane_edge(self, z):
        """Front-view x of the break between the front plane of the head and its side plane."""
        return self._plane(z) * self.half_width(z)

    def shading_normals(self, verts, mesh_normals):
        """Normals for the toon shading.  The true normals are pulled most of the way toward those of a smooth
        ellipsoid, so the form shadow does not follow every bump; then, beyond the plane break, they are turned
        to the side.  Lit from the front, the terminator therefore sits on a line that was drawn (plane_edge),
        not on whatever line the geometry happens to give."""
        d = self.d
        c = np.asarray(d['centre'])
        r = np.asarray(d['centre_radii'])
        s = (verts - c) / (r * r)
        s /= np.linalg.norm(s, axis=1, keepdims=True)
        k = d['round_normals']
        n = mesh_normals * (1.0 - k) + s * k
        n /= np.linalg.norm(n, axis=1, keepdims=True)
        x, y, z = verts[:, 0], verts[:, 1], verts[:, 2]
        soft = d['plane_soft']
        w = _smooth(-soft, soft, np.abs(x) - self.plane_edge(z))
        w = w * _smooth(0.045, 0.005, y)                 # round the back of the head: the planes are the face's
        px, py, pz = d['plane_normal']
        side = np.stack([np.sign(x) * px, np.full_like(x, py), np.full_like(x, pz)], axis=1)
        side /= np.linalg.norm(side, axis=1, keepdims=True)
        n = n * (1.0 - w[:, None]) + side * w[:, None]
        return n / np.linalg.norm(n, axis=1, keepdims=True)
