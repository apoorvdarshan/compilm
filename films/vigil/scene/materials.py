# Material library. Everything is procedural: no image textures are downloaded or painted.
# Glowing materials read an object property ("glow", 0..1) so the choreography can light them frame by frame.
import bpy
from .nodes import G, new


def edge_mask(g, radius=0.012, gain=40.0):
    """1 on sharp (bevelled) edges, 0 on flat faces: the gap between the Bevel node's rounded normal and the true one."""
    bev = g.node('ShaderNodeBevel', Radius=radius)
    bev.samples = 8
    geo = g.node('ShaderNodeNewGeometry')
    dot = g.vmath('DOT_PRODUCT', bev.outputs['Normal'], geo.outputs['Normal'])
    return g.math('MULTIPLY', g.math('SUBTRACT', 1.0, dot.outputs['Value']), gain, clamp=True), bev.outputs['Normal']


def crevice(g, distance=0.06):
    """1 in crevices and where plates overlap (local ambient occlusion), 0 in the open."""
    ao = g.node('ShaderNodeAmbientOcclusion', Distance=distance)
    ao.samples = 8
    ao.only_local = True
    return g.math('SUBTRACT', 1.0, ao.outputs['AO'])


def armour_mat(name, paint, wear=1.0, metal=(0.62, 0.62, 0.64), metallic=0.85):
    """Heavy plate: dark gunmetal with a satin sheen, chipped and scratched to bright steel on the edges,
    grime packed into the joins."""
    m, g = new(name)
    co = g.coords('Object')
    big = g.noise(co, scale=1.6, detail=3, rough=0.55)
    dark = tuple(c * 0.7 for c in paint)
    light = tuple(c * 1.3 for c in paint)
    col = g.mix(big.outputs['Fac'], dark, light)
    edge, bev_n = edge_mask(g, 0.010, 46.0)
    chip_n = g.noise(co, scale=34, detail=8, rough=0.72)
    chip = g.math('GREATER_THAN', g.math('ADD', g.math('MULTIPLY', edge, 0.95 * wear), g.math('MULTIPLY', chip_n.outputs['Fac'], 0.62)), 0.86)
    scr_a = g.noise(g.mapping(co, scale=(2.0, 2.0, 90.0), rot=(0.3, 0.0, 0.5)), scale=5, detail=5, rough=0.6)
    scr_b = g.noise(g.mapping(co, scale=(110.0, 2.0, 2.0), rot=(0.0, 0.4, 0.2)), scale=5, detail=5, rough=0.6)
    scratch = g.math('MAXIMUM', g.math('GREATER_THAN', scr_a.outputs['Fac'], 0.715), g.math('GREATER_THAN', scr_b.outputs['Fac'], 0.73))
    bare = g.math('MAXIMUM', chip, g.math('MULTIPLY', scratch, 0.55 * wear))
    col = g.mix(bare, col, metal)
    grime_n = g.noise(co, scale=6, detail=4, rough=0.6)
    grime = g.math('MULTIPLY', crevice(g, 0.07), g.math('ADD', 0.55, g.math('MULTIPLY', grime_n.outputs['Fac'], 0.8)), clamp=True)
    col = g.mix(grime, col, (0.012, 0.010, 0.008))
    paint_r = g.ramp(g.noise(co, scale=9, detail=3).outputs['Fac'], [(0.3, (0.22, 0.22, 0.22)), (0.75, (0.38, 0.38, 0.38))])
    rough = g.mix(bare, paint_r, (0.20, 0.20, 0.20))
    rough = g.mix(grime, rough, (0.85, 0.85, 0.85))
    met = g.math('MULTIPLY', g.math('MAXIMUM', bare, metallic), g.math('SUBTRACT', 1.0, g.math('MULTIPLY', grime, 0.7)))
    height = g.math('MULTIPLY', chip, -1.0)
    nrm = g.bump(height, strength=0.3, distance=0.0008, normal=bev_n)
    b = g.bsdf(base=col, metal=met, rough=rough, normal=nrm, spec=0.5)
    g.output(b)
    return m


