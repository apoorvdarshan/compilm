# The march: the klaxon sounds and the host files down the launch deck to the drop pods, four columns in step between
# two rows of pods with their hatches open and red light inside, beacons turning overhead. Built as its own scene
# (march.blend) and cut in after the klaxon, before the cabin.
#
# Walking hundreds of figures: one soldier's stride is baked at 24 moments into 24 meshes (one per frame of a one-second
# stride, each about its own pelvis); geometry nodes carry each soldier down the deck at walking speed and pick, from
# scene time, the mesh for that moment of the stride. A flipbook, so every soldier walks without a rig of his own.
import math
import random
import bpy
import bmesh
from mathutils import Vector
from . import util as U
from . import armour
from . import walk as WK
from .nodes import new

FPS = 24
DURATION = 7.0
SHOTS = [('K1_boots', 0.0, 3.5), ('K2_deck', 3.5, 7.0)]
CYCLE = 1.0                  # one stride (two steps), seconds
NPOSE = 24                   # one pose per frame of it
STEP = 0.75
SPEED = 2 * STEP / CYCLE     # m/s
COLS = (-3.6, -1.2, 1.2, 3.6)
ROWS = 34
GAP = 1.55                   # between soldiers in a column
POD_X, POD_PITCH = 9.5, 4.2


def F(t):
    return int(round(t * FPS)) + 1


def materials(M):
    M['visor_on'] = _const_glow('visor_on', (1.0, 0.50, 0.18), (1.0, 0.80, 0.55), 7.0)
    M['vent_on'] = _const_glow('vent_on', (1.0, 0.34, 0.08), (1.0, 0.62, 0.30), 6.0)
    m, g = new('beacon')                                     # a red beacon whose light turns: bright on one side, rotating
    co = g.coords('Object')
    sep = g.node('ShaderNodeSeparateXYZ')
    g.link(co, sep.inputs[0])
    t = g.node('ShaderNodeValue')
    t.label = 'flow'
    ang = g.math('ARCTAN2', sep.outputs[1], sep.outputs[0])
    beam = g.math('POWER', g.math('MAXIMUM', g.math('COSINE', g.math('SUBTRACT', ang, g.math('MULTIPLY', t.outputs[0], 40.0))), 0.0), 6.0)
    em = g.node('ShaderNodeEmission', Color=(1.0, 0.05, 0.02))
    g.link(g.math('ADD', 2.0, g.math('MULTIPLY', beam, 60.0)), em.inputs['Strength'])
    g.output(em)
    M['beacon'] = m


def _const_glow(name, rgb, core, k):
    m, g = new(name)
    em = g.node('ShaderNodeEmission', Color=core)
    em.inputs['Strength'].default_value = k
    g.output(em)
    return m


def bake_stride(M, poses_coll):
    """24 meshes of one stride, each about the pelvis's ground point, visors lit; in a collection that is never rendered."""
    WK.ground = lambda x, y: 0.0                              # the deck is flat
    tmp = U.collection('stride_tmp')
    R = armour.build(M, tmp, prefix='wtmp', emblem=True)
    g = WK.PathGait((0.0, 0.0), (0.0, -60.0), 0.0, CYCLE / 2, STEP, 'R')
    t_base = 6.0                                                # well into the walk: a steady stride
    sc = bpy.context.scene
    for k in range(NPOSE):
        WK.key_walk_path(R, g, t_base + CYCLE * k / NPOSE, k + 1)
    remap = {M['visor'].name: M['visor_on'], M['vent'].name: M['vent_on']}
    parts = [o for o in bpy.data.objects if o.name.startswith('wtmp_') and o.type in ('MESH', 'CURVE')]
    out = []
    for k in range(NPOSE):
        sc.frame_set(k + 1)
        dg = bpy.context.evaluated_depsgraph_get()
        root = R.J['root'].matrix_world.translation
        base = Vector((root.x, root.y, 0.0))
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
        me = bpy.data.meshes.new(f'stride_{k:02d}')
        bm.to_mesh(me)
        bm.free()
        for m in mats:
            me.materials.append(m)
        ob = bpy.data.objects.new(f'stride_{k:02d}', me)
        poses_coll.objects.link(ob)
        out.append(ob)
    for ob in [o for o in bpy.data.objects if o.name.startswith('wtmp_')]:
        bpy.data.objects.remove(ob)
    bpy.data.collections.remove(tmp)
    return out


def host(coll, poses_coll, y_front=-6.0):
    """The columns: a point per soldier; geometry nodes walk them down the deck (towards -y) and pick their pose."""
    rnd = random.Random(31)
    me = bpy.data.meshes.new('march_pts')
    pts, ph = [], []
    for c, x in enumerate(COLS):
        for r in range(ROWS):
            pts.append((x + rnd.uniform(-0.04, 0.04), y_front + r * GAP + rnd.uniform(-0.05, 0.05), 0.0))
            ph.append(rnd.uniform(-0.015, 0.015))           # in step, near enough
    me.from_pydata(pts, [], [])
    a = me.attributes.new('ph', 'FLOAT', 'POINT')
    a.data.foreach_set('value', ph)
    ob = bpy.data.objects.new('march', me)
    U.link(ob, coll)
    ng = bpy.data.node_groups.new('march', 'GeometryNodeTree')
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
    sp = N.new('GeometryNodeSetPosition')
    L.new(gi.outputs[0], sp.inputs['Geometry'])
    off = N.new('ShaderNodeCombineXYZ')
    L.new(m('MULTIPLY', time, -SPEED), off.inputs['Y'])
    L.new(off.outputs[0], sp.inputs['Offset'])
    idx = m('FLOOR', m('MULTIPLY', m('FRACT', m('ADD', m('DIVIDE', time, CYCLE), na.outputs['Attribute'])), NPOSE))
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
    mod = ob.modifiers.new('march', 'NODES')
    mod.node_group = ng
    return ob


