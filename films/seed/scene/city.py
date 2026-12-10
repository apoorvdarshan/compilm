# The dead city: a crossroads of two streets between concrete towers, long after everyone left. Cracked asphalt with faded
# markings, raised sidewalks of square slabs, a lamp post on the south-west corner where the seed comes down, and the
# towers: floors of punched windows, rain-streaked, their tops broken. Down both streets more of them recede into haze.
#
# Everything that changes over the centuries reads keyed values: "green" (moss, grass in the cracks, ivy stains), "snow",
# "wet" (rain-dark surfaces, puddles) and "decay" (cracks widening).
import math
import random
import bpy
import bmesh
from mathutils import Vector
from . import util as U
from .nodes import new as new_mat

TREE = Vector((-9.2, -9.2, 0.15))         # where the seed lands: a crack in the corner sidewalk
LAMP = Vector((-10.15, -8.35, 0.15))      # the lamp post beside it
STREET_HALF = 7.0                          # each street is 14 m kerb to kerb
WALK = 4.0                                 # sidewalks
KEYED = {}                                 # name -> [shader Value nodes], keyed per frame by the choreography


def keyed(g, name, default=0.0):
    nd = g.node('ShaderNodeValue')
    nd.label = name
    nd.outputs[0].default_value = default
    KEYED.setdefault(name, []).append(nd)
    return nd.outputs[0]


def key_value(name, frame, v):
    for nd in KEYED.get(name, []):
        nd.outputs[0].default_value = v
        nd.outputs[0].keyframe_insert('default_value', frame=frame)