def steel_mat(name, base=(0.40, 0.40, 0.42), rough=0.30):
    m, g = new(name)
    co = g.coords('Object')
    edge, bev_n = edge_mask(g, 0.006, 30.0)
    brush = g.noise(g.mapping(co, scale=(1.0, 1.0, 160.0)), scale=4, detail=6, rough=0.6)
    r = g.math('ADD', rough, g.math('MULTIPLY', brush.outputs['Fac'], 0.18))
    grime = crevice(g, 0.05)
    col = g.mix(grime, base, (0.02, 0.018, 0.016))
    col = g.mix(g.math('MULTIPLY', edge, 0.6), col, (0.75, 0.75, 0.77))
    g.output(g.bsdf(base=col, metal=1.0, rough=r, normal=bev_n, aniso=0.35))
    return m


def suit_mat(name):
    """The flexible undersuit: black ribbed rubber over a woven mesh; it should never read as smooth."""
    m, g = new(name)
    co = g.coords('Object')
    wave = g.node('ShaderNodeTexWave', Scale=38.0, Distortion=0.4, Detail=1.0, _wave_type='BANDS', _bands_direction='Z', _wave_profile='SAW')
    g.link(co, wave.inputs['Vector'])
    weave = g.node('ShaderNodeTexWave', Scale=260.0, Distortion=0.0, Detail=0.0, _wave_type='BANDS', _bands_direction='X')
    g.link(co, weave.inputs['Vector'])
    n = g.noise(co, scale=40, detail=6)
    h = g.math('ADD', g.math('MULTIPLY', wave.outputs['Fac'], 1.0), g.math('MULTIPLY', weave.outputs['Fac'], 0.25))
    col = g.mix(n.outputs['Fac'], (0.004, 0.004, 0.0045), (0.012, 0.012, 0.013))
    rib = g.math('GREATER_THAN', wave.outputs['Fac'], 0.85)
    col = g.mix(g.math('MULTIPLY', rib, 0.8), col, (0.001, 0.001, 0.001))
    g.output(g.bsdf(base=col, rough=0.78, normal=g.bump(h, 0.6, 0.004), spec=0.22))
    return m


def glow_mat(name, rgb, k, core=None):
    """Emission scaled by the object's "glow" property; core mixes towards a hotter colour at full glow."""
    m, g = new(name)
    gl = g.attr('glow').outputs['Fac']
    col = rgb if core is None else g.mix(g.math('POWER', gl, 3.0), rgb, core)
    em = g.node('ShaderNodeEmission', Color=col)
    g.link(g.math('MULTIPLY', gl, k), em.inputs['Strength'])
    g.output(em)
    return m


