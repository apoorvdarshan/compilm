# The dead world (Act II): an ash plain under a burning sky, ruins, fires, falling ash, smoke clouds to fall
# through, and on the horizon the enemy: thousands of red lights. Built far from the forge so neither sees the other.
import math
import bpy
import bmesh
from mathutils import Vector
from . import util as U

P0 = Vector((5000.0, 0.0, 0.0))     # the impact point
SUN_DIR = Vector((0.15, -1.0, 0.12)).normalized()


def noise2(x, y, seed=0):
    ix, iy = math.floor(x), math.floor(y)
    fx, fy = x - ix, y - iy
    def h(a, b):
        return U.hash1(a * 73856093 ^ b * 19349663 ^ seed * 83492791)
    u, v = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    a, b, c, d = h(ix, iy), h(ix + 1, iy), h(ix, iy + 1), h(ix + 1, iy + 1)
    return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1


def fbm2(x, y, seed=0, octaves=5):
    v, amp, f, tot = 0.0, 1.0, 1.0, 0.0
    for o in range(octaves):
        v += noise2(x * f, y * f, seed + o * 13) * amp
        tot += amp
        amp *= 0.5
        f *= 2.03
    return v / tot


CRATER_R = 7.0


def height(x, y):
    """Ground height at local (x, y): long dunes, smaller ripples, and the crater the pod makes."""
    h = 2.2 * fbm2(x * 0.010, y * 0.010, 1, 4) + 0.5 * fbm2(x * 0.06, y * 0.06, 2, 4) + 0.06 * fbm2(x * 0.6, y * 0.6, 3, 3)
    h -= 2.2 * fbm2(0, 0, 1, 4) + 0.5 * fbm2(0, 0, 2, 4)     # the impact point sits at height 0
    r = math.hypot(x, y)
    if r < CRATER_R * 1.8:
        bowl = -1.1 * math.exp(-(r / (CRATER_R * 0.55)) ** 2)
        rim = 0.45 * math.exp(-((r - CRATER_R) / (CRATER_R * 0.25)) ** 2)
        h += bowl + rim
    return h


def ground_at(x, y):
    return P0 + Vector((x, y, height(x, y)))


def grid(name, size, n, coll, mat, hole=0.0):
    bm = bmesh.new()
    vs = {}
    for i in range(n + 1):
        for j in range(n + 1):
            x = -size / 2 + size * i / n
            y = -size / 2 + size * j / n
            vs[i, j] = bm.verts.new((x, y, height(x, y)))
    for i in range(n):
        for j in range(n):
            cx = -size / 2 + size * (i + 0.5) / n
            cy = -size / 2 + size * (j + 0.5) / n
            if hole and abs(cx) < hole and abs(cy) < hole:
                continue
            bm.faces.new((vs[i, j], vs[i + 1, j], vs[i + 1, j + 1], vs[i, j + 1]))
    ob = U.mesh_obj(name, bm, coll, mat, smooth_shade=True)
    ob.location = P0
    return ob


def rock(name, r, loc, seed, coll, mat):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r)
    for v in bm.verts:
        d = v.co.normalized()
        k = 1 + 0.35 * U.noise1(d.x * 3 + seed, seed) + 0.2 * U.noise1(d.y * 5 - seed, seed + 3)
        v.co = v.co * k
        v.co.z *= 0.6
    ob = U.mesh_obj(name, bm, coll, mat)
    ob.location = loc
    ob.rotation_euler = (0, 0, seed * 1.7)
    return ob


