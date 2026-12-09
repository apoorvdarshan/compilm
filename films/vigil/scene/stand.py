# Act III, the stand: more pods fall; six soldiers walk up into a line beside the hero on the crater rim; blades
# slide out of their forearms and ignite; the machines stalk out of the smoke; the line charges; the hero cuts
# down the first machine in a white-out. Act IV, the vigil: dawn; wrecks smoking; two of the line lie in the ash;
# the hero kneels, blade planted, visor dark. Then it flickers on.
import math
import zlib
import bpy
from mathutils import Vector, Euler, Matrix
from . import util as U
from .util import octo
from . import planet as PL
from . import walk as WK
from . import machine as MC
from . import armour
from . import drop as DR
from .materials import keyed_values

FPS = 24
T3 = {
    'pods': 64.0, 'squad': 68.0, 'blade_ecu': 74.0, 'hero_blade': 75.0, 'line': 77.0, 'squad_blades': 77.5, 'machines': 80.5,
    'charge': 85.0, 'clash': 89.5, 'raise': 89.7, 'swing': 90.35, 'flash': 90.65, 'dawn': 92.0, 'eye': 99.0, 'eye_on': 100.4,
    'title': 103.0, 'end': 107.5,
}
SQUAD_X = [-7.8, -5.2, -2.6, 2.6, 5.2, 7.8]
LINE_Y, CHARGE_Y = -7.0, -12.0
KNEEL = Vector((PL.P0.x + 0.0, -12.6, 0.0))
AMBIENT_TO = None      # dawn wind runs to here (default: 2 s after the title)


def apply_insert(at, dur):
    """Make room for an inserted scene: every beat from `at` on happens `dur` seconds later."""
    for k, v in T3.items():
        if v >= at:
            T3[k] = v + dur
TITLE_HIT = True
MACHINE_HALTS = {}      # machine index: time it stops advancing
MACHINE_STOMPS = {}     # machine index: {leg: (t_lift, t_slam, world point, t_release)}
MACHINE_SURGES = {}     # machine index: (time, new speed)
MACHINE_WARP = []       # [(at, dur)]: inserts during which the machines hold still and after which they carry on as before


def machine_clock(t):
    """The machines' own time at scene time t: held through every insert in MACHINE_WARP."""
    for at, dur in sorted(MACHINE_WARP, reverse=True):
        if t >= at + dur:
            t -= dur
        elif t >= at:
            t = at
    return t


def scene_time(tm):
    """The scene time at which the machines' clock reads tm (an event at an insert's start happens after it)."""
    for at, dur in sorted(MACHINE_WARP):
        if tm >= at:
            tm += dur
    return tm


def F(t):
    return int(round(t * FPS)) + 1


def show_between(prefix, t_show, t_hide=None):
    for ob in bpy.data.objects:
        if ob.name.startswith(prefix + '_') and ob.type not in ('EMPTY',):
            ob.hide_render = True
            ob.keyframe_insert('hide_render', frame=1)
            ob.hide_render = False
            ob.keyframe_insert('hide_render', frame=max(1, F(t_show)))
            if t_hide is not None:
                ob.hide_render = True
                ob.keyframe_insert('hide_render', frame=F(t_hide))


def show_objects(obs, t_show, t_hide=None):
    for ob in obs:
        ob.hide_render = True
        ob.keyframe_insert('hide_render', frame=1)
        ob.hide_render = False
        ob.keyframe_insert('hide_render', frame=max(1, F(t_show)))
        if t_hide is not None:
            ob.hide_render = True
            ob.keyframe_insert('hide_render', frame=F(t_hide))


def make_blade(rig, M, coll):
    """A long faceted blade along the outside of the right forearm; deployed by scaling out of the vambrace."""
    b = U.loft(f'{rig.prefix}_blade', [(0.0, octo(0.032, 0.09, 0.3)), (-0.18, octo(0.028, 0.135, 0.3)), (-0.95, octo(0.022, 0.115, 0.3)),
                                        (-1.18, octo(0.006, 0.02, 0.3))], coll=coll, mat=M['blade'])
    U.bevel(b, 0.003, 1)
    b.parent = rig.J['elbow_R']
    b.location = (-0.095, 0.0, -0.28)
    b.scale = (1, 1, 0.02)
    b['glow'] = 0.0
    return b


