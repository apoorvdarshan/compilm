# The oath: the line has formed on the crater rim, blades lit, and the machines are coming out of the smoke. Before
# they do, the seven raise their blades to the burning sky together, hold them there, and bring them back down to
# the ready. Inserted before the machines; the machines hold still through it (stand.MACHINE_WARP) and then carry on
# exactly as before, so every frame after it is reused.
import math
import bpy
from mathutils import Euler
from . import util as U
from . import stand as SD

FPS = 24
DUR = 4.0
AT = None
SHOTS = []
UP, HOLD, DOWN = (0.25, 1.15), 2.55, (2.55, 3.55)     # seconds from the start: the rise, the hold, the return


def F(t):
    return int(round(t * FPS)) + 1


def configure():
    """Before any other insert: the oath goes where the machines came out of the smoke."""
    global AT
    AT = SD.T3['machines']
    SHOTS[:] = [('O1_raise', AT, AT + 2.2), ('O2_ready', AT + 2.2, AT + DUR)]
    SD.MACHINE_WARP.append((AT, DUR))


class Oath:
    def __init__(self, ch, stn):
        self.ch, self.stn = ch, stn

    def bake(self):
        sc = bpy.context.scene
        rigs = [(R, f'sq{i}_blade', 0.06 + 0.05 * i) for i, (R, g1, g2) in enumerate(self.stn.squad)]
        rigs.append((self.stn.hero, self.stn.hero_blade.name, 0.0))           # he leads
        sc.frame_set(F(AT))
        base = {}
        for R, bname, lag in rigs:
            J = R.J
            base[R.prefix] = {nm: Euler(J[nm].rotation_euler) for nm in ('shoulder_R', 'elbow_R', 'head')}
            base[R.prefix]['glow'] = bpy.data.objects[bname].get('glow', 1.0)
        for f in range(F(AT), F(AT + DUR) + 1):
            t = (f - 1) / FPS - AT
            for R, bname, lag in rigs:
                J, b0 = R.J, base[R.prefix]
                up = U.smoother(U.inv(UP[0] + lag, UP[1] + lag, t)) * (1 - U.smoother(U.inv(DOWN[0] + lag, DOWN[1] + lag, t)))
                tremble = 0.015 * U.noise1(t * 9 + lag * 50, 70) * up
                s0, e0, h0 = b0['shoulder_R'], b0['elbow_R'], b0['head']
                J['shoulder_R'].rotation_euler = (U.lerp(s0.x, -2.95, up) + tremble, U.lerp(s0.y, math.radians(4), up), s0.z)
                J['elbow_R'].rotation_euler = (U.lerp(e0.x, -0.12, up), e0.y, e0.z)
                J['head'].rotation_euler = (h0.x - 0.22 * up, h0.y, h0.z)
                for nm in ('shoulder_R', 'elbow_R', 'head'):
                    J[nm].keyframe_insert('rotation_euler', frame=f)
                bl = bpy.data.objects[bname]
                bl['glow'] = b0['glow'] * (1.0 + 0.7 * up)                      # the blades flare as they go up
                bl.keyframe_insert('["glow"]', frame=f)
        sc.frame_set(1)
        c = self.ch.cue
        c(AT + UP[0] + 0.05, 'blade_raise')
        c(AT + UP[0] + 0.3, 'blade_raise')
        c(AT + UP[1] - 0.1, 'power_up_soft')
        c(AT + DOWN[0] + 0.2, 'blade_swing')
