# Weather and events: rain (streaks that fall with scene time, inside a box round the shot), lightning, the seed's
# spinning fall, and the tower that comes down in the storm.
import math
import random
import bpy
import bmesh
from mathutils import Vector, Euler
from . import util as U
from . import tree as TR
from .nodes import new as new_mat
from . import story as ST

F = ST.F


def rain(name, coll, center, size, count, speed=9.0, length=0.35, seed=1):
    """Drops as thin streaks, each falling through the box at its own phase (a function of scene time)."""
    m, g = new_mat(f'{name}_mat')
    em = g.node('ShaderNodeEmission', Color=(0.75, 0.8, 0.9), Strength=0.35)
    tr = g.node('ShaderNodeBsdfTransparent')
    mx = g.node('ShaderNodeMixShader', Fac=0.28)
    g.link(tr.outputs[0], mx.inputs[1])
    g.link(em.outputs[0], mx.inputs[2])
    g.output(mx)
    me = bpy.data.meshes.new(name)
    rng = random.Random(seed)
    pts = [(rng.uniform(-size.x / 2, size.x / 2), rng.uniform(-size.y / 2, size.y / 2), rng.uniform(0, size.z)) for _ in range(count)]
    me.from_pydata(pts, [], [])
    ob = bpy.data.objects.new(name, me)
    U.link(ob, coll)
    ob.location = center
    drop = U.cylinder(f'{name}_drop', 0.0016, length, loc=(0, 0, 0), coll=None, mat=m, verts=4)
    G = TR.GN(f'{name}_fall')
    ng = G.ng
    ng.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry')
    ng.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    gi, go = G.node('NodeGroupInput'), G.node('NodeGroupOutput')
    t = G.node('GeometryNodeInputSceneTime').outputs['Seconds']
    pos = G.node('GeometryNodeInputPosition').outputs['Position']
    px, py, pz = G.separate(pos)
    z = G.math('SUBTRACT', size.z, G.math('MODULO', G.math('ADD', G.math('SUBTRACT', size.z, pz), G.math('MULTIPLY', t, speed)), size.z))
    sp = G.node('GeometryNodeSetPosition')
    G.put(sp.inputs['Geometry'], gi.outputs['Geometry'])
    G.put(sp.inputs['Position'], G.combine(G.math('ADD', px, G.math('MULTIPLY', z, 0.06)), py, z))
    oi = G.node('GeometryNodeObjectInfo')
    oi.inputs['Object'].default_value = drop
    oi.inputs['As Instance'].default_value = True
    io = G.node('GeometryNodeInstanceOnPoints')
    G.put(io.inputs['Points'], sp.outputs['Geometry'])
    G.put(io.inputs['Instance'], oi.outputs['Geometry'])
    G.put(io.inputs['Rotation'], (0.06, 0.0, 0.0))
    sm = G.node('GeometryNodeSetMaterial')
    G.put(sm.inputs['Geometry'], io.outputs['Instances'])
    sm.inputs['Material'].default_value = m
    G.put(go.inputs[0], sm.outputs['Geometry'])
    mod = ob.modifiers.new('fall', 'NODES')
    mod.node_group = ng
    return ob


def show_between(ob, a, b):
    """Visible (and rendered) only from film time a to b."""
    ob.hide_render = True
    ob.keyframe_insert('hide_render', frame=1)
    ob.hide_render = False
    ob.keyframe_insert('hide_render', frame=F(a))
    ob.hide_render = True
    ob.keyframe_insert('hide_render', frame=F(b))


def lightning(coll, at, times):
    """A flash high in the clouds at each time: the bolt's light, and the sky lit with it."""
    ld = bpy.data.lights.new('lightning', 'AREA')
    ld.size, ld.color = 60.0, (0.8, 0.86, 1.0)
    ob = bpy.data.objects.new('lightning', ld)
    U.link(ob, coll)
    ob.location = at
    ob.rotation_euler = (0, 0, 0)
    ld.energy = 0.0
    ld.keyframe_insert('energy', frame=1)
    for t in times:
        for (dt, e) in ((-1 / 24, 0.0), (0.0, 4.0e6), (0.06, 0.6e6), (0.12, 3.0e6), (0.3, 0.2e6), (0.5, 0.0)):
            ld.energy = e
            ld.keyframe_insert('energy', frame=F(t + dt))
    return ob


def seed_path(t, start, end, t0, t1, seed=3):
    """Where the falling key is at time t: steady descent, drifting and swaying, coming to rest at `end`."""
    u = U.inv(t0, t1, t)
    p = start.lerp(end, u)
    sway = (1 - U.smooth(U.inv(0.75, 1.0, u)))
    p += Vector((0.35 * math.sin(u * 7.0 + seed), 0.28 * math.sin(u * 5.3 + 1.7 * seed), 0.0)) * sway
    return p


