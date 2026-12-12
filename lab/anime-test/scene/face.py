"""The face: eyes, lashes, brows, the nose mark and the mouth, drawn in the front view and laid on the head.

Strokes are real meshes (tapered ribbons lying on the skin), so their edges are geometry and anti-alias like
everything else.  Each stroke has a pressure profile (a quick attack and a long release, like a pen), a slight
wobble and a slight change of width along its length, all from a fixed seed taken from the stroke's name, so
the two halves of the face are not mirror copies and nothing shimmers from frame to frame.

The inside of the eye is one patch between the two lids; its material draws the white, the iris, the pupil
and the highlights from the patch's own coordinates, so a blink is only the lids moving.  Flat tones on the
skin (under the brows, beside the nose, under the lip) are patches too, cut with knife edges.

Everything here is a function of a pose (a dict of numbers), and each call returns arrays of the same size,
so a frame of animation is `update(pose)`.
"""
import math
import zlib
import numpy as np
from . import geo, look, nodes as N

LN = 49            # samples along an eyelid
EV = 9             # rows of the eye patch between the lids
CM = 100.0         # the eye material works in centimetres
MIN_HALF = 0.00027  # no line is drawn thinner than this at its fullest (about 1.6 px in the close-up)

REST = dict(blink=0.0, wide=0.0, tight=0.0, brow=0.0, gaze=(0.0, 0.0), pupil=1.0, thing=0.0, pen=1.0,
            mouth=None, jaw=None, yaw=0.0, detail=1.0)

MN = 41            # samples across the mouth
MV = 7             # rows of the patch inside the mouth

# Mouth shapes.  w: half width; open: height of the opening; up: the share of it above the resting line;
# corner: how far the corners sit above (+) or below (-) the middle; round: 0 pointed corners .. 1 round;
# teeth, tongue: how much of each shows; press: lips pressed together (a firmer line).
VISEMES = {
    'rest': dict(w=0.0105, open=0.0000, up=0.0, corner=-0.0004, round=0.0, teeth=0.0, tongue=0.0, press=0.0),
    'A':    dict(w=0.0098, open=0.0092, up=0.12, corner=0.0002, round=0.55, teeth=0.0, tongue=0.60, press=0.0),
    'I':    dict(w=0.0122, open=0.0036, up=0.22, corner=0.0004, round=0.25, teeth=0.90, tongue=0.0, press=0.0),
    'U':    dict(w=0.0056, open=0.0042, up=0.35, corner=0.0000, round=1.00, teeth=0.0, tongue=0.0, press=0.0),
    'E':    dict(w=0.0112, open=0.0060, up=0.15, corner=0.0002, round=0.35, teeth=0.65, tongue=0.30, press=0.0),
    'O':    dict(w=0.0072, open=0.0080, up=0.30, corner=0.0000, round=0.95, teeth=0.0, tongue=0.20, press=0.0),
    'MBP':  dict(w=0.0100, open=0.0000, up=0.0, corner=-0.0002, round=0.0, teeth=0.0, tongue=0.0, press=1.0),
    'FV':   dict(w=0.0100, open=0.0028, up=0.30, corner=0.0000, round=0.20, teeth=1.00, tongue=0.0, press=0.0),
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


# ---------------------------------------------------------------- the pen
def _smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def _seed(name):
    """Three fixed numbers in 0..1 from a stroke's name (the same on every machine and every frame)."""
    h = zlib.crc32(name.encode())
    return ((h & 0xff) / 255.0, ((h >> 8) & 0xff) / 255.0, ((h >> 16) & 0xff) / 255.0)


def pressure(n, peak=0.3, start=0.5, end=0.0, attack=1.0, release=1.5):
    """Width along a pen stroke: from `start` it swells to 1 at `peak` of the length, then lets go to `end`."""
    s = np.linspace(0.0, 1.0, n)
    up = start + (1.0 - start) * np.sin(np.clip(s / max(peak, 1e-6), 0.0, 1.0) * np.pi / 2.0) ** attack
    down = end + (1.0 - end) * np.cos(np.clip((s - peak) / max(1.0 - peak, 1e-6), 0.0, 1.0) * np.pi / 2.0) ** release
    return np.where(s < peak, up, down)


def strip2d(pts, w_left, w_right):
    """A stroke in the plane: the polyline widened to its left by w_left and to its right by w_right.
    Returns the two edge polylines."""
    p = np.asarray(pts, dtype=float)
    t = np.gradient(p, axis=0)
    t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-12)
    nrm = np.stack([-t[:, 1], t[:, 0]], axis=1)
    return p + nrm * np.asarray(w_left)[:, None], p - nrm * np.asarray(w_right)[:, None]


