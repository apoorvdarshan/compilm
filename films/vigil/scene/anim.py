# Choreography: every moving thing in the film is a function of time t (seconds), baked to keyframes.
#   The forge (v1): molten metal pours; plates come in on cables and lock onto the figure one by one,
#   each lock throwing sparks; the helm comes down last; the visor flickers alive and the head lifts.
import math
import zlib
import bpy
from mathutils import Vector, Matrix, Euler
from . import util as U
from . import foundry as FD
from . import planet as PL
from .materials import keyed_values

FPS = 24
DURATION = 122.5
T = {
    'pour_end': 9.6,
    'helm_lock': 24.2,
    'visor_flicker': 26.9,
    'visor_on': 27.65,
    'lift0': 30.6, 'lift1': 32.1,
    'shower': 30.9,
    'cut': 33.5,
}
SHOTS = [  # (name, start, end)
    # Act I, the forge
    ('S01_pour', 0.0, 4.5), ('S02_hall', 4.5, 9.5), ('S03_boots', 9.5, 12.4), ('S04_torso', 12.4, 16.4),
    ('S05_shoulder', 16.4, 19.4), ('S06_hands', 19.4, 22.0), ('S07_helm', 22.0, 26.4), ('S08_visor', 26.4, 30.0),
    ('S09_lift', 30.0, 33.5),
    # Act II, the drop
    ('S10_black', 33.5, 34.5), ('S11_cabin', 34.5, 38.5), ('S12_descent', 38.5, 43.5), ('S13_meteor', 43.5, 46.2),
    ('S14_dust', 46.2, 48.6), ('S15_hatch', 48.6, 53.2), ('S16_step', 53.2, 59.0), ('S17_horizon', 59.0, 64.0),
    # Act III, the stand
    ('S18_pods', 64.0, 68.0), ('S19_squad', 68.0, 74.0), ('S20_blade', 74.0, 77.0), ('S21_line', 77.0, 80.5),
    ('S22_machines', 80.5, 85.0), ('S23_charge', 85.0, 89.5), ('S24_clash', 89.5, 92.0),
    # Act IV, the vigil
    ('S25_dawn', 92.0, 99.0), ('S26_eye', 99.0, 103.0),
    # Act V, the standard
    ('S27_rise', 103.0, 107.5), ('S28_banner', 107.5, 112.6), ('S29_wide', 112.6, 118.0),
    ('S30_title', 118.0, 122.5),
]


def F(t):
    return int(round(t * FPS)) + 1


def apply_insert(at, dur, new_shots):
    """Insert `new_shots` (already timed from `at`) and push every later shot `dur` seconds on."""
    global DURATION
    out = []
    for name, a, b in SHOTS:
        if a >= at:
            out.append((name, a + dur, b + dur))
        else:
            out.append((name, a, b))
    i = next(k for k, (n, a, b) in enumerate(out) if a >= at + dur)
    out[i:i] = new_shots
    SHOTS[:] = out
    for k, v in T.items():
        if v >= at:
            T[k] = v + dur
    DURATION += dur


