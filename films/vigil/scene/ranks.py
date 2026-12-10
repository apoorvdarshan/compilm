# The ranks: the line has formed on the crater rim and the machines are coming. Before the oath, the camera goes down
# the line in front of them at the height of their helms, brother by brother, and comes to rest on him. Inserted
# before the oath; the machines hold still through it (stand.MACHINE_WARP), so every frame after it is reused.
import math
import bpy
from mathutils import Euler
from . import util as U
from . import stand as SD
from . import planet as PL
from .walk import ground as WK_ground

FPS = 24
DUR = 3.0
AT = None
SHOTS = []


def F(t):
    return int(round(t * FPS)) + 1


def configure():
    """Before the oath: the ranks go where the machines came out of the smoke (the oath then follows them)."""
    global AT
    AT = SD.T3['machines']
    SHOTS[:] = [('R1_ranks', AT, AT + DUR)]
    SD.MACHINE_WARP.append((AT, DUR))


class Ranks:
    def __init__(self, ch, stn):
        self.ch, self.stn = ch, stn

    def bake(self):
        sc = bpy.context.scene
        rigs = [R for (R, g1, g2) in self.stn.squad] + [self.stn.hero]
        sc.frame_set(F(AT))
        base = {R.prefix: Euler(R.J['head'].rotation_euler) for R in rigs}
        for f in range(F(AT), F(AT + DUR) + 1):
            t = (f - 1) / FPS - AT
            env = math.sin(math.pi * min(1.0, max(0.0, t / DUR))) ** 2     # and back where it was for the oath
            for k, R in enumerate(rigs):
                h0, J = base[R.prefix], R.J
                J['head'].rotation_euler = (h0.x + 0.03 * env * U.noise1(t * 0.9 + k * 3.1, 80 + k), h0.y,
                                            h0.z + 0.05 * env * U.noise1(t * 0.6 + k * 1.7, 90 + k))
                J['head'].keyframe_insert('rotation_euler', frame=f)
        sc.frame_set(1)
        self._light()
        c = self.ch.cue
        c(AT + 0.05, 'host_breath')
        c(AT + 2.3, 'power_up_soft')

    def _light(self):
        """The burning field in front of them: a long, low, warm glow on their helms, only while the camera passes."""
        x0, y0 = PL.P0.x + 3.0, SD.LINE_Y - 2.6
        ld = bpy.data.lights.new('ranks_glow', 'AREA')
        ld.shape = 'RECTANGLE'
        ld.size, ld.size_y = 10.0, 0.8
        ld.color = (1.0, 0.5, 0.22)
        ob = bpy.data.objects.new('ranks_glow', ld)
        bpy.context.scene.collection.objects.link(ob)
        ob.location = (x0, y0, WK_ground(x0, y0) + 0.7)
        ob.rotation_euler = (math.radians(115), 0.0, 0.0)          # facing the line (+y) and up at their helms
        ob.visible_camera = False
        for (f, e) in ((F(AT) - 1, 0.0), (F(AT), 1100.0), (F(AT + DUR) - 1, 1100.0), (F(AT + DUR), 0.0)):
            ld.energy = e
            ld.keyframe_insert('energy', frame=f)
