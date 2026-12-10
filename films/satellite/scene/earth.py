# The Earth, seen from low orbit: continents, oceans that glint, a cloud layer, cities that light the night side
# (and can go dark one by one), and the thin shell of atmosphere that glows at the limb.
#
# Scale: the Earth is built at 1/1000 (1 unit = 1 km) and kept at a fixed offset below the camera, so it shows no
# parallax when the camera moves a few metres around the satellite, exactly as the real one would not.
import math
import bpy
import bmesh
from mathutils import Vector
from . import util as U, nodes as N

R = 6371.0          # Earth radius, units (km at 1/1000)
ALT = 400.0         # orbit altitude
ATMO = 115.0        # the atmosphere shell: above the airglow layer
CLOUDS = 9.0        # height of the cloud layer

STATE = {}


def icosphere(name, r, subdiv, coll, mat):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=r)
    ob = U.mesh_obj(name, bm, coll, mat, smooth_shade=True)
    return ob


def _sun_dot(g, sun):
    """Dot product of the surface normal with the direction towards the sun (a socket)."""
    vt = g.node('ShaderNodeVectorTransform', _vector_type='NORMAL', _convert_from='OBJECT', _convert_to='WORLD')
    g.link(_unit(g), vt.inputs[0])
    d = g.vmath('DOT_PRODUCT', vt.outputs[0], tuple(sun))
    STATE.setdefault('sun_dots', []).append(d)
    return d.outputs['Value']


def _unit(g):
    """Object-space position on the unit sphere (stable texture space for the whole planet)."""
    return g.vmath('NORMALIZE', g.coords('Object')).outputs[0]


def _val(g, label, v):
    nd = g.node('ShaderNodeValue')
    nd.label = label
    nd.outputs[0].default_value = v
    STATE.setdefault('values', {}).setdefault(label, []).append(nd)
    return nd.outputs[0]


def _warp(g, p, scale, amount):
    """Domain warp: p + amount * (noise colour - 0.5)."""
    nz = g.noise(p, scale=scale, detail=3.0, rough=0.5)
    c = g.vmath('SUBTRACT', nz.outputs['Color'], (0.5, 0.5, 0.5)).outputs[0]
    s = g.vmath('SCALE', c)
    s.inputs['Scale'].default_value = amount
    return g.vmath('ADD', p, s.outputs[0]).outputs[0]


