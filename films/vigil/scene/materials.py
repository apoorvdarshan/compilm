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

    # ---- foundry iron: dark, oily, rusted where water runs
    m, g = new('iron')
    co = g.coords('Object')
    rust_n = g.noise(g.mapping(co, scale=(1, 1, 3.0)), scale=2.2, detail=8, rough=0.7)
    rust = g.math('GREATER_THAN', rust_n.outputs['Fac'], 0.56)
    base = g.mix(g.noise(co, scale=12, detail=4).outputs['Fac'], (0.020, 0.019, 0.018), (0.045, 0.040, 0.036))
    col = g.mix(g.math('MULTIPLY', rust, 0.85), base, (0.10, 0.040, 0.018))
    edge, bev_n = edge_mask(g, 0.02, 25.0)
    col = g.mix(g.math('MULTIPLY', edge, 0.5), col, (0.20, 0.19, 0.18))
    rough = g.mix(rust, (0.55, 0.55, 0.55), (0.88, 0.88, 0.88))
    g.output(g.bsdf(base=col, metal=g.math('SUBTRACT', 0.8, g.math('MULTIPLY', rust, 0.7)), rough=rough,
                    normal=g.bump(rust_n.outputs['Fac'], 0.2, 0.004, bev_n)))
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


def keyed_values(name):
    """Value nodes labelled `name` in every material (keyed by the choreography)."""
    out = []
    for mat in bpy.data.materials:
        if mat.node_tree:
            for nd in mat.node_tree.nodes:
                if nd.type == 'VALUE' and nd.label == name:
                    out.append(nd)
    return out
