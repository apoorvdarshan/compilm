# Material library. Everything is procedural: no image textures are downloaded or painted.
import bpy


class G:
    """Tiny helper for building node trees."""

    def __init__(self, mat):
        self.mat = mat
        self.nt = mat.node_tree
        self.n = self.nt.nodes
        self.l = self.nt.links
        for node in list(self.n):
            self.n.remove(node)
        self.out = self.n.new('ShaderNodeOutputMaterial')
        self.x = 0

    def node(self, kind, **inputs):
        nd = self.n.new(kind)
        for k, v in inputs.items():
            if k.startswith('_'):
                setattr(nd, k[1:], v)
            else:
                self.set(nd, k, v)
        return nd

    def set(self, nd, name, v):
        sock = nd.inputs[name] if isinstance(name, str) else nd.inputs[name]
        if hasattr(v, 'is_output') or isinstance(v, bpy.types.NodeSocket):
            self.l.new(v, sock)
        elif isinstance(v, bpy.types.Node):
            self.l.new(v.outputs[0], sock)
        else:
            if isinstance(v, (tuple, list)) and len(v) == 3 and sock.type == 'RGBA':
                v = (*v, 1.0)
            sock.default_value = v

    def link(self, a, b):
        self.l.new(a if isinstance(a, bpy.types.NodeSocket) else a.outputs[0], b)

    def math(self, op, a, b=None, c=None, clamp=False):
        nd = self.n.new('ShaderNodeMath')
        nd.operation = op
        nd.use_clamp = bool(clamp)
        for i, v in enumerate([a, b, c]):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                nd.inputs[i].default_value = v
            else:
                self.link(v, nd.inputs[i])
        return nd.outputs[0]

    def vmath(self, op, a, b=None):
        nd = self.n.new('ShaderNodeVectorMath')
        nd.operation = op
        for i, v in enumerate([a, b]):
            if v is None:
                continue
            if isinstance(v, (tuple, list)):
                nd.inputs[i].default_value = v
            else:
                self.link(v, nd.inputs[i])
        return nd

    def ramp(self, fac, stops):
        nd = self.n.new('ShaderNodeValToRGB')
        cr = nd.color_ramp
        cr.elements[0].position, cr.elements[0].color = stops[0][0], (*stops[0][1], 1)
        cr.elements[1].position, cr.elements[1].color = stops[-1][0], (*stops[-1][1], 1)
        for pos, col in stops[1:-1]:
            e = cr.elements.new(pos)
            e.color = (*col, 1)
        self.link(fac, nd.inputs[0])
        return nd

    def mix(self, fac, a, b, blend='MIX'):
        nd = self.n.new('ShaderNodeMix')
        nd.data_type = 'RGBA'
        nd.blend_type = blend
        for i, (sock, v) in enumerate([(nd.inputs[0], fac), (nd.inputs[6], a), (nd.inputs[7], b)]):
            if isinstance(v, (int, float)):
                sock.default_value = v if i == 0 else (v, v, v, 1.0)
            elif isinstance(v, (tuple, list)):
                sock.default_value = (*v[:3], 1.0)
            else:
                self.link(v, sock)
        return nd.outputs[2]

    def bsdf(self, **kw):
        b = self.node('ShaderNodeBsdfPrincipled')
        names = {
            'base': 'Base Color', 'metal': 'Metallic', 'rough': 'Roughness', 'ior': 'IOR', 'alpha': 'Alpha',
            'normal': 'Normal', 'sss': 'Subsurface Weight', 'sss_radius': 'Subsurface Radius', 'spec': 'Specular IOR Level',
            'aniso': 'Anisotropic', 'aniso_rot': 'Anisotropic Rotation', 'tangent': 'Tangent', 'trans': 'Transmission Weight',
            'coat': 'Coat Weight', 'coat_rough': 'Coat Roughness', 'coat_normal': 'Coat Normal', 'sheen': 'Sheen Weight',
            'emit': 'Emission Color', 'emit_k': 'Emission Strength', 'thin': 'Thin Wall',
        }
        for k, v in kw.items():
            self.set(b, names[k], v)
        return b

    def output(self, shader, displacement=None):
        self.link(shader, self.out.inputs['Surface'])
        if displacement is not None:
            self.link(displacement, self.out.inputs['Displacement'])

    def bump(self, height, strength=0.2, distance=0.001, normal=None):
        b = self.node('ShaderNodeBump')
        b.inputs['Strength'].default_value = strength
        b.inputs['Distance'].default_value = distance
        self.link(height, b.inputs['Height'])
        if normal is not None:
            self.link(normal, b.inputs['Normal'])
        return b.outputs['Normal']

    def noise(self, vec=None, scale=5.0, detail=4.0, rough=0.5, dims='3D'):
        nd = self.n.new('ShaderNodeTexNoise')
        nd.noise_dimensions = dims
        nd.inputs['Scale'].default_value = scale
        nd.inputs['Detail'].default_value = detail
        nd.inputs['Roughness'].default_value = rough
        if vec is not None:
            self.link(vec, nd.inputs['Vector'])
        return nd

    def coords(self, kind='Object'):
        return self.n.new('ShaderNodeTexCoord').outputs[kind]

    def attr(self, name, kind='OBJECT'):
        nd = self.n.new('ShaderNodeAttribute')
        nd.attribute_type = kind
        nd.attribute_name = name
        return nd

    def mapping(self, vec, scale=(1, 1, 1), loc=(0, 0, 0), rot=(0, 0, 0)):
        nd = self.n.new('ShaderNodeMapping')
        nd.inputs['Location'].default_value = loc
        nd.inputs['Rotation'].default_value = rot
        nd.inputs['Scale'].default_value = scale
        self.link(vec, nd.inputs['Vector'])
        return nd.outputs[0]


