# The enemy: a spider-walker twelve metres tall. A faceted hull with a cluster of red eyes, carried on four long
# legs whose knees rise above the body. Each leg is solved by two-bone IK onto feet planted on the terrain,
# stepping in diagonal pairs as the body stalks forward. Faces +y (towards the line of armour).
import math
import bpy
from mathutils import Vector, Matrix
from . import util as U
from .util import octo
from . import walk as WK

L_UP, L_LOW = 5.2, 8.6
BODY_Z = 7.0
HIPS = {'FL': (-1.15, 1.0), 'FR': (1.15, 1.0), 'BL': (-1.15, -1.1), 'BR': (1.15, -1.1)}
FEET = {'FL': (-4.6, 4.4), 'FR': (4.6, 4.4), 'BL': (-4.8, -3.9), 'BR': (4.8, -3.9)}
PHASE = {'FL': 0.0, 'BR': 0.0, 'FR': 0.5, 'BL': 0.5}


def _segment(name, length, r0, r1, coll, mat):
    """A tapered leg segment along +z from its origin, faceted, with a joint knuckle."""
    ob = U.loft(name, [(0.0, octo(r0 * 2, r0 * 2, 0.3)), (length * 0.15, octo(r0 * 2.3, r0 * 2.3, 0.3)),
                       (length * 0.85, octo(r1 * 2.1, r1 * 2.1, 0.3)), (length, octo(r1 * 1.2, r1 * 1.2, 0.3))], coll=coll, mat=mat)
    U.bevel(ob, 0.03, 2)
    ob.rotation_mode = 'QUATERNION'
    return ob


def build(M, coll, name='m'):
    W = {'name': name}
    root = bpy.data.objects.new(f'{name}_body', None)
    U.link(root, coll)
    root.rotation_mode = 'XYZ'
    W['root'] = root
    hull = U.loft(f'{name}_hull', [(-2.3, octo(1.3, 0.9, 0.3)), (-0.9, octo(2.9, 1.7, 0.3, back=0.25)), (0.7, octo(2.5, 1.5, 0.3, back=0.3)),
                                   (1.8, octo(1.4, 0.95, 0.3)), (2.5, octo(0.55, 0.45, 0.3))], coll=coll, mat=M['machine'], axis='Y')
    U.bevel(hull, 0.04, 2)
    hull.parent = root
    for s in (1, -1):   # flank plates, mandibles, antennae
        fl = U.loft(f'{name}_flank{s}', [(-1.6, octo(0.18, 1.1, 0.3)), (0.0, octo(0.22, 1.5, 0.3)), (1.3, octo(0.16, 0.9, 0.3))], coll=coll,
                    mat=M['machine'], axis='Y')
        U.bevel(fl, 0.02, 2)
        fl.parent = root
        fl.location = (s * 1.42, 0, 0.05)
        fl.rotation_euler = (0, s * math.radians(12), 0)
        mand = U.loft(f'{name}_mandible{s}', [(0.0, octo(0.20, 0.14, 0.3)), (1.1, octo(0.10, 0.08, 0.3)), (1.6, octo(0.02, 0.02, 0.3))],
                      coll=coll, mat=M['machine'], axis='Y')
        mand.parent = root
        mand.location = (s * 0.32, 2.2, -0.32)
        mand.rotation_euler = (math.radians(18), 0, s * math.radians(-14))
        ant = U.cylinder(f'{name}_antenna{s}', 0.025, 2.6, coll=coll, mat=M['steel_dark'], verts=8)
        ant.parent = root
        ant.location = (s * 0.45, -1.9, 1.5)
        ant.rotation_euler = (math.radians(-30), s * math.radians(10), 0)
    for k in range(5):
        sp = U.loft(f'{name}_spine{k}', [(0.0, octo(0.18, 0.5, 0.3)), (0.9 - 0.08 * abs(k - 2), octo(0.04, 0.12, 0.3))], coll=coll, mat=M['machine'])
        sp.parent = root
        sp.location = (0, -1.6 + 0.75 * k, 0.75)
        sp.rotation_euler = (math.radians(-25), 0, 0)
    eyes = []
    for k, (x, z, r) in enumerate(((0.0, 0.05, 0.11), (-0.2, -0.08, 0.07), (0.2, -0.08, 0.07))):
        e = U.sphere(f'{name}_eye{k}', r, coll=coll, mat=M['lamp_red'], segs=16, rings=8)
        e.parent = root
        e.location = (x, 2.42, z)
        e['glow'] = 1.0
        eyes.append(e)
    W['eyes'] = eyes
    beam = U.spot_light(f'{name}_beam', 6000, (1.0, 0.1, 0.05), (0, 0, 0), (0, 0, 0), angle=math.radians(16), blend=0.7, radius=0.1, coll=coll)
    beam.parent = root
    beam.location = (0, 2.55, 0.0)
    beam.rotation_euler = (math.radians(70), 0, 0)    # forward and down
    W['beam'] = beam
    W['legs'] = {}
    for leg in HIPS:
        up = _segment(f'{name}_{leg}_up', L_UP, 0.22, 0.16, coll, M['machine'])
        lo = _segment(f'{name}_{leg}_lo', L_LOW, 0.17, 0.06, coll, M['machine'])
        knee = U.sphere(f'{name}_{leg}_knee', 0.32, coll=coll, mat=M['steel_dark'], segs=16, rings=8)
        W['legs'][leg] = (up, lo, knee)
    return W


