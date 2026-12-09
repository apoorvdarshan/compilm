# Entry: the pod meets the air. Beside it, falling with it: the heat shield takes fire, a bow of plasma blooms in front
# of it, tongues of flame peel off its rim and stream back along the hull, sparks rush past; then from above, down its
# path at the burning world, other pods burning in the dark around it. Built as its own scene (entry.blend) and cut in
# between the launch and the descent through the smoke.
import math
import random
import bpy
import bmesh
from mathutils import Vector
from . import util as U
from .nodes import new
from .materials import time_value
from . import pod as PD
from . import launch as LA

FPS = 24
DURATION = 6.0
SHOTS = [('E1_burn', 0.0, 3.0), ('E2_fall', 3.0, 6.0)]
SPEED = 60.0                     # the pod's fall (the camera falls with it)
START = Vector((0.0, 0.0, 2400.0))
AXIS = Vector((0.18, 0.10, -1.0)).normalized()      # the way it falls


def F(t):
    return int(round(t * FPS)) + 1


def heat(t):
    """0 in the thin air at the start, full fire by the end of the first shot."""
    return U.smooth(U.inv(0.1, 2.4, t))


def pod_pos(t):
    return START + AXIS * SPEED * t


def materials(M):
    # the bow of plasma in front of the shield: white at the stagnation point, orange to red at the rim, flowing
    m, g = new('plasma')
    co = g.coords('Object')
    sep = g.node('ShaderNodeSeparateXYZ')
    g.link(co, sep.inputs[0])
    r = g.vmath('LENGTH', g.node('ShaderNodeCombineXYZ', X=sep.outputs[0], Y=sep.outputs[1]).outputs[0]).outputs['Value']
    t = time_value(g, 'flow')
    nz = g.n.new('ShaderNodeTexNoise')
    nz.noise_dimensions = '4D'
    nz.inputs['Scale'].default_value = 2.5
    nz.inputs['Detail'].default_value = 6.0
    nz.inputs['Roughness'].default_value = 0.6
    g.link(co, nz.inputs['Vector'])
    g.link(g.math('MULTIPLY', t, 40.0), nz.inputs['W'])
    rim = g.math('MINIMUM', g.math('DIVIDE', r, 2.3), 1.0)
    col = g.ramp(g.math('ADD', rim, g.math('MULTIPLY', g.math('SUBTRACT', nz.outputs['Fac'], 0.5), 0.5)),
                 [(0.0, (1.0, 0.95, 0.85)), (0.35, (1.0, 0.62, 0.22)), (0.75, (1.0, 0.28, 0.05)), (1.0, (0.5, 0.06, 0.01))])
    em = g.node('ShaderNodeEmission')
    g.link(col.outputs[0], em.inputs['Color'])
    k = g.math('MULTIPLY', g.math('POWER', g.math('SUBTRACT', 1.0, rim, clamp=True), 0.7), g.math('ADD', 0.25, nz.outputs['Fac']))
    g.link(g.math('MULTIPLY', g.math('MULTIPLY', k, 16.0), g.attr('glow').outputs['Fac']), em.inputs['Strength'])
    tr = g.node('ShaderNodeBsdfTransparent')
    add = g.node('ShaderNodeAddShader')
    g.link(em.outputs[0], add.inputs[0])
    g.link(tr.outputs[0], add.inputs[1])
    g.output(add)
    m.surface_render_method = 'BLENDED'
    M['plasma'] = m
    # flame: a tongue of fire, hot at its root (object z = 0) and broken up by noise to nothing at its tip (z = 1)
    m, g = new('flame_tongue')
    co = g.coords('Object')
    sep = g.node('ShaderNodeSeparateXYZ')
    g.link(co, sep.inputs[0])
    t = time_value(g, 'flow')
    nz = g.n.new('ShaderNodeTexNoise')
    nz.noise_dimensions = '4D'
    nz.inputs['Scale'].default_value = 3.0
    nz.inputs['Detail'].default_value = 5.0
    g.link(g.vmath('MULTIPLY', co, (1.0, 1.0, 0.25)).outputs[0], nz.inputs['Vector'])
    g.link(g.math('MULTIPLY', t, 55.0), nz.inputs['W'])
    along = sep.outputs[2]
    body = g.math('MULTIPLY', g.math('SUBTRACT', nz.outputs['Fac'], g.math('MULTIPLY', along, 0.55)), 3.0, clamp=True)
    col = g.ramp(along, [(0.0, (1.0, 0.62, 0.25)), (0.3, (1.0, 0.34, 0.06)), (1.0, (0.6, 0.08, 0.02))])
    em = g.node('ShaderNodeEmission')
    g.link(col.outputs[0], em.inputs['Color'])
    g.link(g.math('MULTIPLY', g.math('MULTIPLY', body, 5.0), g.attr('glow').outputs['Fac']), em.inputs['Strength'])
    tr = g.node('ShaderNodeBsdfTransparent')
    add = g.node('ShaderNodeAddShader')
    g.link(em.outputs[0], add.inputs[0])
    g.link(tr.outputs[0], add.inputs[1])
    g.output(add)
    m.surface_render_method = 'BLENDED'
    M['flame_tongue'] = m
    # the wake: a shell of fire streaming back from the shield's rim around the hull, streaky, brightest at its root and at its
    # edges as seen (where you look through more of it), torn to nothing a few metres back (object z runs 0..1 along it)
    m, g = new('wake')
    co = g.coords('Object')
    sep = g.node('ShaderNodeSeparateXYZ')
    g.link(co, sep.inputs[0])
    t = time_value(g, 'flow')
    nz = g.n.new('ShaderNodeTexNoise')
    nz.noise_dimensions = '4D'
    nz.inputs['Scale'].default_value = 2.2
    nz.inputs['Detail'].default_value = 7.0
    nz.inputs['Roughness'].default_value = 0.65
    g.link(g.vmath('MULTIPLY', co, (1.0, 1.0, 0.18)).outputs[0], nz.inputs['Vector'])
    g.link(g.math('MULTIPLY', t, 45.0), nz.inputs['W'])
    along = sep.outputs[2]
    torn = g.math('MULTIPLY', g.math('SUBTRACT', nz.outputs['Fac'], g.math('ADD', 0.30, g.math('MULTIPLY', along, 0.35))), 4.0, clamp=True)
    lw = g.node('ShaderNodeLayerWeight', Blend=0.4)
    edge = g.math('ADD', 0.35, g.math('MULTIPLY', lw.outputs['Facing'], 1.2))
    col = g.ramp(along, [(0.0, (1.0, 0.70, 0.35)), (0.25, (1.0, 0.38, 0.08)), (1.0, (0.55, 0.07, 0.02))])
    em = g.node('ShaderNodeEmission')
    g.link(col.outputs[0], em.inputs['Color'])
    g.link(g.math('MULTIPLY', g.math('MULTIPLY', g.math('MULTIPLY', torn, edge), 4.5), g.attr('glow').outputs['Fac']), em.inputs['Strength'])
    tr = g.node('ShaderNodeBsdfTransparent')
    add = g.node('ShaderNodeAddShader')
    g.link(em.outputs[0], add.inputs[0])
    g.link(tr.outputs[0], add.inputs[1])
    g.output(add)
    m.surface_render_method = 'BLENDED'
    M['wake'] = m
    # a long trail of fire behind a falling pod: torn by noise down its length, orange, never a solid tube
    # (the trail mesh runs from z = 0 at the pod to z = -70 at its far end)
    m, g = new('fire_trail')
    co = g.coords('Object')
    sep = g.node('ShaderNodeSeparateXYZ')
    g.link(co, sep.inputs[0])
    t = time_value(g, 'flow')
    nz = g.n.new('ShaderNodeTexNoise')
    nz.noise_dimensions = '4D'
    nz.inputs['Scale'].default_value = 0.9
    nz.inputs['Detail'].default_value = 7.0
    nz.inputs['Roughness'].default_value = 0.65
    g.link(g.vmath('MULTIPLY', co, (1.0, 1.0, 0.12)).outputs[0], nz.inputs['Vector'])
    g.link(g.math('MULTIPLY', t, 40.0), nz.inputs['W'])
    along = g.math('DIVIDE', g.math('MULTIPLY', sep.outputs[2], -1.0), 70.0)
    torn = g.math('MULTIPLY', g.math('SUBTRACT', nz.outputs['Fac'], g.math('ADD', 0.32, g.math('MULTIPLY', along, 0.4))), 3.5, clamp=True)
    lw = g.node('ShaderNodeLayerWeight', Blend=0.4)
    edge = g.math('ADD', 0.4, lw.outputs['Facing'])
    col = g.ramp(along, [(0.0, (1.0, 0.62, 0.25)), (0.15, (1.0, 0.36, 0.07)), (0.6, (0.75, 0.12, 0.02)), (1.0, (0.3, 0.04, 0.01))])
    em = g.node('ShaderNodeEmission')
    g.link(col.outputs[0], em.inputs['Color'])
    fade = g.math('POWER', g.math('SUBTRACT', 1.0, along, clamp=True), 1.5)
    g.link(g.math('MULTIPLY', g.math('MULTIPLY', g.math('MULTIPLY', torn, edge), g.math('MULTIPLY', fade, 3.0)), g.attr('glow').outputs['Fac']),
           em.inputs['Strength'])
    tr = g.node('ShaderNodeBsdfTransparent')
    add = g.node('ShaderNodeAddShader')
    g.link(em.outputs[0], add.inputs[0])
    g.link(tr.outputs[0], add.inputs[1])
    g.output(add)
    m.surface_render_method = 'BLENDED'
    M['fire_trail'] = m