def surface_material(sun):
    m, g = N.new('earth_surface')
    p = _unit(g)
    # ---- continents: a warped fractal; land where it rises over the sea level
    pw = _warp(g, p, 1.4, 0.45)
    cont = g.noise(pw, scale=1.9, detail=9.0, rough=0.62)
    land = g.ramp(cont.outputs['Fac'], [(0.0, (0, 0, 0)), (0.535, (0, 0, 0)), (0.545, (1, 1, 1)), (1.0, (1, 1, 1))])
    coast = g.ramp(cont.outputs['Fac'], [(0.0, (0, 0, 0)), (0.52, (0, 0, 0)), (0.545, (1, 1, 1)), (0.6, (0, 0, 0)), (1.0, (0, 0, 0))])
    # ---- day colours: desert, scrub and forest by a second noise; shallow seas lighter along the coasts
    biome = g.noise(p, scale=5.0, detail=8.0, rough=0.6)
    landcol = g.ramp(biome.outputs['Fac'], [(0.0, (0.035, 0.05, 0.022)), (0.45, (0.06, 0.07, 0.035)),
                                           (0.55, (0.16, 0.12, 0.07)), (0.7, (0.30, 0.22, 0.13)), (1.0, (0.36, 0.28, 0.17))])
    sea = g.mix(coast.outputs['Color'], (0.004, 0.012, 0.032), (0.01, 0.05, 0.08))
    base = g.mix(land.outputs['Color'], sea, landcol.outputs['Color'])
    rough = g.mix(land.outputs['Color'], (0.32, 0.32, 0.32), (0.92, 0.92, 0.92))
    relief = g.noise(p, scale=60.0, detail=10.0, rough=0.6)
    nrm = g.bump(g.math('MULTIPLY', relief.outputs['Fac'], land.outputs['Color']), strength=0.25, distance=0.8)
    # ---- city lights, the way they look from orbit: thousands of separate points, dense in the cities, thinning
    # out through the suburbs, strung along highways, with wide dark country between. A density field says how
    # likely each tiny point is to be lit; nothing is a smooth blob.
    pop = g.noise(p, scale=7.0, detail=6.0, rough=0.55)
    popm = g.ramp(pop.outputs['Fac'], [(0.0, (0, 0, 0)), (0.53, (0, 0, 0)), (0.70, (1, 1, 1)), (1.0, (1, 1, 1))])
    pop_c = g.math('ADD', popm.outputs['Color'], g.math('MULTIPLY', coast.outputs['Color'], 0.7), clamp=True)  # people live on coasts
    blackout = _val(g, 'blackout', 0.0)

    def towns(scale, r0, r1, seed):
        vor = g.node('ShaderNodeTexVoronoi', _feature='F1', _voronoi_dimensions='4D')
        g.link(p, vor.inputs['Vector'])
        vor.inputs['W'].default_value = seed
        vor.inputs['Scale'].default_value = scale
        vor.inputs['Randomness'].default_value = 1.0
        rnd = g.node('ShaderNodeSeparateColor')
        g.link(vor.outputs['Color'], rnd.inputs[0])
        radius = g.math('MULTIPLY_ADD', g.math('POWER', rnd.outputs[1], 3.0), r1, r0)   # a few big ones, many small
        t = g.math('SUBTRACT', 1.0, g.math('DIVIDE', vor.outputs['Distance'], radius), clamp=True)
        dens = g.math('POWER', t, 1.4)
        alive = g.math('GREATER_THAN', rnd.outputs[0], blackout)        # each town has its own moment to go dark
        return g.math('MULTIPLY', dens, alive)

    big = towns(110.0, 0.10, 0.42, 1.3)
    small = g.math('MULTIPLY', towns(520.0, 0.10, 0.30, 7.9), 0.8)
    # highways: straight runs along the edges of large random cells (cities sit near the junctions), broken into
    # stretches so they never close into a grid, and only where people live
    ve = g.node('ShaderNodeTexVoronoi', _feature='DISTANCE_TO_EDGE', _voronoi_dimensions='3D')
    g.link(p, ve.inputs['Vector'])
    ve.inputs['Scale'].default_value = 110.0
    ve.inputs['Randomness'].default_value = 1.0
    hw = g.ramp(ve.outputs['Distance'], [(0.0, (1, 1, 1)), (0.0045, (0.5, 0.5, 0.5)), (0.011, (0, 0, 0)), (1.0, (0, 0, 0))])
    hw_on = g.math('GREATER_THAN', g.noise(p, scale=70.0, detail=2.0).outputs['Fac'], g.math('MULTIPLY_ADD', blackout, 0.5, 0.47))
    hwv = g.math('MULTIPLY', g.math('MULTIPLY', hw.outputs['Color'], 0.55), hw_on)
    hw_on2 = g.math('GREATER_THAN', g.noise(p, scale=70.0, detail=2.0).outputs['Fac'], g.math('MULTIPLY_ADD', blackout, 0.4, 0.55))
    dens = g.math('MAXIMUM', g.math('MAXIMUM', big, small), g.math('MULTIPLY', g.math('MULTIPLY', hw.outputs['Color'], 0.3), hw_on2))
    dens = g.math('MULTIPLY', g.math('MULTIPLY', dens, pop_c), land.outputs['Color'])
    # the points themselves (cells of about 700 m): lit with probability = density
    sp = g.node('ShaderNodeTexVoronoi', _feature='F1', _voronoi_dimensions='3D')
    g.link(p, sp.inputs['Vector'])
    sp.inputs['Scale'].default_value = 9000.0
    srnd = g.node('ShaderNodeSeparateColor')
    g.link(sp.outputs['Color'], srnd.inputs[0])
    STATE['srnd'] = srnd
    dot = g.ramp(sp.outputs['Distance'], [(0.0, (1, 1, 1)), (0.12, (0.5, 0.5, 0.5)), (0.3, (0, 0, 0)), (1.0, (0, 0, 0))])
    lit = g.math('LESS_THAN', srnd.outputs[0], g.math('MULTIPLY', dens, 1.15))
    spark = g.math('MULTIPLY', g.math('MULTIPLY', dot.outputs['Color'], lit), g.math('MULTIPLY_ADD', g.math('POWER', srnd.outputs[1], 3.0), 2.4, 0.25))
    glow = g.math('MULTIPLY_ADD', dens, 0.025, spark)                    # plus the faint glow of scattered light
    cities, roadv = big, hwv
    # only on the night side: fade in across the terminator
    sd01 = g.math('MULTIPLY_ADD', _sun_dot(g, sun), 0.5, 0.5)     # the dot is in [-1, 1]; ramps take [0, 1]
    night = g.ramp(sd01, [(0.0, (1, 1, 1)), (0.5, (1, 1, 1)), (0.56, (0, 0, 0)), (1.0, (0, 0, 0))])
    glow = g.math('MULTIPLY', glow, night.outputs['Color'])
    STATE['dbg'] = dict(cont=cont.outputs['Fac'], biome=biome.outputs['Fac'], land=land.outputs['Color'], pop=pop_c, cities=cities, dens=dens, roads=roadv, glow=glow,
                        night=night.outputs['Color'], sd01=sd01, out=g.out, nt=g.nt)
    lw = g.node('ShaderNodeLayerWeight', Blend=0.5)
    ext = g.math('POWER', g.math('SUBTRACT', 1.0, lw.outputs['Facing']), 0.7)
    glow = g.math('MULTIPLY', glow, ext)
    k = _val(g, 'city_k', 4.0)
    led = g.math('GREATER_THAN', STATE['srnd'].outputs[2], 0.78)
    city_col = g.mix(led, (1.0, 0.56, 0.20), (1.0, 0.88, 0.70))
    city_col = g.mix(g.math('POWER', lw.outputs['Facing'], 3.0), city_col, (1.0, 0.32, 0.08))
    b = g.bsdf(base=base, rough=rough, normal=nrm, emit=city_col, emit_k=g.math('MULTIPLY', glow, k))
    g.output(b)
    return m