# ------------------------------------------------------------------ materials
def materials(M):
    # concrete: warm grey, darker grime at the foot, rain streaks down from every ledge, moss once the green comes
    m, g = new_mat('concrete')
    pos = g.node('ShaderNodeNewGeometry')
    nrm = pos.outputs['Normal']
    co = pos.outputs['Position']
    big = g.noise(co, scale=0.08, detail=4, rough=0.55)
    streak_co = g.node('ShaderNodeMapping')
    g.link(co, streak_co.inputs['Vector'])
    streak_co.inputs['Scale'].default_value = (2.6, 2.6, 0.12)
    streak = g.noise(streak_co.outputs[0], scale=3.0, detail=3, rough=0.5)
    sz = g.node('ShaderNodeSeparateXYZ')
    g.link(co, sz.inputs[0])
    nz = g.node('ShaderNodeSeparateXYZ')
    g.link(nrm, nz.inputs[0])
    foot = g.math('SUBTRACT', 1.0, g.math('MULTIPLY', sz.outputs['Z'], 0.35, clamp=True))
    base = g.mix(big.outputs['Fac'], (0.2, 0.19, 0.175), (0.34, 0.325, 0.3))
    tint = g.attr('tint', 'OBJECT').outputs['Color']
    base = g.mix(1.0, base, tint, blend='MULTIPLY')
    grime = g.attr('grime', 'OBJECT').outputs['Fac']
    streaks = g.math('MULTIPLY', g.math('SUBTRACT', streak.outputs['Fac'], 0.45), 2.2, clamp=True)
    col = g.mix(g.math('MULTIPLY', streaks, g.math('MULTIPLY', grime, 0.75)), base, (0.06, 0.058, 0.052))
    col = g.mix(g.math('MULTIPLY', foot, 0.5), col, (0.05, 0.045, 0.04))
    wet = keyed(g, 'wet')
    col = g.mix(g.math('MULTIPLY', wet, 0.45), col, (0.03, 0.03, 0.03))
    green = keyed(g, 'green')
    mossn = g.noise(co, scale=0.6, detail=6, rough=0.6)
    up = g.math('ADD', g.math('MULTIPLY', nz.outputs['Z'], 0.6), g.math('MULTIPLY', foot, 0.35))
    moss = g.math('MULTIPLY', g.math('SUBTRACT', g.math('ADD', g.math('MULTIPLY', mossn.outputs['Fac'], 0.9), g.math('MULTIPLY', up, 0.5)),
                                     g.math('SUBTRACT', 1.25, g.math('MULTIPLY', green, 0.95))), 6.0, clamp=True)
    col = g.mix(moss, col, g.mix(mossn.outputs['Fac'], (0.03, 0.055, 0.012), (0.08, 0.1, 0.025)))
    snow = keyed(g, 'snow')
    snowm = g.math('MULTIPLY', g.math('SUBTRACT', g.math('ADD', nz.outputs['Z'], g.math('MULTIPLY', mossn.outputs['Fac'], 0.3)),
                                      g.math('SUBTRACT', 1.25, g.math('MULTIPLY', snow, 0.7))), 8.0, clamp=True)
    col = g.mix(snowm, col, (0.8, 0.82, 0.86))
    rough = g.math('SUBTRACT', 0.92, g.math('MULTIPLY', wet, 0.45))
    b = g.bsdf(base=col, rough=rough, spec=0.3)
    fine = g.noise(co, scale=9.0, detail=5)
    g.link(g.bump(g.math('ADD', fine.outputs['Fac'], g.math('MULTIPLY', moss, 0.6)), strength=0.25, distance=0.03), b.inputs['Normal'])
    g.output(b)
    M['concrete'] = m
    # the dark inside of a window
    m, g = new_mat('void')
    g.output(g.bsdf(base=(0.008, 0.008, 0.008), rough=0.95))
    M['void'] = m
    # asphalt: aggregate, patches, cracks that widen with decay and fill with green, faded markings, puddles in the rain
    m, g = new_mat('asphalt')
    geo = g.node('ShaderNodeNewGeometry')
    co = geo.outputs['Position']
    sep = g.node('ShaderNodeSeparateXYZ')
    g.link(co, sep.inputs[0])
    x, y = sep.outputs['X'], sep.outputs['Y']
    agg = g.noise(co, scale=40.0, detail=2)
    patch = g.noise(co, scale=0.18, detail=3)
    base = g.mix(patch.outputs['Fac'], (0.022, 0.022, 0.024), (0.05, 0.049, 0.047))
    base = g.mix(g.math('MULTIPLY', agg.outputs['Fac'], 0.35), base, (0.09, 0.088, 0.085))
    decay = keyed(g, 'decay')
    vor = g.node('ShaderNodeTexVoronoi', Scale=0.55, _feature='DISTANCE_TO_EDGE')
    warp = g.noise(co, scale=0.9, detail=3)
    wc = g.node('ShaderNodeVectorMath', _operation='ADD')
    g.link(co, wc.inputs[0])
    g.link(g.math('MULTIPLY', warp.outputs['Fac'], 1.6), wc.inputs[1])
    g.link(wc.outputs[0], vor.inputs['Vector'])
    vor2 = g.node('ShaderNodeTexVoronoi', Scale=2.2, _feature='DISTANCE_TO_EDGE')
    g.link(wc.outputs[0], vor2.inputs['Vector'])
    width = g.math('ADD', 0.012, g.math('MULTIPLY', decay, 0.05))
    crack = g.math('LESS_THAN', vor.outputs['Distance'], width)
    crack2 = g.math('MULTIPLY', g.math('LESS_THAN', vor2.outputs['Distance'], g.math('MULTIPLY', width, 0.5)), g.math('ADD', 0.2, decay))
    cracks = g.math('MAXIMUM', crack, g.math('MINIMUM', crack2, 1.0))
    # markings: a dashed centre line down each street, and zebra crossings at the junction
    ax, ay = g.math('ABSOLUTE', x), g.math('ABSOLUTE', y)
    cl_x = g.math('MULTIPLY', g.math('LESS_THAN', ay, 0.09), g.math('GREATER_THAN', g.math('FRACT', g.math('DIVIDE', x, 6.0)), 0.5))
    cl_x = g.math('MULTIPLY', cl_x, g.math('GREATER_THAN', ax, 14.0))
    cl_y = g.math('MULTIPLY', g.math('LESS_THAN', ax, 0.09), g.math('GREATER_THAN', g.math('FRACT', g.math('DIVIDE', y, 6.0)), 0.5))
    cl_y = g.math('MULTIPLY', cl_y, g.math('GREATER_THAN', ay, 14.0))
    zx = g.math('MULTIPLY', g.math('MULTIPLY', g.math('GREATER_THAN', ax, 8.5), g.math('LESS_THAN', ax, 12.0)),
                g.math('MULTIPLY', g.math('LESS_THAN', ay, 6.2), g.math('GREATER_THAN', g.math('FRACT', g.math('DIVIDE', y, 1.0)), 0.5)))
    zy = g.math('MULTIPLY', g.math('MULTIPLY', g.math('GREATER_THAN', ay, 8.5), g.math('LESS_THAN', ay, 12.0)),
                g.math('MULTIPLY', g.math('LESS_THAN', ax, 6.2), g.math('GREATER_THAN', g.math('FRACT', g.math('DIVIDE', x, 1.0)), 0.5)))
    paint = g.math('MAXIMUM', g.math('MAXIMUM', cl_x, cl_y), g.math('MAXIMUM', zx, zy))
    fade = g.noise(co, scale=1.4, detail=4)
    paint = g.math('MULTIPLY', paint, g.math('MULTIPLY', g.math('SUBTRACT', fade.outputs['Fac'], 0.3), 2.5, clamp=True))
    paint = g.math('MULTIPLY', paint, g.math('SUBTRACT', 1.0, g.math('MULTIPLY', decay, 0.8)))
    col = g.mix(g.math('MULTIPLY', paint, 0.8), base, (0.42, 0.41, 0.37))
    green = keyed(g, 'green')
    gr = g.noise(co, scale=0.35, detail=5)
    cover = g.math('MULTIPLY', g.math('SUBTRACT', g.math('ADD', gr.outputs['Fac'], g.math('MULTIPLY', green, 0.9)), 1.05), 4.0, clamp=True)
    plant = g.mix(gr.outputs['Fac'], (0.025, 0.045, 0.01), (0.07, 0.09, 0.02))
    col = g.mix(g.math('MAXIMUM', g.math('MULTIPLY', cracks, g.math('MULTIPLY', green, 4.0, clamp=True)), cover), col, plant)
    col = g.mix(g.math('MULTIPLY', cracks, g.math('SUBTRACT', 1.0, g.math('MULTIPLY', green, 4.0, clamp=True))), col, (0.008, 0.008, 0.008))
    wet = keyed(g, 'wet')
    puddle = g.math('MULTIPLY', g.math('MULTIPLY', g.math('SUBTRACT', 0.36, patch.outputs['Fac']), 14.0, clamp=True), wet)
    col = g.mix(g.math('MULTIPLY', wet, 0.5), col, g.mix(0.5, col, (0.0, 0.0, 0.0)))
    snow = keyed(g, 'snow')
    snowm = g.math('MULTIPLY', g.math('SUBTRACT', g.math('ADD', g.math('MULTIPLY', gr.outputs['Fac'], 0.5), snow), 0.85), 5.0, clamp=True)
    col = g.mix(snowm, col, (0.78, 0.8, 0.84))
    rough = g.math('SUBTRACT', g.math('SUBTRACT', 0.88, g.math('MULTIPLY', wet, 0.35)), g.math('MULTIPLY', puddle, 0.5))
    b = g.bsdf(base=col, rough=rough, spec=0.35)
    h = g.math('ADD', g.math('MULTIPLY', agg.outputs['Fac'], 0.3), g.math('MULTIPLY', cracks, -1.0))
    g.link(g.bump(h, strength=g.math('SUBTRACT', 0.35, g.math('MULTIPLY', puddle, 0.33)), distance=0.02), b.inputs['Normal'])
    g.output(b)
    M['asphalt'] = m
    # sidewalk slabs: a 1.5 m grid of joints, the odd slab stained, grass in the joints once the green comes
    m, g = new_mat('pavement')
    geo = g.node('ShaderNodeNewGeometry')
    co = geo.outputs['Position']
    sep = g.node('ShaderNodeSeparateXYZ')
    g.link(co, sep.inputs[0])
    jx = g.math('LESS_THAN', g.math('ABSOLUTE', g.math('SUBTRACT', g.math('FRACT', g.math('DIVIDE', sep.outputs['X'], 1.5)), 0.5)), 0.49)
    jy = g.math('LESS_THAN', g.math('ABSOLUTE', g.math('SUBTRACT', g.math('FRACT', g.math('DIVIDE', sep.outputs['Y'], 1.5)), 0.5)), 0.49)
    slab = g.math('MULTIPLY', jx, jy)
    cell = g.node('ShaderNodeVectorMath', _operation='SNAP')
    g.link(co, cell.inputs[0])
    cell.inputs[1].default_value = (1.5, 1.5, 1.5)
    tone = g.node('ShaderNodeTexWhiteNoise', _noise_dimensions='3D')
    g.link(cell.outputs[0], tone.inputs['Vector'])
    dirt = g.noise(co, scale=0.5, detail=5)
    grit = g.noise(co, scale=260.0, detail=2)
    pits = g.node('ShaderNodeTexVoronoi', Scale=90.0)
    g.link(co, pits.inputs['Vector'])
    base = g.mix(tone.outputs['Value'], (0.12, 0.112, 0.1), (0.2, 0.185, 0.165))
    base = g.mix(g.math('MULTIPLY', dirt.outputs['Fac'], 0.6), base, (0.08, 0.075, 0.07))
    base = g.mix(g.math('MULTIPLY', grit.outputs['Fac'], 0.45), base, (0.36, 0.35, 0.33))
    # the crack through the corner slab (it runs past the point where the seed comes down), and the hairline ones
    cr = g.node('ShaderNodeTexVoronoi', Scale=0.9, _feature='DISTANCE_TO_EDGE')
    wv = g.node('ShaderNodeVectorMath', _operation='ADD')
    g.link(co, wv.inputs[0])
    g.link(g.math('MULTIPLY', g.noise(co, scale=3.0, detail=4).outputs['Fac'], 0.35), wv.inputs[1])
    g.link(wv.outputs[0], cr.inputs['Vector'])
    crack = g.math('LESS_THAN', cr.outputs['Distance'], g.math('ADD', 0.006, g.math('MULTIPLY', keyed(g, 'decay'), 0.03)))
    base = g.mix(crack, base, (0.012, 0.01, 0.008))
    green = keyed(g, 'green')
    joint_green = g.math('MULTIPLY', g.math('SUBTRACT', 1.0, slab), g.math('MULTIPLY', green, 5.0, clamp=True))
    cover = g.math('MULTIPLY', g.math('SUBTRACT', g.math('ADD', dirt.outputs['Fac'], g.math('MULTIPLY', green, 0.85)), 1.05), 4.0, clamp=True)
    col = g.mix(g.math('MAXIMUM', joint_green, cover), base, g.mix(dirt.outputs['Fac'], (0.03, 0.05, 0.012), (0.075, 0.09, 0.02)))
    col = g.mix(g.math('SUBTRACT', 1.0, slab), col, (0.03, 0.029, 0.027))
    wet = keyed(g, 'wet')
    col = g.mix(g.math('MULTIPLY', wet, 0.45), col, (0.02, 0.02, 0.02))
    snow = keyed(g, 'snow')
    snowm = g.math('MULTIPLY', g.math('SUBTRACT', g.math('ADD', g.math('MULTIPLY', dirt.outputs['Fac'], 0.5), snow), 0.85), 5.0, clamp=True)
    col = g.mix(snowm, col, (0.78, 0.8, 0.84))
    b = g.bsdf(base=col, rough=g.math('SUBTRACT', 0.9, g.math('MULTIPLY', wet, 0.4)), spec=0.3)
    hgt = g.math('ADD', g.math('ADD', slab, g.math('MULTIPLY', dirt.outputs['Fac'], 0.2)), g.math('SUBTRACT', g.math('MULTIPLY', grit.outputs['Fac'], 0.25), crack))
    hgt = g.math('SUBTRACT', hgt, g.math('MULTIPLY', g.math('LESS_THAN', pits.outputs['Distance'], 0.12), 0.15))
    g.link(g.bump(hgt, strength=0.45, distance=0.004), b.inputs['Normal'])
    g.output(b)
    M['pavement'] = m
    # rusted steel (the lamp post, the rebar)
    m, g = new_mat('rust')
    co = g.coords('Object')
    n1 = g.noise(co, scale=6.0, detail=6, rough=0.65)
    rust = g.math('MULTIPLY', g.math('SUBTRACT', n1.outputs['Fac'], 0.35), 3.0, clamp=True)
    age = keyed(g, 'rust', 0.4)
    rust = g.math('MINIMUM', 1.0, g.math('ADD', g.math('MULTIPLY', rust, age), g.math('MULTIPLY', age, 0.3)))
    col = g.mix(rust, (0.05, 0.055, 0.058), g.mix(n1.outputs['Fac'], (0.12, 0.035, 0.01), (0.25, 0.08, 0.02)))
    b = g.bsdf(base=col, metal=g.math('SUBTRACT', 0.8, g.math('MULTIPLY', rust, 0.75)), rough=g.math('ADD', 0.45, g.math('MULTIPLY', rust, 0.5)))
    g.link(g.bump(n1.outputs['Fac'], strength=0.3, distance=0.004), b.inputs['Normal'])
    g.output(b)
    M['rust'] = m