def dress_pod(M, coll, root, prefix='pf'):
    """Put the fire of entry on a pod: the plasma bow in front of its shield, the torn wake round its hull, a light at the
    shield (so smoke and cloud it falls through catch it). Returns (bow, wake, light)."""
    bow = bpy.data.objects.new(f'{prefix}_bow', bow_mesh())
    U.link(bow, coll)
    bow.data.materials.append(M['plasma'])
    bow.parent = root
    bow['glow'] = 0.0
    bow.visible_shadow = False
    wk = U.lathe(f'{prefix}_wake', [(2.62, 0.0), (2.75, 0.12), (2.85, 0.3), (2.95, 0.55), (3.1, 0.8), (3.35, 1.0)], coll=coll, mat=M['wake'], segments=64)
    wk.parent = root
    wk.location = (0, 0, 0.05)
    wk['glow'] = 0.0
    wk.visible_shadow = False
    light = U.point_light(f'{prefix}_light', 0.0, (1.0, 0.55, 0.22), (0, 0, -1.6), radius=1.2, coll=coll)
    light.parent = root
    return bow, wk, light


def tongue_mesh():
    """A tapered, slightly flattened tube one unit long (z 0..1), for a tongue of flame."""
    bm = bmesh.new()
    rings = []
    seg = 12
    for k in range(9):
        z = k / 8
        r = 0.2 * (1 - z) ** 0.9 + 0.015
        rings.append([bm.verts.new((r * math.cos(2 * math.pi * i / seg), r * 0.6 * math.sin(2 * math.pi * i / seg), z)) for i in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for i in range(seg):
            j = (i + 1) % seg
            bm.faces.new((a[i], a[j], b[j], b[i]))
    me = bpy.data.meshes.new('tongue')
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    return me


def bow_mesh():
    """The plasma bow: a shallow cup in front of the heat shield (shield at z = 0, the bow out to z = -1.3)."""
    bm = bmesh.new()
    seg, rings = 48, 14
    verts = []
    for k in range(rings + 1):
        u = k / rings
        r = 2.55 * u ** 0.75
        z = -1.3 + 1.25 * u * u
        verts.append([bm.verts.new((r * math.cos(2 * math.pi * i / seg), r * math.sin(2 * math.pi * i / seg), z)) for i in range(seg)])
    for a, b in zip(verts, verts[1:]):
        for i in range(seg):
            j = (i + 1) % seg
            bm.faces.new((a[i], a[j], b[j], b[i]))
    me = bpy.data.meshes.new('bow')
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    return me


def sparks(M, coll, root, n=150, seed=3):
    """Sparks rushing back past the pod: points in a cylinder round its axis, each moving up the pod at its own speed and
    wrapping round; scene time drives them in geometry nodes. Parented to the pod, so they rush past in its frame."""
    rnd = random.Random(seed)
    me = bpy.data.meshes.new('spark_pts')
    pts, spd = [], []
    for i in range(n):
        a = rnd.uniform(0, 2 * math.pi)
        r = 3.0 + rnd.random() ** 0.7 * 12.0
        pts.append((r * math.cos(a), r * math.sin(a), rnd.uniform(-10, 40)))
        spd.append(rnd.uniform(40.0, 90.0))
    me.from_pydata(pts, [], [])
    at = me.attributes.new('spd', 'FLOAT', 'POINT')
    at.data.foreach_set('value', spd)
    ob = bpy.data.objects.new('sparks', me)
    U.link(ob, coll)
    ob.parent = root
    ng = bpy.data.node_groups.new('sparks', 'GeometryNodeTree')
    ng.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry')
    ng.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    N, L = ng.nodes, ng.links
    gi, go = N.new('NodeGroupInput'), N.new('NodeGroupOutput')
    pos = N.new('GeometryNodeInputPosition')
    sep = N.new('ShaderNodeSeparateXYZ')
    L.new(pos.outputs[0], sep.inputs[0])
    na = N.new('GeometryNodeInputNamedAttribute')
    na.data_type = 'FLOAT'
    na.inputs['Name'].default_value = 'spd'
    time = N.new('GeometryNodeInputSceneTime')

    def m(op, a, b):
        nd = N.new('ShaderNodeMath')
        nd.operation = op
        for i, v in enumerate((a, b)):
            if isinstance(v, (int, float)):
                nd.inputs[i].default_value = v
            else:
                L.new(v, nd.inputs[i])
        return nd.outputs[0]

    z = m('SUBTRACT', m('FLOORED_MODULO', m('ADD', m('ADD', sep.outputs[2], 10.0), m('MULTIPLY', time.outputs['Seconds'], na.outputs['Attribute'])), 50.0), 10.0)
    comb = N.new('ShaderNodeCombineXYZ')
    L.new(sep.outputs[0], comb.inputs[0])
    L.new(sep.outputs[1], comb.inputs[1])
    L.new(z, comb.inputs[2])
    sp = N.new('GeometryNodeSetPosition')
    L.new(gi.outputs[0], sp.inputs['Geometry'])
    L.new(comb.outputs[0], sp.inputs['Position'])
    cube = N.new('GeometryNodeMeshCube')
    cube.inputs['Size'].default_value = (0.035, 0.035, 1.1)
    io = N.new('GeometryNodeInstanceOnPoints')
    L.new(sp.outputs['Geometry'], io.inputs['Points'])
    L.new(cube.outputs[0], io.inputs['Instance'])
    smat = N.new('GeometryNodeSetMaterial')
    smat.inputs['Material'].default_value = M['spark']
    L.new(io.outputs[0], smat.inputs['Geometry'])
    L.new(smat.outputs[0], go.inputs[0])
    mod = ob.modifiers.new('sparks', 'NODES')
    mod.node_group = ng
    ob['glow'] = 0.0
    return ob


def build(M, coll):
    materials(M)
    P = PD.build_pod(M, coll, emblem=True)
    root = P['root']
    root.rotation_mode = 'QUATERNION'
    root.rotation_quaternion = (-AXIS).to_track_quat('Z', 'Y')         # nose back up the path, the shield leading
    bow = bpy.data.objects.new('bow', bow_mesh())
    U.link(bow, coll)
    bow.data.materials.append(M['plasma'])
    bow.parent = root
    bow['glow'] = 0.0
    bow.visible_shadow = False
    wk = U.lathe('wake', [(2.62, 0.0), (2.75, 0.12), (2.85, 0.3), (2.95, 0.55), (3.1, 0.8), (3.35, 1.0)], coll=coll, mat=M['wake'], segments=64)
    wk.parent = root
    wk.location = (0, 0, 0.05)
    wk['glow'] = 0.0
    wk.visible_shadow = False
    tongues = [wk]
    spk = sparks(M, coll, root)
    light = U.point_light('bow_light', 0.0, (1.0, 0.55, 0.22), (0, 0, -1.6), radius=1.2, coll=coll)
    light.parent = root
    return dict(P=P, root=root, bow=bow, tongues=tongues, sparks=spk, light=light, trail=P['trail'], sheath=P['sheath'])


def far_streaks(M, coll, n=26, seed=9):
    """Other pods burning far off in the dark around this one: their fire trails, falling with them."""
    rnd = random.Random(seed)
    me = bpy.data.meshes['launch_trail'] if 'launch_trail' in bpy.data.meshes else None
    if me is None:
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=False, segments=16, radius1=3.2, radius2=0.8, depth=70.0)
        bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, -35.0))
        me = bpy.data.meshes.new('far_trail')
        bm.to_mesh(me)
        bm.free()
        me.materials.append(M['trail'])
    out = []
    for i in range(n):
        a = rnd.uniform(0, 2 * math.pi)
        d = rnd.uniform(90.0, 700.0)
        off = Vector((math.cos(a) * d, math.sin(a) * d, rnd.uniform(-400.0, 120.0)))
        ob = bpy.data.objects.new(f'farpod{i}', me)
        U.link(ob, coll)
        ob.rotation_mode = 'QUATERNION'
        ob.rotation_quaternion = AXIS.to_track_quat('Z', 'Y')            # its -z (the fire) back up the path
        ob.scale = (1.4, 1.4, rnd.uniform(1.2, 2.6))
        ob['glow'] = rnd.uniform(0.9, 1.6)
        ob.visible_shadow = False
        out.append((ob, off, rnd.uniform(0.9, 1.1)))
    return out


