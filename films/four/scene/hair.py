"""The hair: long, straight and black, in large pointed clumps.

It is made of four things:
  * a cap that hugs the skull (so no scalp ever shows between the clumps);
  * blades: flattened, tapered clumps that end in a point.  The fringe, the side locks and the long hair down
    the back are all blades, each following a centre line;
  * a few loose strands (thin tapered tubes);
  * white pen strokes along some edges, the way black hair is inked.

Motion.  A clump's root is fixed to the head.  Further from the root the hair cares less about how the head is
tilted and more about gravity, and it is late: what the root does now, a point further down does a moment
later.  So every point is placed with the head's angles from a little earlier, scaled down with the distance
from the root.  That is all the follow-through there is, and it needs no simulation: any frame can be computed
on its own.
"""
import math
import zlib
import numpy as np
from . import geo


def _rz(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, -s, 0.0], [s, c, 0.0], [0.0, 0.0, 1.0]])


def _rx(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[1.0, 0.0, 0.0], [0.0, c, -s], [0.0, s, c]])


def _ry(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, 0.0, s], [0.0, 1.0, 0.0], [-s, 0.0, c]])


def head_matrix(yaw, pitch, roll, k=1.0):
    """Rotation of the head for angles in degrees (the same order as Character.pose).  k scales the nod and the
    tilt but not the turn: hair far from its root still goes round with the head, but hangs straight."""
    return _rz(math.radians(yaw)) @ _rx(math.radians(pitch) * k) @ _ry(math.radians(roll) * k)


def _rand(name, n=4):
    h = zlib.crc32(name.encode())
    return [((h >> (8 * i)) & 0xff) / 255.0 for i in range(n)]


