"""The face: eyes, lashes, brows, the nose mark and the mouth, drawn in the front view and laid on the head.

Strokes are real meshes (ribbons lying on the skin), so their edges are geometry and anti-alias like
everything else.  The inside of the eye is one patch between the two lids; its material draws the white, the
iris, the pupil and the highlights from the patch's own coordinates, so a blink is only the lids moving.

Everything here is a function of a pose (a dict of numbers) and of where the camera is, and each call returns
arrays of the same size, so a frame of animation is `update(pose)`.

Three things an animator does by hand are done here by rule:
  * pen lines are not ruled: each has an attack and a long release, a slow fixed wander and a little
    variation in width (seeded by the stroke's name, so it is the same on every frame);
  * a stroke thins to nothing where the skin turns away from the camera, so nothing is drawn across the
    contour of the face (the far brow and the far lash stop short of it);
  * in a three-quarter view the far eye and brow are drawn a little narrower and nearer the nose than the
    surface would put them (`warp`), so the whole far eye stays on the face.
"""
import math
import numpy as np
from . import geo, look, nodes as N
from .head import pchip

LN = 65            # samples along an eyelid
EV = 9             # rows of the eye patch between the lids
LASH_N = 44        # samples along the upper lash line (plus its wing)
WING_N = 10
CM = 100.0         # the eye material works in centimetres

REST = dict(blink=0.0, wide=0.0, tight=0.0, brow=0.0, gaze=(0.0, 0.0), pupil=1.0, thing=0.0, pen=1.0,
            mouth=None, jaw=None)

MN = 41            # samples across the mouth
MV = 7             # rows of the patch inside the mouth

# Mouth shapes.  w: half width; open: height of the opening; up: the share of it above the resting line;
# corner: how far the corners sit above (+) or below (-) the middle; round: 0 pointed corners .. 1 round;
# teeth, tongue: how much of each shows; press: lips pressed together (a firmer line).
VISEMES = {
    'rest': dict(w=0.0116, open=0.0000, up=0.0, corner=-0.0006, round=0.0, teeth=0.0, tongue=0.0, press=0.0),
    'A':    dict(w=0.0100, open=0.0096, up=0.14, corner=0.0002, round=0.55, teeth=0.0, tongue=0.60, press=0.0),
    'I':    dict(w=0.0128, open=0.0038, up=0.24, corner=0.0004, round=0.25, teeth=0.90, tongue=0.0, press=0.0),
    'U':    dict(w=0.0056, open=0.0044, up=0.35, corner=0.0000, round=1.00, teeth=0.0, tongue=0.0, press=0.0),
    'E':    dict(w=0.0116, open=0.0062, up=0.16, corner=0.0002, round=0.35, teeth=0.65, tongue=0.30, press=0.0),
    'O':    dict(w=0.0070, open=0.0084, up=0.30, corner=0.0000, round=0.95, teeth=0.0, tongue=0.20, press=0.0),
    'MBP':  dict(w=0.0108, open=0.0000, up=0.0, corner=-0.0002, round=0.0, teeth=0.0, tongue=0.0, press=1.0),
    'FV':   dict(w=0.0102, open=0.0029, up=0.30, corner=0.0000, round=0.20, teeth=1.00, tongue=0.0, press=0.0),
}


def mouth_shape(weights=None):
    """Blend of mouth shapes: weights is {name: weight}; whatever is missing from 1 is the resting mouth."""
    weights = dict(weights or {})
    total = sum(v for k, v in weights.items() if k != 'rest')
    if total > 1.0:
        weights = {k: v / total for k, v in weights.items() if k != 'rest'}
        total = 1.0
    weights['rest'] = 1.0 - total
    return {key: sum(VISEMES[k][key] * v for k, v in weights.items()) for key in VISEMES['rest']}


def _smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def _normals2d(p):
    t = np.gradient(p, axis=0)
    t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-12)
    return np.stack([-t[:, 1], t[:, 0]], axis=1)


def strip2d(pts, w_left, w_right):
    """A stroke in the plane: the polyline widened to its left by w_left and to its right by w_right.
    Returns the two edge polylines."""
    p = np.asarray(pts, dtype=float)
    nrm = _normals2d(p)
    return p + nrm * np.asarray(w_left)[:, None], p - nrm * np.asarray(w_right)[:, None]


def press(n, peak=0.3, start=0.5, end=0.0, release=1.0):
    """The pressure of a pen stroke over n points: it starts at `start`, reaches 1 at the share `peak` of its
    length and lets go slowly to `end`."""
    s = np.linspace(0.0, 1.0, n)
    up = start + (1.0 - start) * np.sin(0.5 * np.pi * np.clip(s / max(peak, 1e-6), 0.0, 1.0)) ** 0.8
    k = np.clip((s - peak) / max(1.0 - peak, 1e-6), 0.0, 1.0)
    down = end + (1.0 - end) * np.cos(0.5 * np.pi * k) ** release
    return np.where(s < peak, up, down)


