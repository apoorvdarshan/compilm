# The machine falls: after the hero's cut and the white-out, the light collapses back into the blow and the lead machine,
# still reared up over him, topples backwards and crashes into the ash, its eyes going out; he stands before it with
# the blade down. Inserted between the white-out and the dawn (the wreck at dawn lies where it falls).
import math
import bpy
from mathutils import Vector, Euler, Matrix
from . import util as U
from . import stand as SD
from . import machine as MC
from . import walk as WK

FPS = 24
DUR = 3.5
AT = None
SHOTS = []
T = {}


def F(t):
    return int(round(t * FPS)) + 1


def configure():
    """After the battle insert: the fall goes where the white-out cut to dawn."""
    global AT
    AT = SD.T3['dawn']
    SHOTS[:] = [('X1_falls', AT, AT + DUR)]
    T.update(collapse=AT + 0.15, tip=AT + 0.9, crash=AT + 2.0, eyes_out=AT + 2.3)


class Fall:
    def __init__(self, ch, M, coll, stn):
        self.ch, self.M, self.coll, self.stn = ch, M, coll, stn

    def bake(self):
        self._light()
        self._machine()
        c = self.ch.cue
        c(T['tip'] - 0.3, 'metal_creak')
        c(T['tip'], 'machine_roar')
        c(T['crash'] - 0.05, 'machine_collapse')
        c(T['crash'] + 0.2, 'debris_rain')

    def _light(self):
        """The white-out has died to black (the end of the clash); out of the dark, an ember glow comes up on him and on it."""
        core = bpy.data.objects['clash_core']
        core.hide_render = True
        core.keyframe_insert('hide_render', frame=F(AT))
        p = core.matrix_world.translation.copy() + Vector((0.0, 0.0, -1.5))
        glow = U.point_light('fall_glow', 0.0, (1.0, 0.48, 0.18), p, radius=2.0, coll=self.coll)
        for (tt, e) in ((AT - 0.05, 0.0), (AT + 0.2, 3.2e4), (T['crash'], 2.2e4), (AT + DUR, 0.8e4)):
            glow.data.energy = e
            glow.data.keyframe_insert('energy', frame=F(tt))

    def _machine(self):
        st = self.stn.stalks[0]
        W = st.W
        root = W['root']
        sc = bpy.context.scene
        sc.frame_set(F(AT))
        body0 = root.matrix_world.translation.copy()
        rot0 = Euler(root.rotation_euler)
        mw0 = root.matrix_world.copy()
        feet0 = {leg: W['legs'][leg][1].matrix_world @ Vector((0, 0, MC.L_LOW)) for leg in W['legs']}     # where each foot is now
        local_feet = {leg: mw0.inverted() @ feet0[leg] for leg in ('FL', 'FR')}                            # the reared front legs
        gz = WK.ground(body0.x, body0.y - 2.5)
        self.crash_at = Vector((body0.x - 0.8, body0.y - 2.6, gz))
        for f in range(F(AT), F(AT + DUR) + 2):
            t = (f - 1) / FPS
            u = U.ease_in(U.inv(T['collapse'], T['crash'], t), 2.4)            # it goes slowly, then all at once
            bounce = 0.4 * math.sin(math.pi * U.inv(T['crash'], T['crash'] + 0.45, t)) if t > T['crash'] else 0.0
            pos = Vector((body0.x - 0.8 * u, body0.y - 2.6 * u, U.lerp(body0.z, gz + 2.1, u) + bounce))
            rot = Euler((rot0.x + math.radians(34) * u, rot0.y + math.radians(-22) * u, rot0.z + 0.18 * u))
            root.location = pos
            root.rotation_euler = rot
            root.keyframe_insert('location', frame=f)
            root.keyframe_insert('rotation_euler', frame=f)
            mw = Matrix.LocRotScale(pos, rot.to_quaternion(), (1, 1, 1))
            for leg, (up, lo, knee) in W['legs'].items():
                H = mw @ Vector((MC.HIPS[leg][0], MC.HIPS[leg][1], -0.1))
                if leg in ('FL', 'FR'):                                        # the raised front legs go over with it, flailing
                    flail = Vector((0.6 * math.sin(7.0 * t + (1 if leg == 'FL' else 2)), 0.0, 1.2 * u))
                    Pf = mw @ (local_feet[leg] + flail)
                    Pf.z = max(Pf.z, WK.ground(Pf.x, Pf.y) + 0.3)
                else:                                                          # the back legs stay planted and buckle
                    Pf = feet0[leg]
                K = MC.knee_ik(H, Pf)
                up.location = H
                up.rotation_quaternion = (K - H).to_track_quat('Z', 'Y')
                lo.location = K
                lo.rotation_quaternion = (Pf - K).to_track_quat('Z', 'Y')
                knee.location = K
                for ob in (up, lo):
                    ob.keyframe_insert('location', frame=f)
                    ob.keyframe_insert('rotation_quaternion', frame=f)
                knee.keyframe_insert('location', frame=f)
        sc.frame_set(1)
        for e in W['eyes']:
            for (tt, v) in ((AT, 1.0), (T['crash'], 0.8), (T['crash'] + 0.1, 0.2), (T['crash'] + 0.25, 0.7), (T['eyes_out'], 0.0)):
                e['glow'] = v
                e.keyframe_insert('["glow"]', frame=F(tt))
        beam = W.get('beam')
        if beam is not None:
            for (tt, v) in ((T['crash'], beam.data.energy), (T['eyes_out'], 0.0)):
                beam.data.energy = v
                beam.data.keyframe_insert('energy', frame=F(tt))
        # the crash throws up the ash
        ob = U.sphere('fall_dust', 1.0, loc=self.crash_at, coll=self.coll, segs=24, rings=12)
        ob.data.materials.append(self.M['dust'])
        ob.visible_shadow = False
        for f in range(F(T['crash']), F(AT + DUR) + 2):
            t = (f - 1) / FPS - T['crash']
            r = 0.5 + 8.0 * U.ease_out(min(1.0, t / 1.4), 3)
            ob.scale = (r, r, r * 0.45)
            ob.location = self.crash_at + Vector((0, 0, 0.3 * r))
            ob['dens'] = 2.2 * math.exp(-t * 0.8)
            ob.keyframe_insert('scale', frame=f)
            ob.keyframe_insert('location', frame=f)
            ob.keyframe_insert('["dens"]', frame=f)
        SD.show_objects([ob], T['crash'], AT + DUR)
        self.ch.bursts.append((T['crash'], self.crash_at + Vector((0, 0, 1.0)), 60, 6161))