def build_library():
    M = {}
    # armour: dark slate-gunmetal paint, the brightest steel only where it is worn through
    M['armour'] = armour_mat('armour', (0.085, 0.087, 0.095))
    M['armour_worn'] = armour_mat('armour_worn', (0.10, 0.10, 0.105), wear=1.5)
    M['steel'] = steel_mat('steel')
    M['steel_dark'] = steel_mat('steel_dark', (0.10, 0.10, 0.11), 0.42)
    M['suit'] = suit_mat('suit')
    M['inlay'] = steel_mat('inlay', (0.80, 0.80, 0.78), 0.14)
    M['visor'] = glow_mat('visor', (1.0, 0.50, 0.18), 7.0, core=(1.0, 0.80, 0.55))
    M['vent'] = glow_mat('vent', (1.0, 0.34, 0.08), 9.0, core=(1.0, 0.62, 0.30))
    M['spark'] = glow_mat('spark', (1.0, 0.42, 0.10), 60.0, core=(1.0, 0.85, 0.55))
    M['lamp_red'] = glow_mat('lamp_red', (1.0, 0.06, 0.02), 30.0)

    # ---- molten metal: flowing 4D noise, a crust of cooling slag on top; "flow" (keyed per frame) moves it
    m, g = new('molten')
    flow = g.node('ShaderNodeValue')
    flow.label = 'flow'
    flow.outputs[0].default_value = 0.0
    co = g.coords('Object')
    nz = g.n.new('ShaderNodeTexNoise')
    nz.noise_dimensions = '4D'
    nz.inputs['Scale'].default_value = 3.2
    nz.inputs['Detail'].default_value = 7.0
    nz.inputs['Roughness'].default_value = 0.62
    nz.inputs['Distortion'].default_value = 0.6
    g.link(co, nz.inputs['Vector'])
    g.link(flow.outputs[0], nz.inputs['W'])
    heat = g.ramp(nz.outputs['Fac'], [(0.30, (0.40, 0.035, 0.004)), (0.48, (1.0, 0.24, 0.03)), (0.62, (1.0, 0.55, 0.12)), (0.78, (1.0, 0.86, 0.52))])
    em = g.node('ShaderNodeEmission', Strength=14.0)
    g.link(heat.outputs[0], em.inputs['Color'])
    crust_n = g.noise(g.mapping(co, scale=(1, 1, 1)), scale=9, detail=5, rough=0.7)
    crust = g.math('GREATER_THAN', g.math('ADD', crust_n.outputs['Fac'], g.math('MULTIPLY', nz.outputs['Fac'], -0.6)), 0.30)
    slag = g.bsdf(base=(0.025, 0.018, 0.015), rough=0.85)
    mix = g.node('ShaderNodeMixShader')
    g.link(crust, mix.inputs[0])
    g.link(em.outputs[0], mix.inputs[1])
    g.link(slag.outputs[0], mix.inputs[2])
    g.output(mix)
    M['molten'] = m

    # ---- foundry iron: dark, oily, rusted where water runs: soft-edged rust in long runs down the metal, grime low down
    m, g = new('iron')
    co = g.coords('Object')
    runs = g.noise(g.mapping(co, scale=(2.6, 2.6, 0.30)), scale=1.6, detail=8, rough=0.62)      # stretched down the height
    fine = g.noise(co, scale=16, detail=6, rough=0.6)
    rust = g.math('MULTIPLY', g.math('SUBTRACT', runs.outputs['Fac'], 0.50), 1.0 / 0.26, clamp=True)
    rust = g.math('MULTIPLY', rust, g.math('ADD', 0.45, g.math('MULTIPLY', fine.outputs['Fac'], 0.6)))
    base = g.mix(g.noise(co, scale=12, detail=4).outputs['Fac'], (0.020, 0.019, 0.018), (0.042, 0.038, 0.035))
    col = g.mix(g.math('MULTIPLY', rust, 0.75), base, (0.062, 0.030, 0.016))
    sep = g.node('ShaderNodeSeparateXYZ')                                   # big plates: seams every 2.4 m across, 1.6 m up
    g.link(co, sep.inputs[0])

    def seam(v, size):
        f = g.math('FRACT', g.math('DIVIDE', v, size))
        return g.math('GREATER_THAN', g.math('ABSOLUTE', g.math('SUBTRACT', f, 0.5)), 0.487)

    seams = g.math('MAXIMUM', seam(sep.outputs[0], 2.4), g.math('MAXIMUM', seam(sep.outputs[1], 2.4), seam(sep.outputs[2], 1.6)))
    col = g.mix(g.math('MULTIPLY', seams, 0.8), col, (0.008, 0.008, 0.008))
    edge, bev_n = edge_mask(g, 0.02, 25.0)
    col = g.mix(g.math('MULTIPLY', edge, 0.4), col, (0.16, 0.15, 0.14))
    rough = g.mix(rust, (0.52, 0.52, 0.52), (0.86, 0.86, 0.86))
    height = g.math('SUBTRACT', g.math('MULTIPLY', runs.outputs['Fac'], 0.3), g.math('MULTIPLY', seams, 0.5))
    g.output(g.bsdf(base=col, metal=g.math('SUBTRACT', 0.8, g.math('MULTIPLY', rust, 0.6)), rough=rough,
                    normal=g.bump(height, 0.3, 0.004, bev_n)))
    M['iron'] = m

    # ---- foundry floor: dark cast concrete, oil-slick patches that catch the glow, scattered grit
    m, g = new('floor')
    co = g.coords('Object')
    n1 = g.noise(co, scale=0.35, detail=6, rough=0.6)
    n2 = g.noise(co, scale=7.0, detail=8, rough=0.7)
    col = g.mix(n2.outputs['Fac'], (0.018, 0.017, 0.016), (0.055, 0.050, 0.046))
    wet = g.math('GREATER_THAN', n1.outputs['Fac'], 0.53)
    col = g.mix(g.math('MULTIPLY', wet, 0.7), col, (0.006, 0.005, 0.005))
    rough = g.mix(wet, (0.82, 0.82, 0.82), (0.08, 0.08, 0.08))
    vor = g.node('ShaderNodeTexVoronoi', Scale=1.1, _feature='DISTANCE_TO_EDGE')
    g.link(co, vor.inputs['Vector'])
    crack = g.math('LESS_THAN', vor.outputs['Distance'], 0.012)
    col = g.mix(crack, col, (0.004, 0.004, 0.004))
    g.output(g.bsdf(base=col, rough=rough, normal=g.bump(g.math('ADD', n2.outputs['Fac'], g.math('MULTIPLY', crack, -0.6)), 0.25, 0.004)))
    M['floor'] = m

    # ---- cable / chain steel
    m, g = new('cable')
    g.output(g.bsdf(base=(0.05, 0.05, 0.05), metal=1.0, rough=0.42))
    M['cable'] = m

    # ---- pure black for the title set
    m, g = new('pure_black')
    g.output(g.bsdf(base=(0, 0, 0), rough=1.0, spec=0.0))
    M['pure_black'] = m
    M['title_white'] = glow_mat('title_white', (0.95, 0.96, 1.0), 2.4)
    M['title_grey'] = glow_mat('title_grey', (0.36, 0.38, 0.44), 1.0)
    M['title_ember'] = glow_mat('title_ember', (1.0, 0.55, 0.22), 6.0, core=(1.0, 0.86, 0.66))
    return M


