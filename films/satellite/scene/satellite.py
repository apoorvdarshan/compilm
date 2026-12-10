# The satellite: a small communications bus wrapped in gold blanket, mirror-tiled radiators, two solar wings, a dish
# on a boom, thrusters, star trackers and antennas. Real scale, metres. Local axes: +Z zenith, -Z nadir (the Earth),
# the wings run along +/-Y and turn about it to face the sun.
import math
import bpy
import bmesh
from mathutils import Vector, Matrix
from . import util as U, nodes as N

BUS = (1.8, 1.6, 2.2)
PANEL = (1.7, 2.2)        # each wing panel, across (x) by along the wing (y)
PANELS = 3
GAP = 0.05
YOKE = 1.2
M = {}


# ------------------------------------------------------------------ materials
def _creases(g, p, scale, seed):
    """Ridged noise: thin sharp lines where a sheet has been folded (1 on the crease, falling off fast)."""
    nz = g.node('ShaderNodeTexNoise', _noise_dimensions='4D')
    g.link(p, nz.inputs['Vector'])
    nz.inputs['W'].default_value = seed
    nz.inputs['Scale'].default_value = scale
    nz.inputs['Detail'].default_value = 2.0
    nz.inputs['Roughness'].default_value = 0.5
    nz.inputs['Distortion'].default_value = 0.6
    r = g.math('SUBTRACT', 1.0, g.math('ABSOLUTE', g.math('MULTIPLY_ADD', nz.outputs['Fac'], 2.0, -1.0)))
    return g.math('POWER', r, 6.0)


def _foil_height(g, p, s=1.0):
    """Crumpled foil: big soft billows, folds at three scales, and fine crinkle."""
    bill = g.noise(p, scale=2.2 * s, detail=2.0, rough=0.5)
    h = g.math('MULTIPLY', bill.outputs['Fac'], 1.4)
    for scale, w, seed in ((5.0, 0.6, 1.0), (13.0, 0.3, 2.0), (34.0, 0.1, 3.0)):
        h = g.math('MULTIPLY_ADD', _creases(g, p, scale * s, seed), w, h)
    fine = g.noise(p, scale=110.0 * s, detail=4.0, rough=0.5)
    return g.math('MULTIPLY_ADD', fine.outputs['Fac'], 0.025, h), bill


def mat_gold():
    """Gold (aluminised Kapton) blanket. Fairly rough, so the folds catch the sun from many angles."""
    m, g = N.new('mli_gold')
    p = g.coords('Object')
    h, bill = _foil_height(g, p)
    nrm = g.bump(h, strength=0.8, distance=0.012)
    tone = g.ramp(bill.outputs['Fac'], [(0.0, (0.62, 0.30, 0.07)), (0.5, (0.90, 0.56, 0.20)), (1.0, (1.0, 0.72, 0.34))])
    rough = g.math('MULTIPLY_ADD', g.noise(p, scale=9.0, detail=3.0).outputs['Fac'], 0.22, 0.16)
    g.output(g.bsdf(base=tone.outputs['Color'], metal=1.0, rough=rough, normal=nrm, aniso=0.3))
    return m


def mat_silver_mli():
    m, g = N.new('mli_silver')
    p = g.coords('Object')
    h, bill = _foil_height(g, p, 1.3)
    nrm = g.bump(h, strength=0.85, distance=0.012)
    rough = g.math('MULTIPLY_ADD', g.noise(p, scale=9.0, detail=3.0).outputs['Fac'], 0.22, 0.1)
    g.output(g.bsdf(base=(0.86, 0.87, 0.9), metal=1.0, rough=rough, normal=nrm))
    return m


