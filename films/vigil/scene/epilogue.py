# Act V, the standard: at dawn the kneeling hero rises, pulls the blade from the ash and sheathes it, walks to the
# fallen banner, lifts it upright and plants it on the crater rim. Reinforcements streak across the pale sky.
import math
import bpy
import bmesh
from mathutils import Vector, Euler, Matrix, Quaternion
from . import util as U
from . import planet as PL
from . import walk as WK
from . import stand as SD

FPS = 24
T5 = {'rise': 103.2, 'stood': 104.4, 'sheathe': 104.3, 'walk': 104.5, 'reach': 108.0, 'grab': 108.5, 'upright': 109.9, 'plant': 110.1,
      'release': 110.6, 'pods': 110.6, 'wide': 112.6, 'title': 118.0, 'end': 122.5}
def apply_insert(at, dur):
    for k, v in T5.items():
        if v >= at:
            T5[k] = v + dur


BANNER = Vector((PL.P0.x + 4.4, -11.6, 0.0))      # where the bearer's banner fell (outside the earlier dawn shots)
LYING_YAW = math.radians(-53.1)                    # the pole points away, (0.8, 0.6), so none of it shows in those shots


def F(t):
    return int(round(t * FPS)) + 1


def _banner_set(M, coll):
    """The fallen standard: a free banner (pole, crossbar, finial, gonfalon) under one empty, pole along +z."""
    root = bpy.data.objects.new('ep_banner', None)
    U.link(root, coll)
    root.rotation_mode = 'QUATERNION'
    pole = U.cylinder('ep_pole', 0.028, 3.6, loc=(0, 0, 1.8), coll=coll, mat=M['steel_dark'], verts=12)
    bar = U.cylinder('ep_crossbar', 0.022, 1.2, loc=(0, 0, 3.45), rot=(0, math.pi / 2, 0), coll=coll, mat=M['steel_dark'], verts=12)
    fin = U.box('ep_finial', (0.06, 0.06, 0.22), loc=(0, 0, 3.68), coll=coll, mat=M['inlay'], bevel=0.01)
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=24, y_segments=40, size=0.5)
    for v in bm.verts:
        v.co.x *= 1.05
        v.co.y *= 1.6
    uv = bm.loops.layers.uv.new()
    for fc in bm.faces:
        for l in fc.loops:
            l[uv].uv = (l.vert.co.x / 1.05 + 0.5, l.vert.co.y / 1.6 + 0.5)
    cloth = U.mesh_obj('ep_cloth', bm, coll, M['banner'])
    vg = cloth.vertex_groups.new(name='flutter')
    for v in cloth.data.vertices:
        vg.add([v.index], (0.8 - v.co.y) / 1.6, 'REPLACE')
    cloth.location = (0, -0.03, 3.45 - 0.82)
    cloth.rotation_euler = (math.pi / 2, 0, 0)
    for k, (h, w, spd, ux, uy) in enumerate(((0.08, 0.45, 0.10, False, True), (0.04, 0.3, 0.07, True, False))):
        wm = cloth.modifiers.new(f'wind{k}', 'WAVE')
        wm.use_x, wm.use_y = ux, uy
        wm.use_normal = True
        wm.height, wm.width, wm.speed, wm.narrowness = h, w, spd, 1.2
        wm.start_position_x, wm.start_position_y = -0.5, 0.8
        wm.vertex_group = 'flutter'
    sub = cloth.modifiers.new('smooth', 'SUBSURF')
    sub.levels, sub.render_levels = 0, 1
    for ob in (pole, bar, fin, cloth):
        ob.parent = root
    return root, [pole, bar, fin, cloth]


