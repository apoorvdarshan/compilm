# What comes back: grass in the cracks first, then everywhere; then the maple's children, spreading out from it into
# a forest; and the towers crumbling into it.
#
# One ground object carries a geometry-nodes tree that scatters points over the district and gives each a year: grass
# takes the cracks near the tree first and the open ground later; trees come up in a widening ring round the maple, a
# few decades a ring. Every plant's size is its age; the season colours the grass. Nothing grows where a tower still
# stands. The towers carry a second tree that snaps them off lower and lower as the centuries pass.
import math
import random
import bpy
import bmesh
from mathutils import Vector
from . import util as U
from . import tree as TR
from .nodes import new as new_mat

AREA = 320.0                    # the square of ground (m) the plants can cover, centred on the junction


def materials(M):
    m, g = new_mat('grass')
    dry = g.attr('dry', 'INSTANCER').outputs['Fac']
    hu = g.attr('hue', 'INSTANCER').outputs['Fac']
    uv = g.coords('UV')
    sep = g.node('ShaderNodeSeparateXYZ')
    g.link(uv, sep.inputs[0])
    green = g.mix(hu, (0.03, 0.075, 0.012), (0.09, 0.16, 0.02))
    straw = g.mix(hu, (0.32, 0.22, 0.08), (0.45, 0.36, 0.16))
    col = g.mix(dry, green, straw)
    col = g.mix(g.math('MULTIPLY', g.math('SUBTRACT', 1.0, sep.outputs['Y']), 0.6), col, (0.02, 0.025, 0.01))
    b = g.bsdf(base=col, rough=0.55, spec=0.3)
    tr = g.node('ShaderNodeBsdfTranslucent')
    g.link(g.mix(dry, (0.12, 0.25, 0.02), (0.5, 0.38, 0.1)), tr.inputs['Color'])
    mx = g.node('ShaderNodeMixShader', Fac=0.3)
    g.link(b.outputs[0], mx.inputs[1])
    g.link(tr.outputs[0], mx.inputs[2])
    g.output(mx)
    m.use_backface_culling = False
    M['grass'] = m


def tuft(name, coll, M, blades=14, h=0.4, seed=0):
    """A clump of grass blades: curved, tapering ribbons leaning out from the middle."""
    rng = random.Random(seed)
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new()
    for b in range(blades):
        a = rng.uniform(0, 2 * math.pi)
        lean = rng.uniform(0.15, 0.6)
        hh = h * rng.uniform(0.6, 1.15)
        w = rng.uniform(0.006, 0.011)
        d = Vector((math.cos(a), math.sin(a), 0.0))
        side = Vector((-d.y, d.x, 0.0))
        base = d * rng.uniform(0.0, 0.05)
        rows = []
        n = 6
        for i in range(n + 1):
            f = i / n
            p = base + d * (lean * hh * f * f) + Vector((0, 0, hh * (f - 0.25 * lean * f * f)))
            ww = w * (1 - f) + 0.0008
            rows.append((bm.verts.new(p - side * ww), bm.verts.new(p + side * ww), f))
        for (a0, b0, f0), (a1, b1, f1) in zip(rows, rows[1:]):
            fc = bm.faces.new((a0, b0, b1, a1))
            for lp, (u, v) in zip(fc.loops, ((0, f0), (1, f0), (1, f1), (0, f1))):
                lp[uv].uv = (u, v)
    ob = U.mesh_obj(name, bm, coll, M['grass'], smooth_shade=True)
    return ob


