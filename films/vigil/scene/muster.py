# The muster: a vast dark hall in the warship, where the host stands in ranks, heads bowed, visors dark. The new
# soldier from the forge stands at the centre of the front rank, and from him a wave runs out through the ranks:
# each visor flickers alight and each head lifts as it passes. Built as its own scene (muster.blend) and cut in
# after the forge.
#
# Every soldier is the hero's armour, posed once and baked into two meshes (body, and head on its neck pivot), set
# out by geometry nodes. The wave is a function of scene time and of each soldier's distance from the hero, computed
# in the node tree; the visor and vent materials read it back per instance.
import math
import random
import bpy
from mathutils import Vector
from . import util as U
from . import armour
from .nodes import new

FPS = 24
DURATION = 10.0
SHOTS = [('M1_ranks', 0.0, 3.5), ('M2_wave', 3.5, 6.5), ('M3_host', 6.5, 10.0)]
FILES, RANKS = 31, 13            # soldiers across, ranks deep
DX, DY = 2.2, 2.6
WAVE_T0 = 3.85                   # the wave leaves the hero
WAVE_SPEED = 15.0                # m/s through the ranks
BOW = 0.30                       # how far the heads are bowed until the wave reaches them
HALL = (96.0, 84.0, 30.0)        # width (x), depth (y), height
HALL_Y0 = -24.0                  # the front of the hall (the camera's side)


def F(t):
    return int(round(t * FPS)) + 1