# ------------------------------------------------------------------ towers
STYLES = ('punched', 'ribbon', 'grid')


def facade(bm, origin, along, width, floors, floor_h, rng, style, tops, shop=True):
    """One wall, cell by cell: window recesses (dark at the back), a slab edge under every floor, open shopfronts at the
    street, and a broken top: column c stands `tops[c]` floors high, its last floor snapped off at a random height."""
    out = along.cross(Vector((0, 0, 1))).normalized()          # outward (the footprint runs anticlockwise)
    cols = len(tops)
    cw = width / cols
    if style == 'punched':
        ww, wh, sill = cw * rng.uniform(0.45, 0.6), floor_h * rng.uniform(0.4, 0.5), floor_h * 0.3
    elif style == 'ribbon':
        ww, wh, sill = cw - 0.14, floor_h * 0.5, floor_h * 0.42
    else:
        ww, wh, sill = cw * 0.68, floor_h * 0.72, floor_h * 0.14

    def P(u, v, dd=0.0):
        return bm.verts.new(origin + along * u + Vector((0, 0, v)) - out * dd)

    def quad(u0, v0, u1, v1, dd=0.0, mat=0):
        f = bm.faces.new((P(u0, v0, dd), P(u1, v0, dd), P(u1, v1, dd), P(u0, v1, dd)))
        f.material_index = mat

    def recess(a, b, lo, hi, depth, mat_back=1):
        o = [P(a, lo), P(b, lo), P(b, hi), P(a, hi)]
        i = [P(a, lo, depth), P(b, lo, depth), P(b, hi, depth), P(a, hi, depth)]
        for k in range(4):
            bm.faces.new((o[k], i[k], i[(k + 1) % 4], o[(k + 1) % 4]))
        f = bm.faces.new((i[0], i[1], i[2], i[3]))
        f.material_index = mat_back

    for c in range(cols):
        u0 = c * cw
        n = tops[c]
        for r in range(int(math.ceil(n))):
            v0 = r * floor_h
            part = n - r                                  # < 1 on the snapped-off top floor
            vtop = v0 + floor_h * min(1.0, part)
            if part < 1.0:                                 # a broken stump of wall
                quad(u0, v0, u0 + cw, vtop)
                continue
            if r == 0 and shop:                            # shopfronts: wide dark openings at the street
                a, b = u0 + 0.25, u0 + cw - 0.25
                quad(u0, v0, a, vtop)
                quad(b, v0, u0 + cw, vtop)
                quad(a, v0 + floor_h * 0.86, b, vtop)
                recess(a, b, v0 + 0.05, v0 + floor_h * 0.86, 1.6)
                continue
            a, b = u0 + (cw - ww) / 2, u0 + (cw + ww) / 2
            lo, hi = v0 + sill, v0 + sill + wh
            quad(u0, v0, a, vtop)
            quad(b, v0, u0 + cw, vtop)
            quad(a, v0, b, lo)
            quad(a, hi, b, vtop)
            recess(a, b, lo, hi, 0.3)
            # the slab edge, standing a little proud of the wall
            band = [P(u0, v0 + floor_h - 0.32, -0.12), P(u0 + cw, v0 + floor_h - 0.32, -0.12), P(u0 + cw, v0 + floor_h, -0.12), P(u0, v0 + floor_h, -0.12)]
            bm.faces.new(band)
            bm.faces.new((P(u0, v0 + floor_h, -0.12), P(u0 + cw, v0 + floor_h, -0.12), P(u0 + cw, v0 + floor_h, 0.0), P(u0, v0 + floor_h, 0.0)))