def deck(M, coll, pod_me):
    """The launch deck: a long floor, two rows of pods facing in with their hatches open and red light inside, a gantry
    overhead with beacons turning, cold light from above into the haze."""
    U.plane('k_floor', 44, 130, loc=(0, -10, 0), coll=coll, mat=M['bulkhead'])
    for s in (-1, 1):
        U.box(f'k_wall_{s}', (1.0, 130, 26), loc=(s * 22, -10, 13), coll=coll, mat=M['bulkhead'])
        U.box(f'k_walk_{s}', (3.0, 130, 0.3), loc=(s * 14.5, -10, 7.5), coll=coll, mat=M['steel_dark'])
        U.box(f'k_rail_{s}', (0.08, 130, 1.0), loc=(s * 13.1, -10, 8.1), coll=coll, mat=M['steel_dark'])
    U.box('k_roof', (44, 130, 1.0), loc=(0, -10, 26), coll=coll, mat=M['bulkhead'])
    k = 0
    for i in range(30):
        y = -70 + i * POD_PITCH
        for s in (-1, 1):
            p = bpy.data.objects.new(f'k_pod_{k}', pod_me)
            U.link(p, coll)
            p.location = (s * POD_X, y, 0.0)
            p.rotation_euler = (0, 0, -math.pi / 2 if s > 0 else math.pi / 2)    # hatches (-y in the pod) face the aisle
            lamp = U.box(f'k_podlamp_{k}', (0.5, 0.06, 0.06), loc=(s * (POD_X + 0.2), y, 2.9), coll=coll, mat=M['red_lamp'])
            lamp['glow'] = 1.0
            k += 1
        if i % 3 == 0:
            U.box(f'k_beam_{i}', (44, 0.8, 1.4), loc=(0, y, 22), coll=coll, mat=M['steel_dark'], bevel=0.03)
    for i, y in enumerate(range(-64, 50, 14)):
        for s in (-1, 1):
            b = U.cylinder(f'k_beacon_{i}_{s}', 0.22, 0.4, loc=(s * 13.0, y, 9.0), coll=coll, mat=M['beacon'], verts=24)
            b.rotation_euler = (0, 0, i * 1.3 + (0 if s > 0 else 2.0))
    for i, y in enumerate(range(-60, 40, 16)):
        U.spot_light(f'k_down_{i}', 160000, (0.62, 0.74, 1.0), (0, y, 24.5), (math.radians(-4), 0, 0), angle=math.radians(18), blend=0.5,
                     radius=0.6, coll=coll)
        U.point_light(f'k_red_{i}', 500, (1.0, 0.06, 0.03), (0, y + 8, 12.0), radius=1.0, coll=coll)
    U.area_light('k_far', 20.0, 3.0e5, (0.55, 0.68, 1.0), (0, 52, 12), (math.radians(90), 0, 0), coll, size_y=10)
    vol = U.box('k_haze', (42, 128, 24), loc=(0, -10, 12.5), coll=coll)
    hm = bpy.data.materials.new('k_haze')
    hm.use_nodes = True
    nt = hm.node_tree
    for nd in list(nt.nodes):
        if nd.type != 'OUTPUT_MATERIAL':
            nt.nodes.remove(nd)
    pv = nt.nodes.new('ShaderNodeVolumePrincipled')
    pv.inputs['Density'].default_value = 0.004
    pv.inputs['Anisotropy'].default_value = 0.45
    pv.inputs['Color'].default_value = (0.62, 0.64, 0.68, 1)
    nt.links.new(pv.outputs[0], nt.nodes['Material Output'].inputs['Volume'])
    vol.data.materials.append(hm)
    vol.visible_shadow = False
    w = bpy.data.worlds.new('deck')
    bpy.context.scene.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.001, 0.0012, 0.0016, 1)


def open_pod_mesh(M):
    """A drop pod with its hatch off, for the deck."""
    from . import pod as PD
    from .launch import bake_pod_mesh
    P = PD.build_pod(M, bpy.context.scene.collection, emblem=True)
    for ob in list(bpy.data.objects):
        if ob.name.startswith('pod_hatch'):
            bpy.data.objects.remove(ob)
    bpy.context.view_layer.update()
    return bake_pod_mesh(P, 'deck_pod')


def cues():
    return [dict(t=0.0, name='klaxon'), dict(t=0.0, name='march_host', dur=DURATION), dict(t=0.2, name='alarm_beeps', dur=DURATION - 0.2),
            dict(t=3.6, name='klaxon'), dict(t=3.5, name='hangar_roar', dur=3.5)]
