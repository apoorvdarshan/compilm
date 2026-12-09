# Act II, the drop: strapped in the cabin; the pod falls through burning clouds and hits the dead world;
# dust and debris; the hatch blows; the figure walks out (two-bone IK keeps the planted feet still) and
# faces the horizon, where the enemy waits. Every move is a function of time, baked to keyframes.
import math
import zlib
import bpy
from mathutils import Vector, Euler, Matrix
from . import util as U
from . import planet as PL
from . import pod as PD
from . import armour

FPS = 24
T2 = {
    'black': 33.5, 'cabin': 34.5, 'cabin_spark': 36.6, 'descent': 38.5, 'meteor': 43.5, 'impact': 46.0, 'dust': 46.2,
    'hatch_shot': 48.6, 'hatch': 50.0, 'step_shot': 53.2, 'step0': 54.0, 'horizon': 59.0, 'surge': 61.8, 'cut2': 64.0, 'end': 68.5,
}
SPEED = 75.0
PATH = Vector((-0.6, -0.25, 0.76)).normalized()     # from the impact point back up the path
BASE_Z = PL.height(0, 0) - 0.25                       # the pod's base, buried in the crater
FLOOR = BASE_Z + PD.FLOOR_Z
L1, L2 = 0.4801, 0.5004                               # thigh and shin
HIP_X = 0.155
PELVIS_H = 0.97                                       # pelvis over the ankles (straight legs would be 1.01): knees a little bent


def F(t):
    return int(round(t * FPS)) + 1


def impact_point():
    return PL.P0 + Vector((0, 0, BASE_Z))


def pod_state(t):
    """World position and rotation of the pod at time t."""
    I = impact_point()
    if t < T2['impact']:
        p = I + PATH * SPEED * (T2['impact'] - t) + Vector((0, 0, 0.3))
        q = PATH.to_track_quat('Z', 'Y')
        wob = Euler((0.03 * U.noise1(t * 7, 1), 0.03 * U.noise1(t * 7, 2), 0.4 * t), 'XYZ').to_quaternion()
        return p, (q @ wob).to_euler()
    return I, Euler((0, 0, 0))


# ---------------------------------------------------------------- walking: footfalls and two-bone IK
STEPS = [  # (side, t0, t1, y from, y to)  feet start inside the pod and walk out, up the crater, towards -y
    ('R', 54.0, 54.8, -0.25, -0.95), ('L', 54.8, 55.6, -0.25, -1.65), ('R', 55.6, 56.4, -0.95, -2.35), ('L', 56.4, 57.2, -1.65, -3.05),
    ('R', 57.2, 58.0, -2.35, -3.75), ('L', 58.0, 58.6, -3.05, -3.75),
]
WALK = (53.9, 54.2, 58.3, 58.8)   # walking blends in and out


def ground_z(x, y):
    """Under the feet: the pod's floor inside it, the crater outside."""
    return FLOOR if y > -1.05 else PL.P0.z + PL.height(x, y)


def foot(side, t):
    """Ankle position (world) and lift for one foot at time t."""
    x = HIP_X if side == 'L' else -HIP_X
    y = -0.25
    lift = 0.0
    for s, t0, t1, y0, y1 in STEPS:
        if s != side or t < t0:
            continue
        if t >= t1:
            y = y1
            continue
        u = (t - t0) / (t1 - t0)
        y = U.lerp(y0, y1, U.smoother(u))
        lift = math.sin(math.pi * u) * 0.16
    g = ground_z(x, y)
    return PL.P0 + Vector((x, y, g - PL.P0.z + 0.11 + lift)), lift


def pelvis(t):
    fl, _ = foot('L', t)
    fr, _ = foot('R', t)
    y = (fl.y + fr.y) / 2 - 0.08 * U.smooth(U.inv(53.8, 54.3, t)) * (1 - U.smooth(U.inv(WALK[2], WALK[3], t)))
    gz = (fl.z + fr.z) / 2 - 0.11
    walking = U.smooth(U.inv(WALK[0], WALK[1], t)) * (1 - U.smooth(U.inv(WALK[2], WALK[3], t)))
    bob = -0.035 * walking * (0.5 + 0.5 * math.cos(2 * math.pi * (t - 54.0) / 0.8))
    sway = 0.035 * walking * math.sin(math.pi * (t - 54.0) / 0.8)
    return Vector((PL.P0.x + sway, y, gz + 0.11 + PELVIS_H + bob))