# assembly: (unit, parts, lock time, approach, distance, duration, size)
#   approach: a world direction it comes from, or 'clamp' (opens wide above its place and clamps shut)
def _units():
    u = []
    for s, sd, dt in ((1, 'L', 0.0), (-1, 'R', 0.45)):
        u.append((f'boot_{sd}', [f'boot_{sd}', f'toecap_{sd}', f'anklecuff_{sd}'], 9.9 + dt, (s * 0.8, -0.6, 0.25), 1.4, 1.1, 'med'))
    for s, sd, dt in ((1, 'L', 0.0), (-1, 'R', 0.3)):
        u.append((f'greave_{sd}', [f'greave_{sd}'], 10.8 + dt, (s * 1.0, -0.15, 0.2), 1.3, 0.9, 'med'))
        u.append((f'knee_{sd}', [f'kneeguard_{sd}'], 11.45 + dt * 0.5, (0.1 * s, -1.0, 0.3), 1.0, 0.7, 'small'))
        u.append((f'thigh_{sd}', [f'thigh_{sd}'], 11.85 + dt * 0.6, (s * 1.0, -0.2, 0.3), 1.2, 0.8, 'med'))
    u.append(('belt', ['belt'], 12.5, 'clamp', 0.18, 0.8, 'med'))
    for s, sd, dt in ((1, 'L', 0.0), (-1, 'R', 0.12)):
        u.append((f'tasset_{sd}', [f'tasset_{sd}'], 12.85 + dt, (s * 1.0, 0.0, 0.4), 1.0, 0.6, 'small'))
        u.append((f'ftasset_{sd}', [f'fronttasset_{sd}'], 13.15 + dt, (0.2 * s, -1.0, 0.3), 0.9, 0.6, 'small'))
    u.append(('rearplate', ['rearplate'], 13.3, (0, 1.0, 0.3), 0.9, 0.6, 'small'))
    for i in range(3):
        u.append((f'abdomen{i}', [f'abdomen{i}'], 13.65 + 0.22 * i, 'clamp', 0.12, 0.45, 'small'))
    u.append(('cuirass', ['cuirass'], 14.85, 'clamp', 0.55, 1.5, 'big'))
    u.append(('chestplate', ['chestplate'], 15.45, (0, -1.0, 0.25), 1.1, 0.7, 'med'))
    u.append(('gorget', ['gorget'], 15.85, 'clamp', 0.15, 0.5, 'small'))
    u.append(('backunit', ['backunit', 'ventglow'] + [f'fin{i}' for i in range(7)], 16.15, (0, 1.0, 0.45), 1.6, 1.0, 'big'))
    u.append(('collar', ['collar'], 16.5, (0, 0.6, 0.8), 1.0, 0.6, 'med'))
    for s, sd, dt in ((1, 'L', 0.0), (-1, 'R', 0.12)):
        for i in (3, 2, 1, 0):
            u.append((f'slat{i}_{sd}', [f'slat{i}_{sd}'], 17.0 + (3 - i) * 0.27 + dt, (s * 0.55, 0.0, 0.85), 1.1, 0.65, 'med' if i == 0 else 'small'))
    for s, sd, dt in ((1, 'L', 0.0), (-1, 'R', 0.18)):
        u.append((f'rere_{sd}', [f'rerebrace_{sd}'], 18.4 + dt, (s * 1.0, 0.0, 0.2), 1.0, 0.6, 'small'))
        u.append((f'couter_{sd}', [f'couter_{sd}'], 18.85 + dt, (s * 0.3, 1.0, 0.1), 0.8, 0.5, 'small'))
        u.append((f'vamb_{sd}', [f'vambrace_{sd}', f'vambridge_{sd}'], 19.7 + dt * 1.5, 'clamp', 0.16, 0.6, 'med'))
    for s, sd, dt in ((1, 'L', 0.0), (-1, 'R', 0.55)):
        u.append((f'fist_{sd}', [f'gauntlet_{sd}', f'knuckles_{sd}'], 20.7 + dt, (0.15 * s, -0.2, -1.0), 0.6, 0.8, 'med'))
    helm = ['helm', 'crest', 'visorband_L', 'visorband_R', 'visor_L', 'visor_R'] + [f'cheekvent{k}_{sd}' for k in range(3) for sd in 'LR']
    u.append(('helm', helm, T['helm_lock'], (0.0, 0.0, 1.0), 1.8, 2.2, 'helm'))
    return u


UNITS = _units()


def lock_curve(u):
    """Most of the way smoothly, then a short accelerating snap into the lock."""
    if u <= 0:
        return 0.0
    if u >= 1:
        return 1.0
    if u < 0.82:
        return 0.965 * U.smoother(u / 0.82)
    return 0.965 + 0.035 * U.ease_in((u - 0.82) / 0.18, 2)
SPARKS = {'small': 10, 'med': 18, 'big': 30, 'helm': 34}
CLANK = {'small': 'clank_small', 'med': 'clank_med', 'big': 'clank_heavy', 'helm': 'clank_helm'}


