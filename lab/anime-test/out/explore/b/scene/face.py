"""The face: eyes, lashes, brows, the nose mark and the mouth, drawn in the front view and laid on the head.

Strokes are real meshes (tapered ribbons lying on the skin), so their edges are geometry and anti-alias like
everything else.  The inside of the eye is one patch between the two lids; its material draws the white, the
iris, the pupil and the highlights from the patch's own coordinates, so a blink is only the lids moving.
Flat areas of screentone (the eye sockets, the wedge beside the nose, the sliver under the lip) are patches of
the same kind, cut with the same knife as the ink.

Everything here is a function of a pose (a dict of numbers), and each call returns arrays of the same size,
so a frame of animation is `update(pose)`.
"""
import math
import numpy as np
from . import geo, look, nodes as N
from .head import _table

LN = 73            # samples along an eyelid
EV = 9             # rows of the eye patch between the lids
TN = 12            # samples along the wing of the lash line, past the outer corner
SR = 7             # rows of a tone patch
CM = 100.0         # the eye material works in centimetres

REST = dict(blink=0.0, wide=0.0, tight=0.0, brow=0.0, gaze=(0.0, 0.0), pupil=1.0, thing=0.0, pen=1.0,
            mouth=None, jaw=None, yaw=0.0, pitch=0.0)

MN = 41            # samples across the mouth
MV = 7             # rows of the patch inside the mouth

# Mouth shapes.  w: half width; open: height of the opening; up: the share of it above the resting line;
# corner: how far the corners sit above (+) or below (-) the middle; round: 0 pointed corners .. 1 round;
# teeth, tongue: how much of each shows; press: lips pressed together (a firmer line).
VISEMES = {
    'rest': dict(w=0.0118, open=0.0000, up=0.0, corner=-0.0004, round=0.0, teeth=0.0, tongue=0.0, press=0.0),
    'A':    dict(w=0.0104, open=0.0098, up=0.12, corner=0.0002, round=0.55, teeth=0.0, tongue=0.60, press=0.0),
    'I':    dict(w=0.0130, open=0.0038, up=0.22, corner=0.0004, round=0.25, teeth=0.90, tongue=0.0, press=0.0),
    'U':    dict(w=0.0060, open=0.0044, up=0.35, corner=0.0000, round=1.00, teeth=0.0, tongue=0.0, press=0.0),
    'E':    dict(w=0.0120, open=0.0064, up=0.15, corner=0.0002, round=0.35, teeth=0.65, tongue=0.30, press=0.0),
    'O':    dict(w=0.0076, open=0.0086, up=0.30, corner=0.0000, round=0.95, teeth=0.0, tongue=0.20, press=0.0),
    'MBP':  dict(w=0.0110, open=0.0000, up=0.0, corner=-0.0002, round=0.0, teeth=0.0, tongue=0.0, press=1.0),
    'FV':   dict(w=0.0108, open=0.0030, up=0.30, corner=0.0000, round=0.20, teeth=1.00, tongue=0.0, press=0.0),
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


def _seed(name):
    """A number in 0..1 from a stroke's name: the same in every run (Python's own hash is not)."""
    h = 0
    for ch in name:
        h = (h * 131 + ord(ch)) % 104729
    return h / 104729.0


def hand(name, n, amp=0.00013, width=0.07):
    """What keeps a ribbon from being a CAD curve: a slow wobble of its centre line and of its width.  It
    depends only on the stroke's name and the position along it, so it is the same on every frame; the two
    sides of the face have different names and so do not mirror each other exactly."""
    s = np.linspace(0.0, 1.0, n)
    k = _seed(name)
    waves = 1.3 + 1.9 * k
    p = 2.0 * np.pi * _seed(name + '.')
    off = amp * (0.65 * np.sin(2.0 * np.pi * waves * s + p) + 0.35 * np.sin(2.0 * np.pi * 2.7 * waves * s + 2.3 * p))
    off *= np.sin(np.pi * s) ** 0.5                       # the ends stay where they were drawn
    wid = 1.0 + width * np.sin(2.0 * np.pi * (waves * 0.8 + 0.6) * s + 1.7 * p)
    return off, wid


def pressure(n, attack=0.18, release=0.6, start=0.0, end=0.0, power=1.0):
    """A pen's pressure along a stroke of n points: up from `start` to full within the first `attack` of the
    length, held, then let go over the last `release` down to `end`."""
    s = np.linspace(0.0, 1.0, n)
    w = np.ones(n)
    if attack > 0:
        k = np.clip(s / attack, 0.0, 1.0)
        w *= start + (1.0 - start) * np.sin(k * np.pi / 2.0) ** power
    if release > 0:
        k = np.clip((1.0 - s) / release, 0.0, 1.0)
        w *= end + (1.0 - end) * np.sin(k * np.pi / 2.0) ** power
    return w


def strip2d(pts, w_left, w_right, name=None, amp=0.00013):
    """A stroke in the plane: the polyline widened to its left by w_left and to its right by w_right.
    Returns the two edge polylines.  With a name, the stroke gets the wobble of a hand."""
    p = np.asarray(pts, dtype=float)
    t = np.gradient(p, axis=0)
    t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-12)
    nrm = np.stack([-t[:, 1], t[:, 0]], axis=1)
    wl, wr = np.asarray(w_left, dtype=float), np.asarray(w_right, dtype=float)
    if name is not None:
        off, wid = hand(name, len(p), amp)
        p = p + nrm * off[:, None]
        wl, wr = wl * wid, wr * wid
    return p + nrm * wl[:, None], p - nrm * wr[:, None]