def new(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    return m, G(m)


SCREEN = {'width': 0.285, 'px': 2880}


def bind_screen_space(screen_obj):
    for mat in bpy.data.materials:
        if mat.node_tree:
            for nd in mat.node_tree.nodes:
                if nd.type == 'TEX_COORD' and nd.label == 'screen_space':
                    nd.object = screen_obj


def subpixel(g, rgb):
    """Colour times an LCD RGB-stripe mask, measured in the screen object's space.
    Averages to the plain colour at normal distances; visible in extreme close-ups."""
    tc = g.n.new('ShaderNodeTexCoord')
    tc.label = 'screen_space'  # pointed at the screen object once it exists
    sep = g.node('ShaderNodeSeparateXYZ')
    g.link(tc.outputs['Object'], sep.inputs[0])
    pitch = SCREEN['width'] / SCREEN['px']
    sub = g.math('MODULO', g.math('FLOOR', g.math('DIVIDE', g.math('ADD', sep.outputs[0], 10.0), pitch / 3.0)), 3.0)
    r = g.math('COMPARE', sub, 0.0); r.node.inputs[2].default_value = 0.5
    gg = g.math('COMPARE', sub, 1.0); gg.node.inputs[2].default_value = 0.5
    bb = g.math('COMPARE', sub, 2.0); bb.node.inputs[2].default_value = 0.5
    rowf = g.math('FRACT', g.math('DIVIDE', g.math('ADD', sep.outputs[1], 10.0), pitch))
    gap = g.math('GREATER_THAN', rowf, 0.14)
    comb = g.node('ShaderNodeCombineColor')
    g.link(g.math('MULTIPLY', r, gap), comb.inputs[0])
    g.link(g.math('MULTIPLY', gg, gap), comb.inputs[1])
    g.link(g.math('MULTIPLY', bb, gap), comb.inputs[2])
    tint = g.mix(1.0, comb.outputs[0], (3.4, 3.4, 3.4), 'MULTIPLY')
    amount = g.attr('subpx', 'VIEW_LAYER').outputs['Fac']
    tint = g.mix(amount, (1.0, 1.0, 1.0), tint)
    return g.mix(1.0, tint, rgb, 'MULTIPLY')


def build_library():
    M = {}

    # ---- desk: walnut veneer with a satin varnish
    m, g = new('wood_desk')
    co = g.mapping(g.coords('Object'), scale=(1.0, 14.0, 1.0))
    wave = g.node('ShaderNodeTexWave', Scale=3.2, Distortion=9.0, Detail=6.0, _wave_type='BANDS', _bands_direction='Y')
    g.link(co, wave.inputs['Vector'])
    fine = g.noise(g.mapping(g.coords('Object'), scale=(60, 3, 60)), scale=8, detail=8, rough=0.6)
    grain = g.math('MULTIPLY_ADD', wave.outputs['Fac'], 0.75, g.math('MULTIPLY', fine.outputs['Fac'], 0.35))
    col = g.ramp(grain, [(0.15, (0.045, 0.022, 0.010)), (0.55, (0.115, 0.058, 0.026)), (0.95, (0.20, 0.11, 0.05))])
    rough = g.ramp(fine.outputs['Fac'], [(0.3, (0.32, 0.32, 0.32)), (0.7, (0.48, 0.48, 0.48))])
    smudge = g.noise(g.coords('Object'), scale=14, detail=3)
    rough2 = g.mix(g.math('MULTIPLY', smudge.outputs['Fac'], 0.6), rough, (0.22, 0.22, 0.22))
    nrm = g.bump(grain, 0.05, 0.002)
    b = g.bsdf(base=col, rough=rough2, normal=nrm, coat=0.35, coat_rough=0.12)
    g.output(b)
    M['wood_desk'] = m

    # ---- floor: darker oak planks
    m, g = new('wood_floor')
    co = g.coords('Object')
    plank = g.vmath('MULTIPLY', co, (6.0, 1.0, 1.0)).outputs[0]
    sep = g.node('ShaderNodeSeparateXYZ')
    g.link(plank, sep.inputs[0])
    pid = g.math('FLOOR', sep.outputs[0])
    wave = g.node('ShaderNodeTexWave', Scale=2.0, Distortion=6.0, Detail=4.0, _wave_type='BANDS', _bands_direction='Y')
    g.link(g.mapping(co, scale=(1, 10, 1)), wave.inputs['Vector'])
    seam = g.math('GREATER_THAN', g.math('FRACT', sep.outputs[0]), 0.985)
    shade = g.math('MULTIPLY_ADD', g.math('SINE', g.math('MULTIPLY', pid, 12.9898)), 0.15, 0.85)
    col = g.ramp(wave.outputs['Fac'], [(0.2, (0.05, 0.03, 0.018)), (0.9, (0.13, 0.08, 0.045))])
    col = g.mix(1.0, col, shade, 'MULTIPLY')
    col = g.mix(seam, col, (0.01, 0.006, 0.004))
    b = g.bsdf(base=col, rough=0.45, normal=g.bump(seam, 0.3, 0.002))
    g.output(b)
    M['wood_floor'] = m

    # ---- aluminium: lightly brushed space grey
    m, g = new('aluminium')
    brush = g.noise(g.mapping(g.coords('Object'), scale=(2.0, 400.0, 2.0)), scale=12, detail=2)
    rough = g.math('MULTIPLY_ADD', brush.outputs['Fac'], 0.12, 0.26)
    b = g.bsdf(base=(0.36, 0.37, 0.39), metal=1.0, rough=rough, aniso=0.6, normal=g.bump(brush.outputs['Fac'], 0.03, 0.0005))
    g.output(b)
    M['aluminium'] = m

    # ---- keycaps: soft-touch black plastic, shinier where fingers go
    m, g = new('keycap')
    wear = g.noise(g.coords('Object'), scale=180, detail=2)
    rough = g.math('MULTIPLY_ADD', wear.outputs['Fac'], -0.25, 0.62)
    b = g.bsdf(base=(0.010, 0.010, 0.011), rough=rough, spec=0.4)
    g.output(b)
    M['keycap'] = m

    # ---- key legends: printed light grey, backlit by the object's "glow" property
    m, g = new('legend')
    glow = g.attr('glow')
    b = g.bsdf(base=(0.32, 0.33, 0.34), rough=0.5, emit=(1.0, 0.96, 0.90), emit_k=g.math('MULTIPLY', glow.outputs['Fac'], 6.0))
    g.output(b)
    M['legend'] = m

    # ---- key backlight bleed (thin glowing ring under each key)
    m, g = new('backlight')
    glow = g.attr('glow')
    em = g.node('ShaderNodeEmission', Color=(1.0, 0.95, 0.88))
    g.link(g.math('MULTIPLY', glow.outputs['Fac'], 0.9), em.inputs['Strength'])
    g.output(em)
    M['backlight'] = m

    # ---- keyboard well: matte dark grey
    m, g = new('kb_well')
    b = g.bsdf(base=(0.02, 0.02, 0.022), rough=0.7)
    g.output(b)
    M['kb_well'] = m

    # ---- trackpad: etched glass, slightly lighter
    m, g = new('trackpad')
    b = g.bsdf(base=(0.20, 0.205, 0.215), metal=0.2, rough=0.38, coat=0.4, coat_rough=0.25)
    g.output(b)
    M['trackpad'] = m

    # ---- bezel: black glass
    m, g = new('bezel')
    b = g.bsdf(base=(0.004, 0.004, 0.005), rough=0.08, coat=1.0, coat_rough=0.02)
    g.output(b)
    M['bezel'] = m

    # ---- the screen: a dark navy terminal background with visible RGB sub-pixels up close
    m, g = new('screen')
    em = g.node('ShaderNodeEmission')
    g.link(subpixel(g, (0.010, 0.012, 0.022)), em.inputs['Color'])
    g.link(g.math('MULTIPLY', g.attr('bright').outputs['Fac'], 1.0), em.inputs['Strength'])
    glass = g.bsdf(base=(0, 0, 0), rough=0.04, coat=1.0, coat_rough=0.02)
    add = g.node('ShaderNodeAddShader')
    g.link(em.outputs[0], add.inputs[0]); g.link(glass.outputs[0], add.inputs[1])
    g.output(add)
    M['screen'] = m

    # ---- terminal text colours (emissive). Each multiplies by the "bright" object property of the screen.
    def text_mat(name, rgb, k):
        mm, gx = new(name)
        em = gx.node('ShaderNodeEmission')
        gx.link(subpixel(gx, rgb), em.inputs['Color'])
        glow = gx.attr('glow').outputs['Fac']
        gx.link(gx.math('MULTIPLY', glow, k), em.inputs['Strength'])
        tr = gx.node('ShaderNodeBsdfTransparent')
        mx = gx.node('ShaderNodeMixShader')
        gx.link(gx.math('MINIMUM', gx.math('MULTIPLY', glow, 50.0), 1.0), mx.inputs[0])
        gx.link(tr.outputs[0], mx.inputs[1]); gx.link(em.outputs[0], mx.inputs[2])
        gx.output(mx)
        return mm
    M['txt_typed'] = text_mat('txt_typed', (0.86, 0.89, 0.96), 3.0)
    M['txt_out'] = text_mat('txt_out', (0.36, 0.45, 0.78), 2.6)
    M['txt_dim'] = text_mat('txt_dim', (0.25, 0.30, 0.45), 2.0)
    M['txt_tilde'] = text_mat('txt_tilde', (0.25, 0.75, 1.0), 3.0)
    M['txt_dollar'] = text_mat('txt_dollar', (0.35, 0.95, 0.55), 3.0)
    M['txt_red'] = text_mat('txt_red', (1.0, 0.22, 0.26), 4.5)
    M['term_cursor'] = text_mat('term_cursor', (0.85, 1.0, 0.94), 4.0)

    # ---- ceramic mug: deep teal glaze, glossy
    m, g = new('mug')
    speck = g.noise(g.coords('Object'), scale=420, detail=1)
    spk = g.math('GREATER_THAN', speck.outputs['Fac'], 0.72)
    col = g.mix(spk, (0.012, 0.055, 0.062), (0.05, 0.09, 0.09))
    b = g.bsdf(base=col, rough=0.12, coat=1.0, coat_rough=0.015, spec=0.6)
    g.output(b)
    M['mug'] = m

    m, g = new('coffee')
    b = g.bsdf(base=(0.012, 0.005, 0.002), rough=0.04, sss=0.0)
    g.output(b)
    M['coffee'] = m

    # ---- pen
    m, g = new('pen_body')
    g.output(g.bsdf(base=(0.012, 0.035, 0.11), rough=0.25, coat=0.6, coat_rough=0.1))
    M['pen_body'] = m
    m, g = new('pencil')
    g.output(g.bsdf(base=(0.85, 0.52, 0.04), rough=0.35, coat=0.5, coat_rough=0.15))
    M['pencil'] = m
    m, g = new('pencil_wood')
    n = g.noise(g.coords('Object'), scale=900, detail=3)
    g.output(g.bsdf(base=g.ramp(n.outputs['Fac'], [(0.3, (0.55, 0.38, 0.22)), (0.7, (0.70, 0.50, 0.30))]), rough=0.8))
    M['pencil_wood'] = m
    m, g = new('eraser')
    g.output(g.bsdf(base=(0.80, 0.30, 0.32), rough=0.9))
    M['eraser'] = m
    m, g = new('chrome')
    g.output(g.bsdf(base=(0.75, 0.75, 0.77), metal=1.0, rough=0.12))
    M['chrome'] = m

    # ---- phone back glass
    m, g = new('phone')
    g.output(g.bsdf(base=(0.03, 0.035, 0.04), rough=0.18, coat=1.0, coat_rough=0.05))
    M['phone'] = m

    # ---- books
    for nm, rgb in [('book_a', (0.22, 0.05, 0.04)), ('book_b', (0.05, 0.10, 0.18)), ('book_c', (0.30, 0.25, 0.15))]:
        m, g = new(nm)
        fab = g.noise(g.coords('Object'), scale=600, detail=2)
        g.output(g.bsdf(base=rgb, rough=g.math('MULTIPLY_ADD', fab.outputs['Fac'], 0.2, 0.6), sheen=0.3, normal=g.bump(fab.outputs['Fac'], 0.1, 0.0003)))
        M[nm] = m
    m, g = new('pages')
    lines = g.noise(g.mapping(g.coords('Object'), scale=(1, 1, 900)), scale=4, detail=1)
    g.output(g.bsdf(base=g.ramp(lines.outputs['Fac'], [(0.3, (0.55, 0.50, 0.40)), (0.7, (0.68, 0.63, 0.52))]), rough=0.8))
    M['pages'] = m

    # ---- walls and window frame
    m, g = new('plaster')
    n = g.noise(g.coords('Object'), scale=40, detail=6)
    g.output(g.bsdf(base=(0.30, 0.29, 0.28), rough=0.92, normal=g.bump(n.outputs['Fac'], 0.08, 0.002)))
    M['plaster'] = m
    m, g = new('paint_white')
    n = g.noise(g.coords('Object'), scale=90, detail=3)
    g.output(g.bsdf(base=(0.62, 0.62, 0.60), rough=0.35, normal=g.bump(n.outputs['Fac'], 0.04, 0.001)))
    M['paint_white'] = m

    # ---- window glass with rain droplets (refracts the city behind)
    m, g = new('glass_rain')
    co = g.coords('Object')
    vor = g.node('ShaderNodeTexVoronoi', Scale=260.0, Randomness=1.0, _feature='SMOOTH_F1')
    vor.inputs['Smoothness'].default_value = 1.0
    g.link(g.mapping(co, scale=(1.0, 1.0, 0.75)), vor.inputs['Vector'])
    cov = g.noise(co, scale=6, detail=2)
    mask = g.math('GREATER_THAN', g.math('ADD', cov.outputs['Fac'], 0.0), 0.47)
    drops = g.math('MULTIPLY', g.math('POWER', g.math('SUBTRACT', 1.0, g.math('MULTIPLY', vor.outputs['Distance'], 2.2), clamp=True), 1.5), mask)
    vor2 = g.node('ShaderNodeTexVoronoi', Scale=900.0, Randomness=1.0)
    g.link(co, vor2.inputs['Vector'])
    fine = g.math('MULTIPLY', g.math('SUBTRACT', 1.0, g.math('MULTIPLY', vor2.outputs['Distance'], 3.0), clamp=True), 0.35)
    height = g.math('ADD', drops, fine)
    nrm = g.bump(height, 0.55, 0.0012)
    b = g.bsdf(base=(1, 1, 1), rough=0.0, ior=1.33, trans=1.0, thin=True, normal=nrm)
    g.output(b)
    M['glass_rain'] = m

    # ---- fairy lights
    m, g = new('bulb')
    em = g.node('ShaderNodeEmission', Color=(1.0, 0.55, 0.22))
    g.link(g.math('MULTIPLY', g.attr('glow').outputs['Fac'], 14.0), em.inputs['Strength'])
    g.output(em)
    M['bulb'] = m
    m, g = new('wire')
    g.output(g.bsdf(base=(0.03, 0.04, 0.03), rough=0.5))
    M['wire'] = m

    # ---- cable rubber, plant, pot
    m, g = new('rubber_white')
    g.output(g.bsdf(base=(0.55, 0.55, 0.56), rough=0.55))
    M['rubber_white'] = m
    m, g = new('leaf')
    n = g.noise(g.coords('Object'), scale=30)
    g.output(g.bsdf(base=g.ramp(n.outputs['Fac'], [(0.3, (0.05, 0.12, 0.06)), (0.7, (0.10, 0.20, 0.10))]), rough=0.45, sss=0.15, sss_radius=(0.02, 0.05, 0.01)))
    M['leaf'] = m
    m, g = new('terracotta')
    n = g.noise(g.coords('Object'), scale=200, detail=4)
    g.output(g.bsdf(base=(0.30, 0.12, 0.07), rough=0.85, normal=g.bump(n.outputs['Fac'], 0.15, 0.0005)))
    M['terracotta'] = m

    # ---- the cursor: glowing frosted block. "glow" drives brightness (blinks).
    m, g = new('cursor')
    lw = g.node('ShaderNodeLayerWeight', Blend=0.35)
    edge = g.ramp(lw.outputs['Facing'], [(0.0, (1.0, 1.0, 1.0)), (0.55, (0.80, 1.0, 0.92)), (1.0, (0.45, 1.0, 0.78))])
    glow = g.attr('glow')
    em = g.node('ShaderNodeEmission')
    g.link(edge, em.inputs['Color'])
    g.link(g.math('MULTIPLY', glow.outputs['Fac'], 1.7), em.inputs['Strength'])
    shell = g.bsdf(base=(0.8, 0.95, 0.9), rough=0.25, coat=1.0, coat_rough=0.05)
    mixs = g.node('ShaderNodeMixShader')
    g.link(glow.outputs['Fac'], mixs.inputs[0])
    g.link(shell.outputs[0], mixs.inputs[1]); g.link(em.outputs[0], mixs.inputs[2])
    g.output(mixs)
    M['cursor'] = m

    # ---- simple dark materials
    for nm, rgb, rough in [('black_matte', (0.01, 0.01, 0.01), 0.8), ('metal_dark', (0.08, 0.08, 0.085), 0.35), ('charger', (0.7, 0.7, 0.7), 0.4)]:
        m, g = new(nm)
        g.output(g.bsdf(base=rgb, rough=rough, metal=1.0 if nm == 'metal_dark' else 0.0))
        M[nm] = m

    # ---- city
    M.update(city_materials())
    return M


def city_materials():
    M = {}
    # Building facade: concrete with a grid of windows, some lit warm, some cool, some dark.
    m, g = new('facade')
    pos = g.coords('Object')
    geo = g.n.new('ShaderNodeNewGeometry')
    wpos = geo.outputs['Position']
    nsep = g.node('ShaderNodeSeparateXYZ')
    g.link(geo.outputs['Normal'], nsep.inputs[0])
    psep = g.node('ShaderNodeSeparateXYZ')
    g.link(wpos, psep.inputs[0])
    useX = g.math('GREATER_THAN', g.math('ABSOLUTE', nsep.outputs[0]), 0.5)
    u = g.mix(useX, psep.outputs[0], psep.outputs[1])  # colour-mix on scalars works as float mix
    usep = g.node('ShaderNodeSeparateColor')
    g.link(u, usep.inputs[0])
    uu = usep.outputs[0]
    cx = g.math('DIVIDE', uu, 3.1)
    cz = g.math('DIVIDE', psep.outputs[2], 3.2)
    fx = g.math('FRACT', cx)
    fz = g.math('FRACT', cz)
    win = g.math('MULTIPLY', g.math('MULTIPLY', g.math('GREATER_THAN', fx, 0.30), g.math('LESS_THAN', fx, 0.70)),
                 g.math('MULTIPLY', g.math('GREATER_THAN', fz, 0.30), g.math('LESS_THAN', fz, 0.80)))
    rnd_obj = g.n.new('ShaderNodeObjectInfo').outputs['Random']
    cell = g.node('ShaderNodeCombineXYZ')
    g.link(g.math('FLOOR', cx), cell.inputs[0]); g.link(g.math('FLOOR', cz), cell.inputs[1]); g.link(g.math('MULTIPLY', rnd_obj, 97.0), cell.inputs[2])
    wn = g.node('ShaderNodeTexWhiteNoise', _noise_dimensions='3D')
    g.link(cell.outputs[0], wn.inputs['Vector'])
    rv = wn.outputs['Value']
    lit = g.math('GREATER_THAN', rv, 0.64)
    warmth = g.math('FRACT', g.math('MULTIPLY', rv, 7.13))
    wcol = g.ramp(warmth, [(0.0, (1.0, 0.55, 0.25)), (0.6, (1.0, 0.72, 0.42)), (0.85, (0.75, 0.85, 1.0)), (1.0, (0.55, 0.75, 1.0))])
    bright = g.math('MULTIPLY_ADD', g.math('FRACT', g.math('MULTIPLY', rv, 31.7)), 1.6, 0.4)
    # curtains: some lit windows only glow at the edges
    curtain = g.math('GREATER_THAN', g.math('FRACT', g.math('MULTIPLY', rv, 13.3)), 0.6)
    edge = g.math('SUBTRACT', 1.0, g.math('MULTIPLY', g.math('ABSOLUTE', g.math('SUBTRACT', fx, 0.5)), 2.6), clamp=True)
    curtainF = g.mix(curtain, 1.0, g.math('SUBTRACT', 1.0, edge, clamp=True))
    strength = g.math('MULTIPLY', g.math('MULTIPLY', g.math('MULTIPLY', win, lit), bright), g.math('MULTIPLY', g.attr('citylights', 'VIEW_LAYER').outputs['Fac'] if False else 1.0, 1.0))
    em_k = g.math('MULTIPLY', g.math('MULTIPLY', strength, curtainF), 1.3)
    dawn = g.attr('dawn', 'OBJECT')
    em_k = g.math('MULTIPLY', em_k, g.math('SUBTRACT', 1.0, g.math('MULTIPLY', g.attr('lights_off').outputs['Fac'], 0.7)))
    concrete = g.noise(pos, scale=3, detail=6)
    ccol = g.ramp(concrete.outputs['Fac'], [(0.3, (0.07, 0.065, 0.06)), (0.7, (0.12, 0.11, 0.10))])
    base = g.mix(win, ccol, (0.01, 0.012, 0.016))
    rough = g.mix(win, 0.85, 0.05)
    b = g.bsdf(base=base, rough=rough, emit=wcol, emit_k=em_k, spec=0.5)
    g.output(b)
    M['facade'] = m

    m, g = new('roof')
    n = g.noise(g.coords('Object'), scale=40, detail=6)
    g.output(g.bsdf(base=g.ramp(n.outputs['Fac'], [(0.3, (0.02, 0.02, 0.022)), (0.7, (0.05, 0.05, 0.05))]), rough=0.9, normal=g.bump(n.outputs['Fac'], 0.3, 0.01)))
    M['roof'] = m

    # Wet asphalt: dark with mirror-like puddles
    m, g = new('asphalt')
    co = g.coords('Object')
    grain = g.noise(co, scale=180, detail=4)
    puddle = g.noise(co, scale=0.35, detail=3)
    wet = g.math('GREATER_THAN', puddle.outputs['Fac'], 0.5)
    rough = g.mix(wet, g.math('MULTIPLY_ADD', grain.outputs['Fac'], 0.3, 0.35), 0.03)
    b = g.bsdf(base=(0.012, 0.012, 0.013), rough=rough, normal=g.bump(grain.outputs['Fac'], 0.25, 0.004), spec=0.6)
    g.output(b)
    M['asphalt'] = m

    m, g = new('sidewalk')
    co = g.coords('Object')
    tiles = g.node('ShaderNodeTexBrick', Scale=1.2)
    tiles.inputs['Mortar Size'].default_value = 0.01
    g.link(co, tiles.inputs['Vector'])
    g.output(g.bsdf(base=(0.05, 0.05, 0.05), rough=0.25, normal=g.bump(tiles.outputs['Fac'], 0.2, 0.01)))
    M['sidewalk'] = m

    for nm, rgb, k in [('lamp_sodium', (1.0, 0.55, 0.22), 60.0), ('lamp_led', (0.85, 0.9, 1.0), 60.0), ('headlight', (1.0, 0.95, 0.85), 200.0),
                       ('taillight', (1.0, 0.05, 0.03), 120.0), ('red_beacon', (1.0, 0.04, 0.02), 80.0), ('sign_blue', (0.15, 0.45, 1.0), 40.0),
                       ('sign_pink', (1.0, 0.2, 0.55), 40.0)]:
        m, g = new(nm)
        em = g.node('ShaderNodeEmission', Color=rgb)
        g.link(g.math('MULTIPLY', g.attr('glow').outputs['Fac'], k), em.inputs['Strength'])
        g.output(em)
        M[nm] = m
    m, g = new('car_paint')
    g.output(g.bsdf(base=(0.04, 0.05, 0.06), metal=0.5, rough=0.2, coat=1.0, coat_rough=0.02))
    M['car_paint'] = m
    return M