def ground_mask(n, towers, edge):
    """A grid of vertices over the district; 'built' marks the ones under a tower's footprint (nothing grows there
    while it stands)."""
    bm = bmesh.new()
    res = n
    step = AREA / res
    foot = []
    for t in towers:
        bb = [t.matrix_world @ Vector(c) for c in t.bound_box]
        xs, ys = [p.x for p in bb], [p.y for p in bb]
        foot.append((min(xs), max(xs), min(ys), max(ys)))
    verts = {}
    for i in range(res + 1):
        for j in range(res + 1):
            verts[i, j] = bm.verts.new((-AREA / 2 + i * step, -AREA / 2 + j * step, 0.0))
    for i in range(res):
        for j in range(res):
            bm.faces.new((verts[i, j], verts[i + 1, j], verts[i + 1, j + 1], verts[i, j + 1]))
    bm.verts.ensure_lookup_table()
    me = bpy.data.meshes.new('flora_ground')
    bm.to_mesh(me)
    built = []
    for v in me.vertices:
        x, y = v.co.x, v.co.y
        built.append(1.0 if any(a - 0.5 <= x <= b + 0.5 and c - 0.5 <= y <= d + 0.5 for a, b, c, d in foot) else 0.0)
    at = me.attributes.new('built', 'FLOAT', 'POINT')
    at.data.foreach_set('value', built)
    return me