def _bezier(p0, p1, p2, n):
    t = np.linspace(0.0, 1.0, n + 1)[1:, None]
    return (1 - t) ** 2 * p0 + 2 * (1 - t) * t * p1 + t ** 2 * p2


def _spike(base, length, ang_deg, w0, n=9, curl=0.12, taper=0.85):
    """A lash: a tapered wedge from `base`, `length` long, leaving at `ang_deg` and curling a little."""
    a = math.radians(ang_deg)
    dr = np.array([math.cos(a), math.sin(a)])
    pr = np.array([-dr[1], dr[0]])
    s = np.linspace(0.0, 1.0, n)
    mid = base[None, :] + dr[None, :] * (length * s)[:, None] - pr[None, :] * (curl * length * s * s)[:, None]
    w = w0 * (1.0 - s) ** taper
    return strip2d(mid, w, w)


class Face:
    def __init__(self, head, d):
        self.h = head
        self.d = d
        self.ink = None
        self.eyes = None
        self.tone = None
        self._lash_p = _table(d['lash_pressure'])

    # ---------------------------------------------------------------- lids
    def lids(self, pose):
        """Upper and lower lid of her left eye, in eye coordinates (x toward the outer corner, z up), and
        the position u along them (0 inner corner .. 1 outer corner)."""
        d = self.d
        up = geo.spline(d['upper_lid'], 800)
        lo = geo.spline(d['lower_lid'], 800)
        # the same x for both lids, so the patch between them is a clean grid; denser toward the corners,
        # where the lids turn fastest
        s = np.linspace(-1.0, 1.0, LN)
        t = 0.55 * s + 0.45 * np.sin(0.5 * np.pi * s)
        x0, x1 = up[0, 0], up[-1, 0]
        x = 0.5 * (x0 + x1) + 0.5 * (x1 - x0) * t
        zu = np.interp(x, up[:, 0], up[:, 1])
        zl = np.interp(x, lo[:, 0], lo[:, 1])
        u = (x - x0) / (x1 - x0)
        arch = np.sin(np.pi * u) ** 0.8
        over_iris = np.sin(np.pi * np.clip(u, 0.0, 1.0) ** 0.9) ** 1.1      # the lid lifts most over the iris
        zu = zu + pose['wide'] * d['wide_up'] * over_iris - pose['tight'] * 0.0020 * arch * (1.0 - 0.4 * u)
        zl = zl - pose['wide'] * d['wide_down'] * arch + pose['tight'] * 0.0012 * arch
        b = pose['blink']
        # where the lids meet: along the lower lid, but running on past its upturned outer end, so that a
        # closed eye is one shallow arc and its outer corner sits lower than the open one
        i0 = int(np.searchsorted(u, 0.80))
        slope = (zl[i0] - zl[i0 - 2]) / (x[i0] - x[i0 - 2])
        dx = np.maximum(x - x[i0], 0.0)
        shut = np.where(u <= u[i0], zl, zl[i0] + slope * dx - slope * dx * dx / (2.0 * (x[-1] - x[i0])))
        closed = shut + 0.0010 * arch
        zu = zu + (closed - zu) * b
        follow = 0.35 + 0.65 * _smooth(0.74, 0.97, u)
        zl = zl + (closed - 0.0003 * arch - 0.00002 - zl) * b * follow
        zu = np.maximum(zu, zl + 1e-5)
        return x, zu, zl, u

    def eye_frame(self, side, pose):
        """Where an eye sits in the front view: its centre and how much its width is squeezed.  The eye on
        the far side of a turned head is drawn a little nearer the nose and a little narrower than the
        surface alone would put it, as an animator would cheat it, so it never jams against the contour.
        Toward profile the near eye slides back and narrows, so that it sits behind the bridge of the nose
        instead of on the profile line."""
        d = self.d
        turn = pose.get('yaw', 0.0) * side                       # > 0: this eye is on the far side
        far = float(_smooth(14.0, 40.0, turn))
        prof = float(_smooth(50.0, 90.0, -turn))                 # the near eye, as the head goes to profile
        cx = side * (d['eye_x'] - d['far_slide'] * far + d['side_slide'] * prof)
        return cx, d['eye_z'], (1.0 - d['far_squeeze'] * far) * (1.0 - d['side_squeeze'] * prof), far

    def brow_spine(self, pose, n, far=0.0):
        d = self.d
        br = np.array(d['brow'], dtype=float)
        k = pose['brow']                                     # tighten: the inner end drops and moves in
        fall = np.linspace(1.0, 0.0, len(br)) ** 1.5
        br = br + np.stack([-0.0012 * k * fall, -0.0026 * k * fall + 0.0005 * k * (1.0 - fall)], axis=1)
        br[:, 1] += 0.0013 * pose['wide'] - 0.0006 * pose['tight'] - 0.0007 * pose['blink']
        c = geo.resample(geo.spline(br, 240), 200)
        keep = 1.0 - 0.30 * far                              # on the far side its tail stops short of the contour
        return geo.resample(c[:max(2, int(round(200 * keep)))], n)

    # ---------------------------------------------------------------- strokes
    def eye_parts(self, pose, side, tag):
        """The ink and the tone of one eye, in eye coordinates (x toward the outer corner)."""
        d = self.d
        pen = pose['pen']
        blink = pose['blink']
        lod = float(_smooth(0.95, 0.74, pen))                # 0 at the size of a medium shot .. 1 in the extreme close-up
        cx, cz, sx, far = self.eye_frame(side, pose)
        x, zu, zl, u = self.lids(pose)
        xo, zuo, _, _ = self.lids(dict(pose, blink=0.0))
        ink, tone = [], []

        def add(name, a, b):
            ink.append((name + tag, a, b))

        # upper lash line: the heaviest stroke of the face.  Its weight follows a pen's pressure: a point at
        # the inner corner, a quarter weight over the first part, full weight at three quarters of the way out.
        P = self._lash_p(u)
        th = d['lash'] * P * (1.0 - 0.20 * blink)
        b0, b1 = d['lash_bite']
        bite = (b0 + (b1 - b0) * _smooth(0.50, 1.0, u)) * _smooth(0.0, 0.10, u)
        off, wid = hand('lash' + tag, LN, 0.00010, 0.05)
        top = np.stack([x, zu + th * wid + off], axis=1)
        bot = np.stack([x, zu - bite], axis=1)
        # ... and runs out past the corner into a wing with a slight upward flick
        wing = np.array(d['lash_wing']) * np.array([(1.0 - 0.85 * far) * (1.0 - 0.25 * blink), 1.0 - 2.0 * blink])
        corner = np.array([x[-1], zu[-1]])
        tip = corner + wing
        tdir = top[-1] - top[-4]
        tdir /= np.linalg.norm(tdir)
        reach = np.linalg.norm(tip - top[-1])
        up_tail = _bezier(top[-1], top[-1] + tdir * 0.42 * reach, tip, TN)
        lo_tail = _bezier(bot[-1], corner + np.array([0.46 * wing[0], -0.0004]), tip, TN)
        top_all = np.concatenate([top, up_tail])
        add('lash', top_all, np.concatenate([bot, lo_tail]))
        # lash clumps: unequal wedges growing out of the mass over its outer third, fanning outward
        for k, (cu, length, ang, w0, keep) in enumerate(d['clumps']):
            i = int(round(np.interp(cu, u, np.arange(LN))))
            base = np.array([x[i], zu[i] + th[i] - 0.0005])
            size = (keep + (1.0 - keep) * lod) * (1.0 - 0.3 * blink) * (1.0 - 0.5 * far)
            a, b = _spike(base, length * size, ang - 64.0 * blink, w0 * (0.5 + 0.5 * size), n=11,
                          curl=d['clump_curl'] * (1.0 - blink))
            add(f'clump{k}', a, b)
        # lower lid: only its outer part, heaviest at the corner and let go toward the middle; it stops short
        # of the wing, so the corner stays open
        fine = pen * (1.0 - far)                             # the far eye is closed by the contour instead
        u0, u1, w = d['lower_line']
        uu = np.linspace(u0, u1, 25)
        px, pz = np.interp(uu, u, x), np.interp(uu, u, zl) - 0.00015
        prof = pressure(25, attack=0.75, release=0.10, start=0.0, end=0.35, power=1.3)
        a, b = strip2d(np.stack([px, pz], axis=1), w * prof * fine, w * prof * fine, 'lower' + tag, 0.00006)
        add('lower', a, b)
        # ... and a short dash under the iris
        u0, u1, w = d['lower_dash']
        uu = np.linspace(u0, u1, 13)
        px, pz = np.interp(uu, u, x), np.interp(uu, u, zl) - 0.00015
        prof = pressure(13, attack=0.30, release=0.55)
        a, b = strip2d(np.stack([px, pz], axis=1), w * prof * fine, w * prof * fine)
        add('dash', a, b)
        # a few short lower lashes at the outer corner
        for k, (cu, length, ang) in enumerate(d['low_lashes']):
            base = np.array([np.interp(cu, u, x), np.interp(cu, u, zl) + 0.0001])
            a, b = _spike(base, length * (1.0 - 0.5 * blink), ang, 0.00030 * (0.7 + 0.3 * lod) * fine / max(pen, 1e-6) * min(pen, 1.0) ** 0.5,
                          n=7, curl=0.22)
            add(f'lowlash{k}', a, b)
        # fine hatching under the lid: she has not slept
        for k, (cu, length) in enumerate(d['under_hatch']):
            bx, bz = np.interp(cu, u, x), np.interp(cu, u, zl) - 0.0013
            s = np.linspace(0.0, 1.0, 6)
            mid = np.stack([bx + 0.42 * length * s, bz - 0.90 * length * s], axis=1)
            prof = pressure(6, attack=0.25, release=0.7)
            a, b = strip2d(mid, 0.00027 * prof * fine, 0.00027 * prof * fine)
            add(f'hatch{k}', a, b)
        # the crease of the lid: only over the middle of the eye, and not parallel to the lash line: close to
        # it toward the nose, widest over the outer third.  It stays where the fold is when the lid comes down.
        u0, u1, g0, g1, w = d['crease']

        def crease_z(uq):
            s = np.clip((uq - u0) / (u1 - u0), 0.0, 1.0)
            gap = g0 + (g1 - g0) * np.sin(np.clip(s / 0.72, 0.0, 1.0) * np.pi / 2.0) ** 1.4 - 0.0007 * _smooth(0.72, 1.0, s)
            gap = gap * (1.0 - 0.55 * pose['wide']) * (1.0 - 0.30 * blink)
            return np.interp(uq, u, zuo) + self._lash_p(uq) * d['lash'] + gap - 0.0012 * blink
        uu = np.linspace(u0, u1, 29)
        prof = pressure(29, attack=0.45, release=0.40) * (1.0 - 0.35 * blink)
        a, b = strip2d(np.stack([np.interp(uu, u, xo), crease_z(uu)], axis=1), w * prof * pen, w * prof * pen,
                       'crease' + tag, 0.00008)
        add('crease', a, b)
        # brow: a pen stroke that starts blunt, is heaviest a third of the way out and ends in a hairline
        c = self.brow_spine(pose, 41, far)
        s = np.linspace(0.0, 1.0, 41)
        prof = np.interp(s, [0.0, 0.07, 0.30, 0.62, 1.0], [0.55, 0.86, 1.0, 0.66, 0.05])
        w = d['brow_w'] * prof * min(pen, 1.0) ** 0.5 * (1.0 - 0.35 * far)
        a, b = strip2d(c, w, w, 'brow' + tag, 0.00012)
        add('brow', a, b)
        # the lid, in tone: from the lash line up to the crease, ending in a point at each corner (and, by
        # socket_fill, on up to the underside of the brow).  The white of the eye is then the brightest thing
        # near it.  When the eye closes the whole lid is in tone.
        low = zu + 0.4 * th
        hi = low + np.minimum(np.maximum(crease_z(u) - low, 0.0), d['lid_tone_max']) * _smooth(0.0, u0 + 0.05, u) * _smooth(1.0, u1 - 0.04, u)
        if d['socket_fill'] > 0.0:
            cs = self.brow_spine(pose, 200, far)
            zb = np.interp(x, cs[:, 0], cs[:, 1]) - 0.0002
            hi = hi + d['socket_fill'] * np.maximum(zb - hi, 0.0) * _smooth(-0.02, 0.24, u) * _smooth(1.04, 0.70, u)
        tone.append(('socket' + tag, np.stack([x, hi], axis=1), np.stack([x, low], axis=1), SR))

        def W(p):                       # eye coordinates -> front view
            return np.stack([cx + side * sx * p[:, 0], cz + p[:, 1]], axis=1)
        return [(n, W(a), W(b)) for n, a, b in ink], [(n, W(a), W(b), r) for n, a, b, r in tone]

    def strokes(self, pose):
        """Every ink stroke of the face as (name, left edge xz, right edge xz) in front-view coordinates, and
        every patch of tone as (name, upper edge, lower edge, rows)."""
        d = self.d
        pen = pose['pen']
        yaw = pose.get('yaw', 0.0)
        ink, tone = [], []
        for side, tag in ((1.0, 'L'), (-1.0, 'R')):
            i, t = self.eye_parts(pose, side, tag)
            ink += i
            tone += t
        # the nose in the front view: a tick on the shadow side of the tip, and a wedge of tone beside it.
        # Past a half turn the contour of the nose itself takes over and the tick goes.
        front = float(_smooth(62.0, 34.0, abs(yaw)))
        c = geo.resample(geo.spline(d['nose_tick'], 100), 15)
        prof = pressure(15, attack=0.55, release=0.30, start=0.15)
        w = d['nose_tick_w'] * prof * pen * front
        a, b = strip2d(c, w * 1.5, w * 0.5)
        ink.append(('nose', a, b))
        top, inner, outer = (np.array(p) for p in d['nose_wedge'])
        s = np.linspace(0.0, 1.0, 9)[:, None]
        tone.append(('nose_wedge', top + (inner - top) * s, top + (outer - top) * s ** 1.25, 4))
        # mouth: the upper line always; the lower line appears as the mouth opens
        xm, zu_m, zl_m, ms = self.mouth_curves(pose)
        sm = np.linspace(-1.0, 1.0, MN)
        closed = 1.0 - min(1.0, ms['open'] / 0.0020)
        prof = 0.20 + 0.80 * (1.0 - np.abs(sm) ** 1.7)
        prof = prof * (1.0 - 0.94 * closed * np.exp(-((sm + 0.60) / 0.085) ** 4))     # a break on the lit side
        prof = prof + 0.50 * np.exp(-((sm - 0.90) / 0.09) ** 2)                      # an accent at the shadow corner
        wl = d['mouth_line_w'] * (1.0 + 0.35 * ms['press']) * prof * pen
        a, b = strip2d(np.stack([xm, zu_m], axis=1), wl, wl, 'mouth', 0.00007)
        ink.append(('mouth', a, b))
        k = min(1.0, ms['open'] / 0.0030)
        wl = (0.00002 + 0.00052 * k) * (0.15 + 0.85 * (1.0 - np.abs(sm) ** 2.2)) * pen
        a, b = strip2d(np.stack([xm, zl_m], axis=1), wl, wl)
        ink.append(('mouth_low', a, b))
        drop = ms['open'] * (1.0 - ms['up']) * 0.92
        lip = np.array(d['lip_mark'], dtype=float)
        lip[:, 1] -= drop
        c = geo.resample(geo.spline(lip, 100), 15)
        prof = pressure(15, attack=0.35, release=0.55)
        a, b = strip2d(c, d['lip_mark_w'] * prof * pen, d['lip_mark_w'] * prof * pen)
        ink.append(('lip', a, b))
        lx, lz, lw, lh = d['lip_tone']
        s = np.linspace(-1.0, 1.0, 17)
        arc = 1.0 - s * s
        tone.append(('lip_tone', np.stack([lx + lw * s, lz - drop - 0.35 * lh * arc], axis=1),
                     np.stack([lx + lw * s, lz - drop - 1.9 * lh * arc], axis=1), 3))
        return ink, tone

    def mouth_curves(self, pose):
        """The upper and lower edge of the mouth opening in the front view, and the blended shape."""
        d = self.d
        ms = mouth_shape(pose.get('mouth'))
        sm = np.linspace(-1.0, 1.0, MN)
        x = sm * ms['w']
        # toward profile the near half of the line is drawn longer, so that it runs back from the lips
        yaw = pose.get('yaw', 0.0)
        x = x * (1.0 + 1.3 * float(_smooth(50.0, 90.0, abs(yaw))) * np.clip(-np.sign(yaw) * sm, 0.0, 1.0))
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

    def ink_arrays(self, pose, lift=0.00034, tone_lift=0.00010):
        """The ink mesh and the tone mesh: (verts, faces) of each."""
        ink, tone = self.strokes(pose)
        verts, faces, base = [], [], 0
        for name, a, b in ink:
            n = len(a)
            pa, _ = self.h.place(a[:, 0], a[:, 1], lift)
            pb, _ = self.h.place(b[:, 0], b[:, 1], lift)
            verts.append(pa)
            verts.append(pb)
            i = np.arange(n - 1)
            faces.append(np.stack([i, i + 1, i + 1 + n, i + n], axis=1) + base)
            base += 2 * n
        tv, tf, base = [], [], 0
        for name, a, b, rows in tone:
            n = len(a)
            v = np.linspace(0.0, 1.0, rows)[:, None, None]
            g = (a[None, :, :] + (b - a)[None, :, :] * v).reshape(-1, 2)
            p, _ = self.h.place(g[:, 0], g[:, 1], tone_lift)
            tv.append(p)
            tf.append(geo.grid_faces(n, rows) + base)
            base += n * rows
        return (np.concatenate(verts), np.concatenate(faces)), (np.concatenate(tv), np.concatenate(tf))

    # ---------------------------------------------------------------- the eye patches
    def eye_arrays(self, pose, lift=0.00016):
        d = self.d
        x, zu, zl, u = self.lids(pose)
        v = np.linspace(0.0, 1.0, EV)
        ex = np.repeat(x[None, :], EV, axis=0)
        ez = zl[None, :] + (zu - zl)[None, :] * v[:, None]
        lu = np.repeat(u[None, :], EV, axis=0)
        lv = np.repeat(v[:, None], LN, axis=1)
        under = (zu[None, :] - ez) * CM                 # cm under the upper lid
        over = (ez - zl[None, :]) * CM                  # cm over the lower lid
        verts, faces, uv_eye, uv_lid, uv_h = [], [], [], [], []
        base = 0
        for side in (1.0, -1.0):
            cx, cz, sx, far = self.eye_frame(side, pose)
            p, _ = self.h.place(cx + side * sx * ex.ravel(), cz + ez.ravel(), lift)
            verts.append(p)
            f = geo.grid_faces(LN, EV, flip=(side > 0)) + base
            faces.append(f)
            # eye coordinates in centimetres, x in the head's own direction (not mirrored), so both eyes
            # catch the light on the same side
            uv_eye.append(np.stack([side * ex.ravel() * CM, ez.ravel() * CM], axis=1))
            uv_lid.append(np.stack([lu.ravel(), lv.ravel()], axis=1))
            uv_h.append(np.stack([under.ravel(), over.ravel()], axis=1))
            base += LN * EV
        return (np.concatenate(verts), np.concatenate(faces), np.concatenate(uv_eye), np.concatenate(uv_lid),
                np.concatenate(uv_h))

    # ---------------------------------------------------------------- objects
    def build(self, col, ink_mat, eye_mat, mouth_mat, tone_mat=None, pose=None):
        pose = dict(REST, **(pose or {}))
        (v, f), (tv, tf) = self.ink_arrays(pose)
        self.ink = geo.mesh_object('face_ink', v, f, col, smooth=False, materials=[ink_mat])
        self.tone = geo.mesh_object('face_tone', tv, tf, col, smooth=True, materials=[tone_mat or ink_mat])
        v, f, uv_eye, uv_lid, uv_h = self.eye_arrays(pose)
        self.eyes = geo.mesh_object('eyes', v, f, col, smooth=True, materials=[eye_mat])
        me = self.eyes.data
        for name in ('eye', 'lid', 'lidh'):
            me.uv_layers.new(name=name)
        self._loops = np.zeros(len(me.loops), dtype=np.int32)
        me.loops.foreach_get('vertex_index', self._loops)
        self._set_uv(uv_eye, uv_lid, uv_h)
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

    def _set_uv(self, uv_eye, uv_lid, uv_h):
        me = self.eyes.data
        me.uv_layers['eye'].data.foreach_set('uv', uv_eye[self._loops].astype(np.float32).ravel())
        me.uv_layers['lid'].data.foreach_set('uv', uv_lid[self._loops].astype(np.float32).ravel())
        me.uv_layers['lidh'].data.foreach_set('uv', uv_h[self._loops].astype(np.float32).ravel())

    def update(self, pose):
        pose = dict(REST, **pose)
        (v, _), (tv, _) = self.ink_arrays(pose)
        geo.set_verts(self.ink, v)
        geo.set_verts(self.tone, tv)
        v, _, uv_eye, uv_lid, uv_h = self.eye_arrays(pose)
        geo.set_verts(self.eyes, v)
        self._set_uv(uv_eye, uv_lid, uv_h)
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
    # the size of the iris (it shrinks a little when the eyes are wide), and how much fine detail the shot
    # is close enough to hold (none at the size of a medium shot, all of it in the extreme close-up)
    scene['at_eye'] = (1.0 - d['iris_wide'] * float(pose['wide']), float(_smooth(0.95, 0.74, pose['pen'])), 0.0)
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
    dark = N.over(dark, 0.30, tongue_mask)               # a fine tone for the tongue
    dark = N.maximum(dark, look.cast_shadow(g))
    look.finish(g, dark, cells=look.CELLS_FINE)
    return m