def mat_osr():
    """Optical solar reflectors: a radiator tiled with small second-surface mirrors."""
    m, g = N.new('osr')
    p = g.coords('Object')
    br = g.node('ShaderNodeTexBrick', _offset=0.0, _squash=1.0)
    g.link(g.mapping(p, rot=(math.pi / 2, 0, 0)), br.inputs['Vector'])
    for k, v in (('Scale', 1.0), ('Mortar Size', 0.0016), ('Mortar Smooth', 0.2), ('Bias', 0.0), ('Brick Width', 0.04), ('Row Height', 0.04)):
        br.inputs[k].default_value = v
    br.inputs['Color1'].default_value = (0.80, 0.83, 0.88, 1)
    br.inputs['Color2'].default_value = (0.70, 0.74, 0.80, 1)
    br.inputs['Mortar'].default_value = (0.05, 0.05, 0.05, 1)
    tilt = g.noise(p, scale=55.0, detail=1.0)
    nrm = g.bump(g.math('ADD', br.outputs['Fac'], g.math('MULTIPLY', tilt.outputs['Fac'], 0.15)), strength=0.25, distance=0.002)
    g.output(g.bsdf(base=br.outputs['Color'], metal=g.math('SUBTRACT', 1.0, br.outputs['Fac']), rough=0.035, normal=nrm))
    return m


def mat_cells():
    """Solar cells under cover glass: deep blue-black, a grid of silver interconnects, glossy."""
    m, g = N.new('solar_cells')
    p = g.coords('Object')
    br = g.node('ShaderNodeTexBrick', _offset=0.0, _squash=1.0)
    g.link(p, br.inputs['Vector'])
    for k, v in (('Scale', 1.0), ('Mortar Size', 0.0022), ('Mortar Smooth', 0.0), ('Bias', 0.0), ('Brick Width', 0.08), ('Row Height', 0.04)):
        br.inputs[k].default_value = v
    br.inputs['Color1'].default_value = (0.010, 0.016, 0.050, 1)
    br.inputs['Color2'].default_value = (0.016, 0.024, 0.070, 1)
    br.inputs['Mortar'].default_value = (0.62, 0.62, 0.64, 1)
    # thin fingers across every cell
    wav = g.node('ShaderNodeTexWave', _wave_type='BANDS', _bands_direction='X')
    g.link(p, wav.inputs['Vector'])
    wav.inputs['Scale'].default_value = 220.0
    wav.inputs['Distortion'].default_value = 0.0
    fingers = g.ramp(wav.outputs['Fac'], [(0.0, (0, 0, 0)), (0.9, (0, 0, 0)), (0.95, (1, 1, 1)), (1.0, (1, 1, 1))])
    lines = g.math('MAXIMUM', br.outputs['Fac'], g.math('MULTIPLY', fingers.outputs['Color'], 0.35))
    col = g.mix(lines, br.outputs['Color'], (0.55, 0.55, 0.57))
    g.output(g.bsdf(base=col, metal=g.math('MULTIPLY', lines, 0.9), rough=g.math('MULTIPLY_ADD', lines, 0.25, 0.04),
                    spec=0.7, coat=0.6, coat_rough=0.02))
    return m


def mat_flat(name, base, metal=0.0, rough=0.5, grain=0.0, aniso=0.0):
    m, g = N.new(name)
    p = g.coords('Object')
    if grain:
        nz = g.noise(p, scale=90.0, detail=6.0)
        r = g.math('MULTIPLY_ADD', nz.outputs['Fac'], grain, rough)
        nrm = g.bump(nz.outputs['Fac'], strength=0.08, distance=0.001)
        g.output(g.bsdf(base=base, metal=metal, rough=r, normal=nrm, aniso=aniso))
    else:
        g.output(g.bsdf(base=base, metal=metal, rough=rough, aniso=aniso))
    return m