def knee_ik(H, P):
    """Knee position for a leg from hip H to foot P, bending upwards (the knee rises above the body)."""
    d = P - H
    D = max(1e-3, min(L_UP + L_LOW - 1e-3, d.length))
    u = d.normalized()
    upv = Vector((0, 0, 1))
    v = (upv - u * upv.dot(u))
    if v.length < 1e-6:
        v = Vector((1, 0, 0))
    v.normalize()
    a = (L_UP * L_UP - L_LOW * L_LOW + D * D) / (2 * D)
    h = math.sqrt(max(0.0, L_UP * L_UP - a * a))
    return H + u * a + v * h


class Stalk:
    """A walker's path: starts at (x, y0) at t0 and stalks towards +y at `speed`, stepping every `period` seconds."""

    def __init__(self, W, x, y0, t0, speed=3.0, period=1.3, rear=None, halt=None, stomps=None, surge=None):
        self.W, self.x, self.y0, self.t0, self.speed, self.period = W, x, y0, t0, speed, period
        self.rear = rear      # (t_start, t_end): rears up on its back legs
        self.halt = halt      # after this time it stops advancing and treads in place
        self.stomps = stomps or {}   # leg: (t_lift, t_slam, world point, t_release)
        self.surge = surge    # (time, new speed): it quickens from then on

    def ypos(self, t):
        if self.halt is not None:
            t = min(t, self.halt)
        if self.surge and t > self.surge[0]:
            return self.y0 + self.speed * (self.surge[0] - self.t0) + self.surge[1] * (t - self.surge[0])
        return self.y0 + self.speed * (t - self.t0)

    def body(self, t):
        y = self.ypos(t)
        gz = WK.ground(self.x, y)
        bob = 0.18 * math.sin(4 * math.pi * (t - self.t0) / self.period)
        sway = 0.12 * math.sin(2 * math.pi * (t - self.t0) / self.period)
        pitch = 0.0
        if self.rear:
            r = U.smooth(U.inv(self.rear[0], self.rear[1], t))
            pitch = math.radians(24) * r
        return Vector((self.x + sway, y, gz + BODY_Z + bob)), (pitch, 0.04 * math.sin(2 * math.pi * (t - self.t0) / self.period), 0)

    def foot(self, leg, t):
        """Planted between steps, swinging in an arc to the next spot. The spot is ahead of where the body will be."""
        ox, oy = FEET[leg]
        P = self.period
        swing = 0.42
        c = (t - self.t0) / P + PHASE[leg]
        k = math.floor(c)
        u = c - k
        def target(kk):
            tm = self.t0 + (kk - PHASE[leg] + 0.5) * P + P * 0.5
            y = self.ypos(tm) + oy
            x = self.x + ox
            return Vector((x, y, WK.ground(x, y)))
        a, b = target(k - 1), target(k)
        if u < swing:
            e = U.smoother(u / swing)
            p = a.lerp(b, e)
            p.z += math.sin(math.pi * u / swing) * 1.4
            return p, False
        return b, True

    def key(self, t, f):
        W = self.W
        pos, rot = self.body(t)
        root = W['root']
        root.location = pos
        root.rotation_euler = rot
        root.keyframe_insert('location', frame=f)
        root.keyframe_insert('rotation_euler', frame=f)
        mw = Matrix.LocRotScale(pos, root.rotation_euler.to_quaternion(), (1, 1, 1))
        for leg, (up, lo, knee) in W['legs'].items():
            H = mw @ Vector((HIPS[leg][0], HIPS[leg][1], -0.1))
            P, _ = self.foot(leg, t)
            stomps = self.stomps.get(leg, [])
            if isinstance(stomps, tuple):
                stomps = [stomps]
            for tl, ts, pt, tr in stomps:   # lift the foot high, slam it down at a point, hold it there, then let it go back
                high = Vector((pt.x, pt.y, pt.z + 4.5))
                if tl <= t < ts - 0.35:
                    P = P.lerp(high, U.smooth(U.inv(tl, ts - 0.35, t)))
                elif ts - 0.35 <= t < ts:
                    P = high.lerp(pt, U.ease_in(U.inv(ts - 0.35, ts, t), 3))
                elif ts <= t < tr:
                    P = pt.copy()
                elif tr <= t < tr + 0.8:
                    u = U.smooth(U.inv(tr, tr + 0.8, t))
                    q = pt.lerp(P, u)
                    q.z += math.sin(math.pi * u) * 1.2
                    P = q
            if self.rear and leg in ('FL', 'FR'):
                r = U.smooth(U.inv(self.rear[0], self.rear[1], t))
                P = P.lerp(H + Vector((HIPS[leg][0] * 1.5, 5.5, -3.0)), r)
            K = knee_ik(H, P)
            up.location = H
            up.rotation_quaternion = (K - H).to_track_quat('Z', 'Y')
            lo.location = K
            lo.rotation_quaternion = (P - K).to_track_quat('Z', 'Y')
            knee.location = K
            for ob in (up, lo):
                ob.keyframe_insert('location', frame=f)
                ob.keyframe_insert('rotation_quaternion', frame=f)
            knee.keyframe_insert('location', frame=f)

    def plants(self, t0, t1):
        """Times when each foot lands (for footstep sounds)."""
        out = []
        P = self.period
        for leg in FEET:
            k = math.ceil((t0 - self.t0) / P + PHASE[leg])
            while True:
                tl = self.t0 + (k - PHASE[leg]) * P + 0.42 * P
                if tl > t1:
                    break
                if tl >= t0:
                    out.append((tl, leg))
                k += 1
        return sorted(out)