def _seed(name):
    h = 7
    for ch in name:
        h = (h * 131 + ord(ch)) % 1000003
    return h


def wander(name, pts, amp=0.00011):
    """The slow wander of a hand-drawn line: an offset across the stroke (metres) and a width factor at every
    point.  It depends only on the stroke's name and on the position along it, so it never changes in time."""
    rng = np.random.default_rng(_seed(name))
    ph = rng.uniform(0.0, 2.0 * np.pi, 4)
    p = np.asarray(pts, dtype=float)
    s = np.concatenate([[0.0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    off = amp * (np.sin(2 * np.pi * s / 0.017 + ph[0]) + 0.6 * np.sin(2 * np.pi * s / 0.0093 + ph[1]))
    wid = 1.0 + 0.07 * np.sin(2 * np.pi * s / 0.0125 + ph[2]) + 0.035 * np.sin(2 * np.pi * s / 0.0061 + ph[3])
    return off, wid


def pen_stroke(name, pts, half_width, amp=0.00011):
    """A pen line along pts with the given half widths, with its wander.  Returns the two edges."""
    p = np.asarray(pts, dtype=float)
    off, wid = wander(name, p, amp)
    p = p + _normals2d(p) * off[:, None]
    w = np.asarray(half_width) * wid
    return strip2d(p, w, w)


def wedge(base, length, angle_deg, half_width, bend=0.0, n=8):
    """A lash clump: a curved wedge from `base`, pointing along `angle_deg`, tapering to a point."""
    a = math.radians(angle_deg)
    s = np.linspace(0.0, 1.0, n)
    d = np.array([math.cos(a), math.sin(a)])
    nrm = np.array([-d[1], d[0]])
    mid = base[None, :] + d[None, :] * (length * s)[:, None] + nrm[None, :] * (bend * length * s * s)[:, None]
    w = half_width * (1.0 - s) ** 1.15
    return strip2d(mid, w, w)


class Face:
    def __init__(self, head, d):
        self.h = head
        self.d = d
        self.ink = None
        self.eyes = None
        up = geo.spline(d['upper_lid'], 800)
        lo = geo.spline(d['lower_lid'], 800)
        self._lid_x = np.linspace(up[0, 0], up[-1, 0], LN)
        self._lid_u = np.interp(self._lid_x, up[:, 0], up[:, 1])
        self._lid_l = np.interp(self._lid_x, lo[:, 0], lo[:, 1])
        self._lash = pchip(d['lash'])
        self._lash_from = d['lash'][0][0]
        # where the camera is, in the head's own frame (set by Character.pose)
        self.v = np.array([0.0, -1.0, 0.0])
        self.turn = 0.0            # degrees: + the camera is on her left, - on her right
        self.far = -1.0            # the side of the face that is turned away (sign of x)
        self.squash = 0.0
        self.slide = 0.0

    # ---------------------------------------------------------------- the camera's side
    def set_view(self, v):
        """v: unit vector from the head toward the camera, in the head's frame."""
        self.v = np.asarray(v, dtype=float)
        self.turn = math.degrees(math.atan2(self.v[0], -self.v[1]))
        self.far = -1.0 if self.turn >= 0.0 else 1.0
        t = abs(self.turn)
        self.squash = self.d['far_squash'] * float(_smooth(10.0, 42.0, t)) * (1.0 - float(_smooth(62.0, 85.0, t)))
        self.slide = self.d['profile_slide'] * float(_smooth(50.0, 88.0, t))

    def warp(self, x):
        """Where a feature drawn at front-view x is put on the head.  Two cheats an animator makes: in a
        three-quarter view the far eye and brow are drawn narrower and nearer the nose, so they stay on the
        face; in profile the near eye is drawn further back along the head, clear of the bridge of the nose."""
        x = np.asarray(x, dtype=float)
        w = _smooth(0.010, 0.030, np.abs(x))
        return np.where(x * self.far > 0.0, x * (1.0 - self.squash * w), x + np.sign(x) * self.slide * w)

    # ---------------------------------------------------------------- lids
    def lids(self, pose):
        """Upper and lower lid of her left eye, in eye coordinates (x toward the outer corner, z up)."""
        x, zu, zl = self._lid_x, self._lid_u.copy(), self._lid_l.copy()
        u = np.linspace(0.0, 1.0, LN)
        arch = np.sin(np.pi * u) ** 0.8
        over = np.exp(-((u - 0.47) / 0.30) ** 2) * np.sin(np.pi * u) ** 0.5      # the part of the lid over the iris
        zu = zu + pose['wide'] * 0.0064 * over - pose['tight'] * 0.0018 * arch * (1.0 - 0.4 * u)
        zl = zl - pose['wide'] * 0.0013 * arch + pose['tight'] * 0.0010 * arch
        b = pose['blink']
        closed = zl + 0.0010 * arch                      # where the lids meet: a shallow downward arc
        zu = zu + (closed - zu) * b
        zl = zl + (closed - 0.0003 * arch - zl) * b * 0.35
        zu = np.maximum(zu, zl + 1e-5)
        return x, zu, zl

    # ---------------------------------------------------------------- strokes
    def strokes(self, pose):
        """Every ink stroke of the face as (name, edge a, edge b) in front-view coordinates."""
        d = self.d
        pen = pose['pen']
        blink, wide = pose['blink'], pose['wide']
        out = []
        x, zu, zl = self.lids(pose)
        u = np.linspace(0.0, 1.0, LN)
        up_pts = np.stack([x, zu], axis=1)
        lo_pts = np.stack([x, zl], axis=1)
        up_n = _normals2d(up_pts)
        lo_n = _normals2d(lo_pts)

        def at(curve, uu):          # a point of a lid curve at the share uu of its length in x
            return np.stack([np.interp(uu, u, curve[:, 0]), np.interp(uu, u, curve[:, 1])], axis=-1)

        for side, tag in ((1.0, 'L'), (-1.0, 'R')):
            cx, cz = side * d['eye_x'], d['eye_z']

            def W(e):               # eye coordinates -> front view
                e = np.asarray(e, dtype=float)
                return np.stack([cx + side * e[:, 0], cz + e[:, 1]], axis=1)

            def add(name, a, b):
                out.append((name + tag, W(a), W(b)))

            # ---- the upper lash line: a point clear of the inner corner, heaviest over the outer third,
            # running out into a wing.  (A shape, not a pen line: its thickness does not follow the pen.)
            ul = np.linspace(self._lash_from, 1.0, LASH_N)
            p = at(up_pts, ul)
            nrm = np.stack([np.interp(ul, u, up_n[:, 0]), np.interp(ul, u, up_n[:, 1])], axis=1)
            nrm /= np.linalg.norm(nrm, axis=1, keepdims=True)
            _, jit = wander('lash' + tag, p)
            th = self._lash(ul) * (1.0 - 0.22 * blink) * (1.0 - 0.12 * wide) * (0.6 + 0.4 * jit)
            bite = d['lash_bite'] * _smooth(self._lash_from, self._lash_from + 0.16, ul)
            top = p + nrm * th[:, None]
            bot = p - nrm * bite[:, None]
            wing = np.array(d['lash_wing']) * np.array([1.0 - 0.15 * blink, 1.0 - 1.5 * blink])
            tip = p[-1] + wing
            t = np.linspace(0.0, 1.0, WING_N + 1)[1:]
            wtop = top[-1][None, :] + (tip - top[-1])[None, :] * t[:, None]
            wtop[:, 1] += 0.0007 * np.sin(np.pi * t) * (1.0 - blink)              # the top edge swells, then flicks
            wbot = bot[-1][None, :] + (tip - bot[-1])[None, :] * t[:, None]
            wbot[:, 1] -= 0.0006 * np.sin(np.pi * t) ** 1.5
            add('lash', np.concatenate([top, wtop]), np.concatenate([bot, wbot]))
            # ---- lash clumps growing out of the outer third
            for k, (cu, length, ang, hw) in enumerate(d['clumps']):
                root = at(up_pts, cu) + (np.array([np.interp(cu, u, up_n[:, 0]), np.interp(cu, u, up_n[:, 1])])
                                         * float(self._lash(cu)) * 0.55)
                ang = ang + 9.0 * wide - (ang + 28.0) * blink
                a, b = wedge(root, length * (1.0 - 0.25 * blink), ang, hw, bend=-0.16)
                add(f'clump{k}', a, b)
            # ---- the lower lid: only near the outer corner, with a short accent under the iris
            u0, u1, w = d['lower_line']
            uu = np.linspace(u0, u1, 21)
            c = at(lo_pts, uu) - np.array([0.0, 0.00018])
            a, b = pen_stroke('lower' + tag, c, w * press(21, peak=0.78, start=0.0, end=0.0, release=0.7) * pen)
            add('lower', a, b)
            u0, u1, w = d['lower_dash']
            uu = np.linspace(u0, u1, 11)
            c = at(lo_pts, uu) - np.array([0.0, 0.00012])
            a, b = pen_stroke('dash' + tag, c, w * press(11, peak=0.45, start=0.0, end=0.0) * pen * (1.0 - 0.7 * blink))
            add('dash', a, b)
            for k, (cu, length, ang, hw) in enumerate(d['lower_lashes']):
                root = at(lo_pts, cu) + np.array([0.0, 0.0002])
                a, b = wedge(root, length, ang + 20.0 * blink, hw * (0.7 + 0.3 * pen), bend=0.12, n=6)
                add(f'lowlash{k}', a, b)
            # ---- the crease of the lid: over the middle of the eye only, not parallel to the lash
            u0, u1, g0, g1, w = d['crease']
            uu = np.linspace(u0, u1, 25)
            s = np.linspace(0.0, 1.0, 25)
            gap = (g0 + (g1 - g0) * np.sin(0.5 * np.pi * np.clip(s / 0.66, 0.0, 1.0)) ** 1.2) \
                * (1.0 - _smooth(0.66, 1.0, s) * 0.86)
            gap = gap * (1.0 - 0.75 * blink) * (1.0 - 0.6 * wide)
            pc = at(up_pts, uu)
            nc = np.stack([np.interp(uu, u, up_n[:, 0]), np.interp(uu, u, up_n[:, 1])], axis=1)
            nc /= np.linalg.norm(nc, axis=1, keepdims=True)
            thc = self._lash(np.maximum(uu, self._lash_from)) * (1.0 - 0.22 * blink) * (1.0 - 0.12 * wide)
            c = pc + nc * (thc + gap)[:, None]
            a, b = pen_stroke('crease' + tag, c, w * press(25, peak=0.55, start=0.0, end=0.0) * pen * (1.0 - 0.9 * blink)
                              * (1.0 - 0.5 * wide))
            add('crease', a, b)
            # ---- the brow: thin, nearly straight, the inner end a little raised
            br = np.array(d['brow'], dtype=float)
            k = pose['brow']                                     # tighten: the inner end drops and moves in
            fall = np.linspace(1.0, 0.0, len(br)) ** 1.5
            br = br + np.stack([-0.0012 * k * fall, -0.0030 * k * fall + 0.0006 * k * (1.0 - fall)], axis=1)
            br[:, 1] += 0.0022 * wide * (1.0 - 0.6 * k)          # wide eyes lift the brows
            c = geo.resample(geo.spline(br, 200), 33)
            a, b = pen_stroke('brow' + tag, c, d['brow_w'] * press(33, peak=0.34, start=0.55, end=0.06, release=0.8) * pen)
            add('brow', a, b)
        # the mole under her left eye
        mx, mz, mr = d['mole']
        th = np.linspace(np.pi, 0.0, 9)
        cm = np.array([d['eye_x'] + mx, d['eye_z'] + mz])
        out.append(('mole', cm + mr * np.stack([np.cos(th), np.sin(th)], axis=1),
                    cm + mr * np.stack([np.cos(th), -np.sin(th)], axis=1)))
        # the nose: a short tick under the tip, on the side away from the light; it goes as the head turns
        c = geo.resample(geo.spline(d['nose_tick'], 100), 15)
        k = 1.0 - float(_smooth(42.0, 64.0, abs(self.turn)))
        a, b = pen_stroke('nose', c, d['nose_tick_w'] * press(15, peak=0.6, start=0.0, end=0.0) * pen * k, amp=0.00004)
        out.append(('nose', a, b))
        # mouth: the upper line always; the lower line appears as the mouth opens
        xm, zu_m, zl_m, ms = self.mouth_curves(pose)
        sm = np.linspace(-1.0, 1.0, MN)
        closed = 1.0 - min(1.0, ms['open'] / 0.0025)
        prof = 0.20 + 0.80 * (1.0 - np.abs(sm) ** 1.7)                      # weight in the middle
        prof = prof + 0.55 * np.exp(-((sm - 0.86) / 0.11) ** 2) * closed    # an accent at the corner in shadow
        prof = prof * (1.0 - 0.96 * np.exp(-((sm + 0.60) / 0.10) ** 4) * closed * (1.0 - ms['press']))   # a break
        prof = prof * _smooth(1.0, 0.93, np.abs(sm))
        wl = d['mouth_line_w'] * (1.0 + 0.35 * ms['press']) * prof * pen
        a, b = pen_stroke('mouth', np.stack([xm, zu_m], axis=1), wl, amp=0.00006 * closed)
        out.append(('mouth', a, b))
        k = min(1.0, ms['open'] / 0.0030)
        wl = (0.00002 + 0.00050 * k) * (0.15 + 0.85 * (1.0 - np.abs(sm) ** 2.2)) * pen
        a, b = strip2d(np.stack([xm, zl_m], axis=1), wl, wl)
        out.append(('mouth_low', a, b))
        lip = np.array(d['lip_mark'], dtype=float)
        lip[:, 1] -= ms['open'] * (1.0 - ms['up']) * 0.92
        c = geo.resample(geo.spline(lip, 100), 15)
        a, b = pen_stroke('lip', c, d['lip_mark_w'] * press(15, peak=0.55, start=0.0, end=0.0) * pen, amp=0.00004)
        out.append(('lip', a, b))
        return out

    def mouth_curves(self, pose):
        """The upper and lower edge of the mouth opening in the front view, and the blended shape."""
        d = self.d
        ms = mouth_shape(pose.get('mouth'))
        sm = np.linspace(-1.0, 1.0, MN)
        x = sm * ms['w']
        zm = d['mouth_z']
        bow = 1.0 - sm * sm
        f = np.maximum(bow, 0.0) ** (1.0 - 0.5 * ms['round'])
        base = zm + ms['corner'] * np.abs(sm) ** 1.5 - 0.0003 * (1.0 - np.abs(sm)) ** 2 * (1.0 - ms['press'])
        closed = 1.0 - min(1.0, ms['open'] / 0.0025)
        base = base + 0.00035 * np.sin(np.pi * np.abs(sm)) * (1.0 - ms['press']) * closed   # the faint M of closed lips
        zu = base + ms['open'] * ms['up'] * f
        zl = base - ms['open'] * (1.0 - ms['up']) * f
        return x, zu, zl, ms

    def mouth_arrays(self, pose, lift=0.00018):
        x, zu, zl, ms = self.mouth_curves(pose)
        v = np.linspace(0.0, 1.0, MV)
        gx = np.repeat(x[None, :], MV, axis=0)
        gz = zl[None, :] + (zu - zl)[None, :] * v[:, None]
        p, _ = self.h.place(gx.ravel(), gz.ravel(), lift)
        sm = np.repeat(np.linspace(-1.0, 1.0, MN)[None, :], MV, axis=0)
        vv = np.repeat(v[:, None], MN, axis=1)
        hh = np.repeat(((zu - zl) * CM)[None, :], MV, axis=0)
        uv_a = np.stack([sm.ravel(), vv.ravel()], axis=1)
        uv_b = np.stack([hh.ravel(), np.zeros(MN * MV)], axis=1)
        return p, geo.grid_faces(MN, MV, flip=True), uv_a, uv_b, ms

    def ink_arrays(self, pose, lift=0.00034):
        verts, faces, base = [], [], 0
        for name, a, b in self.strokes(pose):
            n = len(a)
            # a stroke thins to nothing where the skin turns away from the camera
            mid = 0.5 * (a + b)
            half = 0.5 * (a - b)
            mid[:, 0] = self.warp(mid[:, 0])
            _, nrm = self.h.place(mid[:, 0], mid[:, 1])
            k = _smooth(0.10, 0.42, nrm @ self.v)[:, None]
            a = mid + half * k
            b = mid - half * k
            pa, _ = self.h.place(a[:, 0], a[:, 1], lift)
            pb, _ = self.h.place(b[:, 0], b[:, 1], lift)
            verts.append(pa)
            verts.append(pb)
            i = np.arange(n - 1)
            f = np.stack([i, i + 1, i + 1 + n, i + n], axis=1) + base
            faces.append(f)
            base += 2 * n
        return np.concatenate(verts), np.concatenate(faces)

    # ---------------------------------------------------------------- the eye patches
    def eye_arrays(self, pose, lift=0.00016):
        d = self.d
        x, zu, zl = self.lids(pose)
        v = np.linspace(0.0, 1.0, EV)
        ex = np.repeat(x[None, :], EV, axis=0)
        ez = zl[None, :] + (zu - zl)[None, :] * v[:, None]
        lu = np.repeat(np.linspace(0.0, 1.0, LN)[None, :], EV, axis=0)
        lv = np.repeat(v[:, None], LN, axis=1)
        hh = np.repeat(((zu - zl) * CM)[None, :], EV, axis=0)
        gx, gz = pose['gaze']
        verts, faces, uv_eye, uv_lid, uv_h, centre = [], [], [], [], [], []
        base = 0
        for side in (1.0, -1.0):
            px = self.warp(side * (d['eye_x'] + ex.ravel()))
            p, _ = self.h.place(px, d['eye_z'] + ez.ravel(), lift)
            verts.append(p)
            f = geo.grid_faces(LN, EV, flip=(side > 0)) + base
            faces.append(f)
            # eye coordinates in centimetres, x in the head's own direction (not mirrored), so both eyes
            # catch the light on the same side
            uv_eye.append(np.stack([side * ex.ravel() * CM, ez.ravel() * CM], axis=1))
            uv_lid.append(np.stack([lu.ravel(), lv.ravel()], axis=1))
            uv_h.append(np.stack([hh.ravel(), np.full(LN * EV, side)], axis=1))
            # the middle of the iris on the skin: the highlights are drawn around it, upright on the screen
            cxz = np.array([[side * d['eye_x'] + d['iris_x'] * side + gx, d['eye_z'] + d['iris_z'] + gz]])
            c, _ = self.h.place(self.warp(cxz[:, 0]), cxz[:, 1], lift)
            centre.append(np.repeat(c, LN * EV, axis=0))
            base += LN * EV
        return (np.concatenate(verts), np.concatenate(faces), np.concatenate(uv_eye), np.concatenate(uv_lid),
                np.concatenate(uv_h), np.concatenate(centre))

    # ---------------------------------------------------------------- objects
    def build(self, col, ink_mat, eye_mat, mouth_mat, pose=None):
        pose = dict(REST, **(pose or {}))
        v, f = self.ink_arrays(pose)
        self.ink = geo.mesh_object('face_ink', v, f, col, smooth=False, materials=[ink_mat])
        v, f, uv_eye, uv_lid, uv_h, centre = self.eye_arrays(pose)
        self.eyes = geo.mesh_object('eyes', v, f, col, smooth=True, materials=[eye_mat])
        me = self.eyes.data
        me.uv_layers.new(name='eye')
        me.uv_layers.new(name='lid')
        me.uv_layers.new(name='lid_h')
        me.attributes.new(name='iris_c', type='FLOAT_VECTOR', domain='POINT')
        self._loops = np.zeros(len(me.loops), dtype=np.int32)
        me.loops.foreach_get('vertex_index', self._loops)
        self._set_uv(uv_eye, uv_lid, uv_h, centre)
        v, f, uv_a, uv_b, _ = self.mouth_arrays(pose)
        self.mouth = geo.mesh_object('mouth', v, f, col, smooth=True, materials=[mouth_mat])
        me = self.mouth.data
        me.uv_layers.new(name='mouth')
        me.uv_layers.new(name='mouth_h')
        self._mloops = np.zeros(len(me.loops), dtype=np.int32)
        me.loops.foreach_get('vertex_index', self._mloops)
        self._set_mouth_uv(uv_a, uv_b)
        return self.ink, self.eyes, self.mouth

    def _set_mouth_uv(self, uv_a, uv_b):
        me = self.mouth.data
        me.uv_layers['mouth'].data.foreach_set('uv', uv_a[self._mloops].astype(np.float32).ravel())
        me.uv_layers['mouth_h'].data.foreach_set('uv', uv_b[self._mloops].astype(np.float32).ravel())

    def _set_uv(self, uv_eye, uv_lid, uv_h, centre):
        me = self.eyes.data
        me.uv_layers['eye'].data.foreach_set('uv', uv_eye[self._loops].astype(np.float32).ravel())
        me.uv_layers['lid'].data.foreach_set('uv', uv_lid[self._loops].astype(np.float32).ravel())
        me.uv_layers['lid_h'].data.foreach_set('uv', uv_h[self._loops].astype(np.float32).ravel())
        me.attributes['iris_c'].data.foreach_set('vector', centre.astype(np.float32).ravel())

    def update(self, pose):
        pose = dict(REST, **pose)
        v, _ = self.ink_arrays(pose)
        geo.set_verts(self.ink, v)
        v, _, uv_eye, uv_lid, uv_h, centre = self.eye_arrays(pose)
        geo.set_verts(self.eyes, v)
        self._set_uv(uv_eye, uv_lid, uv_h, centre)
        v, _, uv_a, uv_b, ms = self.mouth_arrays(pose)
        geo.set_verts(self.mouth, v)
        self._set_mouth_uv(uv_a, uv_b)
        return ms


def set_eye_pose(scene, pose, d):
    """The numbers the eye material reads (scene properties, in centimetres)."""
    pose = dict(REST, **pose)
    gx, gz = pose['gaze']
    scene['at_gaze'] = ((d['iris_x'] + gx) * CM, (d['iris_z'] + gz) * CM, 0.0)
    scene['at_pupil'] = float(pose['pupil'])
    scene['at_thing'] = float(pose['thing'])
    ms = mouth_shape(pose.get('mouth'))
    scene['at_mouth'] = (ms['teeth'], ms['tongue'], 0.0)
    scene['at_lip'] = ms['open'] * (1.0 - ms['up']) * 0.92 * CM


def mat_mouth(name='mouth'):
    """The inside of the mouth: dark, the upper teeth as a white strip under the lip, the tongue as a tone."""
    m, g = N.material(name)
    sx, v, _ = g.uv('mouth').xyz()
    h, _, _ = g.uv('mouth_h').xyz()                      # height of the opening at this column, cm
    teeth, tongue, _ = g.scene_vec('at_mouth').xyz()
    below_lip = (1.0 - v) * h                            # cm under the upper lip
    above_lip = v * h                                    # cm over the lower lip
    dark = N.over(1.0, 0.0, below_lip < teeth * 0.24)
    tx = sx * (1.0 / 0.62)
    tz = above_lip / N.maximum(tongue * 0.30, 0.001)
    tongue_mask = N.both((tx * tx + tz * tz) < 1.0, tongue > 0.02)
    ink = look.screen(g, dark)
    ink = N.over(ink, look.screen(g, 0.34, cells=look.CELLS * 1.45), tongue_mask)     # a finer tone for the tongue
    ink = N.maximum(ink, look.cast_shadow(g))
    g.emit(look.PAPER + (look.INK - look.PAPER) * ink)
    return m


def mat_eye(d, name='eye', cells=look.CELLS * 1.45):
    """The inside of the eye: the white, the shadow of the upper lid, the iris in three flat areas (a solid cap
    under the lid, a band of fine tone, a pool of light along the bottom), its ring, the pupil, the highlights.
    The iris belongs to the eyeball and foreshortens with it; the highlights are reflections and are drawn
    upright on the screen around the middle of the iris, so they keep their shape when the head turns."""
    m, g = N.material(name)
    ex, ez, _ = g.uv('eye').xyz()
    _, lv, _ = g.uv('lid').xyz()
    h, _, _ = g.uv('lid_h').xyz()                              # height of the eye opening at this column, cm
    gx, gz, _ = g.scene_vec('at_gaze').xyz()
    under_lid = (1.0 - lv) * h                                 # cm below the upper lid, whatever the lids do
    px = ex - gx
    pz = ez - gz
    RX, RZ = d['iris_rx'] * CM, d['iris_rz'] * CM
    qx = px * (1.0 / RX)
    qz = pz * (1.0 / RZ)
    r = N.sqrt(qx * qx + qz * qz)                              # 1 on the edge of the iris
    dark = (under_lid < 0.20) * 0.30                           # the lid's shadow on the white
    iris = r < 1.0
    tone = N.over(0.30, 0.0, pz < (-0.56 * RZ + (0.50 * RZ / (0.81 * RX * RX)) * px * px))   # the pool of light
    # the ring: full weight on top and on the side away from the light, a third of it at the lower light side
    k = ((qx * 0.50 + qz * 0.87) / N.maximum(r, 0.001) * 0.5 + 0.5).clamp01()
    tone = N.over(tone, 1.0, r > (0.955 - 0.105 * k))
    tone = N.over(tone, 1.0, under_lid < 0.36)                 # the cap: the lid's shadow, parallel to the lid
    pr = N.sqrt(px * px * (1.0 / (d['pupil_rx'] * CM) ** 2) + pz * pz * (1.0 / (d['pupil_rz'] * CM) ** 2))
    tone = N.over(tone, 1.0, pr < g.scene_val('at_pupil'))     # pupil
    dark = N.over(dark, tone, iris)
    # highlights, upright on the screen: offsets from the middle of the iris in camera space (cm)
    c_world = g.attr_vec('iris_c').transformed('POINT', 'OBJECT', 'WORLD')
    off = (g.position() - c_world).transformed('VECTOR', 'WORLD', 'CAMERA')
    sx, sz, _ = off.xyz()
    sx = sx * CM
    sz = sz * CM
    # a tall window up and to the light side (the reflection of the lit doorway behind the camera), leaning a
    # little, with soft corners; and a small round dot opposite
    hw, hh = 0.235 * RX, 0.300 * RZ
    rc = 0.46 * hw
    lean = math.radians(-11.0)
    dx = sx + 0.36 * RX
    dz = sz - 0.34 * RZ
    hx = dx * math.cos(lean) + dz * math.sin(lean)
    hz = dz * math.cos(lean) - dx * math.sin(lean)
    ax = N.absolute(hx) - (hw - rc)
    az = N.absolute(hz) - (hh - rc)
    mx, mz = N.maximum(ax, 0.0), N.maximum(az, 0.0)
    win = (N.sqrt(mx * mx + mz * mz) + N.minimum(N.maximum(ax, az), 0.0)) < rc
    ddx = sx - 0.38 * RX
    ddz = sz + 0.30 * RZ
    dot = (ddx * ddx + ddz * ddz) < (0.095 * RX) ** 2
    dark = N.over(dark, 0.0, N.either(win, N.both(dot, iris)))
    # the thing behind us, seen only here: a tall figure rising inside the window (at_thing 0 -> 1)
    rise = g.scene_val('at_thing')
    rh = 0.36 * hw                                             # its head
    top = rise * (1.86 * hh) - hh                              # the top of the head, from below the sill upward
    cxh = 0.10 * hw                                            # the head sits a little off the body's axis
    head = ((hx - cxh) * (hx - cxh) + (hz - (top - rh)) * (hz - (top - rh))) < rh * rh
    below = (top - 1.75 * rh) - hz                             # distance under the neck
    half = N.minimum(N.maximum(0.17 * hw + 0.62 * below, 0.17 * hw), 0.70 * hw)
    body = N.both(below > 0.0, N.absolute(hx) < half)
    dark = N.over(dark, 1.0, N.both(N.either(head, body), win, rise > 0.001))
    dark = N.over(dark, 1.0, look.cast_shadow(g))              # under the fringe the eye is lost in black
    look.finish(g, dark, cells=cells)
    return m


def _edge(a, b):
    """Coefficients (cx, cz, c0) of the line through a and b: cx * x + cz * z + c0 > 0 to its left."""
    cx, cz = -(b[1] - a[1]), (b[0] - a[0])
    return cx, cz, -(cx * a[0] + cz * a[1])


def mat_skin(d, hd, name='skin'):
    """The skin: paper, with tone cut in designed shapes (hard edges, like tone on a manga page).
      * the planes of the head: the front of the face and its two sides meet along a drawn line (cheekbone,
        hollow of the cheek, jaw corner: `plane_edge` in the design).  Each plane takes the light as a whole,
        so the shadow's edge is that line, with its corner, instead of the terminator of a smooth ball;
      * the eye sockets: the shadow of the brow, which comes down over the lid when the light is steep (the
        head lowered), so the white of the eye is the brightest thing near it;
      * a wedge beside the tip of the nose, on the side away from the light;
      * cast shadows (hair, later) in solid black."""
    m, g = N.material(name)
    ox, oy, oz = g.object_coords().xyz()
    cmx, cmz = ox * CM, oz * CM
    L = look.light(g)
    t = hd['tone']
    # -- planes
    hide_r, hide_l, hide_t = g.scene_vec('at_plane').xyz()
    left = ox > 0.0
    side = g.attr_val('plane') > (N.mix(hide_r, hide_l, left) + hide_t * N.smoothstep(t['temple'][0], t['temple'][1], oz))
    # the planes hold from the jaw to the top of the head and let go at the very back of it
    firm = (1.0 - N.smoothstep(t['dome_from'], t['dome_to'], oz)) * (1.0 - N.smoothstep(t['back_from'], t['back_to'], oy))
    n_ball = g.normal()
    sgn = ox / N.sqrt(ox * ox + 0.012 * 0.012)
    to_side = g.vec(sgn * firm * t['side_pull'], 0.0, 0.0).transformed('VECTOR', 'OBJECT', 'WORLD')
    to_front = g.vec(0.0, firm * (-t['front_pull']), 0.0).transformed('VECTOR', 'OBJECT', 'WORLD')
    ndl = N.mix((n_ball + to_front).normalized().dot(L), (n_ball + to_side).normalized().dot(L), side)
    dark = (ndl < N.mix(t['dome_at'], t['shade_at'], firm)) * t['plane']
    # -- the shadow of the brow in the eye socket: a band under the brow that comes down to the lashes as the
    # light gets steeper (the head lowered).  The eyes may have been moved by a cheat of the view: follow them.
    far, squash, slide = g.scene_vec('at_squash').xyz()
    ax = N.absolute(ox)
    w = N.smoothstep(0.010, 0.030, ax)
    is_far = (ox * far) > 0.0
    drawn = N.mix(ax - slide * w, ax / (1.0 - squash * w), is_far)
    xe = (drawn - d['eye_x']) * CM
    ze = (oz - d['eye_z']) * CM
    tx, tz, tk = t['socket_top']
    top = tz * CM - (tk / CM) * (xe - tx * CM) * (xe - tx * CM)
    ex0, ez0, erx, erz = [v * CM for v in t['socket_ends']]
    ends = (((xe - ex0) * (xe - ex0)) * (1.0 / (erx * erx)) + ((ze - ez0) * (ze - ez0)) * (1.0 / (erz * erz))) < 1.0
    lx, lz, slope = t['socket_floor']
    floor = ze > ((xe - lx * CM) * slope + lz * CM)
    socket = N.both(ze < top, ze > (top - g.scene_val('at_socket') * (t['socket_drop'] * CM)), ends, floor)
    dark = N.maximum(dark, socket * t['plane'])
    # -- the wedge beside the tip of the nose (her left: the film's light always comes from her right)
    tri = [(p[0] * CM, p[1] * CM) for p in t['nose_wedge']]
    wedge = None
    for a, b in zip(tri, tri[1:] + tri[:1]):
        cx, cz, c0 = _edge(a, b)
        e = (cmx * cx + cmz * cz + c0) > 0.0
        wedge = e if wedge is None else wedge * e
    dark = N.over(dark, 1.0, look.cast_shadow(g))
    # the small shape beside the nose is cut from a finer sheet of tone, so it holds enough dots to read
    ink = N.maximum(look.screen(g, dark), look.screen(g, wedge * t['plane'], cells=look.CELLS * 1.45))
    g.emit(look.PAPER + (look.INK - look.PAPER) * ink)
    return m