def materials():
    M.update(gold=mat_gold(), silver=mat_silver_mli(), osr=mat_osr(), cells=mat_cells(),
             back=mat_flat('panel_back', (0.05, 0.05, 0.055), rough=0.55, grain=0.1),
             alu=mat_flat('aluminium', (0.85, 0.86, 0.88), metal=1.0, rough=0.28, grain=0.08, aniso=0.5),
             cfrp=mat_flat('cfrp', (0.025, 0.025, 0.028), rough=0.32, grain=0.05),
             white=mat_flat('white_paint', (0.80, 0.80, 0.78), rough=0.55, grain=0.12),
             black=mat_flat('black_anodised', (0.012, 0.012, 0.014), rough=0.4),
             nozzle=mat_flat('nozzle', (0.42, 0.40, 0.38), metal=1.0, rough=0.38, grain=0.1),
             glass=mat_flat('lens', (0.01, 0.012, 0.02), rough=0.02),
             tape=mat_flat('alu_tape', (0.80, 0.81, 0.83), metal=1.0, rough=0.3, grain=0.05))


# ------------------------------------------------------------------ geometry
def puffy_box(name, size, coll, mat, puff=0.016, seed=0):
    """A box wrapped in blanket: subdivided, then gently lumped and creased by a displacement."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=40, use_grid_fill=True)
    ob = U.mesh_obj(name, bm, coll, mat, smooth_shade=True)
    tex = bpy.data.textures.new(name + '_lumps', 'CLOUDS')
    tex.noise_scale = 0.22
    tex.noise_depth = 3
    tex.noise_basis = 'ORIGINAL_PERLIN'
    d = ob.modifiers.new('lumps', 'DISPLACE')
    d.texture = tex
    d.texture_coords = 'LOCAL'
    d.strength = puff
    d.mid_level = 0.35
    return ob


def wing(parent, side, coll):
    """One solar wing on the +Y (side=1) or -Y (side=-1) face: a drive, a yoke, three panels with hinges."""
    by = BUS[1] / 2 + 0.02
    pivot = bpy.data.objects.new(f'wing_{side:+d}', None)
    U.link(pivot, coll)
    pivot.parent = parent
    pivot.location = (0.0, side * by, 0.15)
    parts = []
    drive = U.cylinder(f'sada_{side:+d}', 0.12, 0.16, loc=(0, side * 0.08, 0), rot=(math.pi / 2, 0, 0), coll=coll, mat=M['alu'], bevel=0.01)
    parts.append(drive)
    # yoke: two carbon struts from the drive to the corners of the first panel
    y0 = 0.16 + YOKE
    for sx in (-1, 1):
        a = Vector((0, side * 0.16, 0))
        b = Vector((sx * (PANEL[0] / 2 - 0.08), side * y0, 0))
        mid = (a + b) / 2
        d = b - a
        st = U.cylinder(f'yoke_{side:+d}_{sx:+d}', 0.022, d.length, loc=mid, coll=coll, mat=M['cfrp'], verts=16)
        st.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
        parts.append(st)
    cross = U.cylinder(f'yoke_x_{side:+d}', 0.018, PANEL[0] - 0.2, loc=(0, side * (y0 - 0.02), 0), rot=(0, math.pi / 2, 0), coll=coll, mat=M['cfrp'], verts=16)
    parts.append(cross)
    for i in range(PANELS):
        yc = side * (y0 + GAP + i * (PANEL[1] + GAP) + PANEL[1] / 2)
        frame = U.box(f'panel_{side:+d}_{i}', (PANEL[0], PANEL[1], 0.028), loc=(0, yc, 0), coll=coll, mat=M['back'], bevel=0.006)
        frame.data.materials.append(M['alu'])
        cells = U.plane(f'cells_{side:+d}_{i}', PANEL[0] - 0.05, PANEL[1] - 0.05, loc=(0, yc, 0.0145), coll=coll, mat=M['cells'])
        parts += [frame, cells]
        # hinges between panels
        if i < PANELS:
            yh = side * (y0 + i * (PANEL[1] + GAP) + GAP / 2)
            for sx in (-0.55, 0.55):
                h = U.cylinder(f'hinge_{side:+d}_{i}_{sx}', 0.016, 0.09, loc=(sx, yh, 0), rot=(0, math.pi / 2, 0), coll=coll, mat=M['alu'], verts=12)
                parts.append(h)
    # a harness running out along the yoke
    hp = [Vector((0.05, side * 0.18, -0.03)), Vector((0.25, side * 0.7, -0.03)), Vector((0.55, side * (y0 - 0.05), -0.02))]
    parts.append(U.curve_tube(f'harness_{side:+d}', hp, 0.009, coll=coll, mat=M['black']))
    for p in parts:
        p.parent = pivot
    return pivot


def dish(parent, coll):
    f = 0.55
    prof = [(r, r * r / (4 * f)) for r in [i * 0.9 / 24 for i in range(25)]]
    root = bpy.data.objects.new('dish_root', None)
    U.link(root, coll)
    root.parent = parent
    root.location = (BUS[0] / 2 + 1.35, 0.0, -0.85)                  # far enough out that its rim clears the bus as it turns
    root.rotation_euler = (0.0, math.radians(200), 0.0)        # faces down and outward, to the Earth
    refl = U.lathe('dish', prof, coll=coll, mat=M['white'], segments=96)
    sol = refl.modifiers.new('thick', 'SOLIDIFY')
    sol.thickness = 0.012
    rim = U.lathe('dish_rim', [(0.9, prof[-1][1] - 0.01), (0.915, prof[-1][1]), (0.9, prof[-1][1] + 0.012)], coll=coll, mat=M['alu'], segments=96)
    horn = U.lathe('feed', [(0.06, f - 0.02), (0.045, f + 0.08), (0.03, f + 0.16), (0.035, f + 0.2)], coll=coll, mat=M['gold'], segments=32)
    parts = [refl, rim, horn]
    for k in range(3):
        a = 2 * math.pi * k / 3 + 0.3
        p0 = Vector((0.82 * math.cos(a), 0.82 * math.sin(a), prof[-1][1] - 0.02))
        p1 = Vector((0.05 * math.cos(a), 0.05 * math.sin(a), f + 0.04))
        d = p1 - p0
        st = U.cylinder(f'feed_strut_{k}', 0.008, d.length, loc=(p0 + p1) / 2, coll=coll, mat=M['cfrp'], verts=10)
        st.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
        parts.append(st)
    for p in parts:
        p.parent = root
    # the boom from the bus to the back of the dish, and its gimbal
    a = Vector((BUS[0] / 2, 0.0, -0.35))
    b = Vector((BUS[0] / 2 + 1.28, 0.0, -0.8))
    d = b - a
    boom = U.cylinder('dish_boom', 0.035, d.length, loc=(a + b) / 2, coll=coll, mat=M['alu'], verts=16)
    boom.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    boom.parent = parent
    gim = U.box('dish_gimbal', (0.14, 0.18, 0.14), loc=b, coll=coll, mat=M['black'], bevel=0.01)
    gim.parent = parent
    return root


def thruster(name, loc, coll, parent, tilt=(0, 0, 0)):
    prof = [(0.018, 0.0), (0.022, -0.03), (0.03, -0.06), (0.05, -0.11), (0.068, -0.15)]
    n = U.lathe(name, prof, coll=coll, mat=M['nozzle'], segments=32)
    n.modifiers.new('t', 'SOLIDIFY').thickness = 0.004
    n.location = loc
    n.rotation_euler = tilt
    n.parent = parent
    return n


def build(coll):
    materials()
    root = bpy.data.objects.new('satellite', None)
    U.link(root, coll)
    bx, by, bz = BUS
    body = U.box('bus', (bx, by, bz), coll=coll, mat=M['black'], bevel=0.01)
    blanket = puffy_box('blanket', (bx + 0.05, by - 0.06, bz + 0.05), coll, M['gold'])
    top = puffy_box('top_blanket', (bx * 0.8, by * 0.75, 0.05), coll, M['silver'], puff=0.01)
    top.location = (0.0, 0.0, bz / 2 + 0.05)
    parts = [body, blanket, top]
    for sy in (-1, 1):
        rad = U.box(f'radiator_{sy:+d}', (bx - 0.08, 0.02, bz - 0.1), loc=(0, sy * (by / 2 + 0.005), 0.0), coll=coll, mat=M['osr'], bevel=0.004)
        parts.append(rad)
        # the radiator's edge frame
        for sz in (-1, 1):
            parts.append(U.box(f'rad_rail_{sy:+d}_{sz:+d}', (bx - 0.04, 0.04, 0.035), loc=(0, sy * (by / 2 + 0.01), sz * (bz / 2 - 0.03)), coll=coll, mat=M['alu'], bevel=0.005))
    # aluminium rails on the vertical edges
    for sx in (-1, 1):
        for sy in (-1, 1):
            parts.append(U.box(f'rail_{sx:+d}{sy:+d}', (0.05, 0.05, bz + 0.06), loc=(sx * (bx / 2 + 0.01), sy * (by / 2 - 0.02), 0), coll=coll, mat=M['alu'], bevel=0.006))
    # the nadir deck: an adapter ring, thrusters at the corners, antennas
    ring = U.lathe('adapter_ring', [(0.55, -bz / 2), (0.6, -bz / 2 - 0.06), (0.62, -bz / 2 - 0.16), (0.56, -bz / 2 - 0.16)], coll=coll, mat=M['alu'], segments=96)
    parts.append(ring)
    for sx in (-1, 1):
        for sy in (-1, 1):
            parts.append(thruster(f'thr_{sx:+d}{sy:+d}', (sx * (bx / 2 - 0.12), sy * (by / 2 - 0.14), -bz / 2 - 0.02), coll, root, tilt=(sy * 0.25, -sx * 0.25, 0)))
    # star trackers on the zenith deck, tilted apart, black with long baffles
    for k, (sx, ang) in enumerate(((-0.45, 0.45), (-0.2, -0.45))):
        st = U.box(f'tracker_{k}', (0.16, 0.16, 0.12), loc=(sx, 0.38 * (1 if k == 0 else -1), bz / 2 + 0.12), coll=coll, mat=M['black'], bevel=0.008)
        st.rotation_euler = (ang, 0.2, 0)
        baf = U.lathe(f'baffle_{k}', [(0.05, 0.06), (0.06, 0.12), (0.085, 0.26), (0.08, 0.26)], coll=coll, mat=M['black'], segments=32)
        baf.parent = st
        lens = U.cylinder(f'lens_{k}', 0.045, 0.01, loc=(0, 0, 0.065), coll=coll, mat=M['glass'])
        lens.parent = st
        parts.append(st)
    # whip antennas and a patch antenna
    for k, (x, y) in enumerate(((0.6, -0.55), (-0.62, 0.5))):
        parts.append(U.cylinder(f'whip_{k}', 0.006, 0.7, loc=(x, y, bz / 2 + 0.4), coll=coll, mat=M['alu'], verts=8))
        parts.append(U.cylinder(f'whip_base_{k}', 0.03, 0.06, loc=(x, y, bz / 2 + 0.06), coll=coll, mat=M['white']))
    parts.append(U.box('patch', (0.3, 0.3, 0.03), loc=(-0.3, -0.3, -bz / 2 - 0.03), coll=coll, mat=M['white'], bevel=0.004))
    # silver tape across the blanket seams
    for z in (-0.4, 0.45):
        parts.append(U.box(f'tape_{z}', (bx + 0.08, by - 0.02, 0.035), loc=(0, 0, z), coll=coll, mat=M['tape']))
    for p in parts:
        if p.parent is None:
            p.parent = root
    wings = [wing(root, 1, coll), wing(root, -1, coll)]
    dish(root, coll)
    return root, wings


def track_sun(root, wings, sun, frame=None):
    """Turn both wings about their axis so the cells face the sun, as the real drives do."""
    local = root.matrix_world.to_3x3().inverted() @ Vector(sun)
    a = math.atan2(local.x, local.z)
    for w in wings:
        w.rotation_euler = (0.0, a, 0.0)
        if frame is not None:
            w.keyframe_insert('rotation_euler', frame=frame)
