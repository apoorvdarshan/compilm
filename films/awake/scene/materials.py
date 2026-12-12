# Every surface in the film, made from nothing but arithmetic: no image textures.
import math
import bpy
from .nodes import new, G
from . import story as ST
from . import bed as BED


def world_pos(g):
    return g.n.new('ShaderNodeNewGeometry').outputs['Position']


def sep(g, v):
    nd = g.node('ShaderNodeSeparateXYZ')
    g.link(v, nd.inputs[0])
    return nd.outputs


def comb(g, x, y, z):
    nd = g.node('ShaderNodeCombineXYZ')
    for i, v in enumerate((x, y, z)):
        if isinstance(v, (int, float)):
            nd.inputs[i].default_value = v
        else:
            g.link(v, nd.inputs[i])
    return nd.outputs[0]


def rgb_ramp(g, fac, stops, interp='LINEAR'):
    nd = g.ramp(fac, stops)
    nd.color_ramp.interpolation = interp
    return nd.outputs[0]


def principled(g, **kw):
    extra = {'sheen_rough': 'Sheen Roughness', 'sheen_tint': 'Sheen Tint', 'sss_scale': 'Subsurface Scale', 'coat_ior': 'Coat IOR',
             'spec_tint': 'Specular Tint'}
    plain = {k: v for k, v in kw.items() if k not in extra}
    b = g.bsdf(**plain)
    for k, v in kw.items():
        if k in extra:
            g.set(b, extra[k], v)
    return b


def sstep(g, lo, hi, x):
    """0 below lo, 1 above hi, smooth between."""
    nd = g.n.new('ShaderNodeMapRange')
    nd.interpolation_type = 'SMOOTHSTEP'
    nd.inputs['From Min'].default_value = lo
    nd.inputs['From Max'].default_value = hi
    if isinstance(x, (int, float)):
        nd.inputs['Value'].default_value = x
    else:
        g.link(x, nd.inputs['Value'])
    return nd.outputs['Result']


def cloth_weave(g, uv, scale):
    """A fine plain weave as a height: threads over and under."""
    s = sep(g, uv)
    a = g.math('SINE', g.math('MULTIPLY', s[0], scale))
    b = g.math('SINE', g.math('MULTIPLY', s[1], scale))
    return g.math('MULTIPLY', a, b)