def pen(name, pts, half_width, scale=1.0, wobble=0.00014, jitter=0.07):
    """A pen stroke along `pts` with the given half-width profile: a little wobble across the line and a
    little change of width along it, both fixed by the stroke's name.  Returns the two edges."""
    p = np.asarray(pts, dtype=float).copy()
    n = len(p)
    a, b, c = _seed(name)
    s = np.linspace(0.0, 1.0, n)
    t = np.gradient(p, axis=0)
    t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-12)
    nrm = np.stack([-t[:, 1], t[:, 0]], axis=1)
    ends = np.sin(np.pi * s) ** 0.5                                     # the ends stay where they were put
    off = (np.sin(2.0 * np.pi * (1.3 * s + a)) + 0.6 * np.sin(2.0 * np.pi * (2.9 * s + b))) * wobble * scale * ends
    p += nrm * off[:, None]
    w = np.asarray(half_width, dtype=float) * (1.0 + jitter * np.sin(2.0 * np.pi * (2.1 * s + c)))
    return strip2d(p, w * scale, w * scale)


class Face:
    def __init__(self, head, d):
        self.h = head
        self.d = d
        self.ink = None
        self.eyes = None
        self.tone = None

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
        zu = zu + pose['wide'] * 0.0046 * arch - pose['tight'] * 0.0016 * arch * (1.0 - 0.5 * u)
        zl = zl - pose['wide'] * 0.0012 * arch + pose['tight'] * 0.0007 * arch
        b = pose['blink']
        closed = zl + 0.0012 * arch                      # where the lids meet: a shallow downward arc
        zu = zu + (closed - zu) * b
        zl = zl + (closed - 0.0003 * arch - zl) * b * 0.35
        zu = np.maximum(zu, zl + 1e-5)
        return x, zu, zl

    def lash_thickness(self, pose):
        """Thickness of the upper lash line along the lid: a point at the inner corner, about half over the
        iris, full at three quarters of the way out."""
        d = self.d
        u = np.linspace(0.0, 1.0, LN)
        prof = np.interp(u, [0.0, 0.10, 0.30, 0.50, 0.72, 0.88, 1.0], [0.0, 0.20, 0.36, 0.56, 1.0, 0.96, 0.84])
        prof = np.convolve(np.pad(prof, 3, mode='edge'), np.ones(7) / 7.0, mode='valid')
        return d['lash_outer'] * prof * (1.0 - 0.25 * pose['blink'])

    @staticmethod
    def _far(side, pose):
        """0 for the near eye or a frontal view .. 1 for the far eye at 40 degrees of turn."""
        yaw = pose.get('yaw', 0.0)
        return min(1.2, max(0.0, -side * math.sin(math.radians(yaw))) / math.sin(math.radians(40.0)))

    def eye_centre(self, side, pose):
        """Front-view x of an eye's middle.  In a three-quarter view an animator draws the far eye a little
        nearer the nose than a true rotation would put it; `far_eye_shift` does the same."""
        d = self.d
        return side * (d['eye_x'] - d.get('far_eye_shift', 0.0) * self._far(side, pose))

    def eye_squeeze(self, side, pose):
        """... and a little narrower, so that it stays clear of the cheek line."""
        return 1.0 - self.d.get('far_eye_squeeze', 0.0) * self._far(side, pose)

    def _eye_points(self, side, ex, ez, lift, pose):
        d = self.d
        return self.h.place(self.eye_centre(side, pose) + side * ex * self.eye_squeeze(side, pose),
                            d['eye_z'] + ez, lift)

    # ---------------------------------------------------------------- strokes
    def strokes(self, pose):
        """Every ink stroke of the face as (name, left edge xz, right edge xz) in front-view coordinates."""
        d = self.d
        pn = pose['pen']
        out = []
        x, zu, zl = self.lids(pose)
        u = np.linspace(0.0, 1.0, LN)
        th = self.lash_thickness(pose)
        blink = pose['blink']
        for side, tag in ((1.0, 'L'), (-1.0, 'R')):
            cx, cz = self.eye_centre(side, pose), d['eye_z']
            sq = self.eye_squeeze(side, pose)
            far = self._far(side, pose)

            def W(ex, ez, cx=cx, cz=cz, side=side, sq=sq):       # eye coordinates -> front view
                return np.stack([cx + side * sq * np.asarray(ex), cz + np.asarray(ez)], axis=1)

            def add(name, a, b):
                out.append((name + tag, W(a[:, 0], a[:, 1]), W(b[:, 0], b[:, 1])))

            # ---- upper lash line: one black shape (not a pen line), running out into a wing that flicks up
            wing = np.array(d['lash_wing']) * (1.0 - 0.75 * min(far, 1.0))    # the far eye keeps clear of the cheek line
            tail_n = 11
            ts = np.linspace(0.0, 1.0, tail_n + 1)[1:]
            tx = x[-1] + wing[0] * ts
            tz = zu[-1] + (zu[-1] - zu[-3]) / (x[-1] - x[-3]) * wing[0] * ts * (1.0 - ts) + wing[1] * ts ** 1.7
            lx = np.concatenate([x, tx])
            lz = np.concatenate([zu, tz])
            fall = np.concatenate([np.ones(LN), (1.0 - ts) ** 1.15])
            top = np.concatenate([th, np.full(tail_n, th[-1])]) * fall
            bite = d['lash_bite'] * fall * np.concatenate([0.25 + 0.75 * _smooth(0.0, 0.35, u), np.ones(tail_n)])
            a, b = strip2d(np.stack([lx, lz], axis=1), top, bite)
            add('lash', a, b)
            # ---- wedges of lashes growing out of that shape at the outer third
            for k, (su, length, ang, base_w) in enumerate(d['spikes']):
                i = int(round(su * (LN - 1)))
                base = np.array([x[i], zu[i] + th[i] * 0.55])
                ang_r = math.radians(ang)
                tip = base + length * np.array([math.cos(ang_r), math.sin(ang_r)]) * (1.0 - 0.6 * blink) \
                    * (1.0 - 0.8 * min(far, 1.0))
                n = 7
                s = np.linspace(0.0, 1.0, n)
                mid = base[None, :] + (tip - base)[None, :] * s[:, None]
                mid[:, 1] -= 0.00045 * np.sin(np.pi * s)                      # a slight downward sweep
                hw = base_w * (1.0 - s) ** 0.85
                a, b = strip2d(mid, hw, hw)
                add(f'spike{k}', a, b)
            # ---- lower lid: only its outer part, and it stops short of the wing
            u0, u1, w = d['lower_line']
            sel = (u >= u0) & (u <= u1)
            n = int(sel.sum())
            prof = pressure(n, peak=0.78, start=0.0, end=0.15, attack=1.3, release=1.0) * (1.0 - 0.55 * far)
            a, b = pen('lower' + tag, np.stack([x[sel], zl[sel] - 0.0002], axis=1), np.maximum(w, MIN_HALF) * prof, pn)
            add('lower', a, b)
            # ---- a short dash under the iris
            u0, u1, w = d['under_dash']
            sel = (u >= u0) & (u <= u1)
            n = int(sel.sum())
            prof = pressure(n, peak=0.45, start=0.0, end=0.0) * (1.0 - far) * pose['detail']
            a, b = pen('dash' + tag, np.stack([x[sel], zl[sel] - 0.00025], axis=1), np.maximum(w, MIN_HALF) * prof, pn)
            add('dash', a, b)
            # ---- a few lower lashes at the outer third
            for k, (su, length, ang) in enumerate(d['lower_lashes']):
                i = int(round(su * (LN - 1)))
                base = np.array([x[i], zl[i] - 0.0001])
                ang_r = math.radians(ang)
                tip = base + length * np.array([math.cos(ang_r), math.sin(ang_r)]) * (1.0 - 0.5 * blink)
                n = 5
                s = np.linspace(0.0, 1.0, n)
                mid = base[None, :] + (tip - base)[None, :] * s[:, None]
                hw = 0.00036 * (1.0 - s) ** 0.9 * pn * (1.0 - 0.6 * far)
                a, b = strip2d(mid, hw, hw)
                add(f'lowlash{k}', a, b)
            # ---- fine hatching under the eye: she has not slept
            for k, (su, drop, length, ang) in enumerate(d['under_hatch']):
                i = int(round(su * (LN - 1)))
                base = np.array([x[i], zl[i] - drop])
                ang_r = math.radians(ang)
                tip = base + length * np.array([math.cos(ang_r), math.sin(ang_r)])
                n = 5
                s = np.linspace(0.0, 1.0, n)
                mid = base[None, :] + (tip - base)[None, :] * s[:, None]
                hw = MIN_HALF * pressure(n, peak=0.25, start=0.3, end=0.0) * pn * (1.0 - far) * pose['detail']
                a, b = strip2d(mid, hw, hw)
                add(f'hatch{k}', a, b)
            # ---- the crease of the lid: over the middle only, and not parallel to the lash line
            u0, u1, h0, h1, w = d['crease']
            sel = (u >= u0) & (u <= u1)
            n = int(sel.sum())
            k = np.linspace(0.0, 1.0, n)
            cz_ = zu[sel] + th[sel] + (h0 + (h1 - h0) * k ** 1.3) * (1.0 - 0.6 * blink)
            prof = pressure(n, peak=0.62, start=0.0, end=0.0, attack=0.8, release=1.2) * (1.0 - 0.7 * far)
            a, b = pen('crease' + tag, np.stack([x[sel], cz_], axis=1), np.maximum(w, MIN_HALF) * prof, pn)
            add('crease', a, b)
            # ---- brow: the inner end starts firm, the stroke swells early and leaves as a hairline
            br = np.array(d['brow'], dtype=float)
            k = pose['brow']                                     # tighten: the inner end drops and moves in
            fall = np.linspace(1.0, 0.0, len(br)) ** 1.5
            br = br + np.stack([-0.0014 * k * fall, -0.0030 * k * fall + 0.0005 * k * (1.0 - fall)], axis=1)
            br[:, 1] += pose['wide'] * 0.0016
            c = geo.resample(geo.spline(br, 200), 33)
            if far > 0.0:                                        # the far brow stops inside the cheek line
                keep = 1.0 - 0.22 * min(far, 1.0)
                c = geo.resample(c[:max(4, int(round(33 * keep)))], 33)
            prof = pressure(33, peak=0.28, start=0.6, end=0.0, attack=1.0, release=1.25) * (1.0 - 0.35 * min(far, 1.0))
            a, b = pen('brow' + tag, c, d['brow_w'] * prof, pn ** 0.5)
            add('brow', a, b)
        # ---- a beauty mark
        mx, mz, mr = d['mole']
        ang = np.linspace(0.0, np.pi, 9)
        a = np.stack([mx - mr * np.cos(ang), mz + mr * np.sin(ang)], axis=1)
        b = np.stack([mx - mr * np.cos(ang), mz - mr * np.sin(ang)], axis=1)
        out.append(('mole', a, b))
        # ---- nose: a short tick on the shadow side of the tip
        c = geo.resample(geo.spline(d['nose_mark'], 100), 15)
        prof = pressure(15, peak=0.35, start=0.2, end=0.0, attack=1.0, release=1.2)
        a, b = pen('nose', c, d['nose_mark_w'] * prof, pn)
        out.append(('nose', a, b))
        # ---- mouth: the upper line always; the lower line appears as the mouth opens
        xm, zu_m, zl_m, ms = self.mouth_curves(pose)
        sm = np.linspace(-1.0, 1.0, MN)
        closed = 1.0 - min(1.0, ms['open'] / 0.0025)
        prof = 0.20 + 0.80 * (1.0 - np.abs(sm) ** 1.5)
        prof = prof * (1.0 + 0.9 * np.exp(-((sm - 0.86) / 0.12) ** 2))                # an accent at the shadow-side corner
        prof = prof * (1.0 - 0.96 * closed * np.exp(-((sm + 0.50) / 0.085) ** 2))     # the line breaks on the light side
        wl = d['mouth_line_w'] * (1.0 + 0.35 * ms['press']) * prof
        a, b = pen('mouth', np.stack([xm, zu_m], axis=1), wl, pn)
        out.append(('mouth', a, b))
        k = min(1.0, ms['open'] / 0.0030)
        wl = (0.00002 + 0.00052 * k) * (0.15 + 0.85 * (1.0 - np.abs(sm) ** 2.2)) * pn
        a, b = strip2d(np.stack([xm, zl_m], axis=1), wl, wl)
        out.append(('mouth_low', a, b))
        lip = np.array(d['lip_mark'], dtype=float)
        lip[:, 1] -= ms['open'] * (1.0 - ms['up']) * 0.92
        c = geo.resample(geo.spline(lip, 100), 15)
        prof = pressure(15, peak=0.6, start=0.0, end=0.0)
        a, b = pen('lip', c, d['lip_mark_w'] * prof, pn)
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
        base = base + 0.00032 * np.sin(np.pi * np.abs(sm)) * (1.0 - ms['press']) * closed   # the faint M of closed lips
        zu = base + ms['open'] * ms['up'] * f
        zl = base - ms['open'] * (1.0 - ms['up']) * f
        return x, zu, zl, ms

    def mouth_arrays(self, pose, lift=0.00042):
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

    def ink_arrays(self, pose, lift=0.00062):
        verts, faces, base = [], [], 0
        for name, a, b in self.strokes(pose):
            n = len(a)
            pa, _ = self.h.place(a[:, 0], a[:, 1], lift)
            pb, _ = self.h.place(b[:, 0], b[:, 1], lift)
            verts.append(pa)
            verts.append(pb)
            i = np.arange(n - 1)
            f = np.stack([i, i + 1, i + 1 + n, i + n], axis=1) + base
            if name.endswith('L') or name in ('nose', 'mouth', 'mouth_low', 'lip', 'mole'):
                f = f[:, ::-1]
            faces.append(f)
            base += 2 * n
        return np.concatenate(verts), np.concatenate(faces)

    # ---------------------------------------------------------------- flat tones on the skin
    def tone_patches(self, pose):
        """Knife-cut screentone shapes as (name, lower edge xz, upper edge xz): under each brow down to the
        lash line, a wedge on the shadow side of the nose, a sliver under the lower lip."""
        d = self.d
        out = []
        # the tone under the brow stays where the open lid is: a closing lid is lit skin sliding down under it
        open_pose = dict(pose, blink=0.0)
        x, zu, zl = self.lids(open_pose)
        th = self.lash_thickness(open_pose)
        u = np.linspace(0.0, 1.0, LN)
        for side, tag in ((1.0, 'L'), (-1.0, 'R')):
            cx, cz = self.eye_centre(side, pose), d['eye_z']
            sq = self.eye_squeeze(side, pose)
            br = np.array(d['brow'], dtype=float)
            k = pose['brow']
            fall = np.linspace(1.0, 0.0, len(br)) ** 1.5
            br = br + np.stack([-0.0014 * k * fall, -0.0030 * k * fall + 0.0005 * k * (1.0 - fall)], axis=1)
            br[:, 1] += pose['wide'] * 0.0016
            c = geo.resample(geo.spline(br, 200), LN)
            # from the lash line up to just under the brow, between the inner corner and a little past the outer
            xs = x[0] + (x[-1] + 0.0030 - x[0]) * u
            lo = np.interp(xs, x, zu + th * 0.5)
            hi = np.interp(xs, c[:, 0], c[:, 1]) - d['brow_w'] * 0.4
            ends = np.sin(np.pi * np.clip(u, 0.0, 1.0)) ** 0.35 * pose['detail']   # closes to a point at both ends
            mid = 0.5 * (lo + hi)
            lo = mid + (lo - mid) * ends
            hi = mid + (hi - mid) * ends
            hi = np.maximum(hi, lo + 1e-5)
            out.append(('socket' + tag, np.stack([cx + side * sq * xs, cz + lo], axis=1),
                        np.stack([cx + side * sq * xs, cz + hi], axis=1)))
        # nose: a wedge on the shadow side of the tip
        nx, nz, nw, nh = d['nose_wedge']
        s = np.linspace(0.0, 1.0, 9)
        k = pose['detail'] * d.get('nose_tone', 1.0)
        lo = np.stack([nx + nw * s * k, nz + 0.0010 * s ** 2 * k], axis=1)
        hi = np.stack([nx + nw * s * 0.30 * k, nz + (0.0003 + nh * (1.0 - s) ** 1.2) * k], axis=1)
        out.append(('nosewedge', lo, hi))
        # under the lower lip
        ms = mouth_shape(pose.get('mouth'))
        lx, lz, lw, lh = d['lip_tone']
        lz = lz - ms['open'] * (1.0 - ms['up']) * 0.92
        s = np.linspace(-1.0, 1.0, 13)
        k = pose['detail'] * d.get('lip_tone_k', 1.0)
        lo = np.stack([lx + lw * s * k, lz - lh * (1.0 - s * s) * k + 0.0 * s], axis=1)
        hi = np.stack([lx + lw * s * k, lz + 0.0003 * (1.0 - s * s) * k], axis=1)
        out.append(('liptone', lo, hi))
        return out

    def tone_arrays(self, pose, lift=0.00026, rows=7):
        """The tone patches as meshes: each a grid between its two edges, fine enough to lie on the skin."""
        verts, faces, base = [], [], 0
        k = np.linspace(0.0, 1.0, rows)[:, None, None]
        for name, a, b in self.tone_patches(pose):
            n = len(a)
            grid = (a[None, :, :] * (1.0 - k) + b[None, :, :] * k).reshape(-1, 2)
            p, _ = self.h.place(grid[:, 0], grid[:, 1], lift)
            verts.append(p)
            faces.append(geo.grid_faces(n, rows, flip=not name.endswith('R')) + base)
            base += n * rows
        return np.concatenate(verts), np.concatenate(faces)

    # ---------------------------------------------------------------- the eye patches
    def eye_arrays(self, pose, lift=0.00042):
        x, zu, zl = self.lids(pose)
        v = np.linspace(0.0, 1.0, EV)
        ex = np.repeat(x[None, :], EV, axis=0)
        ez = zl[None, :] + (zu - zl)[None, :] * v[:, None]
        lu = np.repeat(np.linspace(0.0, 1.0, LN)[None, :], EV, axis=0)
        lv = np.repeat(v[:, None], LN, axis=1)
        verts, faces, uv_eye, uv_lid, uv_side = [], [], [], [], []
        base = 0
        for side in (1.0, -1.0):
            p, _ = self._eye_points(side, ex.ravel(), ez.ravel(), lift, pose)
            verts.append(p)
            f = geo.grid_faces(LN, EV, flip=(side > 0)) + base
            faces.append(f)
            # eye coordinates in centimetres, x in the head's own direction (not mirrored), so both eyes
            # catch the light on the same side
            uv_eye.append(np.stack([side * ex.ravel() * CM, ez.ravel() * CM], axis=1))
            uv_lid.append(np.stack([lu.ravel(), lv.ravel()], axis=1))
            uv_side.append(np.stack([np.full(LN * EV, 0.5 + 0.5 * side), np.zeros(LN * EV)], axis=1))
            base += LN * EV
        return (np.concatenate(verts), np.concatenate(faces), np.concatenate(uv_eye), np.concatenate(uv_lid),
                np.concatenate(uv_side))

    # ---------------------------------------------------------------- objects
    def build(self, col, ink_mat, eye_mat, mouth_mat, tone_mat, pose=None):
        pose = dict(REST, **(pose or {}))
        v, f = self.ink_arrays(pose)
        self.ink = geo.mesh_object('face_ink', v, f, col, smooth=False, materials=[ink_mat])
        v, f = self.tone_arrays(pose)
        self.tone = geo.mesh_object('face_tone', v, f, col, smooth=True, materials=[tone_mat])
        v, f, uv_eye, uv_lid, uv_side = self.eye_arrays(pose)
        self.eyes = geo.mesh_object('eyes', v, f, col, smooth=True, materials=[eye_mat])
        me = self.eyes.data
        for name in ('eye', 'lid', 'side'):
            me.uv_layers.new(name=name)
        self._loops = np.zeros(len(me.loops), dtype=np.int32)
        me.loops.foreach_get('vertex_index', self._loops)
        self._set_uv(uv_eye, uv_lid, uv_side)
        v, f, uv_a, uv_b, _ = self.mouth_arrays(pose)
        self.mouth = geo.mesh_object('mouth', v, f, col, smooth=True, materials=[mouth_mat])
        me = self.mouth.data
        me.uv_layers.new(name='mouth')
        me.uv_layers.new(name='mouth_h')
        self._mloops = np.zeros(len(me.loops), dtype=np.int32)
        me.loops.foreach_get('vertex_index', self._mloops)
        self._set_mouth_uv(uv_a, uv_b)
        return self.ink, self.eyes, self.mouth, self.tone

    def _set_uv(self, uv_eye, uv_lid, uv_side):
        me = self.eyes.data
        me.uv_layers['eye'].data.foreach_set('uv', uv_eye[self._loops].astype(np.float32).ravel())
        me.uv_layers['lid'].data.foreach_set('uv', uv_lid[self._loops].astype(np.float32).ravel())
        me.uv_layers['side'].data.foreach_set('uv', uv_side[self._loops].astype(np.float32).ravel())

    def _set_mouth_uv(self, uv_a, uv_b):
        me = self.mouth.data
        me.uv_layers['mouth'].data.foreach_set('uv', uv_a[self._mloops].astype(np.float32).ravel())
        me.uv_layers['mouth_h'].data.foreach_set('uv', uv_b[self._mloops].astype(np.float32).ravel())

    def update(self, pose):
        pose = dict(REST, **pose)
        v, _ = self.ink_arrays(pose)
        geo.set_verts(self.ink, v)
        v, _ = self.tone_arrays(pose)
        geo.set_verts(self.tone, v)
        v, _, uv_eye, uv_lid, uv_side = self.eye_arrays(pose)
        geo.set_verts(self.eyes, v)
        self._set_uv(uv_eye, uv_lid, uv_side)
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
    scene['at_cap'] = float(pose['wide']) * 0.0010 * CM          # the cap stays: the highlight needs its dark
    ms = mouth_shape(pose.get('mouth'))
    scene['at_mouth'] = (ms['teeth'], ms['tongue'], 0.0)
    # the highlight is a reflection: it keeps its shape while the head turns, so it is widened on the eye by
    # as much as the turn narrows it on screen (the eye planes are angled about 14 degrees outward)
    yaw = math.radians(pose.get('yaw', 0.0))
    spread = math.radians(14.0)
    scene['at_hl'] = (1.0 / max(0.45, math.cos(yaw + spread)), 1.0 / max(0.45, math.cos(yaw - spread)), 0.0)