def key_blade(b, t_deploy, frames):
    for f in frames:
        t = (f - 1) / FPS
        u = U.ease_out(U.inv(t_deploy, t_deploy + 0.32, t), 3)
        b.scale = (1, 1, max(0.02, u))
        g = U.smooth(U.inv(t_deploy + 0.25, t_deploy + 0.8, t))
        if t_deploy + 0.25 < t < t_deploy + 0.6:
            g *= 0.6 + 0.4 * (1 if int(t * 30) % 3 else 0)
        b['glow'] = g * (0.9 + 0.1 * U.noise1(t * 5, 3))
        b.keyframe_insert('scale', frame=f)
        b.keyframe_insert('["glow"]', frame=f)


class Stand:
    def __init__(self, ch, M, coll, hero, P, W, rigs_coll):
        self.ch, self.M, self.coll, self.hero, self.P, self.W, self.rigs_coll = ch, M, coll, hero, P, W, rigs_coll
        self.cue = ch.cue

    def bake(self, n):
        self._pods()
        self._squad()
        self._hero()
        self._machines()
        self._clash()
        self._dawn(n)
        self._sounds()

    # ------------------------------------------------------------ the rest of the line falls from the sky
    def _pods(self):
        src = bpy.data.objects['pod_hull']
        trail_src = bpy.data.objects['pod_trail']
        for k, (x, y, ti) in enumerate(((-38, 95, 65.2), (22, 120, 65.9), (-12, 150, 66.5), (48, 105, 67.1), (-58, 135, 67.6))):
            I = PL.P0 + Vector((x, y, PL.height(x, y)))
            path = Vector((0.15 * (1 if k % 2 else -1), 0.55, 0.82)).normalized()
            root = bpy.data.objects.new(f'xpod{k}_root', None)
            U.link(root, self.coll)
            hull = bpy.data.objects.new(f'xpod{k}_hull', src.data)
            U.link(hull, self.coll)
            hull.parent = root
            tr = bpy.data.objects.new(f'xpod{k}_trail', trail_src.data)
            U.link(tr, self.coll)
            tr.parent = root
            tr.rotation_euler = (math.pi, 0, 0)
            tr.location = (0, 0, 3.7)
            tr['glow'] = 1.0
            tr.visible_shadow = False
            for f in range(F(64.0) - 1, F(ti) + 1):
                t = (f - 1) / FPS
                root.location = I + path * 120.0 * (ti - t)
                root.rotation_euler = path.to_track_quat('Z', 'Y').to_euler()
                root.keyframe_insert('location', frame=f)
                root.keyframe_insert('rotation_euler', frame=f)
            show_objects([hull, tr], 64.0, ti + 0.05)
            fl = U.point_light(f'xpod{k}_flash', 0.0, (1.0, 0.5, 0.2), I + Vector((0, 0, 6)), radius=3.0, coll=self.coll)
            for (tt, e) in ((ti - 0.05, 0.0), (ti, 4.0e6), (ti + 0.25, 4.0e5), (ti + 1.2, 0.0)):
                fl.data.energy = e
                fl.data.keyframe_insert('energy', frame=F(tt))
            self.cue(ti - 0.9, 'meteor_far')
            self.cue(ti + 0.35, 'impact_far')

    # ------------------------------------------------------------ the squad walks into the line, deploys, charges
    def _squad(self):
        M = self.M
        self.squad = []
        for i, dx in enumerate(SQUAD_X):
            R = armour.build(M, self.rigs_coll, prefix=f'sq{i}', emblem=(i % 2 == 0), crest=M['paint_red'] if i in (1, 4) else None)
            armour.set_glow(R, 1.0)
            b = make_blade(R, M, self.rigs_coll)
            x = PL.P0.x + dx
            y0 = -1.5 - 0.3 * abs(i - 2.5)
            g1 = WK.Gait(x, y0, WK.plan(x, y0, LINE_Y, 68.1 + 0.13 * i, 0.8, 0.72, 'R' if i % 2 else 'L'))
            ych = CHARGE_Y - 0.5 * ((i * 7) % 3)
            g2 = WK.Gait(x, LINE_Y, WK.plan(x, LINE_Y, ych, T3['charge'] + 0.1 * i, 0.55, 0.9, 'L' if i % 2 else 'R'))
            td = T3['squad_blades'] + 0.2 * i
            frames = range(F(67.9), F(T3['dawn']) + 1)

            def extra(J, t, f, td=td, bearer=(i == 2)):
                raise_ = U.smooth(U.inv(td + 0.2, td + 0.9, t))
                fwd = U.smooth(U.inv(T3['charge'] - 0.3, T3['charge'] + 0.3, t))
                J['shoulder_R'].rotation_euler = (U.lerp(J['shoulder_R'].rotation_euler.x, -0.45 - 0.25 * fwd, raise_), math.radians(9), 0)
                J['elbow_R'].rotation_euler = (U.lerp(math.radians(-14), -0.35, raise_), 0, 0)
                J['shoulder_R'].keyframe_insert('rotation_euler', frame=f)
                J['elbow_R'].keyframe_insert('rotation_euler', frame=f)
                J['head'].rotation_euler = (math.radians(-3), 0, 0.05 * U.noise1(t * 0.7, i + 40))
                J['head'].keyframe_insert('rotation_euler', frame=f)
                if bearer:   # carries the banner in the left fist
                    J['shoulder_L'].rotation_euler = (-0.5, -0.15, 0)
                    J['elbow_L'].rotation_euler = (-1.3, 0, 0)
                    J['shoulder_L'].keyframe_insert('rotation_euler', frame=f)
                    J['elbow_L'].keyframe_insert('rotation_euler', frame=f)

            for f in frames:
                t = (f - 1) / FPS
                WK.key_walk(R, g1 if t < T3['charge'] - 0.2 else g2, t, f, arms=True, extra=extra)
            key_blade(b, td, frames)
            if i == 2:
                self._banner(R)
            show_between(f'sq{i}', T3['squad'], T3['dawn'])
            self.squad.append((R, g1, g2))
            for s, t0, t1, a, bb in g1.steps + g2.steps:
                if (i + int(t1 * 10)) % 3 == 0:
                    self.cue(t1 - 0.02, 'footstep_far')
            self.cue(td, 'blade_far')

    def _banner(self, R):
        """A pole in the left fist, a crossbar, and a crimson gonfalon rippling in the wind (wave modifiers: functions of time)."""
        import bmesh
        M = self.M
        sc = bpy.context.scene
        sc.frame_set(F(72.0))
        wrist = R.J['wrist_L']
        fist = wrist.matrix_world @ Vector((0, 0, -0.10))
        p = R.prefix
        pole = U.cylinder(f'{p}_pole', 0.028, 3.6, loc=fist + Vector((0, 0, 1.2)), coll=self.rigs_coll, mat=M['steel_dark'], verts=12)
        bar = U.cylinder(f'{p}_crossbar', 0.022, 1.2, loc=fist + Vector((0, 0, 2.85)), rot=(0, math.pi / 2, 0), coll=self.rigs_coll, mat=M['steel_dark'], verts=12)
        fin = U.box(f'{p}_finial', (0.06, 0.06, 0.22), loc=fist + Vector((0, 0, 3.08)), coll=self.rigs_coll, mat=M['inlay'], bevel=0.01)
        bm = bmesh.new()
        bmesh.ops.create_grid(bm, x_segments=24, y_segments=40, size=0.5)
        for v in bm.verts:
            v.co.x *= 1.05
            v.co.y *= 1.6
        uv = bm.loops.layers.uv.new()
        for fc in bm.faces:
            for l in fc.loops:
                l[uv].uv = (l.vert.co.x / 1.05 + 0.5, l.vert.co.y / 1.6 + 0.5)
        cloth = U.mesh_obj(f'{p}_banner', bm, self.rigs_coll, M['banner'])
        vg = cloth.vertex_groups.new(name='flutter')
        for v in cloth.data.vertices:
            vg.add([v.index], (0.8 - v.co.y) / 1.6, 'REPLACE')
        cloth.location = fist + Vector((0, -0.03, 2.85 - 0.82))
        cloth.rotation_euler = (math.pi / 2, 0, 0)
        for k, (h, w, spd, ux, uy) in enumerate(((0.07, 0.45, 0.10, False, True), (0.035, 0.3, 0.07, True, False))):
            wm = cloth.modifiers.new(f'wind{k}', 'WAVE')
            wm.use_x, wm.use_y = ux, uy
            wm.use_normal = True
            wm.height, wm.width, wm.speed, wm.narrowness = h, w, spd, 1.2
            wm.start_position_x, wm.start_position_y = -0.5, 0.8
            wm.vertex_group = 'flutter'
        sub = cloth.modifiers.new('smooth', 'SUBSURF')
        sub.levels, sub.render_levels = 0, 1
        grip = bpy.data.objects.new(f'{p}_grip', None)   # between the fist and the banner, so it can be kept upright
        U.link(grip, self.rigs_coll)
        grip.location = fist
        grip.rotation_mode = 'XYZ'
        bpy.context.view_layer.update()
        U.parent_keep(grip, wrist)
        bpy.context.view_layer.update()
        for ob in (pole, bar, fin, cloth):
            U.parent_keep(ob, grip)
        R.banner_grip = grip
        sc.frame_set(1)

    # ------------------------------------------------------------ the hero: steps up to the line, blade, charge, the cut
    def _hero(self):
        C = self.hero
        J = C.J
        M = self.M
        x = PL.P0.x
        b = make_blade(C, M, self.rigs_coll)
        self.hero_blade = b
        g1 = WK.Gait(x, -3.75, WK.plan(x, -3.75, LINE_Y, 68.6, 0.8, 0.7, 'R'))
        g2 = WK.Gait(x, LINE_Y, WK.plan(x, LINE_Y, CHARGE_Y, T3['charge'], 0.55, 0.9, 'R'))
        self.hero_g = (g1, g2)
        frames = range(F(64.0), F(T3['dawn']) + 1)

        def extra(J, t, f):
            show = U.smooth(U.inv(T3['hero_blade'] + 0.2, T3['hero_blade'] + 1.0, t))
            fwd = U.smooth(U.inv(T3['charge'] - 0.3, T3['charge'] + 0.3, t))
            sx = U.lerp(J['shoulder_R'].rotation_euler.x, -0.4 - 0.3 * fwd, show)
            ex = U.lerp(math.radians(-14), -0.35, show)
            # the cut: raise high, then swing down and across
            r = U.smooth(U.inv(T3['raise'], T3['raise'] + 0.55, t))
            s = U.ease_in(U.inv(T3['swing'], T3['swing'] + 0.27, t), 2)
            sx = U.lerp(sx, -2.75, r)
            sx = U.lerp(sx, -0.25, s)
            ex = U.lerp(ex, -0.55, r)
            ex = U.lerp(ex, -0.1, s)
            J['shoulder_R'].rotation_euler = (sx, math.radians(9) + 0.35 * s, -0.3 * s)
            J['elbow_R'].rotation_euler = (ex, 0, 0)
            look = U.smooth(U.inv(T3['charge'] + 3.4, T3['charge'] + 4.4, t))
            J['head'].rotation_euler = (math.radians(-2) - 0.38 * look, 0, math.radians(5.6) * (1 - U.smooth(U.inv(64.0, 66.0, t))))
            J['spine'].rotation_euler = (J['spine'].rotation_euler.x + 0.15 * s - 0.08 * r, 0, J['spine'].rotation_euler.z + 0.35 * s - 0.2 * r)
            for nm in ('shoulder_R', 'elbow_R', 'head', 'spine'):
                J[nm].keyframe_insert('rotation_euler', frame=f)

        for f in frames:
            t = (f - 1) / FPS
            WK.key_walk(C, g1 if t < T3['charge'] - 0.2 else g2, t, f, arms=True, extra=extra)
        key_blade(b, T3['hero_blade'], frames)
        for o in C.glows:   # visor and vents stay lit through the stand
            o['glow'] = 1.15
            o.keyframe_insert('["glow"]', frame=F(64.0))
        # the hero (and its blade) leave at the cut to dawn; a kneeling double takes over
        show_between(C.prefix, DR.T2['impact'] + 2 / FPS, T3['dawn'])
        for s, t0, t1, a, bb in g1.steps + g2.steps:
            self.cue(t1 - 0.02, 'footstep')
            self.cue(t0 + 0.05, 'servo_step')

    # ------------------------------------------------------------ the machines
    def _machines(self):
        M = self.M
        specs = [(-0.8, -91.5, 3.0, 1.3, (machine_clock(T3['clash'] + 0.1), machine_clock(T3['clash'] + 0.75))), (-30, -112, 2.8, 1.4, None), (-15, -127, 3.1, 1.25, None),
                 (14, -104, 2.9, 1.35, None), (27, -121, 3.0, 1.3, None), (43, -133, 2.7, 1.45, None), (-46, -129, 2.9, 1.3, None)]
        halts = MACHINE_HALTS
        self.stalks = []
        for k, (dx, y0, sp, per, rear) in enumerate(specs):
            Wm = MC.build(M, self.coll, f'm{k}')
            st = MC.Stalk(Wm, PL.P0.x + dx, y0, 64.0, sp, per, rear, halt=halts.get(k), stomps=MACHINE_STOMPS.get(k), surge=MACHINE_SURGES.get(k))
            for f in range(F(63.9), F(T3['dawn']) + 1):
                st.key(machine_clock((f - 1) / FPS), f)
            show_between(f'm{k}', 64.0, T3['dawn'])
            for e in Wm['eyes']:
                for f in range(F(64.0), F(T3['dawn']) + 1, 3):
                    t = (f - 1) / FPS
                    e['glow'] = 0.8 + 0.4 * U.noise1(t * 3, k + 60)
                    e.keyframe_insert('["glow"]', frame=f)
            self.stalks.append(st)
        lead = self.stalks[0]
        for tl, leg in lead.plants(machine_clock(78.0), machine_clock(T3['clash'] + 0.1)):
            self.cue(scene_time(tl), 'machine_step')
        self.cue(T3['machines'] + 0.3, 'machine_roar')
        self.cue(T3['charge'] + 1.4, 'machine_roar')

    # ------------------------------------------------------------ the clash: the cut, then light
    def _clash(self):
        g2 = self.hero_g[1]
        p = g2.pelvis(T3['flash']) + Vector((0, -1.6, 2.6))
        lt = U.point_light('clash_light', 0.0, (1.0, 0.95, 0.9), p, radius=1.0, coll=self.coll)
        for (tt, e) in ((T3['flash'] - 0.05, 0.0), (T3['flash'], 5.0e6), (T3['flash'] + 0.3, 2.0e6), (T3['flash'] + 0.95, 0.0)):
            lt.data.energy = e
            lt.data.keyframe_insert('energy', frame=F(tt))
        core = U.sphere('clash_core', 1.0, loc=p, coll=self.coll, mat=self.M['title_white'], segs=32, rings=16)
        core.visible_shadow = False
        for (tt, s, g) in ((T3['flash'], 0.1, 0.0), (T3['flash'] + 0.06, 0.6, 60.0), (T3['flash'] + 0.45, 9.0, 60.0), (T3['dawn'] - 0.3, 14.0, 60.0)):
            core.scale = (s, s, s)
            core['glow'] = g
            core.keyframe_insert('scale', frame=F(tt))
            core.keyframe_insert('["glow"]', frame=F(tt))
        show_objects([core], T3['flash'], T3['dawn'])
        self.ch.bursts.append((T3['flash'], p - Vector((0, 0, 1.2)), 70, 4242))

    # ------------------------------------------------------------ dawn: wrecks, the fallen, the kneeling hero
    def _dawn(self, n):
        M = self.M
        td = T3['dawn']
        for nd in keyed_values('dawn'):
            nd.outputs[0].default_value = 0.0
            nd.outputs[0].keyframe_insert('default_value', frame=F(td) - 1)
            nd.outputs[0].default_value = 1.0
            nd.outputs[0].keyframe_insert('default_value', frame=F(td))
        sun = bpy.data.objects['dead_sun']
        sd = sun.data
        sd.keyframe_insert('energy', frame=F(td) - 1)
        sd.keyframe_insert('color', frame=F(td) - 1)
        sun.keyframe_insert('rotation_euler', frame=F(td) - 1)
        sd.energy = 2.6
        sd.color = (1.0, 0.80, 0.58)
        sun.rotation_euler = Vector((-0.97, -0.05, -0.16)).to_track_quat('-Z', 'Y').to_euler()   # low, from +x
        sd.keyframe_insert('energy', frame=F(td))
        sd.keyframe_insert('color', frame=F(td))
        sun.keyframe_insert('rotation_euler', frame=F(td))
        for nm in ('enemy', 'embers'):
            ob = bpy.data.objects[nm]
            ob.hide_render = False
            ob.keyframe_insert('hide_render', frame=1)
            ob.hide_render = True
            ob.keyframe_insert('hide_render', frame=F(td))
        # wrecks
        wrecks = []
        gz = WK.ground
        hull = bpy.data.objects['m0_hull'].data
        for k, (x, y, rot) in enumerate(((-1.0, -17.5, (0.28, -0.5, 0.6)), (-21, -41, (0.1, 0.4, 2.2)), (19, -55, (-0.2, -0.3, 4.0)))):
            w = bpy.data.objects.new(f'wreck{k}_hull', hull)
            U.link(w, self.coll)
            w.location = Vector((PL.P0.x + x, y, gz(PL.P0.x + x, y) + 0.8))
            w.rotation_euler = rot
            wrecks.append(w)
            for j, (leg, dx, dy, a) in enumerate((('FL', 3.5, 2.0, 0.3), ('BR', -4.0, -3.0, 2.0), ('FR', 6.0, -1.0, 1.1))):
                src = bpy.data.objects[f'm0_{leg}_lo'].data if j != 1 else bpy.data.objects[f'm0_{leg}_up'].data
                lg = bpy.data.objects.new(f'wreck{k}_leg{j}', src)
                U.link(lg, self.coll)
                px, py = PL.P0.x + x + dx, y + dy
                lg.location = Vector((px, py, gz(px, py) + 0.15))
                lg.rotation_euler = (math.pi / 2 - 0.08, 0, a + k)
                wrecks.append(lg)
            sm = U.cylinder(f'wreck{k}_smoke', 1.0, 2.0, loc=w.location + Vector((0, 0, 6.0)), coll=self.coll, verts=16)
            sm.data.materials.append(M['smoke'])
            sm.scale = (2.4, 2.4, 6.5)
            sm['dens'] = 0.55
            sm.visible_shadow = False
            wrecks.append(sm)
        show_objects(wrecks, td)
        # the fallen: two of the line, on their backs in the ash
        for k, (x, y, yaw, legs) in enumerate(((-3.6, -14.2, 0.7, (-0.5, 0.9)), (3.4, -16.0, -2.3, (-0.2, 0.3)))):
            R = armour.build(M, self.rigs_coll, prefix=f'fallen{k}', emblem=False)
            armour.set_glow(R, 0.0)
            px, py = PL.P0.x + x, y
            R.J['root'].location = (px, py, gz(px, py) + 0.30)
            R.J['root'].rotation_euler = (-math.pi / 2 + 0.06, 0.0, yaw)
            R.J['hip_R'].rotation_euler = (legs[0], 0, 0)
            R.J['knee_R'].rotation_euler = (legs[1], 0, 0)
            R.J['shoulder_L'].rotation_euler = (0, -0.6, 0)
            R.J['shoulder_R'].rotation_euler = (-0.3, 0.9, 0)
            R.J['head'].rotation_euler = (0, 0, 0.6 - k)
            show_between(f'fallen{k}', td)
        # the hero, kneeling, blade planted
        K = armour.build(M, self.rigs_coll, prefix='kneel')
        kb = make_blade(K, M, self.rigs_coll)
        self.kneel_blade = kb
        kb.scale = (1, 1, 1)
        J = K.J
        pose = {'hip_L': (-1.36, 0, 0), 'knee_L': (1.32, 0, 0), 'ankle_L': (0.04, 0, 0), 'hip_R': (-0.12, 0, 0), 'knee_R': (1.62, 0, 0),
                'ankle_R': (0.55, 0, 0), 'spine': (-0.26, 0, 0), 'chest': (-0.08, 0, 0), 'neck': (0.18, 0, 0), 'head': (0.42, 0, 0),
                'shoulder_L': (-0.95, -0.15, 0.1), 'elbow_L': (-1.05, 0, 0), 'shoulder_R': (-0.62, 0.12, 0.0), 'elbow_R': (-0.25, 0, 0)}
        for nm, r in pose.items():
            J[nm].rotation_euler = r
        J['root'].location = KNEEL
        bpy.context.view_layer.update()
        kr = J['knee_R'].matrix_world.translation
        al = J['ankle_L'].matrix_world.translation
        dz = max(gz(kr.x, kr.y) + 0.09 - kr.z, gz(al.x, al.y) + 0.11 - al.z)
        J['root'].location.z += dz
        bpy.context.view_layer.update()
        # bring the blade's tip into the ash in front: adjust the right shoulder until the tip is just under the surface
        best = None
        for k in range(40):
            a = -0.2 - k * 0.03
            J['shoulder_R'].rotation_euler.x = a
            bpy.context.view_layer.update()
            tip = kb.matrix_world @ Vector((0, 0, -1.18))
            err = abs(tip.z - (gz(tip.x, tip.y) - 0.18))
            if best is None or err < best[0]:
                best = (err, a)
        J['shoulder_R'].rotation_euler.x = best[1]
        self.kneel = K
        for f in range(F(td), n + 1, 2):   # breathing; the head lifts a little when the visor comes back
            t = (f - 1) / FPS
            up = U.smooth(U.inv(T3['eye_on'] + 0.3, T3['eye_on'] + 2.2, t))
            J['head'].rotation_euler = (0.42 - 0.22 * up + 0.015 * math.sin(2 * math.pi * t / 3.6), 0, 0)
            J['chest'].rotation_euler = (-0.08 + 0.012 * math.sin(2 * math.pi * t / 3.6), 0, 0)
            J['head'].keyframe_insert('rotation_euler', frame=f)
            J['chest'].keyframe_insert('rotation_euler', frame=f)
        on = T3['eye_on']
        for o in K.glows + [kb]:
            vis = 'visor' in o.name
            for (tt, v) in ((td, 0.0), (on, 0.0), (on + 0.08, 0.7), (on + 0.16, 0.0), (on + 0.5, 0.0), (on + 0.58, 0.9), (on + 0.7, 0.2),
                            (on + 0.9, 1.0), (T3['title'], 1.0)):
                o['glow'] = v if vis else v * 0.5
                o.keyframe_insert('["glow"]', frame=F(tt))
        show_between('kneel', td)

    def _sounds(self):
        c = self.cue
        c(T3['charge'] - 0.4, 'war_horn')
        c(T3['charge'], 'armour_run', dur=4.4)
        c(T3['hero_blade'], 'blade_deploy')
        c(T3['hero_blade'] + 0.3, 'blade_hum', dur=T3['dawn'] - T3['hero_blade'] - 0.3)
        c(T3['clash'] + 0.1, 'machine_rear')
        c(T3['raise'], 'blade_raise')
        c(T3['swing'], 'blade_swing')
        c(T3['flash'] - 0.02, 'clash_impact')
        c(T3['flash'] + 0.05, 'whiteout')
        c(T3['dawn'], 'dawn_wind', dur=(AMBIENT_TO or T3['title'] + 2.0) - T3['dawn'])
        c(T3['dawn'] + 3.2, 'metal_creak')
        c(T3['eye_on'], 'visor_flicker')
        c(T3['eye_on'] + 0.85, 'power_up_soft')
        if TITLE_HIT:
            c(T3['title'], 'title_hit')
