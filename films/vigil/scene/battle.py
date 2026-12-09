# The battle, inserted between the charge and the cut. Under the walkers' legs the line fights: one soldier
# severs a leg and the machine comes down in the ash; a red bolt from another machine throws a soldier down;
# the standard-bearer holds the banner high while a foot slams down beside him; a foot crashes down beside the
# hero under the lead machine's belly. Everything ends where the old clash frames begin, so they still cut in.
import math
import bpy
from mathutils import Vector, Euler, Matrix, Quaternion
from . import util as U
from . import planet as PL
from . import walk as WK
from . import machine as MC
from . import stand as SD

FPS = 24
AT, DUR = 89.5, 18.0
B = {'run5': 89.7, 'cut': 91.0, 'fall3': 91.2, 'crash3': 92.4, 'fire': 93.4, 'hit': 93.55, 'down0': 94.3, 'raise2': 95.8,
     'stomp_bearer': 97.2, 'stomp_hero': 99.6, 'look': 101.0, 'strike': 103.55, 'hit_b': 104.55, 'release': 104.62, 'land': 105.3,
     'end': 107.5}
SHOTS = [('B1_firstblood', 89.5, 92.5), ('B2_beam', 92.5, 95.5), ('B3_standard', 95.5, 98.5), ('B4_under', 98.5, 101.0),
         ('B5_regroup', 101.0, 103.5), ('B6_strike', 103.5, 105.7), ('B7_fallen', 105.7, 107.5)]


def F(t):
    return int(round(t * FPS)) + 1


def gp(x, y):
    """World point on the ground, x relative to the impact point."""
    return Vector((PL.P0.x + x, y, WK.ground(PL.P0.x + x, y)))


# where the bearer and the hero stand when the battle begins (the end of their charge)
BEARER = gp(-2.6, -13.0)
HERO = gp(0.0, -12.0)
STOMP_BEARER = gp(-3.9, -14.3)
STOMP_HERO = gp(1.4, -12.9)
BEARER_HIT = gp(-2.05, -13.75)                 # where the lead machine's foot comes down on the bearer


SHIFT = 0.0     # how much earlier inserts have pushed the battle on


def shift(dur):
    """An insert before the battle: every beat of it happens `dur` seconds later."""
    global AT, SHIFT
    AT += dur
    SHIFT += dur
    for k in B:
        B[k] += dur
    SHOTS[:] = [(n, a + dur, b + dur) for n, a, b in SHOTS]


def configure():
    """Machine behaviour the stand module needs before it bakes the walkers."""
    # the machines keep their own clock (inserts before the battle pause them: see stand.MACHINE_WARP), so they are
    # configured in it: the battle's own times less whatever has been inserted before it
    s = SHIFT
    SD.MACHINE_HALTS.update({0: AT - s, 1: 93.2, 3: 91.0})
    SD.MACHINE_SURGES.update({3: (AT - s, 6.2)})
    SD.MACHINE_STOMPS.update({0: {'FL': [(96.3, B['stomp_bearer'] - s, STOMP_BEARER, 99.2), (B['strike'] - s, B['hit_b'] - s, BEARER_HIT, B['hit_b'] - s + 1.3)],
                                  'FR': (98.7, B['stomp_hero'] - s, STOMP_HERO, 101.6)}})