def flora_nodes(M, tufts_coll, trees_coll, mother):
    G = TR.GN('flora')
    ng = G.ng
    for nm, typ in (('Geometry', 'NodeSocketGeometry'), ('Year', 'NodeSocketFloat'), ('Season', 'NodeSocketFloat'),
                    ('Grass', 'NodeSocketFloat'), ('Forest', 'NodeSocketFloat')):
        ng.interface.new_socket(nm, in_out='INPUT', socket_type=typ)
    ng.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    gi, go = G.node('NodeGroupInput'), G.node('NodeGroupOutput')
    year, season, grass_k, forest_k = gi.outputs['Year'], gi.outputs['Season'], gi.outputs['Grass'], gi.outputs['Forest']
    S = G.math('FRACT', season)
    open_ground = G.cmp('LESS_THAN', G.attr('built'), 0.5)
    outs = []
    # ---- grass: a dense scatter; each tuft gets a year from how near the tree it is and how cracked the ground is
    dp = G.node('GeometryNodeDistributePointsOnFaces', distribute_method='RANDOM')
    G.put(dp.inputs['Mesh'], gi.outputs['Geometry'])
    G.put(dp.inputs['Selection'], open_ground)
    G.put(dp.inputs['Density'], 1.6)
    G.put(dp.inputs['Seed'], 4)
    pts = dp.outputs['Points']
    pos = G.node('GeometryNodeInputPosition').outputs['Position']
    px, py, pz = G.separate(pos)
    dist = G.vmath('LENGTH', G.combine(G.math('SUBTRACT', px, mother.x), G.math('SUBTRACT', py, mother.y), 0.0))
    idx = G.node('GeometryNodeInputIndex').outputs['Index']
    crack = G.node('ShaderNodeTexVoronoi', feature='DISTANCE_TO_EDGE')
    G.put(crack.inputs['Vector'], pos)
    G.put(crack.inputs['Scale'], 0.55)
    nz = G.node('ShaderNodeTexNoise')
    G.put(nz.inputs['Vector'], pos)
    G.put(nz.inputs['Scale'], 0.06)
    # 0 = first (cracks right by the tree), 1 = last (open ground far off)
    order = G.math('ADD', G.math('MULTIPLY', G.math('MINIMUM', G.math('DIVIDE', crack.outputs['Distance'], 0.25), 1.0), 0.45),
                   G.math('ADD', G.math('MULTIPLY', G.math('MINIMUM', G.math('DIVIDE', dist, 150.0), 1.0), 0.35),
                          G.math('MULTIPLY', nz.outputs['Fac'], 0.25)))
    born = G.math('SUBTRACT', grass_k, order)
    size = G.math('MULTIPLY', G.smooth(0.0, 0.12, born), G.rand(0.55, 1.3, idx, 3))
    dry = G.math('MAXIMUM', G.smooth(0.7, 0.84, S), G.math('SUBTRACT', 1.0, G.smooth(0.28, 0.42, S)))
    pts = G.store(pts, 'dry', G.math('MAXIMUM', dry, G.math('MULTIPLY', G.rand(0.0, 0.35, idx, 9), 1.0)))
    pts = G.store(pts, 'hue', G.rand(0.0, 1.0, idx, 5))
    ci = G.node('GeometryNodeCollectionInfo')
    ci.inputs['Collection'].default_value = tufts_coll
    ci.inputs['Separate Children'].default_value = True
    ci.inputs['Reset Children'].default_value = True
    rot = G.combine(G.rand(-0.15, 0.15, idx, 21), G.rand(-0.15, 0.15, idx, 22), G.rand(0.0, 6.283, idx, 23))
    io = G.node('GeometryNodeInstanceOnPoints')
    G.put(io.inputs['Points'], pts)
    G.put(io.inputs['Selection'], G.cmp('GREATER_THAN', size, 0.02))
    G.put(io.inputs['Instance'], ci.outputs[0])
    G.put(io.inputs['Pick Instance'], True)
    G.put(io.inputs['Instance Index'], G.math('FLOOR', G.rand(0.0, 2.99, idx, 31)))
    G.put(io.inputs['Rotation'], rot)
    G.put(io.inputs['Scale'], size)
    outs.append(io.outputs['Instances'])
    # ---- trees: the maple's children, coming up in a widening ring round it
    tp = G.node('GeometryNodeDistributePointsOnFaces', distribute_method='POISSON')
    G.put(tp.inputs['Mesh'], gi.outputs['Geometry'])
    G.put(tp.inputs['Selection'], open_ground)
    G.put(tp.inputs['Distance Min'], 6.5)
    G.put(tp.inputs['Density Max'], 0.03)
    G.put(tp.inputs['Seed'], 8)
    tpts = tp.outputs['Points']
    tpos = G.node('GeometryNodeInputPosition').outputs['Position']
    tx, ty, tz = G.separate(tpos)
    tdist = G.vmath('LENGTH', G.combine(G.math('SUBTRACT', tx, mother.x), G.math('SUBTRACT', ty, mother.y), 0.0))
    tid = G.node('GeometryNodeInputIndex').outputs['Index']
    # the year it comes up: 35 years on, then outwards at about a metre every three years, with a scatter
    tborn = G.math('ADD', G.math('ADD', 35.0, G.math('MULTIPLY', tdist, 3.2)), G.rand(-25.0, 60.0, tid, 41))
    tage = G.math('SUBTRACT', year, tborn)
    grow = G.math('MULTIPLY', G.math('SUBTRACT', 1.0, G.math('EXPONENT', G.math('DIVIDE', G.math('MULTIPLY', tage, -1.0), 70.0))), G.rand(0.55, 1.05, tid, 43))
    near = G.cmp('GREATER_THAN', tdist, 18.0)                      # the old maple keeps a clearing round it
    tsel = G.boolean('AND', G.boolean('AND', G.cmp('GREATER_THAN', tage, 0.0), near), G.cmp('GREATER_THAN', forest_k, 0.5))
    tci = G.node('GeometryNodeCollectionInfo')
    tci.inputs['Collection'].default_value = trees_coll
    tci.inputs['Separate Children'].default_value = True
    tci.inputs['Reset Children'].default_value = True
    trot = G.combine(0.0, 0.0, G.rand(0.0, 6.283, tid, 45))
    tio = G.node('GeometryNodeInstanceOnPoints')
    G.put(tio.inputs['Points'], tpts)
    G.put(tio.inputs['Selection'], tsel)
    G.put(tio.inputs['Instance'], tci.outputs[0])
    G.put(tio.inputs['Pick Instance'], True)
    G.put(tio.inputs['Instance Index'], G.math('FLOOR', G.rand(0.0, 2.99, tid, 47)))
    G.put(tio.inputs['Rotation'], trot)
    G.put(tio.inputs['Scale'], G.math('MAXIMUM', 0.02, grow))
    outs.append(tio.outputs['Instances'])
    jn = G.node('GeometryNodeJoinGeometry')
    for o in outs:
        G.put(jn.inputs[0], o)
    G.put(go.inputs[0], jn.outputs[0])
    return ng


