# The horde: the red lights on the horizon are eyes. Through the smoke, hundreds of the spider-walkers stalk across the
# plain towards the crater, a wall of them under the burning sky. Built as its own scene (horde.blend) on the dead world
# and cut in after the horizon, before the pods of the line come down.
#
# Like the march, a flipbook: one walker's stalking stride is baked into 32 meshes (one per frame of a 4/3 s stride, each
# about its body's ground point); geometry nodes move every walker forward, drop it onto the terrain by raycast and
# pick its mesh from scene time and its own phase.
import math
import random
import bpy
import bmesh
from mathutils import Vector
from . import util as U
from . import machine as MC
from . import walk as WK
from . import planet as PL
from .nodes import new

FPS = 24
DURATION = 7.0
SHOTS = [('H1_wall', 0.0, 3.5), ('H2_front', 3.5, 7.0)]
PERIOD = 4.0 / 3.0
NPOSE = 32
SPEED = 3.0


def F(t):
    return int(round(t * FPS)) + 1


def materials(M):
    m, g = new('eye_on')
    em = g.node('ShaderNodeEmission', Color=(1.0, 0.06, 0.02))
    em.inputs['Strength'].default_value = 30.0
    g.output(em)
    M['eye_on'] = m


def bake_stride(M, poses_coll):
    """32 meshes of a walker's stride, each about its body's ground point; eyes lit. In a collection never rendered."""
    real_ground = WK.ground
    WK.ground = lambda x, y: 0.0
    tmp = U.collection('walker_tmp')
    W = MC.build(M, tmp, name='wtmp')
    st = MC.Stalk(W, 0.0, 0.0, 0.0, speed=SPEED, period=PERIOD)
    t_base = 4.0 * PERIOD
    sc = bpy.context.scene
    for k in range(NPOSE):
        st.key(t_base + PERIOD * k / NPOSE, k + 1)
    remap = {M['lamp_red'].name: M['eye_on']}
    parts = [o for o in bpy.data.objects if o.name.startswith('wtmp_') and o.type == 'MESH']
    for k in range(NPOSE):
        sc.frame_set(k + 1)
        dg = bpy.context.evaluated_depsgraph_get()
        body = W['root'].matrix_world.translation
        base = Vector((body.x, st.ypos(t_base + PERIOD * k / NPOSE), 0.0))
        bm, mats = bmesh.new(), []
        for ob in parts:
            me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
            mw = ob.matrix_world.copy()
            mw.translation -= base
            me.transform(mw)
            idx = []
            for m in me.materials:
                m = remap.get(m.name, m) if m else m
                if m not in mats:
                    mats.append(m)
                idx.append(mats.index(m))
            for p in me.polygons:
                p.material_index = idx[p.material_index] if idx else 0
            bm.from_mesh(me)
            bpy.data.meshes.remove(me)
        me = bpy.data.meshes.new(f'wstride_{k:02d}')
        bm.to_mesh(me)
        bm.free()
        for m in mats:
            me.materials.append(m)
        ob = bpy.data.objects.new(f'wstride_{k:02d}', me)
        poses_coll.objects.link(ob)
    for ob in [o for o in bpy.data.objects if o.name.startswith('wtmp_')]:
        bpy.data.objects.remove(ob)
    bpy.data.collections.remove(tmp)
    WK.ground = real_ground


def horde(coll, poses_coll, ground_ob, n=170, seed=12):
    """Walkers spread over the plain beyond the crater (relative to the impact point), stalking towards it."""
    rnd = random.Random(seed)
    pts, ph = [], []
    for i in range(n):
        while True:
            x = rnd.uniform(-330.0, 330.0)
            y = rnd.uniform(-620.0, -205.0)
            if all((x - a) ** 2 + (y - b) ** 2 > 22.0 ** 2 for a, b, *_ in pts):
                break
        pts.append((x, y, 0.0))
        ph.append(rnd.random())
    me = bpy.data.meshes.new('horde_pts')
    me.from_pydata(pts, [], [])
    a = me.attributes.new('ph', 'FLOAT', 'POINT')
    a.data.foreach_set('value', ph)
    ob = bpy.data.objects.new('horde', me)
    U.link(ob, coll)
    ob.location = PL.P0
    ng = bpy.data.node_groups.new('horde', 'GeometryNodeTree')
    ng.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry')
    ng.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    N, L = ng.nodes, ng.links
    gi, go = N.new('NodeGroupInput'), N.new('NodeGroupOutput')
    time = N.new('GeometryNodeInputSceneTime').outputs['Seconds']

    def m(op, a, b=None):
        nd = N.new('ShaderNodeMath')
        nd.operation = op
        for i, v in enumerate((a, b)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                nd.inputs[i].default_value = v
            else:
                L.new(v, nd.inputs[i])
        return nd.outputs[0]

    na = N.new('GeometryNodeInputNamedAttribute')
    na.data_type = 'FLOAT'
    na.inputs['Name'].default_value = 'ph'
    pos = N.new('GeometryNodeInputPosition')
    sep = N.new('ShaderNodeSeparateXYZ')
    L.new(pos.outputs[0], sep.inputs[0])
    # forward along +y, then down onto the ground by a ray cast from high above
    above = N.new('ShaderNodeCombineXYZ')
    L.new(sep.outputs[0], above.inputs['X'])
    L.new(m('ADD', sep.outputs[1], m('MULTIPLY', time, SPEED)), above.inputs['Y'])
    above.inputs['Z'].default_value = 400.0
    gi_info = N.new('GeometryNodeObjectInfo')
    gi_info.inputs['Object'].default_value = ground_ob
    gi_info.transform_space = 'RELATIVE'
    rc = N.new('GeometryNodeRaycast')
    L.new(gi_info.outputs['Geometry'], rc.inputs['Target Geometry'])
    L.new(above.outputs[0], rc.inputs['Source Position'])
    rc.inputs['Ray Direction'].default_value = (0.0, 0.0, -1.0)
    rc.inputs['Ray Length'].default_value = 1000.0
    sp = N.new('GeometryNodeSetPosition')
    L.new(gi.outputs[0], sp.inputs['Geometry'])
    L.new(rc.outputs['Hit Position'], sp.inputs['Position'])
    idx = m('FLOOR', m('MULTIPLY', m('FRACT', m('ADD', m('DIVIDE', time, PERIOD), na.outputs['Attribute'])), NPOSE))
    ci = N.new('GeometryNodeCollectionInfo')
    ci.inputs['Collection'].default_value = poses_coll
    ci.inputs['Separate Children'].default_value = True
    ci.inputs['Reset Children'].default_value = True
    io = N.new('GeometryNodeInstanceOnPoints')
    L.new(sp.outputs['Geometry'], io.inputs['Points'])
    L.new(ci.outputs[0], io.inputs['Instance'])
    io.inputs['Pick Instance'].default_value = True
    L.new(idx, io.inputs['Instance Index'])
    L.new(io.outputs['Instances'], go.inputs[0])
    mod = ob.modifiers.new('horde', 'NODES')
    mod.node_group = ng
    return ob, pts


def cues():
    return [dict(t=0.0, name='horde_distant', dur=DURATION), dict(t=0.2, name='machine_roar'), dict(t=1.4, name='machine_step'),
            dict(t=2.3, name='machine_step'), dict(t=3.5, name='war_horn'), dict(t=3.9, name='machine_step'), dict(t=4.6, name='machine_step'),
            dict(t=5.3, name='machine_step'), dict(t=5.9, name='machine_roar'), dict(t=6.1, name='machine_step')]
