# Resolve: the standard has fallen and his brother's light has gone out. Under the machine reared over him, he lifts
# his head to it, his blade burns brighter in his fist, and its eyes flare back at him. Inserted between the battle and
# the blow; the machines hold still through it (stand.MACHINE_WARP), so the blow and everything after it are reused.
import bpy
from mathutils import Euler, Vector
from . import util as U
from . import stand as SD

FPS = 24
DUR = 3.0
AT = None
SHOTS = []


def F(t):
    return int(round(t * FPS)) + 1


def configure():
    """After the battle insert: the beat goes where the blow begins."""
    global AT
    AT = SD.T3['clash']
    SHOTS[:] = [('B8_resolve', AT, AT + 1.6), ('B8_machine', AT + 1.6, AT + DUR)]
    SD.MACHINE_WARP.append((AT, DUR))


class Resolve:
    def __init__(self, ch, stn):
        self.ch, self.stn = ch, stn

    def bake(self):
        sc = bpy.context.scene
        R = self.stn.hero
        blade = self.stn.hero_blade
        eyes = [o for o in bpy.data.objects if o.name.startswith('m0_eye')]
        sc.frame_set(F(AT))
        h0 = Euler(R.J['head'].rotation_euler)
        g0 = blade.get('glow', 1.0)
        e0 = {o.name: o.get('glow', 1.0) for o in eyes}
        for f in range(F(AT), F(AT + DUR)):          # (the frame at AT + DUR is the blow's own first frame)
            t = (f - 1) / FPS - AT
            look = U.smoother(U.inv(0.5, 1.6, t)) * (1 - 0.35 * U.smooth(U.inv(2.6, 3.0, t)))
            R.J['head'].rotation_euler = (h0.x - 0.42 * look, h0.y, h0.z + 0.06 * look)
            R.J['head'].keyframe_insert('rotation_euler', frame=f)
            fl = U.smooth(U.inv(0.9, 2.3, t))
            blade['glow'] = g0 * (1.0 + 0.75 * fl) * (0.93 + 0.07 * U.noise1(t * 9, 11))
            blade.keyframe_insert('["glow"]', frame=f)
            for o in eyes:
                o['glow'] = e0[o.name] * (1.0 + 2.6 * U.smooth(U.inv(1.7, 2.0, t)) - 0.8 * U.smooth(U.inv(2.2, 3.0, t)))
                o.keyframe_insert('["glow"]', frame=f)
        # the flare throws a red light over its head and horns
        sc.frame_set(F(AT))
        p = sum((o.matrix_world.translation for o in eyes), Vector()) / max(1, len(eyes)) + Vector((0, 0.45, -0.1))
        ld = bpy.data.lights.new('resolve_eyes', 'POINT')
        ld.color, ld.shadow_soft_size = (1.0, 0.07, 0.03), 0.25
        lt = bpy.data.objects.new('resolve_eyes', ld)
        sc.collection.objects.link(lt)
        lt.location = p
        for (tt, e) in ((AT + 1.65, 0.0), (AT + 1.95, 90.0), (AT + 2.5, 55.0), (AT + DUR - 1 / FPS, 45.0), (AT + DUR, 0.0)):
            ld.energy = e
            ld.keyframe_insert('energy', frame=F(tt))
        sc.frame_set(1)
        c = self.ch.cue
        c(AT, 'music_duck', dur=1.8, depth=0.8)        # the score falls away: his breath, then its roar
        c(AT + 0.05, 'helm_breath')
        c(AT + 1.0, 'power_up_soft')
        c(AT + 1.8, 'machine_roar')
