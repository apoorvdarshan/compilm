# The standard: on the launch deck the bearer walks at the head of the host with the banner raised in his left fist,
# the crimson gonfalon rippling in the vents' draft, the columns coming on behind him. Introduces the banner that is held
# high in the battle, falls with him, and is raised again. A third shot of the march's scene (march.blend, 7.0-11.0 s),
# cut in after the march.
import math
import bpy
import bmesh
from mathutils import Vector
from . import util as U
from . import walk as WK
from . import armour
from . import march as K

FPS = 24
T0, T1 = 7.0, 11.0
X = 0.0                       # between the two middle columns
LEAD = 2.4                    # metres ahead of the front rank


def F(t):
    return int(round(t * FPS)) + 1


def front(t):
    return -9.5 - K.SPEED * t


def bearer_y(t):
    return front(t) - LEAD


def banner(R, M, coll, f_ref):
    """Pole, crossbar, finial and a crimson gonfalon rippling in the draft (wave modifiers), held in the left fist."""
    sc = bpy.context.scene
    sc.frame_set(f_ref)
    wrist = R.J['wrist_L']
    fist = wrist.matrix_world @ Vector((0, 0, -0.10))
    p = R.prefix
    pole = U.cylinder(f'{p}_pole', 0.028, 3.6, loc=fist + Vector((0, 0, 1.2)), coll=coll, mat=M['steel_dark'], verts=12)
    bar = U.cylinder(f'{p}_crossbar', 0.022, 1.2, loc=fist + Vector((0, 0, 2.85)), rot=(0, math.pi / 2, 0), coll=coll, mat=M['steel_dark'], verts=12)
    fin = U.box(f'{p}_finial', (0.06, 0.06, 0.22), loc=fist + Vector((0, 0, 3.08)), coll=coll, mat=M['inlay'], bevel=0.01)
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=24, y_segments=40, size=0.5)
    for v in bm.verts:
        v.co.x *= 1.05
        v.co.y *= 1.6
    uv = bm.loops.layers.uv.new()
    for fc in bm.faces:
        for lp in fc.loops:
            lp[uv].uv = (lp.vert.co.x / 1.05 + 0.5, lp.vert.co.y / 1.6 + 0.5)
    cloth = U.mesh_obj(f'{p}_banner', bm, coll, M['banner'])
    vg = cloth.vertex_groups.new(name='flutter')
    for v in cloth.data.vertices:
        vg.add([v.index], (0.8 - v.co.y) / 1.6, 'REPLACE')
    cloth.location = fist + Vector((0, -0.03, 2.85 - 0.82))
    cloth.rotation_euler = (math.pi / 2, 0, 0)
    for k, (h, w, spd, ux, uy) in enumerate(((0.08, 0.45, 0.12, False, True), (0.04, 0.3, 0.08, True, False))):
        wm = cloth.modifiers.new(f'wind{k}', 'WAVE')
        wm.use_x, wm.use_y = ux, uy
        wm.use_normal = True
        wm.height, wm.width, wm.speed, wm.narrowness = h, w, spd, 1.2
        wm.start_position_x, wm.start_position_y = -0.5, 0.8
        wm.vertex_group = 'flutter'
    sub = cloth.modifiers.new('smooth', 'SUBSURF')
    sub.levels, sub.render_levels = 0, 1
    grip = bpy.data.objects.new(f'{p}_grip', None)
    U.link(grip, coll)
    grip.location = fist
    bpy.context.view_layer.update()
    U.parent_keep(grip, wrist)
    bpy.context.view_layer.update()
    for ob in (pole, bar, fin, cloth):
        U.parent_keep(ob, grip)
    sc.frame_set(1)
    return pole, cloth


def bake(M, coll):
    """The bearer, walking in step with the host at its head. Returns his cues (seconds from the start of the shot)."""
    ground = WK.ground
    WK.ground = lambda x, y: 0.0          # the deck is flat
    try:
        R = armour.build(M, coll, prefix='bearer', emblem=True)
        armour.set_glow(R, 1.0)
        t_a, t_b = T0 - 1.2, T1 + 0.3
        g = WK.PathGait((X, bearer_y(t_a)), (X, bearer_y(t_b)), t_a, K.CYCLE / 2, K.STEP, 'R')

        def extra(J, t, f):
            J['shoulder_L'].rotation_euler = (-0.5, -0.15, 0)
            J['elbow_L'].rotation_euler = (-1.3, 0, 0)
            J['shoulder_L'].keyframe_insert('rotation_euler', frame=f)
            J['elbow_L'].keyframe_insert('rotation_euler', frame=f)
            J['head'].rotation_euler = (math.radians(-2), 0, 0.03 * U.noise1(t * 0.6, 7))
            J['head'].keyframe_insert('rotation_euler', frame=f)

        for f in range(F(t_a), F(t_b) + 1):
            WK.key_walk_path(R, g, (f - 1) / FPS, f, extra=extra)
        banner(R, M, coll, F(T0))
    finally:
        WK.ground = ground
    for ob in bpy.data.objects:                # he is only in this shot
        if ob.name.startswith('bearer_') and ob.type != 'EMPTY':
            ob.hide_render = True
            ob.keyframe_insert('hide_render', frame=1)
            ob.hide_render = False
            ob.keyframe_insert('hide_render', frame=F(T0) - 1)
    # a soft cold light from ahead of him, so he reads against the deck (only in this shot)
    ld = bpy.data.lights.new('bearer_fill', 'AREA')
    ld.size, ld.color = 1.6, (0.82, 0.86, 1.0)
    lt = bpy.data.objects.new('bearer_fill', ld)
    U.link(lt, coll)
    for f in range(F(T0) - 1, F(T1) + 2):
        t = (f - 1) / FPS
        lt.location = (X + 1.1, bearer_y(t) - 2.4, 2.9)
        lt.rotation_euler = (math.radians(50), 0, math.radians(23))       # facing +y and down, onto him
        lt.keyframe_insert('location', frame=f)
        lt.keyframe_insert('rotation_euler', frame=f)
    for (f, e) in ((F(T0) - 2, 0.0), (F(T0) - 1, 260.0), (F(T1) + 1, 260.0)):
        ld.energy = e
        ld.keyframe_insert('energy', frame=f)
    cues = [dict(t=0.0, name='march_host', dur=T1 - T0), dict(t=0.0, name='alarm_beeps', dur=T1 - T0), dict(t=0.0, name='banner_flap', dur=T1 - T0)]
    for s, a, b, p0, p1 in g.steps:
        if T0 <= b - 0.02 < T1:
            cues.append(dict(t=round(b - 0.02 - T0, 3), name='footstep'))
    return R, cues