def mat_eye(d, name='eye', cells=look.CELLS_FINE):
    """The inside of the eye: the white, the shadow of the upper lid, the iris in flat tones with a ring whose
    weight varies, a clean pupil, the highlights, and the thing that rises in the tall one."""
    m, g = N.material(name)
    ex, ez, _ = g.uv('eye').xyz()
    lu, _, _ = g.uv('lid').xyz()
    under, _, _ = g.uv('lidh').xyz()                           # cm under the upper lid
    gx, gz, _ = g.scene_vec('at_gaze').xyz()
    k_iris, lod, _ = g.scene_vec('at_eye').xyz()
    R = k_iris * (d['iris_r'] * CM)
    nx = (ex - gx) / (R * d['iris_ax'])                        # iris coordinates: the rim is the unit circle
    nz = (ez - gz) / R
    r = N.sqrt(nx * nx + nz * nz)
    iris = r < 1.0
    # the lid's shadow: one band under the upper lid, parallel to it: tone on the white, deeper toward the
    # outer corner; on the iris it is solid and deeper still, and the pupil tucks its top under it
    s0, s1 = d['lid_shadow']
    shade = under < (s0 + (s1 - s0) * lu) * CM
    cap = under < d['cap'] * CM
    dark = shade * 0.22
    # the iris.  In a medium shot: one flat tone under the cap.  In the extreme close-up: a darker tone, a
    # pool of light along the bottom, and fine fibres drawn inward from the ring, longest at the top.
    v = nz - 0.30 * nx * nx                                    # height in the iris, bent like a bowl
    tone = N.over(0.30 + 0.08 * lod, 0.30 - 0.21 * lod, v < -0.44)
    tone = N.over(tone, 1.0, v > 0.30)                         # its own dark top, seen when the lid lifts off it
    ang = N.atan2(nx, -1.0 * nz)                               # angle around the iris, 0 at the bottom
    # fibres: unevenly spaced (the phase is warped), each the same width in angle, of uneven length
    fn = 34.0 / (2.0 * math.pi)
    phase = ang * fn + 0.60 * N.sin(ang * 2.0 + 1.0) + 0.25 * N.sin(ang * 5.0 + 0.3)
    rate = fn + 1.20 * N.cos(ang * 2.0 + 1.0) + 1.25 * N.cos(ang * 5.0 + 0.3)
    reach = 0.56 + 0.17 * N.cos(ang) + 0.12 * N.sin(ang * 7.0 + 0.5) + 0.08 * N.sin(ang * 11.0 + 2.1)
    fibre = N.both(N.absolute(N.fract(phase) - 0.5) < 0.017 * lod * rate, r > reach)
    tone = N.over(tone, 1.0, fibre)
    tone = N.over(tone, 1.0, cap)
    # the ring: full weight under the lid and on the shadow side, a third of it at the lower lit side
    lit = (nx + nz) * (-math.sqrt(0.5)) / N.maximum(r, 0.001)  # 1 toward the lower lit side
    ring = 0.125 * (1.0 - 0.65 * N.smoothstep(-0.30, 0.85, lit))
    tone = N.over(tone, 1.0, r > 1.0 - ring)
    tone = N.over(tone, 1.0, (r * R) < g.scene_val('at_pupil'))      # the pupil: a clean disc
    dark = N.over(dark, tone, iris)
    # highlights.  The main one is a tall window up on the lit side (the reflection of the lit doorway behind
    # the camera), leaning a little, with rounded corners; a small round dot sits opposite.
    rise = g.scene_val('at_thing')
    grow = 1.0 + 0.45 * rise                                   # the window opens as the thing comes
    hw, hh = 0.17 * grow, 0.29 * grow                          # in iris radii
    lean = math.radians(11.0)
    wide = (1.0 - k_iris) * (1.0 / d['iris_wide'])
    ox, oz = nx + (0.34 - 0.06 * rise), nz - (0.19 + 0.15 * wide)       # it rides up as the eye widens
    hx = ox * math.cos(lean) + oz * math.sin(lean)
    hz = oz * math.cos(lean) - ox * math.sin(lean)
    rc = 0.55 * hw
    qx = N.absolute(hx) - (hw - rc)
    qz = N.absolute(hz) - (hh - rc)
    mx, mz = N.maximum(qx, 0.0), N.maximum(qz, 0.0)
    win = (N.sqrt(mx * mx + mz * mz) + N.minimum(N.maximum(qx, qz), 0.0)) < rc
    dot = ((nx - 0.44) * (nx - 0.44) + (nz + 0.25) * (nz + 0.25)) < 0.09 ** 2
    dark = N.over(dark, 0.0, N.both(N.either(win, dot), iris))
    # the thing behind us, seen only here: a tall figure rising inside the window (at_thing 0 -> 1)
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
