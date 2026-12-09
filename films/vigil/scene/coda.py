# The coda, the vigil: night falls again on the crater rim. The hero turns from the standard he planted and steps to
# the edge to face the plain; the six who came out of the dawn reach the standard behind him. Across the plain the red
# lights come back, thousands of them, one by one; his visor flares and the blade slides out of his forearm.
# Inserted where the title was; the title moves to the very end.
import math
import bpy
from mathutils import Vector
from . import util as U
from . import planet as PL
from . import walk as WK
from . import epilogue as EP
from .materials import keyed_values

FPS = 24
DUR = 13.5
AT = None
SHOTS = []
C = {}


def F(t):
    return int(round(t * FPS)) + 1


def configure():
    """After any earlier inserts: the coda takes the title's place."""
    global AT
    AT = EP.T5['title']
    SHOTS[:] = [('S31_dusk', AT, AT + 3.5), ('S32_lights', AT + 3.5, AT + 6.5), ('S33_watch', AT + 6.5, AT + 10.0),
                ('S34_last', AT + 10.0, AT + DUR)]
    C.update(night0=AT + 0.2, night1=AT + 3.3, turn=AT + 0.6, lights=AT + 3.6, lights_full=AT + 6.6, look=AT + 6.8, flare=AT + 7.3,
             blade=AT + 7.7)


class Coda:
    def __init__(self, ch, M, coll, ep):
        self.ch, self.M, self.coll, self.ep = ch, M, coll, ep
        self.K, self.kb = ep.K, ep.kb

    def bake(self, n):
        self._night()
        self._hero(n)
        self._sounds()

    def _night(self):
        """The dawn runs backwards into the burning night; the embers rise again; the enemy's lights come on one by one."""
        a, b = C['night0'], C['night1']
        for nd in keyed_values('dawn'):
            for k in range(9):
                nd.outputs[0].default_value = 1.0 - U.smoother(k / 8)
                nd.outputs[0].keyframe_insert('default_value', frame=F(a + (b - a) * k / 8))
        sun = bpy.data.objects['dead_sun']
        sd = sun.data
        day = (2.6, (1.0, 0.80, 0.58), Vector((-0.97, -0.05, -0.16)).to_track_quat('-Z', 'Y').to_euler())
        night = (0.8, (1.0, 0.42, 0.18), (-PL.SUN_DIR).to_track_quat('-Z', 'Y').to_euler())
        for tt, (e, c, r) in ((a, day), (b, night)):
            sd.energy, sd.color, sun.rotation_euler = e, c, r
            sd.keyframe_insert('energy', frame=F(tt))
            sd.keyframe_insert('color', frame=F(tt))
            sun.keyframe_insert('rotation_euler', frame=F(tt))
        for nm, tt in (('embers', a + 1.0), ('enemy', C['lights'] - 0.1)):
            ob = bpy.data.objects[nm]
            ob.hide_render = False
            ob.keyframe_insert('hide_render', frame=F(tt))
        red = bpy.data.objects.get('pod_red')             # the pod he came down in goes dark at last (its light is keyed every frame)
        if red is not None:
            red.data.energy = 0.0
            for f in range(F(AT), F(AT + DUR) + 2):
                red.data.keyframe_insert('energy', frame=f)
        td = F(EP.SD.T3['dawn'])
        for nd in keyed_values('enemy_fade'):
            for (f, v) in ((1, 1.0), (td, 1.0), (F(C['lights']) - 1, 0.0), (F(C['lights_full']), 1.0)):
                nd.outputs[0].default_value = v
                nd.outputs[0].keyframe_insert('default_value', frame=f)

    def _hero(self, n):
        """He turns from the standard and steps to the rim to face the plain; then lifts his head, and the blade goes out."""
        K, J = self.K, self.K.J
        stop = self.ep.stop
        to = stop + Vector((0.45, -2.3, 0.0))
        g = WK.PathGait((stop.x, stop.y), (to.x, to.y), C['turn'], 0.75, 0.62, 'L', yaw_from=self.ep.gait.yaw)
        self.gait, self.stop2 = g, Vector((to.x, to.y, 0.0))

        def extra(J, t, f):
            back = 1.0 - U.smooth(U.inv(AT + 0.3, AT + 1.8, t))            # from the look he ended the epilogue with
            look = U.smooth(U.inv(C['look'], C['look'] + 0.9, t))
            J['head'].rotation_euler = (math.radians(-2) - 0.08 * back - 0.14 * look, 0, -0.5 * back)
            arm = U.smooth(U.inv(C['blade'] - 0.35, C['blade'] + 0.45, t))     # the blade arm comes up and forward, ready
            J['shoulder_R'].rotation_euler = (-0.62 * arm, math.radians(9) + 0.22 * arm, 0)
            J['elbow_R'].rotation_euler = (math.radians(-14) - 0.85 * arm, 0, 0)
            for nm in ('head', 'shoulder_R', 'elbow_R'):
                J[nm].keyframe_insert('rotation_euler', frame=f)

        for f in range(F(AT), n + 1):
            WK.key_walk_path(K, g, (f - 1) / FPS, f, extra=extra)
        # the visor flares as he looks up at them
        for o in K.glows:
            for (tt, v) in ((C['flare'] - 0.1, 1.0), (C['flare'] + 0.08, 1.9), (C['flare'] + 0.7, 1.3)):
                o['glow'] = v
                o.keyframe_insert('["glow"]', frame=F(tt))
        kb = self.kb
        for (tt, s, gl) in ((C['blade'], 0.02, 0.0), (C['blade'] + 0.28, 1.0, 0.15), (C['blade'] + 0.6, 1.0, 0.8)):
            kb.scale = (1, 1, s)
            kb['glow'] = gl
            kb.keyframe_insert('scale', frame=F(tt))
            kb.keyframe_insert('["glow"]', frame=F(tt))

    def _sounds(self):
        c = self.ch.cue
        c(AT, 'dusk_wind', dur=DUR)
        for s, t0, t1, a, b in self.gait.steps:
            c(t1 - 0.02, 'footstep')
        c(C['lights'] - 0.4, 'war_horn')
        c(C['lights'], 'horde_distant', dur=AT + DUR - C['lights'])
        c(C['flare'], 'power_up_soft')
        c(C['blade'], 'blade_deploy')
        c(C['blade'] + 0.3, 'blade_hum', dur=AT + 10.0 - C['blade'] - 0.3)
        c(AT + 10.0, 'horde_distant', dur=DUR - 10.0)