class Blade:
    """One clump: a centre line (rest shape, in the head's frame with the head upright), a width and a
    thickness along it."""
    SIDES = 6

    def __init__(self, name, rest, half_width, thick, stiff=0.04, delay=0.5, sway=0.0, tube=False, turn=1.0):
        self.name = name
        self.rest = np.asarray(rest, dtype=float)
        self.n = len(self.rest)
        self.s = np.concatenate([[0.0], np.cumsum(np.linalg.norm(np.diff(self.rest, axis=0), axis=1))])
        self.w = np.asarray(half_width, dtype=float)
        self.th = np.asarray(thick, dtype=float)
        self.stiff, self.delay, self.sway, self.tube = stiff, delay, sway, tube
        self.turn = turn                     # how much of a turn of the head the far end goes round with (1: all)
        self.seed = _rand(name)

    def centre(self, head_fn, t, body=None):
        """World positions of the centre line at time t."""
        root = self.rest[0]
        out = np.empty_like(self.rest)
        for i in range(self.n):
            ti = t - self.delay * self.s[i]
            yaw, pitch, roll = head_fn(ti)
            k = math.exp(-self.s[i] / self.stiff)
            root_w = head_matrix(yaw, pitch, roll) @ root
            out[i] = root_w + head_matrix(yaw * (self.turn + (1.0 - self.turn) * k), pitch, roll, k) @ (self.rest[i] - root)
        if self.sway:
            a, b, c, _ = self.seed
            k = (self.s / max(self.s[-1], 1e-6)) ** 1.6 * self.sway
            out[:, 0] += k * (math.sin(2.0 * math.pi * (t / 2.3 + a)) + 0.4 * math.sin(2.0 * math.pi * (t / 0.9 + b)))
            out[:, 1] += k * 0.6 * math.sin(2.0 * math.pi * (t / 3.1 + c))
        if body is not None:
            out = body.push_out(out, 0.004 + self.th * 0.5)
        return out

    def ring_verts(self, p):
        """The clump's skin around a centre line: a lens (or a round tube) at every point."""
        t = np.gradient(p, axis=0)
        t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-12)
        out = p.copy()
        out[:, 2] = 0.0
        out[:, 1] -= 0.012                                   # radial from the axis of the neck
        ln = np.linalg.norm(out, axis=1, keepdims=True)
        out = np.where(ln > 1e-6, out / np.maximum(ln, 1e-6), np.array([0.0, -1.0, 0.0]))
        side = np.cross(t, out)
        ls = np.linalg.norm(side, axis=1, keepdims=True)
        # where the clump runs nearly straight out from the axis the cross product is unreliable: use the
        # horizontal direction across the radius instead, and never let the side flip along the clump
        alt = np.stack([-out[:, 1], out[:, 0], np.zeros(len(out))], axis=1)
        alt *= np.sign(np.sum(alt * side, axis=1, keepdims=True) + 1e-9)
        k = np.clip(ls / 0.35, 0.0, 1.0)
        side = side / np.maximum(ls, 1e-6) * k + alt * (1.0 - k)
        for i in range(1, len(side)):
            if np.dot(side[i], side[i - 1]) < 0.0:
                side[i] = -side[i]
        side /= np.maximum(np.linalg.norm(side, axis=1, keepdims=True), 1e-9)
        nrm = np.cross(side, t)
        nrm /= np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-9)
        nrm *= np.sign(np.sum(nrm * out, axis=1, keepdims=True) + 1e-9)        # the lens bulges outward
        w, th = self.w[:, None], self.th[:, None]
        if self.tube:
            ang = np.linspace(0.0, 2.0 * np.pi, self.SIDES, endpoint=False)
            return (p[:, None, :] + side[:, None, :] * (np.cos(ang)[None, :, None] * w[:, None, :])
                    + nrm[:, None, :] * (np.sin(ang)[None, :, None] * w[:, None, :])).reshape(-1, 3)
        ring = [p - side * w, p - side * w * 0.55 + nrm * th * 0.8, p + nrm * th, p + side * w * 0.55 + nrm * th * 0.8,
                p + side * w, p - nrm * th * 0.35]
        return np.stack(ring, axis=1).reshape(-1, 3)

    def faces(self, base):
        return geo.grid_faces(self.SIDES, self.n, wrap_u=True) + base

    def frame(self, p):
        """Unit vectors across the clump and out of it, at every point of a centre line."""
        v = self.ring_verts(p).reshape(self.n, self.SIDES, 3)
        side = v[:, 4] - v[:, 0]
        side /= np.maximum(np.linalg.norm(side, axis=1, keepdims=True), 1e-9)
        nrm = v[:, 2] - p
        nrm /= np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-9)
        return side, nrm

    def light_line(self, p, across, s0, s1, half, n=14):
        """A white pen stroke lying on the clump: from s0 to s1 of its length, `across` of its half width off
        the middle.  Returns the two edges (n points each)."""
        side, nrm = self.frame(p)
        i = np.linspace(s0, s1, n) * (self.n - 1)
        lo = np.floor(i).astype(int)
        hi = np.minimum(lo + 1, self.n - 1)
        f = (i - lo)[:, None]

        def at(a):
            return a[lo] * (1.0 - f) + a[hi] * f
        w = (self.w[lo] * (1.0 - f[:, 0]) + self.w[hi] * f[:, 0])[:, None]
        th = (self.th[lo] * (1.0 - f[:, 0]) + self.th[hi] * f[:, 0])[:, None]
        c = at(p) + at(side) * (across * w) + at(nrm) * (th * (1.0 - 0.35 * abs(across)) + 0.0007)
        prof = (np.sin(np.linspace(0.0, np.pi, n)) ** 0.7)[:, None] * half
        return c - at(side) * prof, c + at(side) * prof


def _point(n, belly=0.35, tip=0.6, root=0.75):
    """Half-width along a clump: `root` at the scalp, 1 at the belly, a point at the tip."""
    s = np.linspace(0.0, 1.0, n)
    up = root + (1.0 - root) * np.sin(np.clip(s / belly, 0.0, 1.0) * np.pi / 2.0)
    down = np.clip(1.0 - (s - belly) / (1.0 - belly), 0.0, 1.0) ** tip
    return np.where(s < belly, up, down)