class Choreo:
    def __init__(self, R, FX, M, coll):
        self.R, self.FX, self.M, self.coll = R, FX, M, coll
        self.cues = []
        self.n_frames = F(DURATION) - 1
        self.parts = {ob.name[len(R.prefix) + 1:]: ob for ob, j, g in R.plates}
        self.bursts = []

    def cue(self, t, name, **kw):
        self.cues.append(dict(t=round(t, 3), name=name, **kw))

    # ------------------------------------------------------------ the body
    def pose(self, t):
        """Joint rotations at time t. Arms hang slightly out, elbows soft; the head is bowed until it lifts."""
        P = {}
        for s, sd in ((1, 'L'), (-1, 'R')):
            P[f'shoulder_{sd}'] = (0, -s * math.radians(10), 0)
            P[f'elbow_{sd}'] = (math.radians(-12), 0, 0)
            P[f'wrist_{sd}'] = (0, 0, 0)
        lift = U.smoother(U.inv(T['lift0'], T['lift1'], t))
        bow = U.lerp(math.radians(24), math.radians(-5), lift)
        P['head'] = (bow, 0, 0)
        P['neck'] = (bow * 0.35, 0, 0)
        # a breath after the visor lights: the chest rises a little
        br = U.smooth(U.inv(T['visor_on'], T['visor_on'] + 1.2, t)) * (1 - U.smooth(U.inv(T['lift1'], T['lift1'] + 1.5, t)))
        P['chest'] = (math.radians(-1.5) * br, 0, 0)
        P['spine'] = (0, 0, 0)
        return P

    def apply_pose(self, t):
        for name, rot in self.pose(t).items():
            self.R.J[name].rotation_euler = rot

    # ------------------------------------------------------------ bake
    def bake(self):
        sc = bpy.context.scene
        sc.frame_start, sc.frame_end = 1, self.n_frames
        sc.render.fps = FPS
        R = self.R
        R.J['root'].location = (0, 0, FD.DAIS_TOP + 0.005)
        self.apply_pose(0.0)
        bpy.context.view_layer.update()
        # rest transforms in world space (the body is still during assembly, except the head)
        self.rest_world = {}
        for name, ob in self.parts.items():
            self.rest_world[name] = ob.matrix_world.copy()

        # body pose
        for f in range(1, self.n_frames + 1):
            t = (f - 1) / FPS
            self.apply_pose(t)
            for name in ('head', 'neck', 'chest'):
                R.J[name].keyframe_insert('rotation_euler', frame=f)
        for name in ('shoulder_L', 'shoulder_R', 'elbow_L', 'elbow_R'):
            R.J[name].keyframe_insert('rotation_euler', frame=1)
        self.apply_pose(0.0)
        bpy.context.view_layer.update()

        self._assembly()
        self._glows()
        self._forge()
        self._sparks()
        self.cue(0.0, 'foundry_ambience', dur=T['cut'])
        self.cue(0.0, 'molten_pour', dur=T['pour_end'])
        self.cue(T['cut'], 'title_hit')

    def _assembly(self):
        J = self.R.J
        cables = []
        for unit, names, t_lock, appr, dist, dur, size in UNITS:
            t0 = t_lock - dur
            obs = [self.parts[n] for n in names if n in self.parts]
            if not obs:
                continue
            main = obs[0]
            jm = main.parent.matrix_world.copy()
            jinv = jm.inverted().to_3x3()
            clamp = appr == 'clamp'
            track = {}
            if not clamp:
                wdir = Vector(appr).normalized()
                ldir = (jinv @ wdir)
            for ob in obs:
                rest = Vector(ob['rest_loc'])
                rrot = Euler(ob['rest_rot'])
                ob.hide_render = True
                ob.keyframe_insert('hide_render', frame=1)
                ob.hide_render = False
                ob.keyframe_insert('hide_render', frame=max(1, F(t0) - 1))
                for f in range(max(1, F(t0) - 1), F(t_lock + 0.5) + 1):
                    t = (f - 1) / FPS
                    u = U.inv(t0, t_lock, t)
                    e = lock_curve(u)
                    settle = U.wobble(t - t_lock, 9.0, 9.0) if t > t_lock else 0.0
                    k = 1.0
                    if clamp:
                        k = 1.0 + 0.32 * (1 - e)
                        ob.scale = (k, k, 1.0)
                        ob.location = rest + Vector((0, 0, dist * (1 - e) + 0.004 * settle))
                        ob.keyframe_insert('scale', frame=f)
                    else:
                        ob.location = rest + ldir * (dist * (1 - e)) + ldir * (0.006 * settle)
                        tilt = (1 - e) * 0.35
                        ob.rotation_euler = (rrot.x + tilt * ldir.y, rrot.y - tilt * ldir.x, rrot.z)
                        ob.keyframe_insert('rotation_euler', frame=f)
                    ob.keyframe_insert('location', frame=f)
                    if ob is main:
                        track[f] = (ob.location.copy(), k)
            # cable from the gantry, detaches after the lock and runs back up
            if clamp or appr[2] > 0.15:
                cables.append((unit, main, t0, t_lock, clamp, jm, track))
            self.cue(t0 + 0.05, 'servo_short' if size in ('small', 'med') else 'winch')
            self.cue(t_lock, CLANK[size])
            self.cue(t_lock + 0.02, 'sparks_burst' if size != 'small' else 'sparks_small')
            p = self.rest_world[names[0]].translation.copy()
            self.bursts.append((t_lock, p, SPARKS[size], zlib.crc32(unit.encode()) % 997))
        self._cables(cables)

    def _cables(self, cables):
        M = self.M
        for unit, ob, t0, t_lock, clamp, jm, track in cables:
            offs = [Vector((-0.12, 0, 0.0)), Vector((0.12, 0, 0.0))] if clamp else [Vector((0, 0, 0))]
            for k, off in enumerate(offs):
                cab = U.cylinder(f'cable_{unit}_{k}', 0.008, 1.0, coll=self.coll, mat=M['cable'], verts=8)
                cab.data.transform(Matrix.Translation((0, 0, 0.5)))  # origin at the bottom
                cab.hide_render = True
                cab.keyframe_insert('hide_render', frame=1)
                cab.hide_render = False
                cab.keyframe_insert('hide_render', frame=max(1, F(t0) - 1))
                cab.hide_render = True
                cab.keyframe_insert('hide_render', frame=F(t_lock + 1.0))
                top_x = None
                for f in range(max(1, F(t0) - 1), F(t_lock + 1.0) + 1):
                    t = (f - 1) / FPS
                    loc, kk = track.get(f, track[max(track)])
                    bottom = jm @ (loc + Vector((off.x * kk, off.y * kk, 0.05)))
                    if top_x is None:
                        top = Vector((bottom.x, bottom.y, FD.GANTRY_Z - 0.2))
                        top_x = top
                    top = top_x
                    if t > t_lock + 0.15:  # released: the hook end runs back up
                        r = U.smooth(U.inv(t_lock + 0.15, t_lock + 0.95, t))
                        bottom = bottom.lerp(top - Vector((0, 0, 0.3)), r)
                    d = top - bottom
                    cab.location = bottom
                    cab.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
                    cab.scale = (1, 1, max(0.05, d.length))
                    for path in ('location', 'rotation_euler', 'scale'):
                        cab.keyframe_insert(path, frame=f)

    def _glows(self):
        R = self.R
        visor = [o for o in R.glows if 'visor' in o.name]
        vent = [o for o in R.glows if 'vent' in o.name]
        for f in range(1, self.n_frames + 1):
            t = (f - 1) / FPS
            # visor: dead, then a stuttering flicker, then full
            if t < T['visor_flicker']:
                v = 0.0
            elif t < T['visor_on']:
                k = int((t - T['visor_flicker']) * 24)
                v = (0.0, 0.5, 0.05, 0.0, 0.8, 0.1, 0.0, 0.0, 0.3, 0.9, 0.2, 0.0, 0.0, 1.0, 0.6, 0.9, 1.0, 0.7, 1.0)[min(k, 18)]
            else:
                v = 1.0 + 0.6 * math.exp(-(t - T['visor_on']) * 3.0)
            for o in visor:
                o['glow'] = v
                o.keyframe_insert('["glow"]', frame=f)
            g = 0.0
            if t > 16.15:
                g = 0.45 * U.smooth(U.inv(16.3, 17.2, t)) + 0.1 * U.noise1(t * 6, 3)
            g += 0.9 * U.smooth(U.inv(T['visor_on'], T['visor_on'] + 0.6, t))
            for o in vent:
                o['glow'] = max(0.0, g)
                o.keyframe_insert('["glow"]', frame=f)
        self.cue(T['visor_flicker'], 'visor_flicker')
        self.cue(T['visor_on'] - 0.05, 'power_up')
        self.cue(16.5, 'vent_hum', dur=17.0)
        self.cue(T['lift0'], 'servo_heavy')
        self.cue(T['helm_lock'] + 0.08, 'steam_hiss')

    def _forge(self):
        FX = self.FX
        flows = keyed_values('flow')
        piv = FX['crucible']
        stream = FX['stream']
        for f in range(1, self.n_frames + 1):
            t = (f - 1) / FPS
            for nd in flows:
                nd.outputs[0].default_value = t * 0.16
                nd.outputs[0].keyframe_insert('default_value', frame=f)
            tilt = FD.POUR_TILT * (1 - U.smooth(U.inv(T['pour_end'], T['pour_end'] + 2.0, t)))
            piv.rotation_euler = (tilt, 0, 0)
            piv.keyframe_insert('rotation_euler', frame=f)
        stream.hide_render = False
        stream.keyframe_insert('hide_render', frame=1)
        stream.hide_render = True
        stream.keyframe_insert('hide_render', frame=F(T['pour_end']))

    def _sparks(self):
        """Every lock throws sparks: ballistic, they bounce on the dais and fade. A shower falls from the gantry at the end."""
        M = self.M
        me = bpy.data.meshes.new('spark')
        import bmesh
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        for v in bm.verts:
            v.co.x *= 0.005
            v.co.y *= 0.005
            v.co.z *= 0.022
        bm.to_mesh(me)
        bm.free()
        me.materials.append(M['spark'])
        bursts = list(self.bursts)
        # final shower from the gantry over the figure
        for k in range(10):
            bursts.append((T['shower'] + k * 0.16, Vector((U.lerp(-1.4, 1.4, U.hash1(k * 31)), -0.3 + 0.6 * U.hash1(k * 7), FD.GANTRY_Z - 0.3)), 16, 500 + k))
        g = Vector((0, 0, -9.81))
        n_obj = 0
        for (t0, p0, n, seed) in bursts:
            for i in range(n):
                h = lambda a: U.hash1(seed * 7919 + i * 104729 + a)
                if p0.z > FD.GANTRY_Z - 1:   # falling shower: drift down
                    v = Vector(((h(1) - 0.5) * 1.2, (h(2) - 0.5) * 1.2, -h(3) * 1.5))
                else:
                    az = 2 * math.pi * h(1)
                    el = math.radians(10 + 60 * h(2))
                    sp = 1.6 + 3.2 * h(3)
                    v = Vector((math.cos(az) * math.cos(el), math.sin(az) * math.cos(el), math.sin(el))) * sp
                life = 0.45 + 0.9 * h(4)
                start = p0 + Vector(((h(5) - 0.5) * 0.15, (h(6) - 0.5) * 0.15, (h(7) - 0.5) * 0.15))
                ob = bpy.data.objects.new(f'spark_{n_obj:04d}', me)
                n_obj += 1
                U.link(ob, self.coll)
                ob.hide_render = True
                ob.keyframe_insert('hide_render', frame=1)
                f0 = F(t0 + (h(8) * 0.05))
                ob.hide_render = False
                ob.keyframe_insert('hide_render', frame=f0)
                pos, vel = start.copy(), v.copy()
                tt = 0.0
                f = f0
                dt = 1.0 / FPS
                while tt < life:
                    for _ in range(4):  # sub-steps for the bounce
                        vel += g * (dt / 4)
                        vel *= 0.995
                        pos += vel * (dt / 4)
                        if pos.x > 2500:   # on the dead world: the terrain
                            floor = PL.P0.z + PL.height(pos.x - PL.P0.x, pos.y - PL.P0.y)
                        else:
                            floor = FD.DAIS_TOP if (abs(pos.x) < 1.6 and abs(pos.y) < 1.6) else 0.0
                        if pos.z < floor and vel.z < 0:
                            pos.z = floor
                            vel.z *= -0.35
                            vel.x *= 0.6
                            vel.y *= 0.6
                    ob.location = pos
                    if vel.length > 1e-4:
                        ob.rotation_euler = vel.to_track_quat('Z', 'Y').to_euler()
                    ob['glow'] = max(0.0, (1 - tt / life) ** 1.5) * (1.0 + 0.4 * U.noise1(tt * 30, seed + i))
                    ob.keyframe_insert('location', frame=f)
                    ob.keyframe_insert('rotation_euler', frame=f)
                    ob.keyframe_insert('["glow"]', frame=f)
                    tt += dt
                    f += 1
                ob.hide_render = True
                ob.keyframe_insert('hide_render', frame=f)
        self.cue(T['shower'], 'sparks_rain', dur=2.4)
        print('sparks', n_obj)