def time_value(g, label='flow'):
    """A Value node keyed once per frame with the time in seconds (times a rate), so shaders can move."""
    v = g.node('ShaderNodeValue')
    v.label = label
    v.outputs[0].default_value = 0.0
    return v.outputs[0]


def volume_mat(name, color, density, noise_scale=1.2, prop='dens', emit=None):
    """Heterogeneous smoke/dust: density = noise x the object's property (keyed), clipped at the edges."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    g = G(m)
    co = g.coords('Object')
    t = time_value(g, 'flow')
    nz = g.n.new('ShaderNodeTexNoise')
    nz.noise_dimensions = '4D'
    nz.inputs['Scale'].default_value = noise_scale
    nz.inputs['Detail'].default_value = 5.0
    nz.inputs['Roughness'].default_value = 0.6
    g.link(co, nz.inputs['Vector'])
    g.link(g.math('MULTIPLY', t, 0.3), nz.inputs['W'])
    r = g.vmath('LENGTH', co).outputs['Value']
    fall = g.math('SUBTRACT', 1.0, g.math('POWER', g.math('MINIMUM', r, 1.0), 2.0))
    d = g.math('MULTIPLY', g.math('MULTIPLY', g.math('MAXIMUM', g.math('SUBTRACT', nz.outputs['Fac'], 0.38), 0.0), 3.0), fall)
    d = g.math('MULTIPLY', d, g.math('MULTIPLY', g.attr(prop).outputs['Fac'], density))
    pv = g.node('ShaderNodeVolumePrincipled', Color=color)
    g.link(d, pv.inputs['Density'])
    pv.inputs['Anisotropy'].default_value = 0.2
    if emit is not None:
        pv.inputs['Emission Color'].default_value = (*emit[0], 1)
        g.link(g.math('MULTIPLY', d, emit[1]), pv.inputs['Emission Strength'])
    g.link(pv.outputs[0], g.out.inputs['Volume'])
    return m


def build_world_library(M):
    """Materials for the dead world, the drop pod and its cabin."""
    # ---- ash ground: grey-brown ash, wind streaks, faint embers still alive in it
    m, g = new('ash')
    co = g.coords('Object')
    big = g.noise(co, scale=0.08, detail=5, rough=0.6)
    fine = g.noise(co, scale=9.0, detail=8, rough=0.7)
    streak = g.noise(g.mapping(co, scale=(0.4, 6.0, 1.0)), scale=1.5, detail=4)
    col = g.mix(big.outputs['Fac'], (0.018, 0.016, 0.015), (0.06, 0.054, 0.05))
    col = g.mix(g.math('MULTIPLY', g.math('GREATER_THAN', streak.outputs['Fac'], 0.58), 0.6), col, (0.09, 0.085, 0.08))
    vor = g.node('ShaderNodeTexVoronoi', Scale=22.0)
    g.link(co, vor.inputs['Vector'])
    ember = g.math('MULTIPLY', g.math('LESS_THAN', vor.outputs['Distance'], 0.03), g.math('GREATER_THAN', big.outputs['Fac'], 0.55))
    b = g.bsdf(base=col, rough=0.92, normal=g.bump(fine.outputs['Fac'], 0.5, 0.01), spec=0.3, emit=(1.0, 0.3, 0.05))
    g.link(g.math('MULTIPLY', ember, 4.0), b.inputs['Emission Strength'])
    g.output(b)
    M['ash'] = m

    # ---- basalt: rocks and ruined walls
    m, g = new('basalt')
    co = g.coords('Object')
    n1 = g.noise(co, scale=3.0, detail=8, rough=0.7)
    col = g.mix(n1.outputs['Fac'], (0.012, 0.011, 0.011), (0.045, 0.04, 0.038))
    edge, bev_n = edge_mask(g, 0.03, 20.0)
    col = g.mix(g.math('MULTIPLY', edge, 0.5), col, (0.09, 0.085, 0.08))
    g.output(g.bsdf(base=col, rough=0.8, normal=g.bump(n1.outputs['Fac'], 0.6, 0.02, bev_n)))
    M['basalt'] = m

    # ---- pod hull: the armour's paint, burnt by re-entry; the base glows while it cools ("heat")
    m, g = new('pod_hull')
    co = g.coords('Object')
    sep = g.node('ShaderNodeSeparateXYZ')
    g.link(co, sep.inputs[0])
    n = g.noise(co, scale=2.0, detail=6, rough=0.6)
    burn = g.math('MULTIPLY', g.math('SUBTRACT', 1.0, g.math('MULTIPLY', sep.outputs[2], 0.35), clamp=True), g.math('ADD', 0.5, n.outputs['Fac']))
    col = g.mix(burn, (0.07, 0.07, 0.075), (0.012, 0.009, 0.007))
    edge, bev_n = edge_mask(g, 0.02, 30.0)
    col = g.mix(g.math('MULTIPLY', edge, 0.6), col, (0.4, 0.38, 0.36))
    heat = g.math('MULTIPLY', g.math('MULTIPLY', g.attr('heat').outputs['Fac'], g.math('SUBTRACT', 1.0, g.math('MULTIPLY', sep.outputs[2], 0.9), clamp=True)),
                  g.math('ADD', 0.3, n.outputs['Fac']))
    b = g.bsdf(base=col, metal=0.7, rough=g.ramp(n.outputs['Fac'], [(0.3, (0.35, 0.35, 0.35)), (0.7, (0.6, 0.6, 0.6))]), normal=bev_n, emit=(1.0, 0.28, 0.05))
    g.link(g.math('MULTIPLY', heat, 12.0), b.inputs['Emission Strength'])
    g.output(b)
    M['pod_hull'] = m

    # ---- re-entry fire: hottest at the pod, fading to nothing down the trail (object -z is the trail)
    m, g = new('trail')
    co = g.coords('Object')
    sep = g.node('ShaderNodeSeparateXYZ')
    g.link(co, sep.inputs[0])
    t = time_value(g, 'flow')
    along = g.math('DIVIDE', g.math('MULTIPLY', sep.outputs[2], -1.0), 60.0)
    nz = g.n.new('ShaderNodeTexNoise')
    nz.noise_dimensions = '4D'
    nz.inputs['Scale'].default_value = 0.35
    nz.inputs['Detail'].default_value = 6.0
    g.link(co, nz.inputs['Vector'])
    g.link(g.math('MULTIPLY', t, 6.0), nz.inputs['W'])
    heatc = g.ramp(g.math('SUBTRACT', 1.0, along, clamp=True), [(0.0, (0.25, 0.03, 0.005)), (0.5, (1.0, 0.25, 0.03)), (0.85, (1.0, 0.6, 0.2)), (1.0, (1.0, 0.95, 0.85))])
    em = g.node('ShaderNodeEmission')
    g.link(heatc.outputs[0], em.inputs['Color'])
    k = g.math('MULTIPLY', g.math('POWER', g.math('SUBTRACT', 1.0, along, clamp=True), 2.2), g.math('MULTIPLY', nz.outputs['Fac'], 2.0))
    g.link(g.math('MULTIPLY', g.math('MULTIPLY', k, 2.2), g.attr('glow').outputs['Fac']), em.inputs['Strength'])
    tr = g.node('ShaderNodeBsdfTransparent')
    add = g.node('ShaderNodeAddShader')
    g.link(em.outputs[0], add.inputs[0])
    g.link(tr.outputs[0], add.inputs[1])
    g.output(add)
    m.surface_render_method = 'BLENDED'
    M['trail'] = m

    # ---- smoke clouds: dark sheets, holes from noise, lit orange from below by the burning world
    m, g = new('cloud')
    co = g.coords('Object')
    n = g.noise(co, scale=0.012, detail=7, rough=0.65)
    alpha = g.math('MULTIPLY', g.math('SUBTRACT', n.outputs['Fac'], 0.45), 3.0, clamp=True)
    geo = g.node('ShaderNodeNewGeometry')
    under = g.math('LESS_THAN', g.node('ShaderNodeSeparateXYZ', Vector=geo.outputs['Normal']).outputs[2], 0.0)
    col = g.mix(under, (0.015, 0.013, 0.012), (0.08, 0.025, 0.01))
    b = g.bsdf(base=col, rough=1.0, spec=0.0, alpha=alpha, emit=(1.0, 0.25, 0.05))
    g.link(g.math('MULTIPLY', under, g.math('MULTIPLY', alpha, 0.25)), b.inputs['Emission Strength'])
    g.output(b)
    M['cloud'] = m

    # ---- the sky: a burning horizon under black smoke, brightest where the enemy comes from (-y)
    m, g = new('sky')
    co = g.coords('Object')
    nrm = g.vmath('NORMALIZE', co).outputs[0]
    sep = g.node('ShaderNodeSeparateXYZ')
    g.link(nrm, sep.inputs[0])
    up = g.math('MAXIMUM', sep.outputs[2], 0.0)
    horizon = g.math('POWER', g.math('SUBTRACT', 1.0, up), 6.0)
    toward = g.math('MULTIPLY', g.math('ADD', g.math('MULTIPLY', sep.outputs[1], -0.5), 0.5), 1.0)
    smoke = g.noise(g.mapping(co, scale=(1.0, 1.0, 3.0)), scale=0.004, detail=6, rough=0.6)
    col = g.ramp(g.math('MULTIPLY', horizon, g.math('ADD', 0.35, g.math('MULTIPLY', toward, 0.9))),
                 [(0.0, (0.004, 0.003, 0.004)), (0.35, (0.05, 0.012, 0.006)), (0.7, (0.4, 0.07, 0.015)), (1.0, (1.0, 0.32, 0.06))])
    dim = g.math('ADD', 0.35, g.math('MULTIPLY', smoke.outputs['Fac'], 1.0))
    # dawn: a cold pale sky, warm only low in the east (+x), where the sun comes up through the smoke
    dawn = time_value(g, 'dawn')
    east = g.math('POWER', g.math('MAXIMUM', sep.outputs[0], 0.0), 3.0)
    dcol = g.ramp(horizon, [(0.0, (0.020, 0.024, 0.032)), (0.6, (0.11, 0.12, 0.14)), (1.0, (0.30, 0.30, 0.31))])
    dcol = g.mix(g.math('MULTIPLY', east, horizon), dcol.outputs[0], (1.0, 0.62, 0.36))
    col_out = g.mix(dawn, col.outputs[0], dcol)
    em = g.node('ShaderNodeEmission')
    g.link(col_out, em.inputs['Color'])
    g.link(g.math('MULTIPLY', dim, g.math('ADD', 1.0, g.math('MULTIPLY', dawn, 0.6))), em.inputs['Strength'])
    g.output(em)
    M['sky'] = m

    # ---- arm blade: dark steel with a hot edge ("glow")
    m, g = new('blade')
    co = g.coords('Object')
    sep2 = g.node('ShaderNodeSeparateXYZ')
    g.link(co, sep2.inputs[0])
    edge = g.math('MULTIPLY', g.math('SUBTRACT', g.math('ABSOLUTE', sep2.outputs[1]), 0.032), 40.0, clamp=True)
    tip = g.math('MULTIPLY', g.math('SUBTRACT', g.math('MULTIPLY', sep2.outputs[2], -1.0), 1.0), 6.0, clamp=True)
    hot = g.math('MAXIMUM', edge, tip)
    b = g.bsdf(base=(0.18, 0.18, 0.19), metal=1.0, rough=0.22, emit=(1.0, 0.45, 0.12))
    g.link(g.math('MULTIPLY', g.math('MULTIPLY', hot, g.attr('glow').outputs['Fac']), 9.0), b.inputs['Emission Strength'])
    g.output(b)
    M['blade'] = m

    # ---- flames: emissive tongues flickering with time, shaped in the plane's own 0..1 coordinates
    m, g = new('flame')
    co = g.coords('Object')
    gen = g.coords('Generated')
    t = time_value(g, 'flow')
    nz = g.n.new('ShaderNodeTexNoise')
    nz.noise_dimensions = '4D'
    nz.inputs['Scale'].default_value = 3.0
    nz.inputs['Detail'].default_value = 4.0
    g.link(g.mapping(co, scale=(1, 0.5, 1)), nz.inputs['Vector'])
    g.link(g.math('MULTIPLY', t, 3.0), nz.inputs['W'])
    sep = g.node('ShaderNodeSeparateXYZ')
    g.link(gen, sep.inputs[0])
    up = g.math('POWER', g.math('SUBTRACT', 1.0, sep.outputs[1], clamp=True), 1.6)
    mid = g.math('POWER', g.math('SUBTRACT', 1.0, g.math('ABSOLUTE', g.math('SUBTRACT', g.math('MULTIPLY', sep.outputs[0], 2.0), 1.0)), clamp=True), 1.2)
    shape = g.math('MULTIPLY', up, mid)
    k = g.math('MULTIPLY', g.math('SUBTRACT', g.math('MULTIPLY', g.math('ADD', nz.outputs['Fac'], 0.15), shape), 0.22), 4.0, clamp=True)
    col = g.ramp(k, [(0.0, (0.5, 0.06, 0.01)), (0.6, (1.0, 0.35, 0.05)), (1.0, (1.0, 0.8, 0.45))])
    em = g.node('ShaderNodeEmission')
    g.link(col.outputs[0], em.inputs['Color'])
    g.link(g.math('MULTIPLY', k, 14.0), em.inputs['Strength'])
    tr = g.node('ShaderNodeBsdfTransparent')
    mix = g.node('ShaderNodeMixShader')
    g.link(g.math('GREATER_THAN', k, 0.02), mix.inputs[0])
    g.link(tr.outputs[0], mix.inputs[1])
    g.link(em.outputs[0], mix.inputs[2])
    g.output(mix)
    M['flame'] = m

    # ---- the enemy: thousands of red eyes on the horizon, each flickering on its own
    m, g = new('enemy_light')
    t = time_value(g, 'flow')
    oi = g.node('ShaderNodeObjectInfo')
    ph = g.math('ADD', g.math('MULTIPLY', t, 3.0), g.math('MULTIPLY', oi.outputs['Random'], 60.0))
    fl = g.math('ADD', 0.55, g.math('MULTIPLY', g.math('SINE', ph), 0.45))
    em = g.node('ShaderNodeEmission', Color=(1.0, 0.08, 0.03))
    fade = g.node('ShaderNodeValue')                     # 1: all lit; keyed down to 0 they go out, and come back one by one
    fade.label = 'enemy_fade'
    fade.outputs[0].default_value = 1.0
    on = g.math('MULTIPLY', g.math('SUBTRACT', g.math('MULTIPLY', fade.outputs[0], 1.15), oi.outputs['Random']), 12.0, clamp=True)
    k = g.math('MULTIPLY', g.math('MULTIPLY', fl, 40.0), g.attr('glow', 'INSTANCER').outputs['Fac'])
    g.link(g.math('MULTIPLY', k, on), em.inputs['Strength'])
    g.output(em)
    M['enemy_light'] = m

    # ---- banner cloth: deep crimson, the emblem (a vertical bar in a ring) in bone white, a torn bottom edge
    m, g = new('banner')
    gen = g.coords('Generated')
    sep = g.node('ShaderNodeSeparateXYZ')
    g.link(gen, sep.inputs[0])
    dx = g.math('SUBTRACT', sep.outputs[0], 0.5)
    dy = g.math('MULTIPLY', g.math('SUBTRACT', sep.outputs[1], 0.62), 1.6)
    r = g.math('SQRT', g.math('ADD', g.math('MULTIPLY', dx, dx), g.math('MULTIPLY', dy, dy)))
    ring = g.math('LESS_THAN', g.math('ABSOLUTE', g.math('SUBTRACT', r, 0.27)), 0.035)
    bar = g.math('MULTIPLY', g.math('LESS_THAN', g.math('ABSOLUTE', dx), 0.045), g.math('LESS_THAN', g.math('ABSOLUTE', dy), 0.2))
    mark = g.math('MAXIMUM', ring, bar)
    n = g.noise(g.coords('Object'), scale=6.0, detail=6, rough=0.6)
    col = g.mix(n.outputs['Fac'], (0.07, 0.006, 0.005), (0.16, 0.014, 0.010))
    col = g.mix(mark, col, (0.55, 0.50, 0.42))
    tear = g.math('GREATER_THAN', g.math('ADD', g.math('MULTIPLY', g.math('SUBTRACT', 0.16, sep.outputs[1]), 4.0), g.math('MULTIPLY', n.outputs['Fac'], 0.9)), 0.62)
    b = g.bsdf(base=col, rough=0.85, sheen=0.5, alpha=g.math('SUBTRACT', 1.0, tear))
    g.output(b)
    M['banner'] = m
    M['paint_red'] = armour_mat('paint_red', (0.20, 0.018, 0.012), wear=1.2, metallic=0.3)

    # ---- the machines: blackened metal, dull red heat in the seams
    m, g = new('machine')
    co = g.coords('Object')
    n1 = g.noise(co, scale=1.4, detail=6, rough=0.6)
    col = g.mix(n1.outputs['Fac'], (0.010, 0.009, 0.009), (0.035, 0.028, 0.026))
    edge, bev_n = edge_mask(g, 0.04, 18.0)
    col = g.mix(g.math('MULTIPLY', edge, 0.35), col, (0.05, 0.042, 0.038))
    g.output(g.bsdf(base=col, metal=0.35, rough=0.72, normal=g.bump(n1.outputs['Fac'], 0.4, 0.02, bev_n), spec=0.4))
    M['machine'] = m

    # ---- falling ash flakes and embers
    m, g = new('ash_flake')
    g.output(g.bsdf(base=(0.12, 0.11, 0.105), rough=0.9, spec=0.2))
    M['ash_flake'] = m
    M['ember'] = glow_mat('ember', (1.0, 0.35, 0.06), 25.0)
    M['ember']['_note'] = 'glow via instancer attribute'

    # ---- cabin of the drop pod: dark metal, red emergency light
    M['cabin'] = steel_mat('cabin', (0.05, 0.05, 0.055), 0.5)
    M['red_lamp'] = glow_mat('red_lamp', (1.0, 0.04, 0.02), 8.0)
    M['panel_lights'] = glow_mat('panel_lights', (0.3, 1.0, 0.6), 6.0)

    # ---- volumes: impact dust, hatch smoke, the planet's air
    M['dust'] = volume_mat('dust', (0.32, 0.26, 0.22), 0.45, 0.9)
    M['smoke'] = volume_mat('smoke', (0.10, 0.09, 0.085), 2.5, 1.6)
    m = bpy.data.materials.new('air')
    m.use_nodes = True
    nt = m.node_tree
    for n_ in list(nt.nodes):
        if n_.type != 'OUTPUT_MATERIAL':
            nt.nodes.remove(n_)
    pv = nt.nodes.new('ShaderNodeVolumePrincipled')
    pv.inputs['Density'].default_value = 0.0016
    pv.inputs['Color'].default_value = (0.85, 0.55, 0.42, 1)
    pv.inputs['Anisotropy'].default_value = 0.3
    nt.links.new(pv.outputs[0], nt.nodes['Material Output'].inputs['Volume'])
    M['air'] = m
    return M


def keyed_values(name):
    """Value nodes labelled `name` in every material (keyed by the choreography)."""
    out = []
    for mat in bpy.data.materials:
        if mat.node_tree:
            for nd in mat.node_tree.nodes:
                if nd.type == 'VALUE' and nd.label == name:
                    out.append(nd)
    return out
