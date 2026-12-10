# Things left in the street: rusted cars, more lamp posts (some bent over), and the seed itself, a maple key.
import math
import random
import bpy
import bmesh
from mathutils import Vector, Euler, Matrix
from . import util as U
from .nodes import new as new_mat


def materials(M):
    # old car paint, mostly gone to rust; the glass long broken out
    m, g = new_mat('carbody')
    co = g.coords('Object')
    n1 = g.noise(co, scale=2.5, detail=6, rough=0.62)
    n2 = g.noise(co, scale=14.0, detail=3)
    paint = g.attr('paint', 'OBJECT').outputs['Color']
    rust = g.math('MULTIPLY', g.math('SUBTRACT', g.math('ADD', n1.outputs['Fac'], g.math('MULTIPLY', n2.outputs['Fac'], 0.25)), 0.5), 3.5, clamp=True)
    rcol = g.mix(n2.outputs['Fac'], (0.06, 0.022, 0.009), (0.14, 0.05, 0.016))
    dirt = g.mix(0.7, paint, (0.07, 0.065, 0.06))
    col = g.mix(rust, dirt, rcol)
    b = g.bsdf(base=col, metal=g.math('SUBTRACT', 0.2, g.math('MULTIPLY', rust, 0.2)), rough=g.math('ADD', 0.62, g.math('MULTIPLY', rust, 0.35)), spec=0.3)
    g.link(g.bump(g.math('ADD', rust, g.math('MULTIPLY', n2.outputs['Fac'], 0.3)), strength=0.35, distance=0.006), b.inputs['Normal'])
    g.output(b)
    M['carbody'] = m
    m, g = new_mat('tyre')
    g.output(g.bsdf(base=(0.012, 0.012, 0.012), rough=0.9))
    M['tyre'] = m
    # the maple key: a tan wing, veined, light through it; a darker nutlet
    m, g = new_mat('samara')
    uv = g.coords('UV')
    sep = g.node('ShaderNodeSeparateXYZ')
    g.link(uv, sep.inputs[0])
    veins = g.math('POWER', g.math('ABSOLUTE', g.math('SINE', g.math('MULTIPLY', g.math('ADD', sep.outputs['Y'], g.math('MULTIPLY', sep.outputs['X'], 0.35)), 70.0))), 18.0)
    base = g.mix(sep.outputs['X'], (0.42, 0.2, 0.06), (0.7, 0.45, 0.18))
    col = g.mix(g.math('MULTIPLY', veins, 0.5), base, (0.2, 0.09, 0.03))
    b = g.bsdf(base=col, rough=0.55, spec=0.3)
    tr = g.node('ShaderNodeBsdfTranslucent')
    g.link(g.mix(0.5, col, (0.8, 0.5, 0.2)), tr.inputs['Color'])
    mx = g.node('ShaderNodeMixShader', Fac=0.55)
    g.link(b.outputs[0], mx.inputs[1])
    g.link(tr.outputs[0], mx.inputs[2])
    g.output(mx)
    m.use_backface_culling = False
    M['samara'] = m
    m, g = new_mat('nutlet')
    co = g.coords('Object')
    n = g.noise(co, scale=180.0, detail=4)
    b = g.bsdf(base=g.mix(n.outputs['Fac'], (0.09, 0.045, 0.02), (0.2, 0.11, 0.05)), rough=0.6, spec=0.35)
    g.link(g.bump(n.outputs['Fac'], strength=0.4, distance=0.0005), b.inputs['Normal'])
    g.output(b)
    M['nutlet'] = m