def bake(S, far):
    n = F(DURATION) - 1
    root = S['root']
    for f in range(1, n + 2):
        t = (f - 1) / FPS
        h = heat(t)
        root.location = pod_pos(t)
        root.keyframe_insert('location', frame=f)
        S['bow']['glow'] = h * (0.85 + 0.25 * U.fbm(t * 9.0, 2))
        S['bow'].scale = (1.0 + 0.08 * U.fbm(t * 13, 3), 1.0 + 0.08 * U.fbm(t * 13, 4), 0.6 + 0.5 * h)
        S['bow'].keyframe_insert('["glow"]', frame=f)
        S['bow'].keyframe_insert('scale', frame=f)
        for wk in S['tongues']:        # the wake: grows from a thin skin of fire to a long torn sheath
            wk['glow'] = h * (0.85 + 0.3 * U.fbm(t * 7, 5))
            wk.scale = (1.0, 1.0, (0.6 + 6.4 * h) * (1.0 + 0.12 * U.fbm(t * 6, 6)))
            wk.keyframe_insert('["glow"]', frame=f)
            wk.keyframe_insert('scale', frame=f)
        S['light'].data.energy = 2.5e4 * h * (0.8 + 0.4 * U.fbm(t * 11, 7))
        S['light'].data.keyframe_insert('energy', frame=f)
        S['trail']['glow'] = 0.35 * U.smooth(U.inv(1.0, 3.0, t)) * (0.85 + 0.15 * U.noise1(t * 11, 9)) * (1.0 if t < SHOTS[1][1] else 0.0)
        S['trail'].keyframe_insert('["glow"]', frame=f)
        S['sheath']['glow'] = h * (0.3 + 0.15 * U.noise1(t * 13, 10))
        S['sheath'].keyframe_insert('["glow"]', frame=f)
        S['sparks']['glow'] = 0.08 * h
        S['sparks'].keyframe_insert('["glow"]', frame=f)
        for ob in [o for o in bpy.data.objects if o.name.startswith('pod_') and o.type == 'MESH']:
            if ob.name in ('pod_hull', 'pod_shield'):
                ob['heat'] = 0.9 * h
                ob.keyframe_insert('["heat"]', frame=f)
        for ob, off, sp in far:
            ob.location = pod_pos(t * sp) + off
            ob.keyframe_insert('location', frame=f)


def cues():
    return [dict(t=0.0, name='plasma_build', dur=3.2), dict(t=0.4, name='cabin_rumble', dur=5.6), dict(t=2.6, name='reentry_roar', dur=3.4),
            dict(t=3.0, name='cloud_whoosh'), dict(t=4.6, name='meteor_far'), dict(t=5.3, name='meteor_far')]