def skyline(cols, floors, ruin, rng):
    """How many floors each column keeps: whole towers, or a jagged bite out of the top."""
    if ruin <= 0.05:
        return [float(floors)] * cols
    bite_c = rng.uniform(0, cols)
    bite_w = rng.uniform(0.25, 0.7) * cols
    out = []
    for c in range(cols):
        d = ruin * floors * (0.25 * rng.random() + 0.75 * math.exp(-((c - bite_c) / bite_w) ** 2))
        out.append(max(1.3, floors - d - rng.uniform(0.0, 0.8)))
    return out


def tower(name, coll, M, x, y, w, d, floors, seed, ruin=0.4, floor_h=3.3, shop=True):
    rng = random.Random(seed)
    style = rng.choice(STYLES)
    bm = bmesh.new()
    corners = [Vector((x, y, 0)), Vector((x + w, y, 0)), Vector((x + w, y + d, 0)), Vector((x, y + d, 0))]
    walls = []
    for k in range(4):
        a, b = corners[k], corners[(k + 1) % 4]
        L = (b - a).length
        cols = max(2, int(L / rng.uniform(2.8, 3.4)))
        tops = skyline(cols, floors, ruin, rng)
        walls.append((a, b, L, cols, tops))
    # walls meeting at a corner agree on its height
    for k in range(4):
        nxt = walls[(k + 1) % 4]
        h = min(walls[k][4][-1], nxt[4][0])
        walls[k][4][-1] = h
        nxt[4][0] = h
    for a, b, L, cols, tops in walls:
        facade(bm, a, (b - a).normalized(), L, floors, floor_h, rng, style, tops, shop)
    # the roof, where the tower still has one; floors exposed where it does not
    lowest = min(min(t) for *_, t in walls)
    for r in range(1, int(lowest) + 1):
        if r == int(lowest) or (ruin > 0.05 and r >= int(lowest) - 1):
            z = r * floor_h
            vs = [bm.verts.new((c.x + 0.05 * (1 if c.x == x else -1), c.y + 0.05 * (1 if c.y == y else -1), z)) for c in corners]
            bm.faces.new(vs)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.001)
    ob = U.mesh_obj(name, bm, coll, M['concrete'])
    ob.data.materials.append(M['void'])
    ob['tint'] = (rng.uniform(0.85, 1.12), rng.uniform(0.85, 1.05), rng.uniform(0.8, 1.0))
    ob['grime'] = rng.uniform(0.3, 1.0)
    # rebar out of the broken columns
    if ruin > 0.05:
        for a, b, L, cols, tops in walls:
            dirn = (b - a).normalized()
            for c in range(cols):
                if tops[c] < floors - 0.5 and rng.random() < 0.35:
                    for k in range(rng.randint(1, 3)):
                        base = a + dirn * (c * L / cols + rng.uniform(0.2, L / cols - 0.2)) + Vector((0, 0, tops[c] * floor_h))
                        tip = base + Vector((rng.uniform(-0.25, 0.25), rng.uniform(-0.25, 0.25), rng.uniform(0.4, 1.3)))
                        rb = U.curve_tube(f'{name}_rebar', [base, base.lerp(tip, 0.5) + Vector((0, 0, 0.05)), tip], 0.012, coll=coll, mat=M['rust'], res=4)
    return ob