def mat_eye(d, name='eye', pitch=look.FINE):
    """The inside of the eye: white, the shadow of the upper lid, iris in layered tones, pupil, highlights."""
    m, g = N.material(name)
    ex, ez, _ = g.uv('eye').xyz()
    _, lv, _ = g.uv('lid').xyz()
    side, _, _ = g.uv('side').xyz()                            # 1 her left eye, 0 her right
    gx, gz, _ = g.scene_vec('at_gaze').xyz()
    px = ex - gx
    pz = ez - gz
    R = d['iris_r'] * CM
    r = N.sqrt(px * px + pz * pz)
    dark = (lv > 0.76) * 0.24                                  # the lid's shadow on the white, in fine dots
    # the ring that closes the iris: full under the lid and on the shadow side, thin toward the light
    lean = (px * 0.62 + pz * 0.78) * (1.0 / R)                 # +1 up and to her left .. -1 down and to her right
    ring = 0.045 + 0.085 * N.linstep(-0.9, 0.5, lean)
    iris = r < R
    # iris, from the top: the solid cap under the lid (its edge an arc that follows the lid), then strokes
    # radiating from the pupil that thin out toward the bottom, where reflected light leaves the paper bare.
    # Strokes, not dots: they belong to the iris and move with it; from far away they close up into a grey.
    q = px * px * (1.0 / R)
    ang = N.atan2(pz, px) * (d.get('hatch', 34.0) / (2.0 * math.pi))
    down = N.linstep(0.32 * R, -0.95 * R, pz)                  # 0 just under the cap .. 1 at the bottom
    duty = 0.78 - 0.60 * down
    wave = N.absolute(N.fract(ang) - 0.5) * 2.0                # 0 on a stroke's middle .. 1 between strokes
    pupil = g.scene_val('at_pupil')
    idx = N.floor(ang)
    h1 = N.fract(N.sin(idx * 12.9898) * 43758.5453)            # two fixed random numbers for each stroke
    h2 = N.fract(N.sin(idx * 78.233) * 12543.123)
    strokes = N.both(wave < duty * (0.55 + 0.45 * h2), r > pupil + (0.10 + 0.22 * h1) * R,
                     r < (0.66 + 0.30 * h2) * R)
    cap = g.scene_val('at_cap')                                # how far the lid's shadow has lifted (cm)
    tone = N.over(strokes * 1.0, 1.0, pz > (0.36 * R - 0.24 * q + cap))         # the dark cap under the lid
    tone = N.over(tone, 0.0, N.both(pz < (-0.46 * R + 0.55 * q), r < 0.84 * R))  # bare paper along the bottom
    tone = N.over(tone, 1.0, r > R * (1.0 - ring))             # the rim
    tone = N.over(tone, 0.0, N.both(r > pupil, r < pupil + 0.07 * R, pz < 0.30 * R))   # a light ring around the pupil
    tone = N.over(tone, 1.0, r < pupil)                        # pupil
    dark = N.over(dark, tone, iris)
    # highlights: a tall window up and to the light side (the reflection of the lit doorway behind the camera),
    # leaning a little, and a small dot opposite
    stretch_r, stretch_l, _ = g.scene_vec('at_hl').xyz()
    stretch = N.mix(stretch_r, stretch_l, side)
    hw, hh, rc = 0.25 * R, 0.40 * R, 0.09 * R
    tilt = math.radians(-11.0)
    ox = (px + 0.34 * R) / stretch
    oz = pz - 0.36 * R
    hx = ox * math.cos(tilt) - oz * math.sin(tilt)
    hz = ox * math.sin(tilt) + oz * math.cos(tilt)
    qx = N.absolute(hx) - (hw - rc)
    qz = N.absolute(hz) - (hh - rc)
    mx, mz = N.maximum(qx, 0.0), N.maximum(qz, 0.0)
    win = (N.sqrt(mx * mx + mz * mz) + N.minimum(N.maximum(qx, qz), 0.0)) < rc
    dx = (px - 0.36 * R) / stretch
    dz = pz + 0.40 * R
    dot = (dx * dx + dz * dz) < (0.085 * R) ** 2
    dark = N.over(dark, 0.0, N.either(win, dot))
    # the thing behind us, seen only here: a tall figure rising inside the window (at_thing 0 -> 1)
    rise = g.scene_val('at_thing')
    rh = 0.34 * hw                                             # its head
    top = rise * (1.80 * hh) - hh                              # the top of the head, from below the sill upward
    cxh = 0.12 * hw                                            # the head sits a little off the body's axis
    head = ((hx - cxh) * (hx - cxh) + (hz - (top - rh)) * (hz - (top - rh))) < rh * rh
    below = (top - 1.9 * rh) - hz                              # distance under the neck
    half = N.minimum(N.maximum(0.15 * hw + 0.55 * below, 0.15 * hw), 0.66 * hw)
    body = N.both(below > 0.0, N.absolute(hx) < half)
    dark = N.over(dark, 1.0, N.both(N.either(head, body), win, rise > 0.001))
    dark = N.over(dark, 1.0, look.cast_shadow(g))              # under the fringe the eye is lost in black
    look.finish(g, dark, pitch=pitch)
    return m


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
    ink = N.over(ink, look.screen(g, 0.30, pitch=look.FINE), tongue_mask)             # a finer tone for the tongue
    ink = N.maximum(ink, look.cast_shadow(g))
    g.emit(look.PAPER + (look.INK - look.PAPER) * ink)
    return m