def cloud_material(sun):
    m, g = N.new('earth_clouds')
    p = _unit(g)
    pw = _warp(g, p, 3.0, 0.6)
    # big weather systems, then the fine texture of cloud streets inside them
    big = g.noise(pw, scale=4.0, detail=10.0, rough=0.62)
    fine = g.noise(p, scale=60.0, detail=10.0, rough=0.7)
    cov = g.math('MULTIPLY_ADD', fine.outputs['Fac'], 0.35, big.outputs['Fac'])
    cover = _val(g, 'cloud_cover', 0.72)
    dens = g.math('SUBTRACT', cov, cover)
    dens = g.math('MULTIPLY', dens, 7.0, clamp=True)
    b = g.bsdf(base=(0.92, 0.93, 0.95), rough=0.95, alpha=dens,
               normal=g.bump(fine.outputs['Fac'], strength=0.35, distance=0.5))
    g.output(b)
    return m


def atmo_material(sun):
    """The atmosphere, from the geometry of each camera ray rather than a glow texture.

    b is the ray's closest approach to the Earth's centre (object space, km). Two layers:
    - air (Rayleigh, scale height H): the column of air along the ray, by the Chapman approximation. Lit by the sun
      at the ray's tangent point: blue by day, orange-red along the terminator, nothing at night.
    - airglow: a thin emitting layer near 95 km that glows on the night side too. Seen edge-on it is the green line
      that floats just above the night horizon in photographs from orbit.
    Both are emission on a transparent shell, drawn only on its near side."""
    m, g = N.new('earth_atmo')
    P = g.coords('Object')
    geo = g.node('ShaderNodeNewGeometry')
    vt = g.node('ShaderNodeVectorTransform', _vector_type='VECTOR', _convert_from='WORLD', _convert_to='OBJECT')
    g.link(geo.outputs['Incoming'], vt.inputs[0])
    I = g.vmath('NORMALIZE', vt.outputs[0]).outputs[0]
    b = g.vmath('LENGTH', g.vmath('CROSS_PRODUCT', P, I).outputs[0]).outputs['Value']
    pd = g.vmath('DOT_PRODUCT', P, I).outputs['Value']
    tangent = g.vmath('SUBTRACT', P, g.vmath('SCALE', I).outputs[0])
    sc_node = tangent.inputs[1].links[0].from_node
    g.link(pd, sc_node.inputs['Scale'])
    # sun at the tangent point
    vn = g.node('ShaderNodeVectorTransform', _vector_type='NORMAL', _convert_from='OBJECT', _convert_to='WORLD')
    g.link(g.vmath('NORMALIZE', tangent.outputs[0]).outputs[0], vn.inputs[0])
    d = g.vmath('DOT_PRODUCT', vn.outputs[0], tuple(sun))
    STATE.setdefault('sun_dots', []).append(d)
    sd01 = g.math('MULTIPLY_ADD', d.outputs['Value'], 0.5, 0.5)

    def chord(r_):
        """sqrt(max(r^2 - b^2, 0)), as (r - b)(r + b) so it keeps its precision near the edge."""
        return g.math('SQRT', g.math('MAXIMUM', g.math('MULTIPLY', g.math('SUBTRACT', r_, b), g.math('ADD', r_, b)), 0.0))

    hits = g.math('LESS_THAN', b, R)                      # the ray ends on the ground
    # ---- air column (Chapman)
    Hs = 8.0
    x = g.math('SUBTRACT', b, R)
    above = g.math('MULTIPLY', math.sqrt(2 * math.pi * R * Hs), g.math('EXPONENT', g.math('DIVIDE', g.math('MAXIMUM', x, 0.0), -Hs)))
    mu = g.math('DIVIDE', chord(R), R)
    below = g.math('MINIMUM', g.math('DIVIDE', Hs, g.math('MAXIMUM', mu, 1e-4)), 0.5 * math.sqrt(2 * math.pi * R * Hs))
    col_air = g.mix(hits, above, below)
    col = g.ramp(sd01, [(0.0, (0.0, 0.0, 0.0)), (0.43, (0.0, 0.0, 0.0)), (0.47, (0.45, 0.06, 0.02)),
                        (0.50, (1.0, 0.35, 0.07)), (0.53, (0.7, 0.62, 0.75)), (0.58, (0.22, 0.45, 1.0)), (1.0, (0.2, 0.42, 1.0))])
    k_air = _val(g, 'atmo_k', 3.0)
    air = g.vmath('SCALE', col.outputs['Color'])
    g.link(g.math('MULTIPLY', g.math('MULTIPLY', col_air, k_air), 0.004), air.inputs['Scale'])
    # ---- airglow: the slab between 92 and 100 km; twice through it if the ray clears the ground, once if not
    slab = g.math('SUBTRACT', chord(R + 100.0), chord(R + 92.0))
    slab = g.math('MULTIPLY', slab, g.math('SUBTRACT', 2.0, hits))
    # in photographs the line stands clear of the ground, with dark air under it (extinction in the low atmosphere
    # dims what lies behind): sharpen the profile so the edge-on peak dominates
    peak = 2.0 * math.sqrt(8.0 * (2 * R + 192.0))
    slab = g.math('MULTIPLY', g.math('POWER', g.math('DIVIDE', slab, peak, clamp=True), 3.0), peak)
    k_glow = _val(g, 'airglow_k', 1.0)
    glow = g.vmath('SCALE', (0.55, 1.0, 0.45))
    g.link(g.math('MULTIPLY', g.math('MULTIPLY', slab, k_glow), 0.0005), glow.inputs['Scale'])
    # the faint red layer (oxygen, ~150-250 km) over the green one
    red = g.math('SUBTRACT', chord(R + 250.0), chord(R + 150.0))
    red = g.math('MULTIPLY', red, g.math('SUBTRACT', 2.0, hits))
    peak_r = 2.0 * math.sqrt(100.0 * (2 * R + 400.0))
    red = g.math('MULTIPLY', g.math('POWER', g.math('DIVIDE', red, peak_r, clamp=True), 4.0), peak_r)
    redv = g.vmath('SCALE', (1.0, 0.22, 0.12))
    g.link(g.math('MULTIPLY', g.math('MULTIPLY', red, k_glow), 0.00003), redv.inputs['Scale'])
    total = g.vmath('ADD', g.vmath('ADD', air.outputs[0], glow.outputs[0]).outputs[0], redv.outputs[0]).outputs[0]
    front = g.math('SUBTRACT', 1.0, geo.outputs['Backfacing'])
    em = g.node('ShaderNodeEmission', Color=total, Strength=front)
    tr = g.node('ShaderNodeBsdfTransparent')
    add = g.node('ShaderNodeAddShader')
    g.link(tr.outputs[0], add.inputs[0])
    g.link(em.outputs[0], add.inputs[1])
    g.output(add)
    return m


