"""The face: eyes, lashes, brows, the nose mark and the mouth, drawn in the front view and laid on the head.

Strokes are real meshes (tapered ribbons lying on the skin), so their edges are geometry and anti-alias like
everything else.  The inside of the eye is one patch between the two lids; its material draws the white, the
iris, the pupil and the highlights from the patch's own coordinates, so a blink is only the lids moving.

Everything here is a function of a pose (a dict of numbers), and each call returns arrays of the same size,
so a frame of animation is `update(pose)`.
"""
import math
import numpy as np
from . import geo, look, nodes as N

LN = 49            # samples along an eyelid
EV = 9             # rows of the eye patch between the lids
CM = 100.0         # the eye material works in centimetres

REST = dict(blink=0.0, wide=0.0, tight=0.0, brow=0.0, gaze=(0.0, 0.0), pupil=1.0, thing=0.0, pen=1.0,
            mouth=None, jaw=None)

MN = 41            # samples across the mouth
MV = 7             # rows of the patch inside the mouth

# Mouth shapes.  w: half width; open: height of the opening; up: the share of it above the resting line;
# corner: how far the corners sit above (+) or below (-) the middle; round: 0 pointed corners .. 1 round;
# teeth, tongue: how much of each shows; press: lips pressed together (a firmer line).
VISEMES = {
    'rest': dict(w=0.0138, open=0.0000, up=0.0, corner=-0.0005, round=0.0, teeth=0.0, tongue=0.0, press=0.0),
    'A':    dict(w=0.0116, open=0.0100, up=0.12, corner=0.0002, round=0.55, teeth=0.0, tongue=0.60, press=0.0),
    'I':    dict(w=0.0150, open=0.0040, up=0.22, corner=0.0004, round=0.25, teeth=0.90, tongue=0.0, press=0.0),
    'U':    dict(w=0.0064, open=0.0046, up=0.35, corner=0.0000, round=1.00, teeth=0.0, tongue=0.0, press=0.0),
    'E':    dict(w=0.0136, open=0.0066, up=0.15, corner=0.0002, round=0.35, teeth=0.65, tongue=0.30, press=0.0),
    'O':    dict(w=0.0082, open=0.0088, up=0.30, corner=0.0000, round=0.95, teeth=0.0, tongue=0.20, press=0.0),
    'MBP':  dict(w=0.0126, open=0.0000, up=0.0, corner=-0.0002, round=0.0, teeth=0.0, tongue=0.0, press=1.0),
    'FV':   dict(w=0.0120, open=0.0030, up=0.30, corner=0.0000, round=0.20, teeth=1.00, tongue=0.0, press=0.0),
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


def strip2d(pts, w_left, w_right):
    """A stroke in the plane: the polyline widened to its left by w_left and to its right by w_right.
    Returns the two edge polylines."""
    p = np.asarray(pts, dtype=float)
    t = np.gradient(p, axis=0)
    t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-12)
    nrm = np.stack([-t[:, 1], t[:, 0]], axis=1)
    return p + nrm * np.asarray(w_left)[:, None], p - nrm * np.asarray(w_right)[:, None]