def rubble(name, coll, M, center, radius, n, seed, height=0.9):
    """A heap of broken concrete: tilted slabs and blocks round a pile."""
    rng = random.Random(seed)
    bm = bmesh.new()
    for k in range(n):
        r = radius * math.sqrt(rng.random())
        a = rng.uniform(0, 2 * math.pi)
        h = height * (1 - r / radius) ** 1.2
        sx, sy, sz = rng.uniform(0.25, 1.4), rng.uniform(0.2, 1.0), rng.uniform(0.08, 0.45)
        geo = bmesh.ops.create_cube(bm, size=1.0)
        q = Vector((rng.uniform(-0.6, 0.6), rng.uniform(-0.6, 0.6), rng.uniform(-3.1, 3.1)))
        from mathutils import Euler
        rot = Euler(q).to_matrix()
        for v in geo['verts']:
            v.co = rot @ Vector((v.co.x * sx, v.co.y * sy, v.co.z * sz)) + center + Vector((math.cos(a) * r, math.sin(a) * r, h * rng.uniform(0.3, 1.0)))
    ob = U.mesh_obj(name, bm, coll, M['concrete'])
    ob['tint'] = (0.95, 0.93, 0.9)
    ob['grime'] = 0.8
    return ob


def blocks(M, coll, seed=3):
    """The towers round the junction, and more down both streets into the haze."""
    rng = random.Random(seed)
    obs = []
    edge = STREET_HALF + WALK
    # the four corners of the junction (the south-west one, where the seed lands, has mostly fallen)
    corner = [(-1, -1, 3, 0.75, 'sw'), (1, -1, 12, 0.35, 'se'), (1, 1, 9, 0.45, 'ne'), (-1, 1, 15, 0.3, 'nw')]
    for sx, sy, fl, ruin, nm in corner:
        x = edge if sx > 0 else -edge - 18.0
        y = edge if sy > 0 else -edge - 16.0
        obs.append(tower(f'tower_{nm}', coll, M, x, y, 18.0, 16.0, fl, rng.randrange(1000), ruin))
    rubble('rubble_sw', coll, M, Vector((-edge - 6.0, -edge - 3.0, 0.0)), 5.0, 60, 11, 1.6)
    rubble('rubble_se', coll, M, Vector((edge + 3.0, -edge - 0.6, 0.1)), 2.5, 22, 12, 0.7)
    rubble('rubble_nw', coll, M, Vector((-edge - 1.0, edge + 2.0, 0.1)), 2.0, 16, 13, 0.6)
    # down the streets: rows on either side, getting taller and hazier
    for axis in ('x', 'y'):
        for sgn in (-1, 1):
            d = edge + 18.0 + 4.0
            while d < 320.0:
                w = rng.uniform(14.0, 24.0)
                for side in (-1, 1):
                    fl = rng.randint(5, 20)
                    ruin = rng.uniform(0.0, 0.6) if rng.random() < 0.7 else 0.0
                    if axis == 'x':
                        x0 = sgn * d if sgn > 0 else -d - w
                        y0 = edge if side > 0 else -edge - 16.0
                        obs.append(tower(f'row_{axis}{sgn}{side}_{int(d)}', coll, M, x0, y0, w, 16.0, fl, rng.randrange(10000), ruin))
                    else:
                        y0 = sgn * d if sgn > 0 else -d - w
                        x0 = edge if side > 0 else -edge - 16.0
                        obs.append(tower(f'row_{axis}{sgn}{side}_{int(d)}', coll, M, x0, y0, 16.0, w, fl, rng.randrange(10000), ruin))
                    if d < 140 and rng.random() < 0.5:
                        c = Vector((x0 + rng.uniform(0, w), (edge - 0.5) * side, 0.05)) if axis == 'x' else Vector(((edge - 0.5) * side, y0 + rng.uniform(0, w), 0.05))
                        rubble(f'rubble_{axis}{sgn}{side}_{int(d)}', coll, M, c, rng.uniform(1.2, 2.6), rng.randint(8, 20), rng.randrange(9999), rng.uniform(0.4, 1.0))
                d += w + rng.uniform(3.0, 9.0)
    return obs