class Hair:
    def __init__(self, head, d):
        self.head = head
        self.d = d
        self.blades = []
        self.ob = None
        self.cap = None

    # ---------------------------------------------------------------- the cap
    def hairline(self, phi):
        """Height of the edge of the hair at angle phi from the front."""
        d = self.d
        a = np.abs(phi)
        front, ear, nape = d['hairline_front'], d['hairline_ear'], d['hairline_nape']
        k1 = np.clip((a - math.radians(30.0)) / math.radians(34.0), 0.0, 1.0)
        k1 = k1 * k1 * (3.0 - 2.0 * k1)
        k2 = np.clip((a - math.radians(95.0)) / math.radians(60.0), 0.0, 1.0)
        k2 = k2 * k2 * (3.0 - 2.0 * k2)
        return front + (ear - front) * k1 + (nape - ear) * k2

    def cap_arrays(self, n_around=120, n_up=36):
        h = self.head
        phi = np.linspace(-np.pi, np.pi, n_around, endpoint=False)
        z0 = self.hairline(phi)
        # behind, the cap comes further down than the hairline: when she bows her head the long hair hangs clear
        # of her neck, and what shows there must be hair, not skin
        k2 = np.clip((np.abs(phi) - math.radians(95.0)) / math.radians(60.0), 0.0, 1.0)
        z0 = z0 - self.d.get('cap_drop', 0.0) * k2 * k2 * (3.0 - 2.0 * k2)
        t = np.linspace(0.0, 1.0, n_up)
        f = np.sin(t * np.pi / 2.0) ** 0.9
        z = z0[None, :] + (h.H - 1e-4 - z0)[None, :] * f[:, None]
        p = h.polar(np.repeat(phi[None, :], n_up, axis=0), z, relief=False)
        nrm = h.smooth_normal(p)
        thick = self.d['cap'] * (0.55 + 0.45 * f[:, None])               # thinner at the edge
        p = p + nrm * thick[:, :, None]
        return p.reshape(-1, 3), geo.grid_faces(n_around, n_up, wrap_u=True)

    # ---------------------------------------------------------------- the clumps
    def _on_head(self, x, z, lift):
        p, _ = self.head.place(np.asarray(x, dtype=float), np.asarray(z, dtype=float), lift)
        return p

    def _hang(self, edge, zh, torso):
        """Where long hair goes below the skull (rest shape, head upright): it is swept behind the shoulders and
        lies on the upper back, never over the shoulders.  edge: its last point on the skull; zh: heights below."""
        x0, y0, z0 = edge
        s = math.atan2(x0, -(y0 - 0.03))                              # its angle from the front
        s2 = math.copysign(math.pi - (math.pi - abs(s)) * 0.55, s)    # ... drawn in toward the middle of the back
        zc = np.clip(zh, torso.tz[0], torso.tz[-1])
        r = np.array([float(torso.radius(s2, z)) for z in zc]) + 0.012
        c = np.interp(zc, torso.tz, torso.tc)
        tx, ty = r * math.sin(s2), c - r * math.cos(s2)
        k = np.clip((z0 - zh) / 0.13, 0.0, 1.0)
        k = k * k * (3.0 - 2.0 * k)
        return x0 + (tx - x0) * k, y0 + (ty - y0) * k

    def design(self):
        from .body import Body
        torso = Body()
        d = self.d
        h = self.head
        cap = d['cap']
        B = self.blades = []
        # ---- fringe: clumps from the top of the forehead to about the brows, each ending in a point
        for k, (xr, xt, zt, w, layer) in enumerate(d['fringe']):
            n = 15
            s = np.linspace(0.0, 1.0, n)
            zr = d['fringe_root']
            x = xr + (xt - xr) * s + d['fringe_bend'] * np.sin(np.pi * s) * (1.0 if xt >= xr else -1.0)
            z = zr + (zt - zr) * (s ** 0.9)
            # a clump never leaves the front of the head: keep it inside the outline at its height
            lim = h.half_width(z) - 0.0045
            x = np.clip(x, -lim, lim)
            hover = d['fringe_hover'] * np.clip((zr - z) / (zr - 0.105), 0.0, 1.2) ** 1.3
            sunk = 0.006 * np.clip(1.0 - s / 0.22, 0.0, 1.0)             # the root starts inside the cap
            lift = cap + 0.0012 + layer * 0.0016 + hover - sunk
            p = self._on_head(x, z, lift)
            B.append(Blade(f'fringe{k}', p, w * _point(n, belly=0.30, tip=0.62, root=0.9), 0.0030 * _point(n, 0.3, 0.5, 0.2),
                           stiff=d['fringe_stiff'], delay=0.25))
        # ---- side locks: in front of the ears, down past the collar
        for side, tag in ((1.0, 'L'), (-1.0, 'R')):
            for k, (phi_deg, z_root, x_hang, y_hang, z_end, w) in enumerate(d['side_locks']):
                phi = math.radians(phi_deg) * side
                zs = np.linspace(z_root, d['hairline_ear'] + 0.004, 6)
                on = h.polar(np.full(6, phi), zs, relief=False)
                on = on + h.smooth_normal(on) * (cap - 0.001 - 0.010 * np.linspace(1.0, 0.0, 6)[:, None] ** 1.5)
                zh = np.linspace(on[-1, 2], z_end, 20)[1:]
                kk = np.clip((on[-1, 2] - zh) / 0.05, 0.0, 1.0)
                kk = kk * kk * (3.0 - 2.0 * kk)
                xh = on[-1, 0] + (side * x_hang - on[-1, 0]) * kk
                yh = on[-1, 1] + (y_hang - on[-1, 1]) * kk
                rest = np.concatenate([on, np.stack([xh, yh, zh], axis=1)])
                n = len(rest)
                B.append(Blade(f'lock{tag}{k}', rest, w * _point(n, belly=0.30, tip=0.55, root=0.65),
                               0.0060 * _point(n, 0.3, 0.5, 0.15), stiff=0.035, delay=0.55))
        # ---- the long hair down the back and over the shoulders
        for k, (phi_deg, z_end, w) in enumerate(d['back']):
            phi = math.radians(phi_deg)
            z_root = float(self.hairline(np.array([phi]))[0]) + 0.022
            zs = np.linspace(z_root, float(self.hairline(np.array([phi]))[0]) + 0.004, 5)
            on = h.polar(np.full(5, phi), zs, relief=False)
            on = on + h.smooth_normal(on) * (cap - 0.001 - 0.010 * np.linspace(1.0, 0.0, 5)[:, None] ** 1.5)
            zh = np.linspace(on[-1, 2], z_end, 22)[1:]
            xh, yh = self._hang(on[-1], zh, torso)
            rest = np.concatenate([on, np.stack([xh, yh, zh], axis=1)])
            n = len(rest)
            B.append(Blade(f'back{k}', rest, w * _point(n, belly=0.35, tip=0.5, root=0.8),
                           0.0090 * _point(n, 0.3, 0.5, 0.15), stiff=0.035, delay=0.6, turn=0.45))
        # ---- loose strands
        for k, (pts, r, sway) in enumerate(d['strands']):
            c = geo.resample(geo.spline(pts, 80), 22)
            p = self._on_head(c[:, 0], c[:, 1], cap + 0.004 + c[:, 2])
            B.append(Blade(f'strand{k}', p, r * geo.taper(22, start=0.6, end=0.0, a=0.1, b=0.7), np.zeros(22),
                           stiff=0.03, delay=0.5, sway=sway, tube=True))
        for k, (pts, r, sway) in enumerate(d['loose']):
            p = geo.resample(geo.spline(pts, 120), 30)
            B.append(Blade(f'loose{k}', p, r * geo.taper(30, start=0.5, end=0.0, a=0.08, b=0.6), np.zeros(30),
                           stiff=0.03, delay=0.6, sway=sway, tube=True))
        # ---- the mass of the long hair: one sheet hung round the back of the head from ear to ear.  Each of
        # its columns moves like a clump; together they are a curtain with no gaps.
        C = self.columns = []
        a0, a1, n_col = d['curtain']
        for k in range(n_col):
            phi = math.radians(a0 + (a1 - a0) * k / (n_col - 1.0))
            edge = float(self.hairline(np.array([phi]))[0])
            zs = np.linspace(edge + 0.030, edge + 0.003, 5)
            on = h.polar(np.full(5, phi), zs, relief=False)
            on = on + h.smooth_normal(on) * (cap - 0.004)
            zh = np.linspace(on[-1, 2], d['curtain_end'], 24)[1:]
            # below the skull the curtain goes behind the shoulders and down the back
            xh, yh = self._hang(on[-1], zh, torso)
            rest = np.concatenate([on, np.stack([xh, yh, zh], axis=1)])
            C.append(Blade(f'curtain{k}', rest, np.zeros(len(rest)), np.full(len(rest), 0.004), stiff=0.035, delay=0.6, turn=0.45))
        return self

    # ---------------------------------------------------------------- objects
    def build(self, col, mat, line_mat, head_fn, body=None):
        self.design()
        v, f = self.cap_arrays()
        self.cap = geo.mesh_object('hair_cap', v, f, col, smooth=True, materials=[mat])
        verts, faces, base = [], [], 0
        for b in self.blades:
            verts.append(b.ring_verts(b.centre(head_fn, 0.0, body)))
            faces.append(b.faces(base))
            base += b.n * b.SIDES
        self.ob = geo.mesh_object('hair', np.concatenate(verts), np.concatenate(faces), col, smooth=True,
                                  materials=[mat])
        v = np.concatenate([c.centre(head_fn, 0.0, body) for c in self.columns])
        n = self.columns[0].n
        self.curtain = geo.mesh_object('hair_curtain', v, geo.grid_faces(n, len(self.columns)), col, smooth=True,
                                       materials=[mat])
        # white pen strokes on some clumps
        self.lines = [(b, across, s0, s1) for b in self.blades for (key, across, s0, s1) in self.d['hair_lines']
                      if b.name == key]
        v, f = self._line_arrays([b.centre(head_fn, 0.0, body) for b in self.blades], 1.0)
        self.light = geo.mesh_object('hair_lines', v, f, col, smooth=False, materials=[line_mat]) if len(v) else None
        return self

    def _line_arrays(self, centres, pen):
        by_name = {b.name: c for b, c in zip(self.blades, centres)}
        verts, faces, base, n = [], [], 0, 14
        for b, across, s0, s1 in self.lines:
            a, c = b.light_line(by_name[b.name], across, s0, s1, self.d['hair_line_w'] * pen, n)
            verts += [a, c]
            i = np.arange(n - 1)
            faces.append(np.stack([i, i + 1, i + 1 + n, i + n], axis=1) + base)
            base += 2 * n
        if not verts:
            return np.zeros((0, 3)), np.zeros((0, 4), dtype=int)
        return np.concatenate(verts), np.concatenate(faces)

    def update(self, head_fn, t, body=None, pen=1.0):
        centres = [b.centre(head_fn, t, body) for b in self.blades]
        geo.set_verts(self.ob, np.concatenate([b.ring_verts(c) for b, c in zip(self.blades, centres)]))
        geo.set_verts(self.curtain, np.concatenate([c.centre(head_fn, t, body) for c in self.columns]))
        if self.light is not None:
            geo.set_verts(self.light, self._line_arrays(centres, pen)[0])
