# The cry: the machines are on them. Before the charge, close and low in front of him: he throws his blade arm out at
# them and lifts his head, his visor and his blade flare, and the line roars through its helms. Then they run.
# Inserted where the charge begins; the machines hold through it (stand.MACHINE_WARP).
import math
import bpy
from mathutils import Euler
from . import util as U
from . import stand as SD

FPS = 24
DUR = 2.5
AT = None
SHOTS = []


def F(t):
    return int(round(t * FPS)) + 1


def configure():
    """After the oath and the ranks: the cry goes where the charge began (the charge and the battle move on)."""
    global AT
    AT = SD.T3['charge']
    SHOTS[:] = [('S23a_cry', AT, AT + DUR)]
    SD.MACHINE_WARP.append((AT, DUR))


class Cry:
    def __init__(self, ch, stn):
        self.ch, self.stn = ch, stn

    def bake(self):
        sc = bpy.context.scene
        R, blade = self.stn.hero, self.stn.hero_blade
        J = R.J
        sc.frame_set(F(AT))
        s0, e0, h0 = Euler(J['shoulder_R'].rotation_euler), Euler(J['elbow_R'].rotation_euler), Euler(J['head'].rotation_euler)
        g0 = blade.get('glow', 1.0)
        visors = [o for o in R.glows if 'visor' in o.name]
        v0 = visors[0].get('glow', 1.15) if visors else 1.15
        for f in range(F(AT), F(AT + DUR)):           # (the frame at AT + DUR is the charge's own)
            t = (f - 1) / FPS - AT
            up = U.smoother(U.inv(0.25, 0.85, t))
            roar = U.smooth(U.inv(0.55, 0.9, t)) * (1 - U.smooth(U.inv(1.7, 2.3, t)))
            J['shoulder_R'].rotation_euler = (U.lerp(s0.x, -1.5, up), s0.y, s0.z)
            J['elbow_R'].rotation_euler = (U.lerp(e0.x, -0.08, up), e0.y, e0.z)
            J['head'].rotation_euler = (h0.x - 0.16 * roar + 0.012 * math.sin(t * 31.0) * roar, h0.y, h0.z)
            for nm in ('shoulder_R', 'elbow_R', 'head'):
                J[nm].keyframe_insert('rotation_euler', frame=f)
            blade['glow'] = g0 * (1.0 + 0.8 * roar)
            blade.keyframe_insert('["glow"]', frame=f)
            for v in visors:
                v['glow'] = v0 * (1.0 + 1.2 * roar)
                v.keyframe_insert('["glow"]', frame=f)
        sc.frame_set(1)
        c = self.ch.cue
        c(AT + 0.25, 'blade_raise')
        c(AT + 0.5, 'battle_cry')
        c(AT + 0.7, 'power_up_soft')