class Face:
    def __init__(self, head, d):
        self.h = head
        self.d = d
        self.parts = []            # (name, n_points) of every stroke, in mesh order
        self.ink = None
        self.eyes = None

    # ---------------------------------------------------------------- lids
    def lids(self, pose):
        """Upper and lower lid of her left eye, in eye coordinates (x toward the outer corner, z up)."""
        d = self.d
        up = geo.resample(geo.spline(d['upper_lid'], 400), LN)
        lo = geo.resample(geo.spline(d['lower_lid'], 400), LN)
        # the same x for both lids, so the patch between them is a clean grid
        x = np.linspace(up[0, 0], up[-1, 0], LN)
        zu = np.interp(x, up[:, 0], up[:, 1])
        zl = np.interp(x, lo[:, 0], lo[:, 1])
        u = np.linspace(0.0, 1.0, LN)
        arch = np.sin(np.pi * u) ** 0.8
        zu = zu + pose['wide'] * 0.0024 * arch - pose['tight'] * 0.0016 * arch * (1.0 - 0.5 * u)
        zl = zl - pose['wide'] * 0.0010 * arch + pose['tight'] * 0.0007 * arch
        b = pose['blink']
        closed = zl + 0.0012 * arch                      # where the lids meet: a shallow downward arc
        zu = zu + (closed - zu) * b
        zl = zl + (closed - 0.0003 * arch - zl) * b * 0.35
        zu = np.maximum(zu, zl + 1e-5)
        return x, zu, zl

    def _eye_points(self, side, ex, ez, lift):
        d = self.d
        return self.h.place(side * (d['eye_x'] + ex), d['eye_z'] + ez, lift)

    # ---------------------------------------------------------------- strokes
    def strokes(self, pose):
        """Every ink stroke of the face as (name, left edge xz, right edge xz) in front-view coordinates."""
        d = self.d
        pen = pose['pen']
        out = []
        x, zu, zl = self.lids(pose)
        u = np.linspace(0.0, 1.0, LN)
        for side, tag in ((1.0, 'L'), (-1.0, 'R')):
            cx, cz = side * d['eye_x'], d['eye_z']

            def W(ex, ez):                  # eye coordinates -> front view
                return np.stack([cx + side * np.asarray(ex), cz + np.asarray(ez)], axis=1)

            # upper lash line: thin at the inner corner, heavy at the outer third, running out into a wing
            wing = np.array(d['lash_wing'])
            tail_n = 9
            tx = x[-1] + wing[0] * np.linspace(0.0, 1.0, tail_n + 1)[1:]
            tz = zu[-1] + wing[1] * np.linspace(0.0, 1.0, tail_n + 1)[1:] ** 1.6
            lx = np.concatenate([x, tx])
            lz = np.concatenate([zu, tz])
            uu = np.concatenate([u, np.ones(tail_n)])
            th = d['lash_inner'] + (d['lash_outer'] - d['lash_inner']) * _smooth(0.05, 0.72, uu)
            th = th * (1.0 - 0.25 * pose['blink'])
            fall = np.concatenate([np.ones(LN), 1.0 - np.linspace(0.0, 1.0, tail_n + 1)[1:] ** 1.3])
            # (a shape, not a pen line: its thickness belongs to the eye and does not follow the pen)
            a, b = strip2d(np.stack([lx, lz], axis=1), th * fall, d['lash_bite'] * fall * (0.4 + 0.6 * _smooth(0.0, 0.3, uu)))
            out.append((f'lash{tag}', W(a[:, 0], a[:, 1]), W(b[:, 0], b[:, 1])))
            # lash spikes at the outer third
            for k, (su, length, ang) in enumerate(d['spikes']):
                i = int(round(su * (LN - 1)))
                base = np.array([x[i], zu[i] + th[i] * 0.6])
                ang_r = math.radians(ang)
                tip = base + length * np.array([math.cos(ang_r), math.sin(ang_r)]) * (1.0 - 0.6 * pose['blink'])
                n = 7
                s = np.linspace(0.0, 1.0, n)
                mid = base[None, :] + (tip - base)[None, :] * s[:, None]
                mid[:, 1] -= 0.0005 * np.sin(np.pi * s)                       # a slight downward sweep
                a, b = strip2d(mid, 0.00075 * (1.0 - s) ** 0.8, 0.00075 * (1.0 - s) ** 0.8)
                out.append((f'spike{tag}{k}', W(a[:, 0], a[:, 1]), W(b[:, 0], b[:, 1])))
            # lower lid: only its outer half is drawn
            u0, u1, w = d['lower_line']
            sel = (u >= u0) & (u <= u1)
            n = int(sel.sum())
            prof = geo.taper(n, start=0.0, end=0.75, a=0.55, b=0.12)
            a, b = strip2d(np.stack([x[sel], zl[sel] - 0.0002], axis=1), w * prof * pen, w * prof * pen)
            out.append((f'lower{tag}', W(a[:, 0], a[:, 1]), W(b[:, 0], b[:, 1])))
            # the crease of the lid
            u0, u1, hgt, w = d['crease']
            sel = (u >= u0) & (u <= u1)
            n = int(sel.sum())
            arch = np.sin(np.pi * u[sel]) ** 0.6
            cz_ = zu[sel] + hgt * (0.55 + 0.45 * arch) * (1.0 - 0.55 * pose['blink'])
            prof = geo.taper(n, a=0.4, b=0.4)
            a, b = strip2d(np.stack([x[sel], cz_], axis=1), w * prof * pen, w * prof * pen)
            out.append((f'crease{tag}', W(a[:, 0], a[:, 1]), W(b[:, 0], b[:, 1])))
            # brow
            br = np.array(d['brow'], dtype=float)
            k = pose['brow']                                     # tighten: the inner end drops and moves in
            fall = np.linspace(1.0, 0.0, len(br)) ** 1.5
            br = br + np.stack([-0.0012 * k * fall, -0.0026 * k * fall + 0.0006 * k * (1.0 - fall)], axis=1)
            c = geo.resample(geo.spline(br, 200), 33)
            prof = geo.taper(33, start=0.35, end=0.0, a=0.12, b=0.75, power=0.8)
            a, b = strip2d(c, d['brow_w'] * prof * pen, d['brow_w'] * prof * pen)
            out.append((f'brow{tag}', W(a[:, 0], a[:, 1]), W(b[:, 0], b[:, 1])))
        # nose mark
        c = geo.resample(geo.spline(d['nose_mark'], 100), 15)
        prof = geo.taper(15, a=0.5, b=0.5)
        a, b = strip2d(c, d['nose_mark_w'] * prof * pen, d['nose_mark_w'] * prof * pen)
        out.append(('nose', a, b))
        # mouth: the upper line always; the lower line appears as the mouth opens
        xm, zu_m, zl_m, ms = self.mouth_curves(pose)
        sm = np.linspace(-1.0, 1.0, MN)
        prof = 0.22 + 0.78 * (1.0 - np.abs(sm) ** 1.6)
        wl = d['mouth_line_w'] * (1.0 + 0.35 * ms['press']) * prof * pen
        a, b = strip2d(np.stack([xm, zu_m], axis=1), wl, wl)
        out.append(('mouth', a, b))
        k = min(1.0, ms['open'] / 0.0030)
        wl = (0.00002 + 0.00052 * k) * (0.15 + 0.85 * (1.0 - np.abs(sm) ** 2.2)) * pen
        a, b = strip2d(np.stack([xm, zl_m], axis=1), wl, wl)
        out.append(('mouth_low', a, b))
        lip = np.array(d['lip_mark'], dtype=float)
        lip[:, 1] -= ms['open'] * (1.0 - ms['up']) * 0.92
        c = geo.resample(geo.spline(lip, 100), 15)
        prof = geo.taper(15, a=0.5, b=0.5)
        a, b = strip2d(c, d['lip_mark_w'] * prof * pen, d['lip_mark_w'] * prof * pen)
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
            pa, _ = self.h.place(a[:, 0], a[:, 1], lift)
            pb, _ = self.h.place(b[:, 0], b[:, 1], lift)
            verts.append(pa)
            verts.append(pb)
            i = np.arange(n - 1)
            f = np.stack([i, i + 1, i + 1 + n, i + n], axis=1) + base
            if name.endswith('L') or name[:-1].endswith('L') or name in ('nose', 'mouth', 'mouth_low', 'lip'):
                f = f[:, ::-1]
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
        verts, faces, uv_eye, uv_lid = [], [], [], []
        base = 0
        for side in (1.0, -1.0):
            p, _ = self._eye_points(side, ex.ravel(), ez.ravel(), lift)
            verts.append(p)
            f = geo.grid_faces(LN, EV, flip=(side > 0)) + base
            faces.append(f)
            # eye coordinates in centimetres, x in the head's own direction (not mirrored), so both eyes
            # catch the light on the same side
            uv_eye.append(np.stack([side * ex.ravel() * CM, ez.ravel() * CM], axis=1))
            uv_lid.append(np.stack([lu.ravel(), lv.ravel()], axis=1))
            base += LN * EV
        return np.concatenate(verts), np.concatenate(faces), np.concatenate(uv_eye), np.concatenate(uv_lid)

    # ---------------------------------------------------------------- objects
    def build(self, col, ink_mat, eye_mat, mouth_mat, pose=None):
        pose = dict(REST, **(pose or {}))
        v, f = self.ink_arrays(pose)
        self.ink = geo.mesh_object('face_ink', v, f, col, smooth=False, materials=[ink_mat])
        v, f, uv_eye, uv_lid = self.eye_arrays(pose)
        self.eyes = geo.mesh_object('eyes', v, f, col, smooth=True, materials=[eye_mat])
        me = self.eyes.data
        me.uv_layers.new(name='eye')
        me.uv_layers.new(name='lid')
        self._loops = np.zeros(len(me.loops), dtype=np.int32)
        me.loops.foreach_get('vertex_index', self._loops)
        self._set_uv(uv_eye, uv_lid)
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

    def _set_uv(self, uv_eye, uv_lid):
        me = self.eyes.data
        me.uv_layers['eye'].data.foreach_set('uv', uv_eye[self._loops].astype(np.float32).ravel())
        me.uv_layers['lid'].data.foreach_set('uv', uv_lid[self._loops].astype(np.float32).ravel())

    def update(self, pose):
        pose = dict(REST, **pose)
        v, _ = self.ink_arrays(pose)
        geo.set_verts(self.ink, v)
        v, _, uv_eye, uv_lid = self.eye_arrays(pose)
        geo.set_verts(self.eyes, v)
        self._set_uv(uv_eye, uv_lid)
        v, _, uv_a, uv_b, ms = self.mouth_arrays(pose)
        geo.set_verts(self.mouth, v)
        self._set_mouth_uv(uv_a, uv_b)
        return ms