def crumble_nodes():
    """Snap a tower off at a jagged line that comes down as `Crumble` goes from 0 to 1 (faces above it are gone)."""
    G = TR.GN('crumble')
    ng = G.ng
    for nm, typ in (('Geometry', 'NodeSocketGeometry'), ('Crumble', 'NodeSocketFloat')):
        ng.interface.new_socket(nm, in_out='INPUT', socket_type=typ)
    ng.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    gi, go = G.node('NodeGroupInput'), G.node('NodeGroupOutput')
    bb = G.node('GeometryNodeBoundBox')
    G.put(bb.inputs['Geometry'], gi.outputs['Geometry'])
    top = G.separate(bb.outputs['Max'])[2]
    pos = G.node('GeometryNodeInputPosition').outputs['Position']
    px, py, pz = G.separate(pos)
    nz = G.node('ShaderNodeTexNoise')
    G.put(nz.inputs['Vector'], pos)
    G.put(nz.inputs['Scale'], 0.09)
    k = gi.outputs['Crumble']
    cut = G.math('ADD', G.math('MULTIPLY', top, G.math('SUBTRACT', 1.0, G.math('MULTIPLY', k, 0.88))),
                 G.math('MULTIPLY', G.math('SUBTRACT', nz.outputs['Fac'], 0.5), G.math('MULTIPLY', k, 16.0)))
    dl = G.node('GeometryNodeDeleteGeometry', domain='FACE')
    G.put(dl.inputs['Geometry'], gi.outputs['Geometry'])
    G.put(dl.inputs['Selection'], G.cmp('GREATER_THAN', pz, G.math('ADD', cut, 0.01)))
    G.put(go.inputs[0], dl.outputs['Geometry'])
    return ng


def build(M, coll, towers, mother_pos, season_trees_cb=None):
    materials(M)
    tcoll = bpy.data.collections.new('tufts')          # instanced only
    for k in range(3):
        tuft(f'tuft{k}', tcoll, M, blades=10 + 4 * k, h=0.32 + 0.1 * k, seed=k)
    fcoll = bpy.data.collections.new('forest_trees')        # instanced only: the forest's three kinds of tree
    lcoll = bpy.data.collections.new('forest_leaves')
    forest = []
    for k, s in enumerate((11, 23, 37)):
        t = TR.build(M, fcoll, seed=s, name=f'forest{k}', leaf_step=0.16, lowpoly=True, realize=True, leaf_coll=lcoll)
        TR.set_inputs(t, year=70.0, season=0.55, wind=0.0, leaf_size=0.3)
        forest.append(t)
    me = ground_mask(160, towers, 0)
    ob = bpy.data.objects.new('flora', me)
    U.link(ob, coll)
    ob.location = (0, 0, 0.16)
    mod = ob.modifiers.new('flora', 'NODES')
    mod.node_group = flora_nodes(M, tcoll, fcoll, mother_pos)
    ob['_ids'] = {s.name: s.identifier for s in mod.node_group.interface.items_tree if s.item_type == 'SOCKET' and s.in_out == 'INPUT'}
    cr = crumble_nodes()
    for t in towers:
        m = t.modifiers.new('crumble', 'NODES')
        m.node_group = cr
    return {'flora': ob, 'forest': forest}


def set_flora(ob, frame=None, **kw):
    mod = ob.modifiers['flora']
    ids = ob['_ids']
    for nm, v in kw.items():
        key = {'year': 'Year', 'season': 'Season', 'grass': 'Grass', 'forest': 'Forest'}[nm]
        getattr(mod.properties.inputs, ids[key]).value = float(v)
        if frame is not None:
            ob.keyframe_insert(f'modifiers["flora"].properties.inputs.{ids[key]}.value', frame=frame)


def set_crumble(towers, value, frame=None, gid=None):
    for t in towers:
        mod = t.modifiers['crumble']
        if gid is None:
            gid = [s.identifier for s in mod.node_group.interface.items_tree if s.item_type == 'SOCKET' and s.in_out == 'INPUT' and s.name == 'Crumble'][0]
        v = value(t) if callable(value) else value
        getattr(mod.properties.inputs, gid).value = float(v)
        if frame is not None:
            t.keyframe_insert(f'modifiers["crumble"].properties.inputs.{gid}.value', frame=frame)