def build():
    M = {}

    # ---- the quilt: off-white cotton, stitched into boxes; a little grey where it is stitched through
    m, g = new('quilt')
    uv = g.n.new('ShaderNodeUVMap')
    uv.uv_map = 'UVMap'
    uv = uv.outputs[0]
    us = sep(g, uv)
    nu, ns, qu, qs = BED.quilt_layout()
    ua = g.math('SUBTRACT', us[0], ST.BL_X0)
    w, l = ST.BL_X1 - ST.BL_X0, ST.BL_LEN
    edge = g.math('MINIMUM', g.math('MINIMUM', ua, g.math('SUBTRACT', w, ua)), g.math('MINIMUM', us[1], g.math('SUBTRACT', l, us[1])))
    fu = g.math('FRACT', g.math('DIVIDE', g.math('SUBTRACT', ua, BED.BORDER), qu))
    fs = g.math('FRACT', g.math('DIVIDE', g.math('SUBTRACT', us[1], BED.BORDER), qs))
    du = g.math('MULTIPLY', g.math('SUBTRACT', 0.5, g.math('ABSOLUTE', g.math('SUBTRACT', fu, 0.5))), qu)      # metres to the nearest seam
    ds = g.math('MULTIPLY', g.math('SUBTRACT', 0.5, g.math('ABSOLUTE', g.math('SUBTRACT', fs, 0.5))), qs)
    inside = g.math('GREATER_THAN', edge, BED.BORDER)
    dseam = g.math('MINIMUM', g.math('MINIMUM', du, ds), g.math('ABSOLUTE', g.math('SUBTRACT', edge, BED.BORDER)))
    dseam = g.mix(inside, g.math('ABSOLUTE', g.math('SUBTRACT', edge, BED.BORDER)), dseam)                       # (as a colour: grey = distance)
    seam = g.math('SUBTRACT', 1.0, sstep(g, 0.0006, 0.0045, dseam))                                   # 1 in the stitch line
    along = g.mix(g.math('LESS_THAN', du, ds), us[0], us[1])                                                       # the direction the seam runs
    dash = g.math('GREATER_THAN', g.math('FRACT', g.math('DIVIDE', along, 0.0055)), 0.38)
    stitch = g.math('MULTIPLY', g.math('SUBTRACT', 1.0, sstep(g, 0.0002, 0.0011, dseam)), dash)
    big = g.noise(uv, scale=2.3, detail=3.0, rough=0.6, dims='2D').outputs['Fac']
    fine = g.noise(uv, scale=55.0, detail=4.0, rough=0.65, dims='2D').outputs['Fac']
    col = g.mix(big, (0.62, 0.60, 0.565), (0.70, 0.685, 0.65))
    # a windowpane check woven into it: a thin slate line along every seam and one between
    cu2 = g.math('MULTIPLY', g.math('SUBTRACT', 0.5, g.math('ABSOLUTE', g.math('SUBTRACT', g.math('FRACT', g.math('ADD', g.math('MULTIPLY', fu, 2.0), 0.5)), 0.5))), qu / 2)
    cs2 = g.math('MULTIPLY', g.math('SUBTRACT', 0.5, g.math('ABSOLUTE', g.math('SUBTRACT', g.math('FRACT', g.math('ADD', g.math('MULTIPLY', fs, 2.0), 0.5)), 0.5))), qs / 2)
    thread = g.noise(uv, scale=900.0, detail=1.0, rough=0.5, dims='2D').outputs['Fac']
    line = g.math('SUBTRACT', 1.0, sstep(g, 0.0013, 0.0021, g.math('MINIMUM', cu2, cs2)))
    line = g.math('MULTIPLY', g.math('MULTIPLY', line, inside), g.math('MULTIPLY_ADD', thread, 0.5, 0.6))
    col = g.mix(g.math('MULTIPLY', line, 0.85), col, (0.060, 0.085, 0.135))
    col = g.mix(g.math('MULTIPLY', seam, 0.35), col, (0.36, 0.35, 0.34))
    col = g.mix(g.math('MULTIPLY', stitch, 0.5), col, (0.80, 0.79, 0.76))
    hgt = g.math('ADD', g.math('MULTIPLY', fine, 0.55), g.math('MULTIPLY', cloth_weave(g, uv, 2600.0), 0.10))
    hgt = g.math('SUBTRACT', hgt, g.math('MULTIPLY', seam, 0.9))
    hgt = g.math('ADD', hgt, g.math('MULTIPLY', stitch, 0.5))
    nrm = g.bump(hgt, 0.45, 0.0007)
    rough = g.math('MULTIPLY_ADD', fine, 0.12, 0.74)
    g.output(principled(g, base=col, rough=rough, normal=nrm, sheen=0.35, sheen_rough=0.45, spec=0.35))
    M['quilt'] = m

    # ---- the sheet and the pillowcases: white cotton, slept in
    for name, tone in (('sheet', (0.66, 0.665, 0.67)), ('pillow', (0.70, 0.70, 0.695))):
        m, g = new(name)
        co = g.coords('Object')
        wr = g.node('ShaderNodeTexWave', Scale=5.5, Distortion=7.0, Detail=3.0, _wave_type='BANDS', _bands_direction='DIAGONAL')
        g.set(wr, 'Detail Scale', 1.6)
        g.link(g.mapping(co, scale=(1.0, 1.7, 1.0)), wr.inputs['Vector'])
        crease = g.noise(co, scale=17.0, detail=5.0, rough=0.7).outputs['Fac']
        fine = g.noise(co, scale=140.0, detail=3.0, rough=0.6).outputs['Fac']
        hgt = g.math('ADD', g.math('MULTIPLY', wr.outputs['Fac'], 0.5 if name == 'sheet' else 0.12), g.math('ADD', g.math('MULTIPLY', crease, 0.8 if name == 'sheet' else 0.3), g.math('MULTIPLY', fine, 0.12)))
        col = g.mix(crease, tone, tuple(c * 0.96 for c in tone))
        g.output(principled(g, base=col, rough=0.72, normal=g.bump(hgt, 0.5, 0.0016), sheen=0.25, sheen_rough=0.5, spec=0.35))
        M[name] = m

    # ---- what you are wearing: a grey T-shirt
    m, g = new('tshirt')
    co = g.coords('Object')
    marl = g.noise(g.mapping(co, scale=(1.0, 3.0, 1.0)), scale=900.0, detail=2.0, rough=0.7).outputs['Fac']
    fold = g.noise(co, scale=9.0, detail=4.0, rough=0.6).outputs['Fac']
    col = g.mix(marl, (0.085, 0.09, 0.10), (0.17, 0.175, 0.185))
    g.output(principled(g, base=col, rough=0.8, normal=g.bump(g.math('ADD', g.math('MULTIPLY', fold, 1.0), g.math('MULTIPLY', marl, 0.05)), 0.5, 0.004), sheen=0.3, sheen_rough=0.5))
    M['tshirt'] = m

    # ---- your skin, where it shows at the neck
    m, g = new('skin')
    g.output(principled(g, base=(0.42, 0.27, 0.21), rough=0.55, sss=0.25, sss_radius=(0.8, 0.3, 0.15), sss_scale=0.01))
    M['skin'] = m

    # ---- wallpaper: a faded sage stripe with a small flower, yellowed where the sun has been at it for forty years
    def wallpaper(name, a, b, c, period):
        m, g = new(name)
        p = world_pos(g)
        ps = sep(g, p)
        hz = g.math('ADD', ps[0], ps[1])                                    # along the wall, whichever way it runs
        stripe = g.math('FRACT', g.math('DIVIDE', hz, period))
        band = sstep(g, 0.46, 0.50, g.math('ABSOLUTE', g.math('SUBTRACT', stripe, 0.5)))
        pin = g.math('LESS_THAN', g.math('ABSOLUTE', g.math('SUBTRACT', g.math('ABSOLUTE', g.math('SUBTRACT', stripe, 0.5)), 0.40)), 0.012)
        # a small sprig between the stripes, every 14 cm up the wall
        cell = comb(g, g.math('MULTIPLY', g.math('SUBTRACT', stripe, 0.5), period), g.math('SUBTRACT', g.math('FRACT', g.math('DIVIDE', ps[2], 0.14)), 0.5), 0.0)
        cs = sep(g, cell)
        ang = g.math('ARCTAN2', cs[0], g.math('MULTIPLY', cs[1], 0.14))
        rad = g.vmath('LENGTH', comb(g, cs[0], g.math('MULTIPLY', cs[1], 0.14), 0.0)).outputs['Value']
        petal = g.math('LESS_THAN', rad, g.math('MULTIPLY_ADD', g.math('ABSOLUTE', g.math('SINE', g.math('MULTIPLY', ang, 2.5))), 0.011, 0.004))
        age = g.noise(p, scale=0.9, detail=4.0, rough=0.6).outputs['Fac']
        grain = g.noise(p, scale=260.0, detail=2.0, rough=0.5).outputs['Fac']
        col = g.mix(band, a, b)
        col = g.mix(g.math('MULTIPLY', pin, 0.7), col, c)
        col = g.mix(g.math('MULTIPLY', petal, 0.75), col, c)
        col = g.mix(g.math('MULTIPLY', sstep(g, 0.45, 0.75, age), 0.35), col, (0.30, 0.24, 0.13))
        col = g.mix(g.math('MULTIPLY', grain, 0.10), col, (0.0, 0.0, 0.0))
        hgt = g.math('ADD', g.math('MULTIPLY', grain, 0.4), g.math('ADD', g.math('MULTIPLY', petal, 0.6), g.math('MULTIPLY', band, 0.3)))
        big = g.noise(p, scale=2.2, detail=2.0).outputs['Fac']
        g.output(principled(g, base=col, rough=0.86, normal=g.bump(g.math('ADD', hgt, g.math('MULTIPLY', big, 0.7)), 0.3, 0.0008), spec=0.25))
        return m
    M['wall'] = wallpaper('wall', (0.185, 0.215, 0.180), (0.150, 0.180, 0.150), (0.30, 0.30, 0.22), 0.095)
    M['wall_hall'] = wallpaper('wall_hall', (0.40, 0.33, 0.22), (0.34, 0.27, 0.17), (0.52, 0.44, 0.30), 0.13)

    # ---- plaster: the ceiling, and the inside of the window opening
    m, g = new('plaster')
    p = world_pos(g)
    big = g.noise(p, scale=1.6, detail=5.0, rough=0.6).outputs['Fac']
    fine = g.noise(p, scale=95.0, detail=3.0, rough=0.6).outputs['Fac']
    crack = g.node('ShaderNodeTexVoronoi', _feature='DISTANCE_TO_EDGE', Scale=1.1)
    g.link(g.vmath('ADD', p, g.vmath('MULTIPLY', g.noise(p, scale=2.5, detail=3.0).outputs['Color'], (0.5, 0.5, 0.5)).outputs[0]).outputs[0], crack.inputs['Vector'])
    line = g.math('MULTIPLY', g.math('LESS_THAN', crack.outputs['Distance'], 0.0016), sstep(g, 0.60, 0.66, big))      # a hairline crack or two
    col = g.mix(big, (0.50, 0.49, 0.455), (0.56, 0.55, 0.51))
    col = g.mix(g.math('MULTIPLY', line, 0.4), col, (0.20, 0.19, 0.17))
    hgt = g.math('SUBTRACT', g.math('ADD', g.math('MULTIPLY', big, 0.35), g.math('MULTIPLY', fine, 0.2)), g.math('MULTIPLY', line, 0.6))
    g.output(principled(g, base=col, rough=0.9, normal=g.bump(hgt, 0.22, 0.0010), spec=0.2))
    M['plaster'] = m

    # ---- gloss paint on wood: skirting, door and window frames, the door itself. Old, cream, brushed on thick
    def paint(name, rgb, rough=0.30):
        m, g = new(name)
        p = world_pos(g)
        brush = g.noise(g.mapping(p, scale=(6.0, 6.0, 110.0)), scale=4.0, detail=3.0, rough=0.5).outputs['Fac']
        dirt = g.noise(p, scale=3.0, detail=5.0, rough=0.65).outputs['Fac']
        col = g.mix(g.math('MULTIPLY', sstep(g, 0.5, 0.8, dirt), 0.14), rgb, tuple(c * 0.7 for c in rgb))
        rgh = g.math('MULTIPLY_ADD', dirt, 0.22, rough - 0.08)
        g.output(principled(g, base=col, rough=rgh, normal=g.bump(brush, 0.12, 0.0006), spec=0.5, coat=0.15, coat_rough=0.2))
        return m
    M['trim'] = paint('trim', (0.50, 0.485, 0.43))
    M['door'] = paint('door', (0.46, 0.44, 0.375), 0.34)

    # ---- the floor: old oak boards running towards the door, waxed, worn where feet go
    m, g = new('floor')
    p = world_pos(g)
    ps = sep(g, p)
    bw = 0.118
    bx = g.math('DIVIDE', ps[0], bw)
    bid = g.math('FLOOR', bx)
    off = g.math('MULTIPLY', g.math('FRACT', g.math('MULTIPLY', g.math('SINE', g.math('MULTIPLY', bid, 12.9898)), 43758.5453)), 7.0)
    by = g.math('DIVIDE', g.math('ADD', ps[1], off), 1.9)
    lid_ = g.math('FLOOR', by)
    seam = g.math('MAXIMUM', g.math('GREATER_THAN', g.math('ABSOLUTE', g.math('SUBTRACT', g.math('FRACT', bx), 0.5)), 0.487),
                  g.math('GREATER_THAN', g.math('ABSOLUTE', g.math('SUBTRACT', g.math('FRACT', by), 0.5)), 0.4992))
    rnd = g.math('FRACT', g.math('MULTIPLY', g.math('SINE', g.math('ADD', g.math('MULTIPLY', bid, 78.233), g.math('MULTIPLY', lid_, 37.719))), 43758.5453))
    gv = comb(g, g.math('ADD', ps[0], g.math('MULTIPLY', rnd, 31.0)), g.math('MULTIPLY', ps[1], 0.06), g.math('MULTIPLY', rnd, 17.0))
    wave = g.node('ShaderNodeTexWave', Scale=26.0, Distortion=3.5, Detail=4.0, _wave_type='RINGS', _rings_direction='Y')
    g.link(gv, wave.inputs['Vector'])
    grain = g.noise(g.mapping(p, scale=(260.0, 6.0, 1.0)), scale=1.0, detail=3.0, rough=0.6).outputs['Fac']
    tone = g.math('MULTIPLY_ADD', rnd, 0.5, 0.75)
    col = rgb_ramp(g, g.math('MULTIPLY_ADD', wave.outputs['Fac'], 0.6, g.math('MULTIPLY', grain, 0.4)), [(0.1, (0.050, 0.027, 0.012)), (0.6, (0.105, 0.058, 0.026)), (1.0, (0.16, 0.095, 0.045))])
    col = g.mix(1.0, col, g.mix(tone, (0.6, 0.6, 0.6), (1.0, 1.0, 1.0)), 'MULTIPLY')
    col = g.mix(seam, col, (0.006, 0.004, 0.003))
    wear = g.noise(p, scale=1.3, detail=4.0, rough=0.6).outputs['Fac']
    rough = g.math('MULTIPLY_ADD', wear, 0.30, 0.22)
    hgt = g.math('SUBTRACT', g.math('MULTIPLY', grain, 0.3), g.math('MULTIPLY', seam, 2.0))
    g.output(principled(g, base=col, rough=rough, normal=g.bump(hgt, 0.4, 0.0009), spec=0.5, coat=0.25, coat_rough=0.25))
    M['floor'] = m

    # ---- dark furniture: the wardrobe and the dresser, french-polished mahogany
    m, g = new('wood_dark')
    co = g.coords('Object')
    wave = g.node('ShaderNodeTexWave', Scale=3.0, Distortion=7.0, Detail=5.0, _wave_type='BANDS', _bands_direction='X')
    g.link(g.mapping(co, scale=(9.0, 9.0, 0.8)), wave.inputs['Vector'])
    fine = g.noise(g.mapping(co, scale=(90.0, 90.0, 4.0)), scale=5.0, detail=4.0, rough=0.6).outputs['Fac']
    col = rgb_ramp(g, g.math('MULTIPLY_ADD', wave.outputs['Fac'], 0.7, g.math('MULTIPLY', fine, 0.3)), [(0.15, (0.018, 0.007, 0.004)), (0.6, (0.050, 0.018, 0.009)), (1.0, (0.095, 0.036, 0.016))])
    g.output(principled(g, base=col, rough=g.math('MULTIPLY_ADD', fine, 0.2, 0.2), normal=g.bump(fine, 0.05, 0.0008), coat=0.5, coat_rough=0.1))
    M['wood_dark'] = m

    # ---- the headboard: buttoned grey wool
    m, g = new('headboard')
    co = g.coords('Object')
    fine = g.noise(co, scale=420.0, detail=2.0, rough=0.6).outputs['Fac']
    g.output(principled(g, base=g.mix(fine, (0.055, 0.058, 0.066), (0.10, 0.105, 0.115)), rough=0.9, sheen=0.5, sheen_rough=0.5, normal=g.bump(fine, 0.3, 0.0006)))
    M['headboard'] = m

    # ---- brass that hands have polished
    m, g = new('brass')
    co = g.coords('Object')
    tar = g.noise(co, scale=38.0, detail=4.0, rough=0.7).outputs['Fac']
    col = g.mix(sstep(g, 0.45, 0.8, tar), (0.72, 0.50, 0.20), (0.30, 0.19, 0.08))
    g.output(principled(g, base=col, metal=1.0, rough=g.math('MULTIPLY_ADD', tar, 0.3, 0.16)))
    M['brass'] = m
    m, g = new('iron')
    g.output(principled(g, base=(0.03, 0.03, 0.032), metal=1.0, rough=0.5))
    M['iron'] = m

    # ---- the dressing gown: dark red towelling
    m, g = new('gown')
    co = g.coords('Object')
    loop = g.noise(co, scale=700.0, detail=2.0, rough=0.7).outputs['Fac']
    fold = g.noise(co, scale=6.0, detail=3.0).outputs['Fac']
    col = g.mix(loop, (0.050, 0.008, 0.010), (0.115, 0.020, 0.022))
    g.output(principled(g, base=col, rough=0.95, sheen=0.8, sheen_rough=0.6, normal=g.bump(g.math('ADD', loop, g.math('MULTIPLY', fold, 0.3)), 0.6, 0.0015)))
    M['gown'] = m

    # ---- the curtains: heavy grey-blue velvet
    m, g = new('drape')
    co = g.coords('Object')
    nap = g.noise(g.mapping(co, scale=(40.0, 40.0, 4.0)), scale=6.0, detail=3.0).outputs['Fac']
    col = g.mix(nap, (0.030, 0.040, 0.055), (0.055, 0.070, 0.090))
    g.output(principled(g, base=col, rough=0.9, sheen=1.0, sheen_rough=0.35, sheen_tint=(0.55, 0.65, 0.85), normal=g.bump(nap, 0.2, 0.001)))
    M['drape'] = m

    # ---- lamp shades: cream linen
    m, g = new('shade')
    co = g.coords('Object')
    wv = cloth_weave(g, g.mapping(co, scale=(1.0, 1.0, 1.0)), 900.0)
    tr = g.node('ShaderNodeBsdfTranslucent', Color=(0.60, 0.48, 0.30, 1.0))
    df = principled(g, base=(0.50, 0.44, 0.33), rough=0.85, normal=g.bump(wv, 0.3, 0.0005))
    mx = g.node('ShaderNodeMixShader')
    mx.inputs[0].default_value = 0.35
    g.link(df.outputs[0], mx.inputs[1])
    g.link(tr.outputs[0], mx.inputs[2])
    g.output(mx)
    M['shade'] = m

    # ---- window glass: the camera sees reflections in it; light goes straight through
    m, g = new('glass')
    lp = g.n.new('ShaderNodeLightPath')
    tr = g.node('ShaderNodeBsdfTransparent', Color=(0.93, 0.96, 0.95, 1.0))
    gl = principled(g, base=(0.0, 0.0, 0.0), rough=0.03, spec=1.0)
    fr = g.node('ShaderNodeFresnel', IOR=1.5)
    smear = g.noise(g.coords('Object'), scale=9.0, detail=4.0, rough=0.7).outputs['Fac']
    fac = g.math('MULTIPLY_ADD', sstep(g, 0.55, 0.9, smear), 0.05, fr.outputs[0])
    cam = g.math('MULTIPLY', fac, lp.outputs['Is Camera Ray'])
    mx = g.node('ShaderNodeMixShader')
    g.link(cam, mx.inputs[0])
    g.link(tr.outputs[0], mx.inputs[1])
    g.link(gl.outputs[0], mx.inputs[2])
    g.output(mx)
    M['glass'] = m

    # ---- the hall light's glass shade: it glows as bright as the object's "glow" says
    m, g = new('sconce_glass')
    glow = g.attr('glow').outputs['Fac']
    em = g.node('ShaderNodeEmission', Color=(1.0, 0.62, 0.30, 1.0))
    g.link(g.math('MULTIPLY', glow, 26.0), em.inputs['Strength'])
    gl = principled(g, base=(0.75, 0.72, 0.66), rough=0.25, spec=0.5)
    ad = g.node('ShaderNodeAddShader')
    g.link(em.outputs[0], ad.inputs[0])
    g.link(gl.outputs[0], ad.inputs[1])
    g.output(ad)
    M['sconce_glass'] = m

    # ---- the frosted pane over the door
    m, g = new('fan_glass')
    glow = g.attr('glow').outputs['Fac']
    co = g.coords('Object')
    frost = g.noise(co, scale=38.0, detail=3.0, rough=0.6).outputs['Fac']
    em = g.node('ShaderNodeEmission', Color=(1.0, 0.60, 0.30, 1.0))
    g.link(g.math('MULTIPLY', glow, g.math('MULTIPLY_ADD', frost, 0.5, 0.9)), em.inputs['Strength'])
    gl = principled(g, base=(0.10, 0.10, 0.10), rough=0.35, spec=0.5, normal=g.bump(frost, 0.4, 0.0006))
    ad = g.node('ShaderNodeAddShader')
    g.link(em.outputs[0], ad.inputs[0])
    g.link(gl.outputs[0], ad.inputs[1])
    g.output(ad)
    M['fan_glass'] = m

    # ---- the clock: black plastic, and red figures
    m, g = new('clock_body')
    g.output(principled(g, base=(0.012, 0.012, 0.013), rough=0.28, coat=0.6, coat_rough=0.08))
    M['clock_body'] = m
    m, g = new('clock_face')
    g.output(principled(g, base=(0.020, 0.002, 0.002), rough=0.06, coat=1.0, coat_rough=0.03))
    M['clock_face'] = m
    m, g = new('led')
    on = g.attr('on').outputs['Fac']
    em = g.node('ShaderNodeEmission', Color=(1.0, 0.045, 0.02, 1.0))
    g.link(g.math('MULTIPLY_ADD', on, 9.0, 0.02), em.inputs['Strength'])
    g.output(em)
    M['led'] = m

    # ---- the tree outside
    m, g = new('bark')
    co = g.coords('Object')
    n = g.noise(g.mapping(co, scale=(30.0, 30.0, 5.0)), scale=5.0, detail=4.0).outputs['Fac']
    g.output(principled(g, base=g.mix(n, (0.018, 0.015, 0.012), (0.06, 0.05, 0.04)), rough=0.9, normal=g.bump(n, 0.5, 0.004)))
    M['bark'] = m

    # ---- a rug by the bed: dull red, with a border
    m, g = new('rug')
    co = g.coords('Object')
    cs = sep(g, co)
    ex = g.math('SUBTRACT', 0.5, g.math('ABSOLUTE', cs[0]))
    ey = g.math('SUBTRACT', 0.5, g.math('ABSOLUTE', cs[1]))
    e = g.math('MINIMUM', g.math('MULTIPLY', ex, 0.9), g.math('MULTIPLY', ey, 1.5))
    border = g.math('MULTIPLY', g.math('GREATER_THAN', e, 0.05), g.math('LESS_THAN', e, 0.10))
    lines = g.math('LESS_THAN', g.math('ABSOLUTE', g.math('SUBTRACT', e, 0.13)), 0.006)
    dm = g.math('ADD', g.math('ABSOLUTE', g.math('SUBTRACT', g.math('FRACT', g.math('MULTIPLY', cs[0], 5.4)), 0.5)), g.math('ABSOLUTE', g.math('SUBTRACT', g.math('FRACT', g.math('MULTIPLY', cs[1], 9.0)), 0.5)))
    motif = g.math('MULTIPLY', g.math('LESS_THAN', g.math('ABSOLUTE', g.math('SUBTRACT', dm, 0.30)), 0.045), g.math('GREATER_THAN', e, 0.15))
    pile = g.noise(g.coords('Generated'), scale=900.0, detail=2.0, rough=0.7).outputs['Fac']
    col = g.mix(border, (0.085, 0.014, 0.012), (0.020, 0.024, 0.045))
    col = g.mix(g.math('MAXIMUM', lines, motif), col, (0.20, 0.15, 0.085))
    col = g.mix(g.math('MULTIPLY', pile, 0.35), col, (0.0, 0.0, 0.0))
    g.output(principled(g, base=col, rough=0.97, sheen=0.5, sheen_rough=0.6, normal=g.bump(pile, 0.5, 0.002)))
    M['rug'] = m

    # ---- things on paper: a picture in the hall, the book on the dresser
    m, g = new('picture')
    co = g.coords('Object')
    n1 = g.noise(g.mapping(co, scale=(1.0, 1.0, 3.0)), scale=3.0, detail=6.0, rough=0.62).outputs['Fac']
    col = rgb_ramp(g, n1, [(0.30, (0.035, 0.045, 0.05)), (0.52, (0.12, 0.13, 0.10)), (0.62, (0.30, 0.27, 0.19)), (0.8, (0.42, 0.40, 0.33))])
    g.output(principled(g, base=col, rough=0.25, coat=0.7, coat_rough=0.04))
    M['picture'] = m
    m, g = new('book')
    g.output(principled(g, base=(0.035, 0.07, 0.06), rough=0.6))
    M['book'] = m
    m, g = new('pages')
    g.output(principled(g, base=(0.55, 0.52, 0.44), rough=0.9))
    M['pages'] = m
    m, g = new('white_plastic')
    g.output(principled(g, base=(0.55, 0.54, 0.50), rough=0.35))
    M['white_plastic'] = m

    # ---- your eyelids: no light through them, but a little red when the light is on your face
    m, g = new('lid')
    tr = g.node('ShaderNodeBsdfTranslucent')
    thru = g.vmath('SCALE', (0.030, 0.0022, 0.0009))            # times the lid's "glow" (story.lid_glow)
    g.link(g.attr('glow').outputs['Fac'], thru.inputs['Scale'])
    g.link(thru.outputs['Vector'], tr.inputs['Color'])
    g.output(tr)
    M['lid'] = m

    # ---- nothing: what is under the lifted blanket
    m, g = new('void')
    g.output(principled(g, base=(0.0, 0.0, 0.0), rough=1.0, spec=0.0))
    M['void'] = m

    # ---- it: nothing to look at, but it stops the light. Thick in the middle of each shape and thin at its edge, so
    # ---- its shadow has no outline you could draw
    m, g = new('it')
    lw = g.node('ShaderNodeLayerWeight', Blend=0.5)
    edge = g.math('POWER', g.math('SUBTRACT', 1.0, lw.outputs['Facing']), 1.6)
    wisp = g.noise(g.coords('Object'), scale=3.2, detail=3.0, rough=0.6).outputs['Fac']
    alpha = g.math('MULTIPLY', edge, g.math('MULTIPLY_ADD', sstep(g, 0.25, 0.8, wisp), 0.30, 0.36), clamp=True)
    # ... except while it is coming in through the door (the object's "solid"): then it is as dark as a body, soft at the rim
    body = sstep(g, 0.0, 1.15, g.math('SUBTRACT', g.math('SUBTRACT', 1.0, lw.outputs['Facing']), g.math('MULTIPLY', g.math('SUBTRACT', wisp, 0.5), 0.2)))
    mxa = g.n.new('ShaderNodeMix')
    mxa.data_type = 'FLOAT'
    g.link(g.attr('solid').outputs['Fac'], mxa.inputs[0])
    g.link(alpha, mxa.inputs[2])
    g.link(body, mxa.inputs[3])
    alpha = mxa.outputs[0]
    tr = g.node('ShaderNodeBsdfTransparent')
    bk = principled(g, base=(0.0, 0.0, 0.0), rough=1.0, spec=0.0)
    mx = g.node('ShaderNodeMixShader')
    g.link(alpha, mx.inputs[0])
    g.link(tr.outputs[0], mx.inputs[1])
    g.link(bk.outputs[0], mx.inputs[2])
    g.output(mx)
    for attr in ('use_transparent_shadow',):
        try:
            setattr(m, attr, True)
        except Exception:
            pass
    M['it'] = m

    # ---- breath in a cold room: a thin shell of mist, most of it in the middle, none at the edge; it takes the light
    # ---- from whichever side the light is
    m, g = new('breath')
    lw = g.node('ShaderNodeLayerWeight', Blend=0.5)
    soft = g.math('POWER', g.math('SUBTRACT', 1.0, lw.outputs['Facing']), 2.2)
    curl = g.noise(g.vmath('ADD', g.coords('Object'), comb(g, g.attr('seed').outputs['Fac'], 0.0, 0.0)).outputs[0], scale=1.7, detail=3.0, rough=0.6).outputs['Fac']
    alpha = g.math('MULTIPLY', g.math('MULTIPLY', soft, g.math('MULTIPLY_ADD', sstep(g, 0.25, 0.75, curl), 0.92, 0.08)), g.attr('fog').outputs['Fac'], clamp=True)
    gain = g.attr('gain').outputs['Fac']                                         # (mist throws far more light on than a surface would)
    df = g.node('ShaderNodeBsdfDiffuse')
    g.link(g.vmath('SCALE', (2.4, 2.5, 2.65)).outputs['Vector'], df.inputs['Color'])
    tl = g.node('ShaderNodeBsdfTranslucent')
    g.link(g.vmath('SCALE', (6.5, 6.8, 7.2)).outputs['Vector'], tl.inputs['Color'])
    for nd in (df, tl):
        g.link(gain, nd.inputs['Color'].links[0].from_node.inputs['Scale'])
    lit = g.node('ShaderNodeMixShader')
    lit.inputs[0].default_value = 0.6
    g.link(df.outputs[0], lit.inputs[1])
    g.link(tl.outputs[0], lit.inputs[2])
    tr = g.node('ShaderNodeBsdfTransparent')
    mx = g.node('ShaderNodeMixShader')
    g.link(alpha, mx.inputs[0])
    g.link(tr.outputs[0], mx.inputs[1])
    g.link(lit.outputs[0], mx.inputs[2])
    g.output(mx)
    M['breath'] = m

    # ---- the title's letters
    for nm, rgb, k in (('title_white', (0.95, 0.96, 1.0), 2.2), ('title_grey', (0.40, 0.42, 0.50), 1.0)):
        m, g = new(nm)
        em = g.node('ShaderNodeEmission', Color=rgb)
        g.link(g.math('MULTIPLY', g.attr('glow').outputs['Fac'], k), em.inputs['Strength'])
        g.output(em)
        M[nm] = m
    return M