def build(coll, sun, cam=None):
    """sun: unit vector towards the sun. cam: if given, the Earth follows it (no parallax)."""
    STATE.clear()
    root = bpy.data.objects.new('earth', None)
    U.link(root, coll)
    surf = icosphere('earth_surface', R, 7, coll, surface_material(sun))
    cl = icosphere('earth_clouds', R + CLOUDS, 6, coll, cloud_material(sun))
    at = icosphere('earth_atmo', R + ATMO, 6, coll, atmo_material(sun))
    for o in (surf, cl, at):
        o.parent = root
    at.visible_shadow = False
    at.visible_diffuse = False
    at.visible_glossy = False
    cl.visible_glossy = False
    if cam is not None:
        c = root.constraints.new('COPY_LOCATION')
        c.target = cam
        c.use_offset = True
        root.location = (0.0, 0.0, -(R + ALT))
    else:
        root.location = (0.0, 0.0, -(R + ALT))
    STATE['root'] = root
    return root


def set_value(label, v, frame=None):
    for nd in STATE.get('values', {}).get(label, []):
        nd.outputs[0].default_value = v
        if frame is not None:
            nd.outputs[0].keyframe_insert('default_value', frame=frame)


def set_sun(sun, frame=None):
    """Point every shader's idea of the sun along a new direction (the earth's own rotation is applied first)."""
    for d in STATE.get('sun_dots', []):
        d.inputs[1].default_value = tuple(Vector(sun))
        if frame is not None:
            d.inputs[1].keyframe_insert('default_value', frame=frame)