class Epilogue:
    def __init__(self, ch, M, coll, kneel, kneel_blade):
        self.ch, self.M, self.coll, self.K, self.kb = ch, M, coll, kneel, kneel_blade
        self.cue = ch.cue

    def bake(self, n):
        self._banner_objects()
        self._hero(n)
        self._reinforcements()
        self._line_arrives()
        self._sounds()

    def _line_arrives(self):
        """In the last wide: six soldiers walk out of the dawn haze towards the planted standard, visors lit."""
        from . import armour
        from .stand import show_between
        coll = bpy.data.collections.get('squad') or self.coll
        t0, t1 = T5['wide'] - 0.6, T5['title']
        for k in range(6):
            R = armour.build(self.M, coll, prefix=f'rein{k}', emblem=(k % 2 == 0))
            armour.set_glow(R, 1.0)
            a = (PL.P0.x + 31.0 + 2.6 * k, -15.5 + 1.9 * k)
            b = (PL.P0.x + 9.0 + 1.5 * k, -14.0 + 1.1 * k)
            g = WK.PathGait(a, b, t0 + 0.15 * k, 0.55, 0.9, 'R' if k % 2 else 'L')
            for f in range(F(t0) - 1, F(t1) + 1):
                WK.key_walk_path(R, g, (f - 1) / FPS, f)
            show_between(f'rein{k}', T5['wide'], T5['title'])

    def _banner_objects(self):
        root, parts = _banner_set(self.M, self.coll)
        self.banner = root
        gz = WK.ground(BANNER.x, BANNER.y)
        # lying in the ash: pole horizontal, pointing away from the hero's approach, cloth flat on the ground
        self.lying = Matrix.LocRotScale(Vector((BANNER.x, BANNER.y, gz + 0.04)),
                                        (Euler((0, 0, LYING_YAW)).to_quaternion() @ Euler((math.radians(-90), 0, 0)).to_quaternion()), (1, 1, 1))
        root.matrix_world = self.lying
        root.keyframe_insert('location', frame=1)
        root.keyframe_insert('rotation_quaternion', frame=1)
        for ob in parts:
            ob.hide_render = True
            ob.keyframe_insert('hide_render', frame=1)
            ob.hide_render = False
            ob.keyframe_insert('hide_render', frame=F(SD.T3['dawn']))

    def _hero(self, n):
        K, J = self.K, self.K.J
        t_rise, t_stood = T5['rise'], T5['stood']
        kneel_pose = {nm: Euler(J[nm].rotation_euler) for nm in J if nm != 'root'}
        root0 = J['root'].location.copy()
        stand_pose = {nm: Euler((0, 0, 0)) for nm in kneel_pose}
        for sd, s in (('L', 1), ('R', -1)):
            stand_pose[f'shoulder_{sd}'] = Euler((0, -s * math.radians(9), 0))
            stand_pose[f'elbow_{sd}'] = Euler((math.radians(-14), 0, 0))
        kx, ky = SD.KNEEL.x, SD.KNEEL.y
        gz = WK.ground(kx, ky)
        root_stand = Vector((kx, ky, gz + 0.11 + 0.97 - WK.SKEL_PELVIS))
        # where the hero stops: beside the pole's base, the base in front and to the left
        stop = BANNER + Vector((-0.75, -0.55, 0))
        g = WK.PathGait((kx, ky), (stop.x, stop.y), T5['walk'], 0.6, 0.75, 'R', yaw_from=0.0)
        self.gait = g
        self.stop = stop
        # the planted banner: upright, its base a little into the ash, just in front-left of where the hero stands
        plant_base = BANNER + Vector((-0.15, -0.95, 0))
        plant_base.z = WK.ground(plant_base.x, plant_base.y) - 0.45
        self.planted = Matrix.LocRotScale(plant_base, Euler((0, 0, g.yaw + math.radians(10))).to_quaternion(), (1, 1, 1))
        banner = self.banner
        for f in range(F(SD.T3['title']) - 1, n + 1):
            t = (f - 1) / FPS
            if t < T5['walk'] + 0.1:
                # rising from the kneel
                u = U.smoother(U.inv(t_rise, t_stood, t))
                for nm in kneel_pose:
                    a, b = kneel_pose[nm], stand_pose[nm]
                    J[nm].rotation_euler = (U.lerp(a.x, b.x, u), U.lerp(a.y, b.y, u), U.lerp(a.z, b.z, u))
                    J[nm].keyframe_insert('rotation_euler', frame=f)
                J['root'].location = root0.lerp(root_stand, u)
                J['root'].rotation_euler = (0, 0, 0)
                J['root'].keyframe_insert('location', frame=f)
                J['root'].keyframe_insert('rotation_euler', frame=f)
            else:
                def extra(J, t, f):
                    # reach down for the banner, lift it, plant it, let go
                    bend = U.smooth(U.inv(T5['reach'], T5['grab'], t)) * (1 - U.smooth(U.inv(T5['grab'], T5['upright'], t)))
                    hold = U.smooth(U.inv(T5['grab'] + 0.3, T5['upright'], t)) * (1 - U.smooth(U.inv(T5['release'], T5['release'] + 0.7, t)))
                    J['spine'].rotation_euler = (J['spine'].rotation_euler.x - 0.6 * bend, 0, J['spine'].rotation_euler.z)
                    sx = U.lerp(J['shoulder_L'].rotation_euler.x, -1.15, bend)
                    sx = U.lerp(sx, -0.5, hold)
                    ex = U.lerp(math.radians(-14), -0.25, bend)
                    ex = U.lerp(ex, -1.3, hold)
                    J['shoulder_L'].rotation_euler = (sx, U.lerp(math.radians(-9), -0.15, hold), 0)
                    J['elbow_L'].rotation_euler = (ex, 0, 0)
                    look = U.smooth(U.inv(T5['release'] - 0.2, T5['release'] + 1.0, t))
                    J['head'].rotation_euler = (math.radians(-2) + 0.25 * bend - 0.08 * look, 0, -0.5 * look)
                    for nm in ('spine', 'shoulder_L', 'elbow_L', 'head'):
                        J[nm].keyframe_insert('rotation_euler', frame=f)
                WK.key_walk_path(K, g, t, f, extra=extra)
        # the blade comes out of the ash with the arm, then slides back into the vambrace
        kb = self.kb
        kb.keyframe_insert('scale', frame=F(T5['sheathe']))
        kb.scale = (1, 1, 0.02)
        kb.keyframe_insert('scale', frame=F(T5['sheathe'] + 0.35))
        kb['glow'] = 0.5
        kb.keyframe_insert('["glow"]', frame=F(T5['sheathe']))
        kb['glow'] = 0.0
        kb.keyframe_insert('["glow"]', frame=F(T5['sheathe'] + 0.3))
        # the banner: lying until grabbed; lifted into the left fist; planted; stays
        sc = bpy.context.scene
        held = {}
        for f in range(F(T5['grab']), F(T5['plant']) + 1):
            sc.frame_set(f)
            w = J['wrist_L'].matrix_world
            fist = w @ Vector((0, 0, -0.10))
            yaw = J['root'].matrix_world.to_euler().z
            held[f] = Matrix.LocRotScale(fist - Vector((0, 0, 0.6)), Euler((0, 0, yaw + math.radians(10))).to_quaternion(), (1, 1, 1))
        sc.frame_set(1)
        l_loc, l_rot, _ = self.lying.decompose()
        p_loc, p_rot, _ = self.planted.decompose()
        for f in range(F(T5['grab']), F(T5['release'] + 0.2) + 1):
            t = (f - 1) / FPS
            if f in held:
                h_loc, h_rot, _ = held[f].decompose()
            u = U.smoother(U.inv(T5['grab'], T5['upright'], t))
            loc = l_loc.lerp(h_loc, u)
            rot = l_rot.slerp(h_rot, u)
            pl = U.smoother(U.inv(T5['upright'], T5['plant'] + 0.15, t))
            loc = loc.lerp(p_loc, pl)
            rot = rot.slerp(p_rot, pl)
            banner.location = loc
            banner.rotation_quaternion = rot
            banner.keyframe_insert('location', frame=f)
            banner.keyframe_insert('rotation_quaternion', frame=f)
        for s, t0, t1, a, b in g.steps:
            self.cue(t1 - 0.02, 'footstep')

    def _reinforcements(self):
        src = bpy.data.objects['pod_hull']
        trail_src = bpy.data.objects['pod_trail']
        for k, (x, y, dt) in enumerate(((160, -40, 1.0), (240, 30, 1.8), (120, 70, 2.7), (300, -90, 3.6), (200, 110, 4.4),
                                        (350, 10, 5.3), (140, -120, 6.1))):
            ti = T5['pods'] + dt                                  # (after the release, wherever inserts have put it)
            I = PL.P0 + Vector((x, y, PL.height(x, y)))
            path = Vector((-0.35 if k % 2 else -0.15, 0.45, 0.83)).normalized()
            root = bpy.data.objects.new(f'rpod{k}_root', None)
            U.link(root, self.coll)
            hull = bpy.data.objects.new(f'rpod{k}_hull', src.data)
            U.link(hull, self.coll)
            hull.parent = root
            tr = bpy.data.objects.new(f'rpod{k}_trail', trail_src.data)
            U.link(tr, self.coll)
            tr.parent = root
            tr.rotation_euler = (math.pi, 0, 0)
            tr.location = (0, 0, 3.7)
            tr['glow'] = 1.0
            tr.visible_shadow = False
            for f in range(F(T5['pods']) - 1, F(ti) + 1):
                t = (f - 1) / FPS
                root.location = I + path * 140.0 * (ti - t)
                root.rotation_euler = path.to_track_quat('Z', 'Y').to_euler()
                root.keyframe_insert('location', frame=f)
                root.keyframe_insert('rotation_euler', frame=f)
            SD.show_objects([hull, tr], T5['pods'], ti + 0.05)
            fl = U.point_light(f'rpod{k}_flash', 0.0, (1.0, 0.6, 0.3), I + Vector((0, 0, 8)), radius=4.0, coll=self.coll)
            for (tt, e) in ((ti - 0.05, 0.0), (ti, 6.0e6), (ti + 0.3, 6.0e5), (ti + 1.4, 0.0)):
                fl.data.energy = e
                fl.data.keyframe_insert('energy', frame=F(tt))
            self.cue(ti - 1.0, 'meteor_far')
            self.cue(ti + 0.6, 'impact_far')

    def _sounds(self):
        c = self.cue
        c(T5['rise'], 'armour_rise')
        c(T5['sheathe'], 'blade_retract')
        c(T5['grab'], 'banner_lift')
        c(T5['plant'], 'banner_plant')
        c(T5['upright'], 'banner_flap', dur=T5['title'] - T5['upright'])
        c(T5['wide'] + 0.3, 'march_far', dur=T5['title'] - T5['wide'] - 0.3)
        c(T5['title'], 'title_hit')