def leg_ik(hip, ankle):
    """Sagittal-plane two-bone IK: returns (hip angle, knee angle) as X rotations (positive swings towards +y)."""
    d = ankle - hip
    dy, dz = d.y, d.z
    L = max(abs(L1 - L2) + 1e-3, min(L1 + L2 - 1e-3, math.hypot(dy, dz)))
    phi = math.atan2(dy, -dz)
    beta = math.acos(max(-1.0, min(1.0, (L1 * L1 + L * L - L2 * L2) / (2 * L1 * L))))
    kint = math.acos(max(-1.0, min(1.0, (L1 * L1 + L2 * L2 - L * L) / (2 * L1 * L2))))
    return phi - beta, math.pi - kint


class Drop:
    def __init__(self, ch, M, coll, rigB, rigC, P, C, W):
        self.ch, self.M, self.coll = ch, M, coll
        self.B, self.C, self.P, self.Cab, self.W = rigB, rigC, P, C, W
        self.cue = ch.cue

    def bake(self, n_frames):
        self._cabin(n_frames)
        self._pod(n_frames)
        self._impact()
        self._hatch()
        self._walker(n_frames)
        self._fires(n_frames)
        self._sounds()

    # ------------------------------------------------------------ the cabin
    def _cabin(self, n):
        B, Cab = self.B, self.Cab
        B.J['root'].location = PD.CABIN + Vector((0, 0, 0.005))
        armour.set_glow(B, 1.0)
        for s, sd in ((1, 'L'), (-1, 'R')):
            B.J[f'shoulder_{sd}'].rotation_euler = (0, -s * math.radians(12), 0)
            B.J[f'elbow_{sd}'].rotation_euler = (math.radians(-18), 0, 0)
            B.J[f'shoulder_{sd}'].keyframe_insert('rotation_euler', frame=1)
            B.J[f'elbow_{sd}'].keyframe_insert('rotation_euler', frame=1)
        t0, t1 = T2['cabin'], T2['descent']
        for f in range(F(t0) - 2, F(t1) + 2):
            t = (f - 1) / FPS
            shake = 0.5 + 0.5 * U.smooth(U.inv(t0, t1, t))
            B.J['chest'].rotation_euler = (0.012 * shake * U.noise1(t * 19, 4), 0.01 * shake * U.noise1(t * 17, 5), 0)
            B.J['head'].rotation_euler = (math.radians(-3) + 0.02 * shake * U.noise1(t * 23, 6), 0.015 * shake * U.noise1(t * 13, 7), 0)
            B.J['chest'].keyframe_insert('rotation_euler', frame=f)
            B.J['head'].keyframe_insert('rotation_euler', frame=f)
            pulse = 0.5 + 0.5 * math.cos(2 * math.pi * (t - t0) / 1.1)
            for lamp in Cab['lamps']:
                lamp['glow'] = 0.25 + 0.75 * pulse
                lamp.keyframe_insert('["glow"]', frame=f)
            Cab['red'].data.energy = 12 + 70 * pulse
            Cab['red'].data.keyframe_insert('energy', frame=f)
        self.ch.bursts.append((T2['cabin_spark'], Cab['spark_point'], 26, 777))

    # ------------------------------------------------------------ the pod: fall, glow, landing, cooling
    def _pod(self, n):
        P = self.P
        root, trail, sheath, hull_objs = P['root'], P['trail'], P['sheath'], [o for o in bpy.data.objects if o.name.startswith('pod_') and o.type == 'MESH']
        from . import entry as EN
        EN.materials(self.M)
        bow, wake, blight = EN.dress_pod(self.M, self.coll, root)
        trail.data.materials.clear()
        trail.data.materials.append(self.M['fire_trail'])
        prev = None
        for f in range(F(T2['descent']) - 2, F(T2['impact'] + 0.3) + 1):
            t = (f - 1) / FPS
            p, r = pod_state(t)
            if prev is not None:      # keep the angles continuous: a wrap of 2 pi between frames would sweep the trail round in the blur
                r = r.to_quaternion().to_euler('XYZ', prev)
            prev = r.copy()
            root.location = p
            root.rotation_euler = r
            root.keyframe_insert('location', frame=f)
            root.keyframe_insert('rotation_euler', frame=f)
            fire = 1.0 if t < T2['impact'] else 0.0
            trail['glow'] = fire * (0.9 + 0.2 * U.noise1(t * 11, 9))
            sheath['glow'] = 0.0
            for o in (trail, sheath):
                o.keyframe_insert('["glow"]', frame=f)
            # the fire of entry, as in the entry: the plasma bow, the torn wake, the light that sets the smoke alight
            bow['glow'] = fire * (0.6 + 0.2 * U.fbm(t * 9.0, 2))
            bow.scale = (1.0 + 0.08 * U.fbm(t * 13, 3), 1.0 + 0.08 * U.fbm(t * 13, 4), 1.1)
            wake['glow'] = fire * (0.85 + 0.3 * U.fbm(t * 7, 5))
            wake.scale = (1.0, 1.0, 7.0 * (1.0 + 0.12 * U.fbm(t * 6, 6)))
            blight.data.energy = fire * 3.0e4 * (0.8 + 0.4 * U.fbm(t * 11, 7))
            for o in (bow, wake):
                o.keyframe_insert('["glow"]', frame=f)
                o.keyframe_insert('scale', frame=f)
            blight.data.keyframe_insert('energy', frame=f)
        for o in (trail, sheath):
            o.hide_render = True
            o.keyframe_insert('hide_render', frame=1)
            o.hide_render = False
            o.keyframe_insert('hide_render', frame=F(T2['descent']) - 2)
            o.hide_render = True
            o.keyframe_insert('hide_render', frame=F(T2['impact']) + 1)
        for o in hull_objs:   # only the hull and the heat shield carry the re-entry heat
            if o.name in ('pod_hull', 'pod_shield'):
                for (tt, h) in ((0.0, 0.5), (T2['impact'], 0.8), (T2['impact'] + 0.2, 1.0), (T2['impact'] + 12, 0.18)):
                    o['heat'] = h
                    o.keyframe_insert('["heat"]', frame=F(tt))
        red = P['red']
        for f in range(F(T2['impact']), n + 1):
            t = (f - 1) / FPS
            red.data.energy = 30 + 90 * (0.5 + 0.5 * math.cos(2 * math.pi * (t - T2['impact']) / 1.1))
            red.data.keyframe_insert('energy', frame=f)

    # ------------------------------------------------------------ impact: flash, dust, debris
    def _impact(self):
        I = impact_point()
        ti = T2['impact']
        flash = U.point_light('impact_flash', 0.0, (1.0, 0.55, 0.25), I + Vector((0, 0, 2.5)), radius=2.0, coll=self.coll)
        for (tt, e) in ((ti - 0.05, 0.0), (ti, 3.0e6), (ti + 0.10, 6.0e5), (ti + 0.35, 6.0e4), (ti + 1.0, 0.0)):
            flash.data.energy = e
            flash.data.keyframe_insert('energy', frame=F(tt))
        dust = U.sphere('impact_dust', 1.0, loc=I + Vector((0, 0, 1.0)), coll=self.coll, segs=32, rings=16)
        dust.data.materials.append(self.M['dust'])
        dust.visible_shadow = False
        dust.hide_render = True
        dust.keyframe_insert('hide_render', frame=1)
        dust.hide_render = False
        dust.keyframe_insert('hide_render', frame=F(ti))
        for f in range(F(ti), F(ti + 7.5) + 1):
            t = (f - 1) / FPS - ti
            r = 1.0 + 15.0 * U.ease_out(min(1.0, t / 3.0), 3)
            dust.scale = (r, r, r * 0.55)
            dust.location = I + Vector((0, -0.25 * t, 1.0 + 0.4 * r * 0.55))
            dust['dens'] = 1.6 * math.exp(-t * 0.55)
            dust.keyframe_insert('scale', frame=f)
            dust.keyframe_insert('location', frame=f)
            dust.keyframe_insert('["dens"]', frame=f)
        dust.hide_render = True
        dust.keyframe_insert('hide_render', frame=F(ti + 7.5))
        self._ballistic('debris', 90, I + Vector((0, 0, 0.6)), ti, (6.0, 22.0), (25, 75), self.M['basalt'], size=(0.05, 0.28), life=4.0, seed=31)
        self.ch.bursts.append((ti, I + Vector((0, 0, 0.8)), 60, 901))

    def _ballistic(self, name, count, origin, t0, speed, elev, mat, size, life, seed, spin=8.0):
        """Rocks thrown out by the impact: ballistic, tumbling, bouncing on the terrain until they rest."""
        import bmesh
        g = Vector((0, 0, -9.81))
        for i in range(count):
            h = lambda a: U.hash1(seed * 7919 + i * 104729 + a)
            bm = bmesh.new()
            bmesh.ops.create_icosphere(bm, subdivisions=1, radius=U.lerp(size[0], size[1], h(1) ** 2))
            for v in bm.verts:
                v.co *= 0.7 + 0.6 * h(int(v.co.x * 1000) + 2)
            ob = U.mesh_obj(f'{name}_{i:03d}', bm, self.coll, mat)
            az = 2 * math.pi * h(3)
            el = math.radians(U.lerp(elev[0], elev[1], h(4)))
            sp = U.lerp(speed[0], speed[1], h(5))
            vel = Vector((math.cos(az) * math.cos(el), math.sin(az) * math.cos(el), math.sin(el))) * sp
            pos = origin.copy()
            rot = Vector((h(6), h(7), h(8))) * 6.28
            w = Vector((h(9) - 0.5, h(10) - 0.5, h(11) - 0.5)) * spin
            ob.hide_render = True
            ob.keyframe_insert('hide_render', frame=1)
            ob.hide_render = False
            f = F(t0)
            ob.keyframe_insert('hide_render', frame=f)
            tt, dt = 0.0, 1.0 / FPS
            resting = False
            while tt < life:
                if not resting:
                    for _ in range(4):
                        vel += g * (dt / 4)
                        pos += vel * (dt / 4)
                        gz = PL.P0.z + PL.height(pos.x - PL.P0.x, pos.y - PL.P0.y)
                        if pos.z < gz and vel.z < 0:
                            pos.z = gz
                            vel.z *= -0.25
                            vel.x *= 0.5
                            vel.y *= 0.5
                            w *= 0.5
                    rot += w * dt
                    if vel.length < 0.4 and abs(pos.z - (PL.P0.z + PL.height(pos.x - PL.P0.x, pos.y - PL.P0.y))) < 0.05:
                        resting = True
                ob.location = pos
                ob.rotation_euler = rot
                ob.keyframe_insert('location', frame=f)
                ob.keyframe_insert('rotation_euler', frame=f)
                tt += dt
                f += 1

    # ------------------------------------------------------------ the hatch: bolts fire, the door flies, smoke pours
    def _hatch(self):
        P = self.P
        hatch = P['hatch']
        th = T2['hatch']
        root_m = Matrix.Translation(impact_point())
        rest = Vector(hatch['rest_loc'])
        start_w = root_m @ rest
        for k, (dx, dz) in enumerate(((-0.7, -1.2), (0.7, -1.2), (-0.7, 1.2), (0.7, 1.2))):
            self.ch.bursts.append((th + 0.03 * k, start_w + Vector((dx, -0.12, dz)), 14, 600 + k))
        pos = start_w.copy()
        vel = Vector((0.6, -8.0, 3.2))
        rot = Vector((math.radians(-4), 0.0, 0.0))
        w = Vector((-5.5, 1.2, 0.8))
        g = Vector((0, 0, -9.81))
        f = F(th)
        hatch.keyframe_insert('location', frame=f - 1)
        hatch.keyframe_insert('rotation_euler', frame=f - 1)
        tt, dt = 0.0, 1.0 / FPS
        landed = None
        while tt < 4.0:
            for _ in range(4):
                vel += g * (dt / 4)
                pos += vel * (dt / 4)
                gz = PL.P0.z + PL.height(pos.x - PL.P0.x, pos.y - PL.P0.y) + 0.1
                if pos.z < gz and vel.z < 0:
                    pos.z = gz
                    if landed is None:
                        landed = th + tt
                    vel.z *= -0.18
                    vel.x *= 0.35
                    vel.y *= 0.35
                    w *= 0.3
            rot += w * dt
            if landed is not None and tt > landed - th + 0.6:  # settle flat on its face
                k = U.smooth(U.inv(landed - th + 0.6, landed - th + 1.2, tt))
                rot.x = U.lerp(rot.x, round(rot.x / math.pi) * math.pi + math.pi / 2, 0.15 * k)
            hatch.location = root_m.inverted() @ pos
            hatch.rotation_euler = rot
            hatch.keyframe_insert('location', frame=f)
            hatch.keyframe_insert('rotation_euler', frame=f)
            tt += dt
            f += 1
        self.cue(th, 'hatch_bolts')
        self.cue(th + 0.08, 'hatch_fly')
        if landed:
            self.cue(landed, 'hatch_land')
        smoke = U.sphere('hatch_smoke', 1.0, loc=start_w, coll=self.coll, segs=24, rings=12)
        smoke.data.materials.append(self.M['smoke'])
        smoke.visible_shadow = False
        smoke.hide_render = True
        smoke.keyframe_insert('hide_render', frame=1)
        smoke.hide_render = False
        smoke.keyframe_insert('hide_render', frame=F(th))
        for fr in range(F(th), F(th + 9.0) + 1):
            t = (fr - 1) / FPS - th
            r = 0.6 + 3.0 * U.ease_out(min(1.0, t / 4.0), 2)
            smoke.scale = (r, r, r * 1.3)
            smoke.location = start_w + Vector((0.2 * t, -0.9 - 0.45 * t, 0.3 + 0.35 * t))
            smoke['dens'] = 1.4 * math.exp(-t * 0.38)
            smoke.keyframe_insert('scale', frame=fr)
            smoke.keyframe_insert('location', frame=fr)
            smoke.keyframe_insert('["dens"]', frame=fr)
        smoke.hide_render = True
        smoke.keyframe_insert('hide_render', frame=F(th + 9.0))

    # ------------------------------------------------------------ the figure walks out of the pod
    def _walker(self, n):
        C = self.C
        J = C.J
        armour.set_glow(C, 0.0, frame=1)
        th = T2['hatch']
        for (tt, v) in ((th - 0.1, 0.0), (th + 0.6, 0.0), (th + 0.75, 0.6), (th + 0.85, 0.1), (th + 1.0, 1.0), (T2['surge'], 1.0),
                        (T2['surge'] + 0.25, 2.2), (T2['surge'] + 1.8, 1.15)):
            for o in C.glows:
                o['glow'] = v if 'visor' in o.name else min(1.0, v * 0.8)
                o.keyframe_insert('["glow"]', frame=F(tt))
        f0 = F(T2['impact'] - 0.5)
        J['root'].location = pelvis(T2['impact'] - 0.5) - Vector((0, 0, SKEL_PELVIS))
        J['root'].keyframe_insert('location', frame=1)
        for ob in bpy.data.objects:   # unseen until the pod has landed
            if ob.name.startswith(C.prefix + '_') and ob.type != 'EMPTY':
                ob.hide_render = True
                ob.keyframe_insert('hide_render', frame=1)
                ob.hide_render = False
                ob.keyframe_insert('hide_render', frame=F(T2['impact']) + 2)
        for f in range(f0, min(n, F(ACT2_END)) + 1):
            t = (f - 1) / FPS
            pel = pelvis(t)
            J['root'].location = pel - Vector((0, 0, SKEL_PELVIS))
            J['root'].keyframe_insert('location', frame=f)
            walking = U.smooth(U.inv(WALK[0], WALK[1], t)) * (1 - U.smooth(U.inv(WALK[2], WALK[3], t)))
            J['spine'].rotation_euler = (math.radians(-4) * walking, 0, 0.04 * walking * math.sin(math.pi * (t - 54.0) / 0.8))
            look = U.smooth(U.inv(59.6, 61.0, t)) - U.smooth(U.inv(61.4, 62.6, t)) * 0.6
            J['head'].rotation_euler = (math.radians(-2), 0, math.radians(14) * look)
            for side, s in (('L', 1), ('R', -1)):
                ank, lift = foot(side, t)
                hip = pel + Vector((s * HIP_X, 0, -0.03))
                a_hip, a_knee = leg_ik(hip, ank)
                J[f'hip_{side}'].rotation_euler = (a_hip, 0, 0)
                J[f'knee_{side}'].rotation_euler = (a_knee, 0, 0)
                J[f'ankle_{side}'].rotation_euler = (-(a_hip + a_knee) + 0.4 * lift, 0, 0)
                other = foot('R' if side == 'L' else 'L', t)[0]
                J[f'shoulder_{side}'].rotation_euler = (0.35 * (other.y - ank.y) * walking, -s * math.radians(9), 0)
                J[f'elbow_{side}'].rotation_euler = (math.radians(-14), 0, 0)
                for nm in (f'hip_{side}', f'knee_{side}', f'ankle_{side}', f'shoulder_{side}', f'elbow_{side}'):
                    J[nm].keyframe_insert('rotation_euler', frame=f)
            for nm in ('spine', 'head'):
                J[nm].keyframe_insert('rotation_euler', frame=f)
        for s, t0, t1, y0, y1 in STEPS:
            self.cue(t1 - 0.02, 'footstep')
            self.cue(t0 + 0.05, 'servo_step')

    def _fires(self, n):
        flows = []
        for k, lt in enumerate(self.W['fires']):
            for f in range(F(T2['meteor']) - 2, n + 1, 2):
                t = (f - 1) / FPS
                lt.data.energy = 3500 * (0.75 + 0.25 * U.fbm(t * 4.0, 50 + k)) * (0.12 if t >= DAWN else 1.0)
                lt.data.keyframe_insert('energy', frame=f)

    def _sounds(self):
        c = self.cue
        c(T2['black'] + 0.25, 'klaxon')
        c(T2['cabin'], 'cabin_rumble', dur=4.2)
        c(T2['cabin'] + 0.35, 'harness_lock')
        c(T2['cabin'] + 0.2, 'alarm_beeps', dur=3.8)
        c(T2['cabin_spark'], 'sparks_burst')
        c(T2['cabin_spark'] + 0.02, 'electric_zap')
        c(T2['descent'], 'reentry_roar', dur=T2['impact'] - T2['descent'])
        for z in (330, 230, 140):
            tz = T2['impact'] - (z / PATH.z) / SPEED
            c(tz - 0.3, 'cloud_whoosh')
        c(T2['meteor'], 'meteor_scream')
        c(T2['impact'], 'impact_boom')
        c(T2['impact'] + 0.35, 'debris_rain')
        c(T2['dust'], 'dead_wind', dur=AMBIENT_END - T2['dust'])
        c(T2['dust'] + 0.5, 'fire_crackle', dur=AMBIENT_END - T2['dust'] - 0.5)
        c(T2['hatch_shot'], 'metal_ticks', dur=1.4)
        c(T2['hatch'] + 0.06, 'steam_hiss')
        c(T2['horizon'] + 0.4, 'horde_distant', dur=min(AMBIENT_END, 80.5) - T2['horizon'] - 0.4)
        c(T2['surge'], 'power_up')
        if TITLE_AFTER:
            c(T2['cut2'], 'title_hit')


SKEL_PELVIS = 1.12
ACT2_END = 64.0        # the walker's Act II keys stop here (Act III takes over)
AMBIENT_END = 64.0     # the dead world's wind and fires run until here
TITLE_AFTER = True     # the film ends after Act II
DAWN = 92.0            # fires burn low from here