def car(name, coll, M, loc, yaw, seed, roll=0.0, sink=0.0):
    """A sedan wreck: a lofted body (bonnet, cabin, boot), dark empty windows, flat tyres."""
    rng = random.Random(seed)
    L, W = 4.5, 1.78
    # side profile: (x along the car, top of the body at that x, bottom of the body)
    prof = [(-2.25, 0.62, 0.32), (-2.15, 0.78, 0.28), (-1.6, 0.86, 0.26), (-1.05, 0.88, 0.26), (-0.75, 1.36, 0.26), (0.35, 1.42, 0.26),
            (0.95, 0.98, 0.26), (1.85, 0.9, 0.26), (2.2, 0.8, 0.3), (2.25, 0.62, 0.34)]
    bm = bmesh.new()
    rings = []
    for x, top, bot in prof:
        cabin = top > 1.1
        w2 = W / 2 * (0.86 if cabin else 1.0)
        tw = w2 * (0.82 if cabin else 0.96)
        ring = [bm.verts.new((x, -W / 2, bot)), bm.verts.new((x, W / 2, bot)), bm.verts.new((x, W / 2, top - 0.12 if not cabin else 0.98)),
                bm.verts.new((x, tw, top)), bm.verts.new((x, -tw, top)), bm.verts.new((x, -W / 2, top - 0.12 if not cabin else 0.98))]
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for k in range(6):
            bm.faces.new((a[k], a[(k + 1) % 6], b[(k + 1) % 6], b[k]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    body = U.mesh_obj(name, bm, coll, M['carbody'])
    body.data.materials.append(M['void'])
    # windows: the cabin's side and end faces turn dark
    for f in body.data.polygons:
        c = f.center
        if c.z > 1.02 and abs(f.normal.z) < 0.75:
            f.material_index = 1
    mod = body.modifiers.new('bevel', 'BEVEL')
    mod.width, mod.segments, mod.limit_method = 0.06, 2, 'ANGLE'
    body['paint'] = rng.choice([(0.25, 0.04, 0.03), (0.05, 0.1, 0.18), (0.3, 0.29, 0.26), (0.06, 0.12, 0.07), (0.32, 0.24, 0.1)])
    for sx in (-1.38, 1.38):
        for sy in (-0.8, 0.8):
            t = U.cylinder(f'{name}_tyre', 0.32, 0.22, loc=(sx, sy, 0.27), rot=(math.pi / 2, 0, 0), coll=coll, mat=M['tyre'], verts=20)
            t.scale = (1.0, 0.82, 1.0)           # flat
            t.parent = body
    body.location = loc + Vector((0, 0, -sink))
    body.rotation_euler = (roll, rng.uniform(-0.03, 0.03), yaw)
    return body


def street_lamp(name, coll, M, base, yaw, lean=0.0, lean_dir=0.0):
    """A lamp post like the one on the corner, standing or bent over."""
    pole = U.lathe(f'{name}_pole', [(0.11, 0.0), (0.11, 0.35), (0.075, 0.45), (0.065, 3.5), (0.05, 6.6), (0.0, 6.62)], coll=coll, mat=M['rust'], segments=16)
    pts = [Vector((0, 0, 6.3)), Vector((0.45, 0, 6.75)), Vector((1.2, 0, 6.9)), Vector((1.95, 0, 6.85))]
    arm = U.curve_tube(f'{name}_arm', pts, 0.035, coll=coll, mat=M['rust'], res=6)
    head = U.box(f'{name}_head', (0.62, 0.3, 0.1), loc=(2.05, 0, 6.8), coll=coll, mat=M['rust'], bevel=0.03)
    root = bpy.data.objects.new(name, None)
    U.link(root, coll)
    for ob in (pole, arm, head):
        ob.parent = root
    root.location = base
    root.rotation_euler = Euler((lean * math.cos(lean_dir), lean * math.sin(lean_dir), yaw))
    return root


def samara(coll, M):
    """The maple key: a single wing (3.6 cm) on its seed; the wing lies along +x from the nutlet at the origin."""
    bm = bmesh.new()
    n = 24
    top, bot = [], []
    for i in range(n + 1):
        f = i / n
        x = 0.004 + 0.034 * f
        # the wing widens from the nutlet and ends rounded; its leading edge (top) is nearly straight and thick
        w = 0.0115 * math.sin(math.pi * min(1.0, f * 1.15)) ** 0.8 * (0.6 + 0.4 * f) + 0.0015
        top.append(bm.verts.new((x, 0.0035 + 0.0006 * math.sin(f * 3), 0.0005 * f)))
        bot.append(bm.verts.new((x, 0.0035 - w, 0.0008 * math.sin(f * math.pi))))
    for i in range(n):
        bm.faces.new((top[i], top[i + 1], bot[i + 1], bot[i]))
    uv = bm.loops.layers.uv.new()
    for fc in bm.faces:
        for lp in fc.loops:
            lp[uv].uv = ((lp.vert.co.x - 0.004) / 0.034, (lp.vert.co.y + 0.01) / 0.015)
    wing = U.mesh_obj('samara_wing', bm, coll, M['samara'], smooth_shade=True)
    nut = U.sphere('samara_nut', 0.0042, loc=(0.0015, 0.0, 0.0), coll=coll, mat=M['nutlet'], segs=16, rings=10)
    nut.scale = (1.35, 1.0, 0.8)
    root = bpy.data.objects.new('seed', None)
    U.link(root, coll)
    for ob in (wing, nut):
        ob.parent = root
    return root


def build(M, coll):
    materials(M)
    cars = []
    # the street east of the junction, and the junction itself
    for i, (x, y, yaw, roll, sink) in enumerate([(24.0, -4.4, 0.06, 0.0, 0.1), (31.5, 3.6, math.pi - 0.18, 0.02, 0.12), (46.0, -2.2, 0.35, 0.0, 0.1),
                                                 (63.0, 4.2, math.pi + 0.05, 0.0, 0.08), (3.5, 11.5, math.pi / 2 + 0.25, 0.0, 0.1),
                                                 (-24.0, 3.8, math.pi, 0.0, 0.1), (-40.0, -4.6, 0.12, -0.05, 0.12), (-4.0, -30.0, math.pi / 2, 0.0, 0.1)]):
        cars.append(car(f'car{i}', coll, M, Vector((x, y, 0.0)), yaw, 50 + i, roll, sink))
    lamps = []
    for i, x in enumerate((18.0, 38.0, 58.0, 78.0, 98.0, -28.0, -48.0, -68.0)):
        for side in (-1, 1):
            if (i + (side > 0)) % 2:
                continue
            y = side * 7.6
            yaw = math.pi / 2 if side < 0 else -math.pi / 2
            lean = 0.0 if i % 3 else 0.35
            lamps.append(street_lamp(f'lamp{i}{side}', coll, M, Vector((x, y, 0.15)), yaw, lean, yaw + 0.4))
    seed = samara(coll, M)
    return {'cars': cars, 'lamps': lamps, 'seed': seed}