def soldier_points():
    """[(x, y, phase, seed, yaw)]: the hero is the centre of the front rank, lit from the start."""
    rnd = random.Random(21)
    pts = []
    for r in range(RANKS):
        for c in range(FILES):
            x = (c - (FILES - 1) / 2) * DX + rnd.uniform(-0.05, 0.05)
            y = r * DY + rnd.uniform(-0.05, 0.05)
            hero = (r == 0 and c == (FILES - 1) // 2)
            if hero:
                x, y = 0.0, 0.0
            d = math.hypot(x, y)
            phase = -10.0 if hero else WAVE_T0 + d / WAVE_SPEED + rnd.uniform(-0.04, 0.06)
            pts.append((x, y, phase, 0.5 if hero else rnd.random(), rnd.uniform(-0.035, 0.035)))
    return pts


def materials(M):
    """Visor and vent glow driven per soldier by the instance attribute "wake" (0 dark .. 1 lit)."""
    for name, rgb, k, core in (('visor_mu', (1.0, 0.50, 0.18), 7.0, (1.0, 0.80, 0.55)), ('vent_mu', (1.0, 0.34, 0.08), 9.0, (1.0, 0.62, 0.30))):
        m, g = new(name)
        gl = g.attr('wake', 'INSTANCER').outputs['Fac']
        col = g.mix(g.math('POWER', gl, 3.0), rgb, core)
        em = g.node('ShaderNodeEmission', Color=col)
        boost = g.node('ShaderNodeValue')                   # far off, a visor slit is under a pixel: the wide shots run them hotter
        boost.label = 'vboost'
        boost.outputs[0].default_value = 1.0
        others = g.math('GREATER_THAN', g.attr('phase', 'INSTANCER').outputs['Fac'], 0.0)     # (never the hero's own)
        gain = g.math('ADD', 1.0, g.math('MULTIPLY', others, g.math('SUBTRACT', boost.outputs[0], 1.0)))
        g.link(g.math('MULTIPLY', g.math('MULTIPLY', gl, k), gain), em.inputs['Strength'])
        g.output(em)
        M[name] = m
    # bulkheads: dark plate, panel seams, streaks of grime running down
    m, g = new('bulkhead')
    co = g.coords('Object')
    st = g.vmath('MULTIPLY', co, (0.25, 0.25, 0.03)).outputs[0]
    streak = g.noise(st, scale=2.5, detail=4, rough=0.6)
    grain = g.noise(co, scale=1.8, detail=6, rough=0.6)
    col = g.mix(streak.outputs['Fac'], (0.020, 0.021, 0.024), (0.060, 0.060, 0.064))
    col = g.mix(g.math('MULTIPLY', grain.outputs['Fac'], 0.5), col, (0.03, 0.026, 0.022))
    b = g.bsdf(base=col, metal=0.7, rough=g.ramp(streak.outputs['Fac'], [(0.3, (0.35, 0.35, 0.35)), (0.7, (0.7, 0.7, 0.7))]))
    g.output(b)
    M['bulkhead'] = m


def bake_trooper(M, coll):
    """Pose a soldier at attention and bake it into a body mesh and a head mesh (the head about its neck pivot)."""
    R = armour.build(M, coll, prefix='tmpl', emblem=True)
    J = R.J
    J['shoulder_L'].rotation_euler = (0.02, -0.07, 0)
    J['shoulder_R'].rotation_euler = (0.02, 0.07, 0)
    J['elbow_L'].rotation_euler = (-0.12, 0, 0)
    J['elbow_R'].rotation_euler = (-0.12, 0, 0)
    bpy.context.view_layer.update()
    neck = J['neck'].matrix_world.translation.copy()
    dg = bpy.context.evaluated_depsgraph_get()
    remap = {M['visor'].name: M['visor_mu'], M['vent'].name: M['vent_mu']}

    def under_head(ob):
        p = ob.parent
        while p is not None:
            if p == J['head']:
                return True
            p = p.parent
        return False

    import bmesh
    parts = {'body': (bmesh.new(), []), 'head': (bmesh.new(), [])}
    for ob in [o for o in bpy.data.objects if o.name.startswith('tmpl_') and o.type in ('MESH', 'CURVE')]:
        key = 'head' if under_head(ob) else 'body'
        bm, mats = parts[key]
        me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
        mw = ob.matrix_world.copy()
        if key == 'head':
            mw.translation -= neck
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
    out = {}
    for key, (bm, mats) in parts.items():
        me = bpy.data.meshes.new(f'trooper_{key}')
        bm.to_mesh(me)
        bm.free()
        for m in mats:
            me.materials.append(m)
        ob = bpy.data.objects.new(f'trooper_{key}', me)
        U.link(ob, coll)
        ob.hide_render = True
        out[key] = ob
    for ob in [o for o in bpy.data.objects if o.name.startswith('tmpl_')]:
        bpy.data.objects.remove(ob)
    return out['body'], out['head'], neck


def ranks(coll, body, head, neck):
    """The host: a point per soldier (phase, seed, yaw), instanced by geometry nodes."""
    pts = soldier_points()
    me = bpy.data.meshes.new('ranks_pts')
    me.from_pydata([(x, y, 0.0) for x, y, *_ in pts], [], [])
    for i, name in enumerate(('phase', 'seed', 'yaw')):
        a = me.attributes.new(name, 'FLOAT', 'POINT')
        a.data.foreach_set('value', [p[2 + i] for p in pts])
    ob = bpy.data.objects.new('ranks', me)
    U.link(ob, coll)
    ng = bpy.data.node_groups.new('host', 'GeometryNodeTree')
    ng.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry')
    ng.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    N, L = ng.nodes, ng.links
    gi, go = N.new('NodeGroupInput'), N.new('NodeGroupOutput')

    def attr(name):
        nd = N.new('GeometryNodeInputNamedAttribute')
        nd.data_type = 'FLOAT'
        nd.inputs['Name'].default_value = name
        return nd.outputs['Attribute']

    def m(op, a, b=None, clamp=False):
        nd = N.new('ShaderNodeMath')
        nd.operation = op
        nd.use_clamp = clamp
        for i, v in enumerate((a, b)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                nd.inputs[i].default_value = v
            else:
                L.new(v, nd.inputs[i])
        return nd.outputs[0]

    time = N.new('GeometryNodeInputSceneTime').outputs['Seconds']
    dt = m('SUBTRACT', time, attr('phase'))
    on = m('MULTIPLY', dt, 1.0 / 0.07, clamp=True)                       # the visor catches ...
    dip = m('SUBTRACT', 1.0, m('MULTIPLY', m('ABSOLUTE', m('SUBTRACT', dt, 0.19)), 1.0 / 0.05), clamp=True)
    wake = m('MULTIPLY', m('MULTIPLY', on, m('SUBTRACT', 1.0, m('MULTIPLY', dip, 0.75))), m('ADD', 0.85, m('MULTIPLY', attr('seed'), 0.3)))
    store = N.new('GeometryNodeStoreNamedAttribute')                     # ... stutters, and holds
    store.data_type = 'FLOAT'
    store.domain = 'POINT'
    store.inputs['Name'].default_value = 'wake'
    L.new(gi.outputs[0], store.inputs['Geometry'])
    L.new(wake, store.inputs['Value'])
    lift = m('MULTIPLY', m('SUBTRACT', dt, 0.08), 1.0 / 0.75, clamp=True)
    lift = m('MULTIPLY', m('MULTIPLY', lift, lift), m('SUBTRACT', 3.0, m('MULTIPLY', lift, 2.0)))   # smoothstep
    pitch = m('ADD', m('MULTIPLY', m('SUBTRACT', 1.0, lift), BOW), m('MULTIPLY', m('SUBTRACT', attr('seed'), 0.5), 0.06))

    def instance(src, rot, points):
        info = N.new('GeometryNodeObjectInfo')
        info.inputs['Object'].default_value = src
        e = N.new('FunctionNodeEulerToRotation')
        L.new(rot, e.inputs['Euler'])
        io = N.new('GeometryNodeInstanceOnPoints')
        L.new(points, io.inputs['Points'])
        L.new(info.outputs['Geometry'], io.inputs['Instance'])
        L.new(e.outputs['Rotation'], io.inputs['Rotation'])
        return io.outputs['Instances']

    yaw_b = N.new('ShaderNodeCombineXYZ')
    L.new(attr('yaw'), yaw_b.inputs['Z'])
    bodies = instance(body, yaw_b.outputs[0], store.outputs['Geometry'])
    sp = N.new('GeometryNodeSetPosition')
    L.new(store.outputs['Geometry'], sp.inputs['Geometry'])
    sp.inputs['Offset'].default_value = tuple(neck)
    yaw_h = N.new('ShaderNodeCombineXYZ')
    L.new(pitch, yaw_h.inputs['X'])
    L.new(attr('yaw'), yaw_h.inputs['Z'])
    heads = instance(head, yaw_h.outputs[0], sp.outputs['Geometry'])
    join = N.new('GeometryNodeJoinGeometry')
    L.new(heads, join.inputs[0])
    L.new(bodies, join.inputs[0])
    L.new(join.outputs[0], go.inputs[0])
    mod = ob.modifiers.new('host', 'NODES')
    mod.node_group = ng
    return ob, pts


def hall(M, coll):
    """The muster hall: a floor, ribbed bulkheads, columns down both sides, gantries, a ceiling of beams;
    cold lights high up cut shafts down through the haze; red lamps along the walls."""
    W, D, H = HALL
    y0, y1 = HALL_Y0, HALL_Y0 + D
    yc = (y0 + y1) / 2
    U.plane('m_floor', W, D, loc=(0, yc, 0), coll=coll, mat=M['floor'])
    for s in (-1, 1):
        U.box(f'm_wall_{s}', (1.0, D, H), loc=(s * W / 2, yc, H / 2), coll=coll, mat=M['bulkhead'])
    U.box('m_wall_back', (W, 1.0, H), loc=(0, y1, H / 2), coll=coll, mat=M['bulkhead'])
    U.box('m_wall_front', (W, 1.0, H), loc=(0, y0, H / 2), coll=coll, mat=M['bulkhead'])
    U.box('m_ceiling', (W, D, 1.0), loc=(0, yc, H), coll=coll, mat=M['bulkhead'])
    k = 0
    for y in range(int(y0) + 6, int(y1) - 2, 8):
        for s in (-1, 1):
            x = s * (W / 2 - 4.0)
            U.box(f'm_col_{k}', (2.4, 2.4, H), loc=(x, y, H / 2), coll=coll, mat=M['bulkhead'], bevel=0.05)
            U.box(f'm_colbase_{k}', (3.2, 3.2, 1.2), loc=(x, y, 0.6), coll=coll, mat=M['steel_dark'], bevel=0.04)
            for z in (9.0, 18.0):
                U.box(f'm_colband_{k}_{z}', (2.7, 2.7, 0.5), loc=(x, y, z), coll=coll, mat=M['steel_dark'], bevel=0.03)
            lamp = U.box(f'm_redlamp_{k}', (0.3, 0.3, 0.5), loc=(x - s * 1.3, y, 6.0), coll=coll, mat=M['lamp_red'])
            lamp['glow'] = 0.5
            k += 1
        U.box(f'm_beam_{y}', (W, 1.2, 2.2), loc=(0, y, H - 1.6), coll=coll, mat=M['steel_dark'], bevel=0.04)
    for s in (-1, 1):                                                 # gantries along both walls
        U.box(f'm_gantry_{s}', (3.0, D - 4, 0.3), loc=(s * (W / 2 - 4.5), yc, 12.0), coll=coll, mat=M['steel_dark'])
        U.box(f'm_rail_{s}', (0.08, D - 4, 1.0), loc=(s * (W / 2 - 6.0), yc, 12.6), coll=coll, mat=M['steel_dark'])
    # amber strip lights along the floor in front of the host
    strip = U.box('m_strip', (FILES * DX + 4, 0.12, 0.05), loc=(0, -2.4, 0.03), coll=coll, mat=M['vent'])
    strip['glow'] = 0.35
    # cold downlights, two rows over the ranks; their beams stand in the haze
    for i, y in enumerate((2.0, 12.0, 22.0, 32.0)):
        for s in (-1, 1):
            U.spot_light(f'm_down_{i}_{s}', 160000, (0.62, 0.74, 1.0), (s * 14.0, y, H - 2.5), (math.radians(-6), math.radians(s * -8), 0),
                         angle=math.radians(13), blend=0.5, radius=0.6, coll=coll)
    U.spot_light('m_down_hero', 30000, (0.70, 0.80, 1.0), (0.0, -1.5, H - 2.5), (math.radians(-3), 0, 0), angle=math.radians(5), blend=0.6,
                 radius=0.3, coll=coll)
    for i, y in enumerate((-4.0, 20.0, 44.0)):
        U.point_light(f'm_red_{i}', 350, (1.0, 0.06, 0.03), (0, y, H - 4), radius=1.5, coll=coll)
    # a cold light high on the back wall, into the haze towards us: the host stands against it in silhouette
    U.area_light('m_back', 30.0, 7.0e5, (0.55, 0.68, 1.0), (0.0, y1 - 3.0, 19.0), (math.radians(78), 0, 0), coll, size_y=10.0)
    U.area_light('m_back_low', 50.0, 2.5e5, (0.50, 0.62, 1.0), (0.0, y1 - 3.0, 6.0), (math.radians(90), 0, 0), coll, size_y=4.0)
    vol = U.box('m_haze', (W - 2, D - 2, H - 1.5), loc=(0, yc, H / 2), coll=coll)
    hm = bpy.data.materials.new('m_haze')
    hm.use_nodes = True
    nt = hm.node_tree
    for n in list(nt.nodes):
        if n.type != 'OUTPUT_MATERIAL':
            nt.nodes.remove(n)
    pv = nt.nodes.new('ShaderNodeVolumePrincipled')
    pv.inputs['Density'].default_value = 0.003
    pv.inputs['Anisotropy'].default_value = 0.45
    pv.inputs['Color'].default_value = (0.62, 0.64, 0.68, 1)
    nt.links.new(pv.outputs[0], nt.nodes['Material Output'].inputs['Volume'])
    vol.data.materials.append(hm)
    vol.visible_shadow = False
    w = bpy.data.worlds.new('hold')
    bpy.context.scene.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.001, 0.0012, 0.0016, 1)


def cues():
    """Sound events, seconds from the cut into the muster."""
    return [dict(t=0.0, name='hall_ambience', dur=DURATION), dict(t=0.1, name='host_breath', dur=3.6),
            dict(t=WAVE_T0 - 0.1, name='visor_flicker'), dict(t=WAVE_T0 + 0.1, name='visors_wave', dur=3.2),
            dict(t=WAVE_T0 + 0.6, name='host_rise', dur=2.6)]
