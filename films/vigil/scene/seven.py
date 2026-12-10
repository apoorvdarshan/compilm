# The seven: night on the crater rim. The six who came out of the dawn have reached the standard; they step up to the
# edge beside him and turn to face the plain, and their blades come out one by one down the line to him, and his
# flares. Seven again, as before the battle. Inserted after the last wide, before the title (the title moves on).
import bpy
from mathutils import Vector
from . import util as U
from . import walk as WK
from . import stand as SD
from . import epilogue as EP

FPS = 24
DUR = 4.5
AT = None
SHOTS = []
JOINTS = ('root', 'pelvis', 'spine', 'chest', 'neck', 'head', 'shoulder_L', 'shoulder_R', 'elbow_L', 'elbow_R', 'wrist_L', 'wrist_R',
          'hip_L', 'hip_R', 'knee_L', 'knee_R', 'ankle_L', 'ankle_R')


def F(t):
    return int(round(t * FPS)) + 1


def configure():
    """After the coda: the line goes where the title begins."""
    global AT
    AT = EP.T5['title']
    SHOTS[:] = [('S35_seven', AT, AT + DUR)]


class Seven:
    def __init__(self, ch, M, coll):
        self.ch, self.M, self.coll = ch, M, coll

    def bake(self):
        sc = bpy.context.scene
        frames = range(F(AT), F(AT + DUR) + 1)
        c = self.ch.cue
        sc.frame_set(F(AT))
        rigs = []
        for k in range(6):
            root = bpy.data.objects[f'rein{k}_root']
            rigs.append((k, root.matrix_world.translation.copy(), root.rotation_euler.z))
        sc.frame_set(1)
        for k, p, yaw in rigs:
            J = {nm: bpy.data.objects[f'rein{k}_{nm}'] for nm in JOINTS}
            # a short walk to the edge: they turn from the standard to face the plain, as he does
            g = WK.PathGait((p.x, p.y), (p.x - 0.15, p.y - 0.9), AT + 0.1 + 0.13 * (5 - k), 0.5, 0.6, 'L' if k % 2 else 'R', yaw_from=yaw)
            shim = _Shim(f'rein{k}', J)
            for f in frames:
                WK.key_walk_path(shim, g, (f - 1) / FPS, f)
            for s, t0, t1, a, b in g.steps:
                c(t1 - 0.02, 'footstep_far')
            # the blade comes out of the forearm, from the far end of the line to the near
            b = SD.make_blade(shim, self.M, self.coll)
            td = AT + 1.7 + 0.3 * (5 - k)
            SD.key_blade(b, td, frames)
            c(td, 'blade_deploy' if k == 0 else 'blade_far')
        # his blade flares as the line is whole
        kb = bpy.data.objects['kneel_blade']
        sc.frame_set(F(AT))
        g0 = kb.get('glow', 0.8)
        sc.frame_set(1)
        for (tt, v) in ((AT + 3.25, g0), (AT + 3.45, g0 * 1.9), (AT + 4.2, g0 * 1.35)):
            kb['glow'] = v
            kb.keyframe_insert('["glow"]', frame=F(tt))
        c(AT, 'dusk_wind', dur=DUR)
        c(AT, 'blade_hum', dur=DUR)
        c(AT + 3.3, 'power_up_soft')


class _Shim:
    """Just enough of a rig for walk.key_walk_path and stand.make_blade: its prefix and its joints."""
    def __init__(self, prefix, J):
        self.prefix, self.J = prefix, J
