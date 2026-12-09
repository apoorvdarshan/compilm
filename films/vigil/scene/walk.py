# Walking for any armoured figure: footfalls planned from a start and an end, feet planted on the terrain,
# the pelvis carried between them, and two-bone IK for the legs so planted feet never slide.
import math
from mathutils import Vector
from . import util as U
from . import planet as PL

L1, L2 = 0.4801, 0.5004
HIP_X = 0.155
SKEL_PELVIS = 1.12


def ground(x, y):
    """Terrain height at a world (x, y) on the dead world."""
    return PL.P0.z + PL.height(x - PL.P0.x, y - PL.P0.y)


def plan(x, y0, y1, t0, step_time=0.8, step_len=0.7, lead='R'):
    """Footfalls to walk straight from y0 to y1 (towards -y or +y) starting at t0, ending with the feet together."""
    d = -1.0 if y1 < y0 else 1.0
    dist = abs(y1 - y0)
    n = max(2, int(math.ceil(dist / step_len)))
    step = dist / n
    pos = {'L': y0, 'R': y0}
    side = lead
    steps = []
    t = t0
    for i in range(n):
        frm = pos[side]
        to = y0 + d * step * (i + 1)
        steps.append((side, t, t + step_time, frm, to))
        pos[side] = to
        side = 'L' if side == 'R' else 'R'
        t += step_time
    steps.append((side, t, t + step_time * 0.8, pos[side], y1))   # bring the other foot alongside
    return steps


class Gait:
    def __init__(self, x, y_start, steps, pelvis_h=0.97, pause=None):
        self.x, self.y0, self.steps = x, y_start, steps
        self.pelvis_h = pelvis_h
        self.t_first = min(s[1] for s in steps) if steps else 0.0
        self.t_last = max(s[2] for s in steps) if steps else 0.0
        self.step_time = (steps[0][2] - steps[0][1]) if steps else 0.8

    def foot(self, side, t):
        x = self.x + (HIP_X if side == 'L' else -HIP_X)
        y, lift = self.y0, 0.0
        for s, t0, t1, a, b in self.steps:
            if s != side or t < t0:
                continue
            if t >= t1:
                y = b
                continue
            u = (t - t0) / (t1 - t0)
            y = U.lerp(a, b, U.smoother(u))
            lift = math.sin(math.pi * u) * min(0.18, 0.12 + abs(b - a) * 0.05)
        return Vector((x, y, ground(x, y) + 0.11 + lift)), lift

    def walking(self, t):
        return U.smooth(U.inv(self.t_first - 0.1, self.t_first + 0.2, t)) * (1 - U.smooth(U.inv(self.t_last - 0.2, self.t_last + 0.3, t)))

    def pelvis(self, t):
        fl, _ = self.foot('L', t)
        fr, _ = self.foot('R', t)
        w = self.walking(t)
        ph = (t - self.t_first) / self.step_time
        y = (fl.y + fr.y) / 2 - 0.08 * w * (1 if self.steps and self.steps[0][4] < self.steps[0][3] else -1)
        gz = (fl.z + fr.z) / 2 - 0.11
        bob = -0.035 * w * (0.5 + 0.5 * math.cos(2 * math.pi * ph))
        sway = 0.035 * w * math.sin(math.pi * ph)
        return Vector((self.x + sway, y, gz + 0.11 + self.pelvis_h + bob))


def leg_ik(hip, ankle):
    d = ankle - hip
    L = max(abs(L1 - L2) + 1e-3, min(L1 + L2 - 1e-3, math.hypot(d.y, d.z)))
    phi = math.atan2(d.y, -d.z)
    beta = math.acos(max(-1.0, min(1.0, (L1 * L1 + L * L - L2 * L2) / (2 * L1 * L))))
    kint = math.acos(max(-1.0, min(1.0, (L1 * L1 + L2 * L2 - L * L) / (2 * L1 * L2))))
    return phi - beta, math.pi - kint


def key_walk(rig, gait, t, f, arms=True, lean=-4.0, extra=None):
    """Set and key a rig's root and legs (and arm swing) for time t at frame f."""
    J = rig.J
    pel = gait.pelvis(t)
    J['root'].location = pel - Vector((0, 0, SKEL_PELVIS))
    J['root'].keyframe_insert('location', frame=f)
    w = gait.walking(t)
    ph = (t - gait.t_first) / gait.step_time
    J['spine'].rotation_euler = (math.radians(lean) * w, 0, 0.04 * w * math.sin(math.pi * ph))
    J['spine'].keyframe_insert('rotation_euler', frame=f)
    for side, s in (('L', 1), ('R', -1)):
        ank, lift = gait.foot(side, t)
        hip = pel + Vector((s * HIP_X, 0, -0.03))
        a_hip, a_knee = leg_ik(hip, ank)
        J[f'hip_{side}'].rotation_euler = (a_hip, 0, 0)
        J[f'knee_{side}'].rotation_euler = (a_knee, 0, 0)
        J[f'ankle_{side}'].rotation_euler = (-(a_hip + a_knee) + 0.4 * lift, 0, 0)
        for nm in (f'hip_{side}', f'knee_{side}', f'ankle_{side}'):
            J[nm].keyframe_insert('rotation_euler', frame=f)
        if arms:
            other = gait.foot('R' if side == 'L' else 'L', t)[0]
            J[f'shoulder_{side}'].rotation_euler = (0.35 * (other.y - ank.y) * w, -s * math.radians(9), 0)
            J[f'elbow_{side}'].rotation_euler = (math.radians(-14), 0, 0)
            J[f'shoulder_{side}'].keyframe_insert('rotation_euler', frame=f)
            J[f'elbow_{side}'].keyframe_insert('rotation_euler', frame=f)
    if extra:
        extra(J, t, f)
    return pel