def ground(M, coll):
    """Two crossing streets, raised sidewalks along every block, a wide plain of asphalt beyond."""
    road = U.plane('road', 900, 900, loc=(0, 0, 0), coll=coll, mat=M['asphalt'])
    walks = []
    edge = STREET_HALF
    for sx in (-1, 1):
        for sy in (-1, 1):
            # an L of sidewalk round each corner block, 0.15 m up, with a kerb
            x0, y0 = sx * edge, sy * edge
            for (cx, cy, w, d) in ((x0 + sx * 160.0, y0 + sy * WALK / 2, 320.0, WALK), (x0 + sx * WALK / 2, y0 + sy * 160.0, WALK, 320.0)):
                b = U.box(f'walk_{sx}{sy}_{len(walks)}', (w, d, 0.15), loc=(cx, cy, 0.075), coll=coll, mat=M['pavement'], bevel=0.02, segments=1)
                walks.append(b)
    return road, walks


def lamp_post(M, coll):
    """A street lamp: a tapered pole, a curved arm over the road, a flat head."""
    p = LAMP
    pole = U.lathe('lamp_pole', [(0.11, 0.0), (0.11, 0.35), (0.075, 0.45), (0.065, 3.5), (0.05, 6.6), (0.0, 6.62)], coll=coll, mat=M['rust'], segments=24, loc=p)
    pts = [p + Vector((0, 0, 6.3)), p + Vector((0.35, 0.35, 6.75)), p + Vector((0.95, 0.95, 6.9)), p + Vector((1.55, 1.55, 6.85))]
    arm = U.curve_tube('lamp_arm', pts, 0.035, coll=coll, mat=M['rust'], res=8)
    head = U.box('lamp_head', (0.62, 0.3, 0.1), loc=p + Vector((1.62, 1.62, 6.8)), rot=(0, 0, math.radians(45)), coll=coll, mat=M['rust'], bevel=0.03)
    root = bpy.data.objects.new('lamp', None)
    U.link(root, coll)
    root.location = p
    for ob in (pole, arm, head):
        ob.parent = root
        ob.matrix_parent_inverse = root.matrix_world.inverted()
    return root


def build(M, coll):
    materials(M)
    ground(M, coll)
    obs = blocks(M, coll)
    lamp = lamp_post(M, coll)
    print('CITY towers', len(obs))
    return {'towers': obs, 'lamp': lamp}