def ruin_wall(name, w, h, loc, yaw, seed, coll, mat):
    """A broken wall: a slab whose top edge is torn by noise."""
    bm = bmesh.new()
    n = 10
    bot, top = [], []
    for i in range(n + 1):
        x = -w / 2 + w * i / n
        ht = h * (0.45 + 0.55 * (0.5 + 0.5 * U.noise1(i * 0.9 + seed, seed)))
        for (lst, z) in ((bot, 0.0), (top, ht)):
            lst.append((bm.verts.new((x, -0.35, z)), bm.verts.new((x, 0.35, z))))
    for i in range(n):
        for a, b in ((0, 1),):
            pass
        bm.faces.new((bot[i][0], bot[i + 1][0], top[i + 1][0], top[i][0]))
        bm.faces.new((bot[i + 1][1], bot[i][1], top[i][1], top[i + 1][1]))
        bm.faces.new((top[i][0], top[i + 1][0], top[i + 1][1], top[i][1]))
    bm.faces.new((bot[0][0], top[0][0], top[0][1], bot[0][1]))
    bm.faces.new((bot[n][1], top[n][1], top[n][0], bot[n][0]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = U.mesh_obj(name, bm, coll, mat)
    ob.location = loc
    ob.rotation_euler = (0, 0, yaw)
    return ob


def _gn_scatter(name, coll, count, box, inst_mesh_fn, mat, fall=0.0, drift=0.0, spin=0.0, glow=None, seed=0, scale=(0.5, 1.5)):
    """A geometry-node system: `count` points in `box`, moved by scene time (falling, drifting, spinning)."""
    ng = bpy.data.node_groups.new(name, 'GeometryNodeTree')
    ng.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    N, L = ng.nodes, ng.links
    out = N.new('NodeGroupOutput')
    pts = N.new('GeometryNodePoints')
    pts.inputs['Count'].default_value = count
    (x0, y0, z0), (x1, y1, z1) = box
    rnd = N.new('FunctionNodeRandomValue')
    rnd.data_type = 'FLOAT_VECTOR'
    rnd.inputs['Min'].default_value = (x0, y0, z0)
    rnd.inputs['Max'].default_value = (x1, y1, z1)
    rnd.inputs['Seed'].default_value = seed
    st = N.new('GeometryNodeInputSceneTime')
    sep = N.new('ShaderNodeSeparateXYZ')
    L.new(rnd.outputs['Value'], sep.inputs[0])
    # z = z0 + mod(z - z0 - fall * t, H): wraps, so the flakes never run out
    zf = N.new('ShaderNodeMath'); zf.operation = 'MULTIPLY_ADD'
    L.new(st.outputs['Seconds'], zf.inputs[0]); zf.inputs[1].default_value = -fall; L.new(sep.outputs[2], zf.inputs[2])
    zs = N.new('ShaderNodeMath'); zs.operation = 'SUBTRACT'
    L.new(zf.outputs[0], zs.inputs[0]); zs.inputs[1].default_value = z0
    zm = N.new('ShaderNodeMath'); zm.operation = 'FLOORED_MODULO'
    L.new(zs.outputs[0], zm.inputs[0]); zm.inputs[1].default_value = z1 - z0
    za = N.new('ShaderNodeMath'); za.operation = 'ADD'
    L.new(zm.outputs[0], za.inputs[0]); za.inputs[1].default_value = z0
    # drift: x and y sway with time, each point on its own phase
    ph = N.new('FunctionNodeRandomValue'); ph.data_type = 'FLOAT'; ph.inputs['Min'].default_value = 0.0; ph.inputs['Max'].default_value = 6.28
    ph.inputs['Seed'].default_value = seed + 7
    sw = N.new('ShaderNodeMath'); sw.operation = 'MULTIPLY_ADD'
    L.new(st.outputs['Seconds'], sw.inputs[0]); sw.inputs[1].default_value = 0.7; L.new(ph.outputs['Value'], sw.inputs[2])
    sn = N.new('ShaderNodeMath'); sn.operation = 'SINE'
    L.new(sw.outputs[0], sn.inputs[0])
    dx = N.new('ShaderNodeMath'); dx.operation = 'MULTIPLY_ADD'
    L.new(sn.outputs[0], dx.inputs[0]); dx.inputs[1].default_value = drift; L.new(sep.outputs[0], dx.inputs[2])
    wind = N.new('ShaderNodeMath'); wind.operation = 'MULTIPLY_ADD'
    L.new(st.outputs['Seconds'], wind.inputs[0]); wind.inputs[1].default_value = drift * 0.6; L.new(dx.outputs[0], wind.inputs[2])
    comb = N.new('ShaderNodeCombineXYZ')
    L.new(wind.outputs[0], comb.inputs[0]); L.new(sep.outputs[1], comb.inputs[1]); L.new(za.outputs[0], comb.inputs[2])
    L.new(comb.outputs[0], pts.inputs['Position'])
    inst = N.new('GeometryNodeInstanceOnPoints')
    L.new(pts.outputs[0], inst.inputs['Points'])
    mesh = inst_mesh_fn(N)
    L.new(mesh.outputs[0], inst.inputs['Instance'])
    rr = N.new('FunctionNodeRandomValue'); rr.data_type = 'FLOAT_VECTOR'
    rr.inputs['Min'].default_value = (0, 0, 0); rr.inputs['Max'].default_value = (6.28, 6.28, 6.28); rr.inputs['Seed'].default_value = seed + 3
    spn = N.new('ShaderNodeVectorMath'); spn.operation = 'MULTIPLY_ADD'
    L.new(rr.outputs['Value'], spn.inputs[0]); spn.inputs[1].default_value = (1, 1, 1)
    tv = N.new('ShaderNodeCombineXYZ')
    for k in range(3):
        mm = N.new('ShaderNodeMath'); mm.operation = 'MULTIPLY'
        L.new(st.outputs['Seconds'], mm.inputs[0]); mm.inputs[1].default_value = spin * (1 + 0.3 * k)
        L.new(mm.outputs[0], tv.inputs[k])
    L.new(tv.outputs[0], spn.inputs[2])
    L.new(spn.outputs[0], inst.inputs['Rotation'])
    sc = N.new('FunctionNodeRandomValue'); sc.data_type = 'FLOAT'; sc.inputs['Min'].default_value = scale[0]; sc.inputs['Max'].default_value = scale[1]
    sc.inputs['Seed'].default_value = seed + 11
    L.new(sc.outputs['Value'], inst.inputs['Scale'])
    last = inst.outputs[0]
    if glow is not None:  # per-instance "glow" for the material (Attribute node, Instancer)
        sna = N.new('GeometryNodeStoreNamedAttribute')
        sna.data_type = 'FLOAT'
        sna.domain = 'INSTANCE'
        sna.inputs['Name'].default_value = 'glow'
        gv = N.new('FunctionNodeRandomValue'); gv.data_type = 'FLOAT'; gv.inputs['Min'].default_value = glow[0]; gv.inputs['Max'].default_value = glow[1]
        gv.inputs['Seed'].default_value = seed + 17
        L.new(last, sna.inputs['Geometry'])
        L.new(gv.outputs['Value'], sna.inputs['Value'])
        last = sna.outputs[0]
    sm = N.new('GeometryNodeSetMaterial')
    sm.inputs['Material'].default_value = mat
    L.new(last, sm.inputs['Geometry'])
    L.new(sm.outputs[0], out.inputs[0])
    holder = bpy.data.objects.new(name, bpy.data.meshes.new(name))
    U.link(holder, coll)
    mod = holder.modifiers.new(name, 'NODES')
    mod.node_group = ng
    holder.location = P0
    return holder


def _flake(N):
    g = N.new('GeometryNodeMeshGrid')
    g.inputs['Size X'].default_value = 0.025
    g.inputs['Size Y'].default_value = 0.018
    g.inputs['Vertices X'].default_value = 2
    g.inputs['Vertices Y'].default_value = 2
    return g


def _ember(N):
    s = N.new('GeometryNodeMeshIcoSphere')
    s.inputs['Radius'].default_value = 0.008
    s.inputs['Subdivisions'].default_value = 1
    return s


def _eye(N):
    s = N.new('GeometryNodeMeshIcoSphere')
    s.inputs['Radius'].default_value = 0.35
    s.inputs['Subdivisions'].default_value = 1
    return s


def build(M, coll):
    W = {}
    # ---------------------------------------------------------------- ground
    grid('ground_near', 70.0, 280, coll, M['ash'])
    grid('ground_far', 2800.0, 180, coll, M['ash'], hole=34.0)
    # ---------------------------------------------------------------- rocks and ruins
    k = 0
    for i in range(140):
        a = U.hash1(i * 17 + 3) * 2 * math.pi
        r = 9 + U.hash1(i * 29 + 5) ** 0.6 * 140
        x, y = math.cos(a) * r, math.sin(a) * r
        if -18 < x < 18 and -60 < y < -2:   # keep the step-out view and the horizon line clear-ish
            continue
        size = 0.25 + 1.6 * U.hash1(i * 31 + 7) ** 2
        rock(f'rock_{i}', size, ground_at(x, y) - Vector((0, 0, size * 0.25)), i, coll, M['basalt'])
        k += 1
    walls = [(-14, 18, 9, 6.5, 0.4), (22, 12, 14, 9.0, -0.9), (-36, -20, 18, 12.0, 1.2), (40, -35, 10, 7.0, 0.2), (-60, 40, 24, 16, -0.3),
             (75, 60, 30, 22, 0.8), (-95, -70, 26, 18, 0.5), (110, -90, 34, 26, -1.1), (-25, -120, 30, 20, 0.1), (30, -150, 40, 30, -0.2)]
    for i, (x, y, w, h, yaw) in enumerate(walls):
        ruin_wall(f'ruin_{i}', w, h, ground_at(x, y) - Vector((0, 0, 0.4)), yaw, i + 1, coll, M['basalt'])
    for i, (x, y, yaw) in enumerate(((-9, 26, 0.6), (16, 30, -0.2), (-30, 5, 1.4), (34, -14, 0.3))):
        c = U.cylinder(f'column_{i}', 0.9, 8.0, loc=ground_at(x, y) + Vector((0, 0, 0.6)), rot=(math.pi / 2, 0, yaw), coll=coll, mat=M['basalt'], verts=16)
    # ---------------------------------------------------------------- fires (flames + a light that flickers)
    W['fires'] = []
    for i, (x, y) in enumerate(((-12, -22), (9, -34), (-20, 14), (18, 22), (-40, -60), (35, -75), (-70, -40), (60, -30), (-8, -90), (90, -120),
                                (-120, -110), (14, -55))):
        base = ground_at(x, y)
        for j in range(3):
            fl = U.plane(f'flame_{i}_{j}', 1.2 + 0.4 * j, 2.6 + 0.8 * j, loc=base + Vector((0.3 * j - 0.3, 0.2 * j, 1.2 + 0.4 * j)),
                         rot=(math.pi / 2, 0, j * 1.1), coll=coll, mat=M['flame'])
        lt = U.point_light(f'fire_light_{i}', 3500, (1.0, 0.38, 0.08), base + Vector((0, 0, 1.5)), radius=1.0, coll=coll)
        W['fires'].append(lt)
    # ---------------------------------------------------------------- sky, sun, air
    dome = U.sphere('sky', 1500.0, loc=P0, coll=coll, mat=M['sky'], segs=64, rings=32)
    dome.visible_shadow = False
    sun_d = bpy.data.lights.new('dead_sun', 'SUN')
    sun_d.energy = 0.8
    sun_d.color = (1.0, 0.42, 0.18)
    sun_d.angle = math.radians(4)
    sun = bpy.data.objects.new('dead_sun', sun_d)
    U.link(sun, coll)
    sun.rotation_euler = (-SUN_DIR).to_track_quat('-Z', 'Y').to_euler()
    air = U.box('air', (3400, 3400, 1300), loc=P0 + Vector((0, 0, 640)), coll=coll)
    air.data.materials.append(M['air'])
    air.visible_shadow = False
    # smoke clouds to fall through
    for i, z in enumerate((140, 230, 330, 430)):
        for j in range(3):   # each layer is three sheets, so falling through it takes a moment
            cl = U.plane(f'cloud_{i}_{j}', 1400, 1400, loc=P0 + Vector((-120 + 40 * i + 90 * j, -80 + 60 * j, z + 9 * j)), coll=coll, mat=M['cloud'])
            cl.visible_shadow = False
    # ---------------------------------------------------------------- the enemy on the horizon, and falling ash
    _gn_scatter('enemy', coll, 3200, ((-420, -560, 0.5), (420, -300, 6.0)), _eye, M['enemy_light'], glow=(0.15, 1.0), seed=4, scale=(0.6, 1.4))
    W['ash'] = _gn_scatter('ashfall', coll, 5000, ((-14, -26, -1.0), (14, 8, 12.0)), _flake, M['ash_flake'], fall=0.45, drift=0.35, spin=0.8, seed=8)
    emb = _gn_scatter('embers', coll, 700, ((-14, -26, -1.0), (14, 8, 12.0)), _ember, M['ember'], fall=-0.35, drift=0.5, spin=0.0, seed=9)
    emb['glow'] = 1.0
    return W