def key_seed(seed, start, end, t0, t1, rest_rot=(0.1, -0.06, 0.4), spin=3.2):
    """Key the key's fall: spinning round its nutlet, the wing tilted up, slowing as it lands and settling flat."""
    for f in range(F(t0) - 1, F(t1) + 3):
        t = (f - 1) / ST.FPS
        p = seed_path(min(t, t1), start, end, t0, t1)
        u = U.inv(t0, t1, t)
        settle = U.smooth(U.inv(0.93, 1.0, u))
        yaw = 2 * math.pi * spin * (min(t, t1) - t0) * (1 - 0.5 * settle)
        spinning = Euler((0.0, -0.38, yaw))
        rest = Euler(rest_rot)
        q = spinning.to_quaternion().slerp(rest.to_quaternion(), settle)
        seed.location = p
        seed.rotation_mode = 'QUATERNION'
        seed.rotation_quaternion = q
        seed.keyframe_insert('location', frame=f)
        seed.keyframe_insert('rotation_quaternion', frame=f)


def collapse(tower, t0, dur, away):
    """The tower goes over: it leans away from the street, slowly, then all at once, and sinks into its own dust."""
    bb = [tower.matrix_world @ Vector(c) for c in tower.bound_box]
    xs, ys = [p.x for p in bb], [p.y for p in bb]
    # pivot on the base edge on the far side, so it falls away
    piv = Vector(((min(xs) + max(xs)) / 2 + away.x * (max(xs) - min(xs)) / 2, (min(ys) + max(ys)) / 2 + away.y * (max(ys) - min(ys)) / 2, 0.0))
    root = bpy.data.objects.new(f'{tower.name}_pivot', None)
    U.link(root, tower.users_collection[0])
    root.location = piv
    tower.parent = root
    tower.location = tower.location - piv
    axis = Vector((-away.y, away.x, 0.0))
    for f in range(F(t0) - 1, F(t0 + dur) + 1):
        t = (f - 1) / ST.FPS
        u = U.inv(t0, t0 + dur, t)
        a = math.radians(62.0) * (u ** 2.6)
        q = Euler((0, 0, 0)).to_quaternion()
        from mathutils import Quaternion
        q = Quaternion(axis, a)
        root.rotation_mode = 'QUATERNION'
        root.rotation_quaternion = q
        root.location = piv + Vector((0, 0, -10.0 * (u ** 3)))
        root.keyframe_insert('rotation_quaternion', frame=f)
        root.keyframe_insert('location', frame=f)
    tower.hide_render = False
    tower.keyframe_insert('hide_render', frame=F(t0 + dur) - 2)
    tower.hide_render = True
    tower.keyframe_insert('hide_render', frame=F(t0 + dur) + 30)
    return root


def dust(name, coll, M, center, t0, dur, radius=30.0):
    """A billowing cloud of dust rising from where the tower came down."""
    m = bpy.data.materials.new(f'{name}_mat')
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    pv = nt.nodes.new('ShaderNodeVolumePrincipled')
    pv.inputs['Color'].default_value = (0.42, 0.38, 0.33, 1.0)
    noise = nt.nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = 2.2
    noise.inputs['Detail'].default_value = 6.0
    tc = nt.nodes.new('ShaderNodeTexCoord')
    nt.links.new(tc.outputs['Object'], noise.inputs['Vector'])
    grad = nt.nodes.new('ShaderNodeVectorMath')
    grad.operation = 'LENGTH'
    nt.links.new(tc.outputs['Object'], grad.inputs[0])
    edge = nt.nodes.new('ShaderNodeMath')
    edge.operation = 'SUBTRACT'
    edge.inputs[0].default_value = 1.0
    nt.links.new(grad.outputs['Value'], edge.inputs[1])
    mul = nt.nodes.new('ShaderNodeMath')
    mul.operation = 'MULTIPLY'
    nt.links.new(noise.outputs['Fac'], mul.inputs[0])
    nt.links.new(edge.outputs[0], mul.inputs[1])
    dens = nt.nodes.new('ShaderNodeValue')
    dens.label = 'dens'
    m2 = nt.nodes.new('ShaderNodeMath')
    m2.operation = 'MULTIPLY'
    m2.use_clamp = True
    nt.links.new(mul.outputs[0], m2.inputs[0])
    nt.links.new(dens.outputs[0], m2.inputs[1])
    nt.links.new(m2.outputs[0], pv.inputs['Density'])
    nt.links.new(pv.outputs[0], out.inputs['Volume'])
    ob = U.sphere(name, 1.0, loc=center, coll=coll, segs=32, rings=16)
    ob.data.materials.append(m)
    ob.visible_shadow = False
    for (tt, r, h, d) in ((t0, 2.0, 1.0, 0.0), (t0 + 0.4, 12.0, 6.0, 2.5), (t0 + 2.0, radius * 0.7, radius * 0.35, 1.8), (t0 + dur, radius, radius * 0.5, 0.9)):
        ob.scale = (r, r, h)
        ob.location = center + Vector((0, 0, h * 0.4))
        dens.outputs[0].default_value = d
        ob.keyframe_insert('scale', frame=F(tt))
        ob.keyframe_insert('location', frame=F(tt))
        dens.outputs[0].keyframe_insert('default_value', frame=F(tt))
    dens.outputs[0].default_value = 0.0
    dens.outputs[0].keyframe_insert('default_value', frame=F(48.4))
    show_between(ob, t0 - 0.05, 48.5)
    return ob