class Battle:
    def __init__(self, ch, M, coll, st):
        self.ch, self.M, self.coll, self.st = ch, M, coll, st
        self.cue = ch.cue
        self.sq = {i: r for i, (r, g1, g2) in enumerate(st.squad)}

    def bake(self):
        self._vents()
        self._first_blood()
        self._beam()
        self._standard()
        self._bearer_falls()
        self._hero()
        self._dust()
        self._sounds()

    def _vents(self):
        """In these close angles behind the line the back units' radiators would blaze: run them low for the battle."""
        rigs = list(self.sq.values()) + [self.st.hero]
        for R in rigs:
            for o in R.glows:
                if 'vent' not in o.name:
                    continue
                for (tt, v) in ((AT - 0.05, None), (AT, 0.1), (AT + DUR - 0.05, 0.1), (AT + DUR, None)):
                    if v is None:
                        o.keyframe_insert('["glow"]', frame=F(tt))   # whatever it was, keep it at the edges
                    else:
                        o['glow'] = v
                        o.keyframe_insert('["glow"]', frame=F(tt))

    # ------------------------------------------------------------ B1: a leg severed, a machine comes down
    def _first_blood(self):
        R = self.sq[5]
        J = R.J
        start = (PL.P0.x + 7.8, -13.0)
        m3 = self.st.stalks[3]
        fl_foot, _ = m3.foot('FL', SD.machine_clock(B['cut']))
        goal = (fl_foot.x - 0.9, fl_foot.y + 1.6)
        g = WK.PathGait(start, goal, B['run5'], 0.4, 0.9, 'R', yaw_from=0.0)
        tc = B['cut']

        def extra(J, t, f):
            r = U.smooth(U.inv(tc - 0.65, tc - 0.2, t))
            s = U.ease_in(U.inv(tc - 0.2, tc + 0.05, t), 2)
            back = U.smooth(U.inv(tc + 0.6, tc + 1.6, t))
            sx = U.lerp(-0.7, -2.6, r)
            sx = U.lerp(sx, -0.3, s)
            sx = U.lerp(sx, -0.6, back)
            J['shoulder_R'].rotation_euler = (sx, math.radians(9) + 0.4 * s * (1 - back), -0.4 * s * (1 - back))
            J['elbow_R'].rotation_euler = (U.lerp(-0.35, -0.5, r) * (1 - s) - 0.1 * s, 0, 0)
            for nm in ('shoulder_R', 'elbow_R'):
                J[nm].keyframe_insert('rotation_euler', frame=f)

        for f in range(F(AT), F(AT + DUR) + 1):
            WK.key_walk_path(R, g, (f - 1) / FPS, f, extra=extra, arms=False)
        self.ch.bursts.append((tc, Vector((fl_foot.x, fl_foot.y, fl_foot.z + 1.6)), 50, 3131))
        # the machine: the lower front-left leg topples from its foot, the body drops and pitches into the ash
        W = m3.W
        up, lo, knee = W['legs']['FL']
        root = W['root']
        sc = bpy.context.scene
        sc.frame_set(F(tc))
        K0 = knee.location.copy()
        P0f = fl_foot.copy()
        body0, rot0 = m3.body(SD.machine_clock(tc))
        out = Vector((-1.0, 0.25, 0)).normalized()
        gz = WK.ground(body0.x, body0.y)
        hip_local = Vector((MC.HIPS['FL'][0], MC.HIPS['FL'][1], -0.1))
        mw0 = Matrix.LocRotScale(body0, Euler(rot0).to_quaternion(), (1, 1, 1))
        up_dir_local = mw0.to_3x3().inverted() @ (K0 - (mw0 @ hip_local))
        for f in range(F(tc), F(SD.T3['dawn']) + 1):
            t = (f - 1) / FPS
            u = U.ease_in(U.inv(B['fall3'], B['crash3'], t), 2)
            bounce = 0.35 * math.sin(math.pi * U.inv(B['crash3'], B['crash3'] + 0.5, t)) if t > B['crash3'] else 0.0
            pos = Vector((body0.x - 1.2 * u, body0.y + 1.5 * u, U.lerp(body0.z, gz + 1.9, u) + bounce))
            rot = Euler((rot0[0] - math.radians(26) * u, math.radians(-17) * u, rot0[2] + 0.12 * u))
            root.location = pos
            root.rotation_euler = rot
            root.keyframe_insert('location', frame=f)
            root.keyframe_insert('rotation_euler', frame=f)
            mw = Matrix.LocRotScale(pos, rot.to_quaternion(), (1, 1, 1))
            for leg, (up2, lo2, kn2) in W['legs'].items():
                H = mw @ Vector((MC.HIPS[leg][0], MC.HIPS[leg][1], -0.1))
                if leg == 'FL':
                    K = H + mw.to_3x3() @ up_dir_local
                    up2.location = H
                    up2.rotation_quaternion = (K - H).to_track_quat('Z', 'Y')
                    kn2.location = K
                    v = U.ease_in(U.inv(tc, tc + 1.3, t), 2)
                    top = P0f + (K0 - P0f).normalized().lerp(out, v).normalized() * MC.L_LOW
                    if v >= 1:
                        top.z = max(top.z, P0f.z + 0.4)
                    lo2.location = top
                    lo2.rotation_quaternion = (P0f - top).to_track_quat('Z', 'Y')
                else:
                    Pf, _ = m3.foot(leg, SD.machine_clock(tc))
                    K = MC.knee_ik(H, Pf)
                    up2.location = H
                    up2.rotation_quaternion = (K - H).to_track_quat('Z', 'Y')
                    lo2.location = K
                    lo2.rotation_quaternion = (Pf - K).to_track_quat('Z', 'Y')
                    kn2.location = K
                for ob in (up2, lo2):
                    ob.keyframe_insert('location', frame=f)
                    ob.keyframe_insert('rotation_quaternion', frame=f)
                kn2.keyframe_insert('location', frame=f)
        sc.frame_set(1)
        for e in W['eyes']:
            for (tt, v) in ((tc, 1.0), (B['crash3'], 0.6), (B['crash3'] + 0.25, 0.0)):
                e['glow'] = v
                e.keyframe_insert('["glow"]', frame=F(tt))
        self.m3_crash = Vector((body0.x - 1.2, body0.y + 1.5, gz))

    # ------------------------------------------------------------ B2: a red bolt, a soldier thrown down
    def _beam(self):
        R = self.sq[0]
        J = R.J
        m1 = self.st.stalks[1]
        sc = bpy.context.scene
        sc.frame_set(F(B['fire']))
        eye = m1.W['eyes'][0].matrix_world.translation.copy()
        sc.frame_set(F(B['hit']))
        stand_root = J['root'].matrix_world.translation.copy()
        chest = J['chest'].matrix_world.translation.copy()
        sc.frame_set(1)
        bolt = U.loft('bolt', [(0.0, [(0.1 * math.cos(a), 0.1 * math.sin(a)) for a in [i * math.pi / 4 for i in range(8)]]),
                               (2.6, [(0.02 * math.cos(a), 0.02 * math.sin(a)) for a in [i * math.pi / 4 for i in range(8)]])],
                      coll=self.coll, mat=self.M['lamp_red'])
        bolt['glow'] = 3.0
        bolt.rotation_mode = 'QUATERNION'
        lt = U.point_light('bolt_light', 0.0, (1.0, 0.1, 0.05), eye, radius=0.3, coll=self.coll)
        d = (chest - eye).normalized()
        for f in range(F(B['fire']) - 1, F(B['hit']) + 2):
            t = (f - 1) / FPS
            u = U.inv(B['fire'], B['hit'], t)
            p = eye.lerp(chest, u)
            bolt.location = p
            bolt.rotation_quaternion = (-d).to_track_quat('Z', 'Y')
            lt.location = p
            lt.data.energy = 4.0e4 if B['fire'] <= t <= B['hit'] + 0.05 else 0.0
            bolt.keyframe_insert('location', frame=f)
            bolt.keyframe_insert('rotation_quaternion', frame=f)
            lt.keyframe_insert('location', frame=f)
            lt.data.keyframe_insert('energy', frame=f)
        lt.data.energy = 0.0
        lt.data.keyframe_insert('energy', frame=F(B['hit']) + 3)   # and it stays off
        SD.show_objects([bolt], B['fire'], B['hit'] + 0.05)
        self.ch.bursts.append((B['hit'], chest, 60, 5151))
        fl = U.point_light('hit_flash', 0.0, (1.0, 0.25, 0.1), chest + Vector((0, 0, 0.4)), radius=0.5, coll=self.coll)
        for (tt, e) in ((B['hit'] - 0.03, 0.0), (B['hit'], 1.5e5), (B['hit'] + 0.4, 0.0)):
            fl.data.energy = e
            fl.data.keyframe_insert('energy', frame=F(tt))
        push = Vector((d.x, d.y, 0)).normalized()
        yaw = math.atan2(-push.x, push.y)
        lying = (Euler((0, 0, yaw)).to_quaternion() @ Euler((-math.pi / 2, 0, 0)).to_quaternion())
        land = stand_root + push * 2.1
        land.z = WK.ground(land.x, land.y) + 0.28
        J['root'].rotation_mode = 'QUATERNION'
        J['root'].rotation_quaternion = Quaternion()
        J['root'].keyframe_insert('rotation_quaternion', frame=1)
        for f in range(F(B['hit']), F(SD.T3['dawn']) + 1):
            t = (f - 1) / FPS
            u = U.ease_in(U.inv(B['hit'], B['down0'], t), 2)
            arc = 0.45 * math.sin(math.pi * U.inv(B['hit'], B['down0'], t))
            p = stand_root.lerp(land, U.smooth(U.inv(B['hit'], B['down0'], t)))
            p.z += arc
            J['root'].location = p
            J['root'].rotation_quaternion = Quaternion().slerp(lying, u)
            J['root'].keyframe_insert('location', frame=f)
            J['root'].keyframe_insert('rotation_quaternion', frame=f)
            k = U.smooth(U.inv(B['hit'], B['down0'] + 0.3, t))
            pose = {'shoulder_L': (-0.4 * k, -0.9 * k, 0), 'shoulder_R': (-0.9 + 0.5 * k, 1.0 * k, 0), 'elbow_L': (-0.6 * k, 0, 0),
                    'hip_L': (-0.5 * k, 0, 0), 'knee_L': (0.9 * k, 0, 0), 'hip_R': (-0.15 * k, 0, 0), 'knee_R': (0.25 * k, 0, 0),
                    'head': (0.25 * k, 0, 0.5 * k), 'spine': (0, 0, 0)}
            for nm, r in pose.items():
                J[nm].rotation_euler = r
                J[nm].keyframe_insert('rotation_euler', frame=f)
        for o in R.glows:   # the visor stutters and dies; the back unit goes dark
            keys = ((B['hit'], 1.0), (B['hit'] + 0.1, 0.3), (B['hit'] + 0.3, 0.8), (B['down0'] + 0.6, 0.0)) if 'visor' in o.name else \
                   ((B['hit'], 0.1), (B['down0'], 0.0))
            for (tt, v) in keys:
                o['glow'] = v
                o.keyframe_insert('["glow"]', frame=F(tt))

    # ------------------------------------------------------------ B3: the banner held high
    def _standard(self):
        R = self.sq[2]
        J = R.J
        for f in range(F(B['raise2']) - 1, F(SD.T3['dawn']) + 1):
            t = (f - 1) / FPS
            r = U.smooth(U.inv(B['raise2'], B['raise2'] + 0.7, t))
            stag = math.exp(-max(0.0, t - B['stomp_bearer']) * 3.0) * (1.0 if t > B['stomp_bearer'] else 0.0)
            if t >= B['hit_b']:
                break                                  # from here he falls (see _bearer_falls)
            sx = U.lerp(-0.5, -2.75, r)
            ex = U.lerp(-1.3, -0.15, r)
            J['shoulder_L'].rotation_euler = (sx, -0.15, 0)
            J['elbow_L'].rotation_euler = (ex, 0, 0)
            R.banner_grip.rotation_euler = (-((sx + ex) - (-1.8)), 0, 0)   # the pole stays upright as the arm goes up
            R.banner_grip.keyframe_insert('rotation_euler', frame=f)
            J['spine'].rotation_euler = (0.12 * stag * math.sin(18 * (t - B['stomp_bearer'])), 0, 0.1 * stag)
            for nm in ('shoulder_L', 'elbow_L', 'spine'):
                J[nm].keyframe_insert('rotation_euler', frame=f)

    # ------------------------------------------------------------ B6/B7: the lead machine's foot comes down on the bearer; the standard falls
    def _bearer_falls(self):
        from . import epilogue as EP
        R = self.sq[2]
        J = R.J
        sc = bpy.context.scene
        th, tr, tl = B['hit_b'], B['release'], B['land']
        sc.frame_set(F(th))
        start = J['root'].matrix_world.translation.copy()
        push = (start - BEARER_HIT)
        push.z = 0.0
        push.normalize()
        yaw = math.atan2(-push.x, push.y)
        lying = (Euler((0, 0, yaw)).to_quaternion() @ Euler((-math.pi / 2, 0, 0)).to_quaternion())    # thrown back, face up
        land = start + push * 3.4
        land.z = WK.ground(land.x, land.y) + 0.28
        J['root'].rotation_mode = 'QUATERNION'
        J['root'].rotation_quaternion = Quaternion()
        J['root'].keyframe_insert('rotation_quaternion', frame=1)
        limp = {'shoulder_L': Euler((-2.2, -0.6, 0)), 'elbow_L': Euler((-0.4, 0, 0)), 'shoulder_R': Euler((-0.3, 0.7, 0)),
                'elbow_R': Euler((-0.9, 0, 0)), 'hip_L': Euler((-0.6, 0, 0)), 'knee_L': Euler((0.9, 0, 0)), 'hip_R': Euler((0.15, 0, 0)),
                'knee_R': Euler((0.25, 0, 0)), 'head': Euler((0.3, 0, 0.4)), 'spine': Euler((0.1, 0, 0))}
        start_pose = {nm: Euler(J[nm].rotation_euler) for nm in limp}
        for f in range(F(th), F(SD.T3['dawn']) + 1):
            t = (f - 1) / FPS
            u = U.ease_out(U.inv(th, tl, t), 2)
            arc = 1.3 * math.sin(math.pi * U.inv(th, tl, t))
            p = start.lerp(land, u)
            p.z += arc
            J['root'].location = p
            J['root'].rotation_quaternion = Quaternion().slerp(lying, U.smooth(U.inv(th, tl - 0.1, t)))
            J['root'].keyframe_insert('location', frame=f)
            J['root'].keyframe_insert('rotation_quaternion', frame=f)
            k = U.smooth(U.inv(th, tl + 0.3, t))
            for nm, e in limp.items():
                a = start_pose[nm]
                J[nm].rotation_euler = (U.lerp(a.x, e.x, k), U.lerp(a.y, e.y, k), U.lerp(a.z, e.z, k))
                J[nm].keyframe_insert('rotation_euler', frame=f)
        for o in R.glows:                                     # his visor stutters out; the back unit goes dark
            keys = ((th, 1.0), (th + 0.12, 0.2), (th + 0.3, 0.9), (tl + 0.5, 0.0)) if 'visor' in o.name else ((th, 0.1), (tl, 0.0))
            for (tt, v) in keys:
                o['glow'] = v
                o.keyframe_insert('["glow"]', frame=F(tt))
        # the standard: the one in his fist goes, a free one takes its place where it was and falls into the ash
        p_ = R.prefix
        held = [bpy.data.objects[f'{p_}_{nm}'] for nm in ('pole', 'crossbar', 'finial', 'banner')]
        sc.frame_set(F(tr))
        grip_w = R.banner_grip.matrix_world.copy()
        root, parts = EP._banner_set(self.M, self.coll)
        for ob in [root] + parts:
            ob.name = 'bt_' + ob.name
        base0 = grip_w @ Vector((0, 0, -0.6))
        q0 = grip_w.to_quaternion()
        fall_dir = (push + Vector((0.35, 0.0, 0.0))).normalized()
        down_yaw = math.atan2(fall_dir.x, -fall_dir.y)
        q1 = Euler((0, 0, down_yaw + math.pi)).to_quaternion() @ Euler((math.radians(-90), 0, 0)).to_quaternion()   # lying, top away from him
        base1 = base0 + fall_dir * 1.1
        base1.z = WK.ground(base1.x, base1.y) + 0.04
        self.banner_land = base1 + q1 @ Vector((0, 0, 2.4))
        tb = B['land'] + 0.25
        for f in range(F(tr), F(tb) + 8):
            t = (f - 1) / FPS
            u = U.ease_in(U.inv(tr, tb, t), 2)                  # it topples, faster and faster
            bounce = 0.06 * math.sin(math.pi * U.inv(tb, tb + 0.3, t)) if t > tb else 0.0
            root.location = base0.lerp(base1, U.smooth(U.inv(tr, tb, t))) + Vector((0, 0, bounce))
            root.rotation_quaternion = q0.slerp(q1, u)
            root.keyframe_insert('location', frame=f)
            root.keyframe_insert('rotation_quaternion', frame=f)
        SD.show_objects(parts, tr, SD.T3['dawn'])
        for ob in held:
            ob.hide_render = False
            ob.keyframe_insert('hide_render', frame=F(tr) - 1)
            ob.hide_render = True
            ob.keyframe_insert('hide_render', frame=F(tr))
        sc.frame_set(1)
        self.cue(th - 0.05, 'stomp_close')
        self.cue(th + 0.1, 'bolt_impact')
        self.cue(tl, 'body_fall')
        self.cue(tb, 'banner_fall')
        self.cue(th + 0.15, 'visor_flicker')

    # ------------------------------------------------------------ B4/B5: the hero under the lead machine
    def _hero(self):
        C = self.st.hero
        J = C.J
        ts = B['stomp_hero']
        for f in range(F(AT), F(B['end']) + 1):
            t = (f - 1) / FPS
            fl = math.exp(-max(0.0, t - ts) * 2.5) * (1.0 if t > ts else 0.0)
            up = U.smooth(U.inv(B['look'], B['look'] + 0.8, t))
            J['spine'].rotation_euler = (0.18 * fl, 0, -0.12 * fl)
            J['head'].rotation_euler = (math.radians(-2) - 0.38 - 0.1 * up + 0.1 * fl, 0, -0.25 * fl)
            J['shoulder_L'].rotation_euler = (-0.9 * fl, math.radians(-9), 0)
            for nm in ('spine', 'head', 'shoulder_L'):
                J[nm].keyframe_insert('rotation_euler', frame=f)

    def _dust(self):
        """Puffs of ash where the feet slam down, and where the machine falls."""
        for k, (p, t0, r_max) in enumerate(((STOMP_BEARER, B['stomp_bearer'], 2.6), (STOMP_HERO, B['stomp_hero'], 2.8),
                                           (self.m3_crash, B['crash3'], 9.0))):
            ob = U.sphere(f'battle_dust{k}', 1.0, loc=p, coll=self.coll, segs=24, rings=12)
            ob.data.materials.append(self.M['dust'])
            ob.visible_shadow = False
            for f in range(F(t0), F(t0 + 4.0) + 1):
                t = (f - 1) / FPS - t0
                r = 0.3 + r_max * U.ease_out(min(1.0, t / 1.6), 3)
                ob.scale = (r, r, r * 0.5)
                ob.location = p + Vector((0, 0, 0.3 * r))
                ob['dens'] = 2.0 * math.exp(-t * 0.9)
                ob.keyframe_insert('scale', frame=f)
                ob.keyframe_insert('location', frame=f)
                ob.keyframe_insert('["dens"]', frame=f)
            SD.show_objects([ob], t0, t0 + 4.0)
            self.ch.bursts.append((t0, p + Vector((0, 0, 0.3)), 24 if k < 2 else 40, 7000 + k))

    def _sounds(self):
        c = self.cue
        c(B['run5'], 'armour_run', dur=1.4)
        c(B['cut'] - 0.2, 'blade_swing')
        c(B['cut'], 'clash_impact')
        c(B['fall3'], 'machine_rear')
        c(B['crash3'], 'machine_collapse')
        c(B['crash3'] + 0.1, 'debris_rain')
        c(B['fire'] - 0.4, 'machine_roar')
        c(B['fire'], 'laser_bolt')
        c(B['hit'], 'bolt_impact')
        c(B['down0'], 'body_fall')
        c(B['raise2'], 'banner_lift')
        c(B['stomp_bearer'], 'stomp_close')
        c(B['stomp_hero'], 'stomp_close')
        c(B['look'] + 0.4, 'machine_roar')
        c(AT, 'battle_din', dur=DUR)