def set_eye_pose(scene, pose, d):
    """The numbers the eye material reads (scene properties, in centimetres)."""
    pose = dict(REST, **pose)
    gx, gz = pose['gaze']
    scene['at_gaze'] = (gx * CM, (d['iris_z'] + gz) * CM, 0.0)
    scene['at_pupil'] = d['pupil_r'] * pose['pupil'] * CM
    scene['at_thing'] = float(pose['thing'])
    ms = mouth_shape(pose.get('mouth'))
    scene['at_mouth'] = (ms['teeth'], ms['tongue'], 0.0)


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
    ink = N.over(ink, look.screen(g, 0.42, cells=look.CELLS * 1.7), tongue_mask)      # a finer tone for the tongue
    ink = N.maximum(ink, look.cast_shadow(g))
    g.emit(look.PAPER + (look.INK - look.PAPER) * ink)
    return m


def mat_eye(d, name='eye', cells=look.CELLS):
    """The inside of the eye: white, the shadow of the upper lid, iris in layered tones, pupil, highlights."""
    m, g = N.material(name)
    ex, ez, _ = g.uv('eye').xyz()
    _, lv, _ = g.uv('lid').xyz()
    gx, gz, _ = g.scene_vec('at_gaze').xyz()
    px = ex - gx
    pz = ez - gz
    R = d['iris_r'] * CM
    r = N.sqrt(px * px + pz * pz)
    dark = (lv > 0.78) * 0.36                                  # the lid's shadow on the white
    iris = r < R
    # iris, from the top: solid, a dark tone, a light pool at the bottom
    q = px * px * (1.0 / R)
    tone = N.over(0.52, 1.0, pz > (0.22 * R + 0.30 * q))       # the dark cap under the lid
    tone = N.over(tone, 0.20, pz < (-0.52 * R + 0.42 * q))     # reflected light along the bottom
    tone = N.over(tone, 1.0, r > 0.88 * R)                     # the dark rim
    tone = N.over(tone, 1.0, r < g.scene_val('at_pupil'))      # pupil
    dark = N.over(dark, tone, iris)
    # highlights: a tall window up and to the light side (the reflection of the lit doorway behind the camera),
    # and a small dot opposite
    hw, hh, rc = 0.20 * R, 0.31 * R, 0.07 * R
    hx = px + 0.34 * R
    hz = pz - 0.36 * R
    qx = N.absolute(hx) - (hw - rc)
    qz = N.absolute(hz) - (hh - rc)
    mx, mz = N.maximum(qx, 0.0), N.maximum(qz, 0.0)
    win = (N.sqrt(mx * mx + mz * mz) + N.minimum(N.maximum(qx, qz), 0.0)) < rc
    dot = ((px - 0.40 * R) * (px - 0.40 * R) + (pz + 0.42 * R) * (pz + 0.42 * R)) < (0.105 * R) ** 2
    dark = N.over(dark, 0.0, N.either(win, dot))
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
