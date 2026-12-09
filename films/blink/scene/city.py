# The city outside: wet street six floors down, buildings with lit windows, lamps, cars, rooftops, sky.
import math
import bpy
from mathutils import Vector
from . import util as U
from .materials import new as new_mat

STREET_Z = -18.0          # six floors below the room
FACADE_Y = 0.64           # exterior face of our building
STREET_Y0, STREET_Y1 = 3.6, 13.6
OPP_Y = 16.0              # front face of the buildings across the street


def plain_materials(M):
    m, g = new_mat('facade_plain')
    n = g.noise(g.coords('Object'), scale=6, detail=6)
    col = g.ramp(n.outputs['Fac'], [(0.3, (0.10, 0.095, 0.09)), (0.7, (0.16, 0.15, 0.14))])
    g.output(g.bsdf(base=col, rough=0.8, normal=g.bump(n.outputs['Fac'], 0.2, 0.004)))
    M['facade_plain'] = m
    m, g = new_mat('apt_glow')
    em = g.node('ShaderNodeEmission')
    g.link(g.attr('tint', 'OBJECT').outputs['Color'], em.inputs['Color'])
    g.link(g.math('MULTIPLY', g.attr('glow').outputs['Fac'], 3.0), em.inputs['Strength'])
    g.output(em)
    M['apt_glow'] = m
    m, g = new_mat('dark_glass')
    g.output(g.bsdf(base=(0.01, 0.012, 0.015), rough=0.03, spec=0.7))
    M['dark_glass'] = m


def build_world(M):
    w = bpy.data.worlds.new('night')
    bpy.context.scene.world = w
    w.use_nodes = True
    nt = w.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new('ShaderNodeOutputWorld')
    bg = nt.nodes.new('ShaderNodeBackground')
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(tc.outputs['Generated'], sep.inputs[0])
    # elevation 0 (horizon) .. 1 (zenith)
    elev = nt.nodes.new('ShaderNodeMath'); elev.operation = 'MULTIPLY_ADD'
    elev.inputs[1].default_value = 2.0; elev.inputs[2].default_value = -1.0
    nt.links.new(sep.outputs[2], elev.inputs[0])
    night = nt.nodes.new('ShaderNodeValToRGB')
    cr = night.color_ramp
    cr.elements[0].position = 0.0; cr.elements[0].color = (0.055, 0.035, 0.030, 1)   # city glow on low clouds
    cr.elements[1].position = 0.5; cr.elements[1].color = (0.004, 0.006, 0.014, 1)
    e = cr.elements.new(0.12); e.color = (0.030, 0.022, 0.028, 1)
    nt.links.new(elev.outputs[0], night.inputs[0])
    dawn = nt.nodes.new('ShaderNodeValToRGB')
    cr = dawn.color_ramp
    cr.elements[0].position = 0.0; cr.elements[0].color = (0.55, 0.22, 0.10, 1)
    cr.elements[1].position = 0.55; cr.elements[1].color = (0.05, 0.09, 0.22, 1)
    e = cr.elements.new(0.10); e.color = (0.45, 0.25, 0.22, 1)
    e = cr.elements.new(0.25); e.color = (0.16, 0.16, 0.30, 1)
    nt.links.new(elev.outputs[0], dawn.inputs[0])
    # clouds
    noise = nt.nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = 3.0
    noise.inputs['Detail'].default_value = 6.0
    nt.links.new(tc.outputs['Generated'], noise.inputs['Vector'])
    mixc = nt.nodes.new('ShaderNodeMix'); mixc.data_type = 'RGBA'; mixc.blend_type = 'MULTIPLY'
    mixc.inputs[0].default_value = 0.6
    mixd = nt.nodes.new('ShaderNodeMix'); mixd.data_type = 'RGBA'
    mixd.name = 'dawn_mix'
    mixd.inputs[0].default_value = 0.0
    nt.links.new(night.outputs[0], mixd.inputs[6])
    nt.links.new(dawn.outputs[0], mixd.inputs[7])
    nt.links.new(mixd.outputs[2], mixc.inputs[6])
    ramp_n = nt.nodes.new('ShaderNodeValToRGB')
    ramp_n.color_ramp.elements[0].position = 0.35; ramp_n.color_ramp.elements[0].color = (0.55, 0.55, 0.55, 1)
    ramp_n.color_ramp.elements[1].position = 0.75; ramp_n.color_ramp.elements[1].color = (1.25, 1.25, 1.25, 1)
    nt.links.new(noise.outputs['Fac'], ramp_n.inputs[0])
    nt.links.new(ramp_n.outputs[0], mixc.inputs[7])
    nt.links.new(mixc.outputs[2], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = 1.0
    bg.name = 'sky_bg'
    nt.links.new(bg.outputs[0], out.inputs['Surface'])
    w.mist_settings.start = 8.0
    w.mist_settings.depth = 140.0
    w.mist_settings.falloff = 'QUADRATIC'
    return w


def building(name, x0, x1, y0, y1, h, coll, M, details=True, seed=0):
    w, d = x1 - x0, y1 - y0
    b = U.box(name, (w, d, h), loc=((x0 + x1) / 2, (y0 + y1) / 2, STREET_Z + h / 2), coll=coll, mat=M['facade'])
    b.data.materials.append(M['roof'])
    # roof faces use the roof material
    for p in b.data.polygons:
        if p.normal.z > 0.5:
            p.material_index = 1
    roof_z = STREET_Z + h
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    for nm, sx, sy, lx, ly in (('n', w + 0.3, 0.3, cx, y1), ('s', w + 0.3, 0.3, cx, y0), ('e', 0.3, d, x1, cy), ('w', 0.3, d, x0, cy)):
        U.box(f'{name}_parapet_{nm}', (sx, sy, 0.9), loc=(lx, ly, roof_z + 0.45), coll=coll, mat=M['facade_plain'])
    items = []
    if details:
        r = U.hash1
        for i in range(int(2 + r(seed * 7) * 4)):
            ax = x0 + 1.5 + r(seed * 31 + i) * (w - 3)
            ay = y0 + 1.5 + r(seed * 53 + i) * (d - 3)
            U.box(f'{name}_ac_{i}', (1.2, 0.9, 0.9), loc=(ax, ay, roof_z + 0.45), coll=coll, mat=M['metal_dark'], bevel=0.03)
            U.cylinder(f'{name}_fan_{i}', 0.32, 0.05, loc=(ax, ay, roof_z + 0.92), coll=coll, mat=M['black_matte'])
        if r(seed * 11) > 0.5:
            tx, ty = x0 + w * 0.3, y0 + d * 0.6
            U.cylinder(f'{name}_tank', 1.4, 2.8, loc=(tx, ty, roof_z + 3.2), coll=coll, mat=M['wood_floor'])
            U.cylinder(f'{name}_tank_roof', 1.5, 0.3, loc=(tx, ty, roof_z + 4.75), coll=coll, mat=M['metal_dark'])
            for lx in (-0.9, 0.9):
                for ly in (-0.9, 0.9):
                    U.box(f'{name}_tleg', (0.12, 0.12, 1.8), loc=(tx + lx, ty + ly, roof_z + 0.9), coll=coll, mat=M['metal_dark'])
    return b, roof_z, items


def build(M, coll):
    plain_materials(M)
    C = {'cars': [], 'buildings': [], 'beacons': [], 'lamps': []}
    build_world(M)

    # ---------------------------------------------------------------- our building's facade (explicit windows)
    fy = FACADE_Y
    # four slabs around the room so the real window stays open
    for nm, x0, x1, z0, z1 in (('below', -20, 20, STREET_Z, 0.0), ('above', -20, 20, 3.0, 14.0),
                               ('left', -20, -3.05, 0.0, 3.0), ('right', 3.05, 20, 0.0, 3.0)):
        U.box('our_facade_' + nm, (x1 - x0, 0.4, z1 - z0), loc=((x0 + x1) / 2, fy - 0.2, (z0 + z1) / 2), coll=coll, mat=M['facade_plain'])
    for floor in range(-6, 4):
        for col in range(-6, 7):
            if floor == 0 and col == 0:
                continue  # that's us
            x = col * 3.2
            z = floor * 3.0 + 1.45
            h = U.hash1(floor * 97 + col * 13 + 5)
            if h > 0.62:
                glow = U.plane(f'apt_{floor}_{col}', 1.06, 1.1, loc=(x, fy + 0.004, z), rot=(math.radians(-90), 0, 0), coll=coll, mat=M['apt_glow'])
                glow['glow'] = 0.25 + 0.75 * U.hash1(floor * 7 + col)
                warm = U.hash1(floor * 3 + col * 5) > 0.3
                glow['tint'] = (1.0, 0.62, 0.32) if warm else (0.6, 0.75, 1.0)
            else:
                U.plane(f'win_{floor}_{col}', 1.1, 1.15, loc=(x, fy + 0.004, z), rot=(math.radians(-90), 0, 0), coll=coll, mat=M['dark_glass'])
            for sx in (-0.6, 0.6):
                U.box('wframe', (0.06, 0.08, 1.25), loc=(x + sx, fy + 0.04, z), coll=coll, mat=M['facade_plain'])
            U.box('wsill', (1.35, 0.14, 0.05), loc=(x, fy + 0.07, z - 0.62), coll=coll, mat=M['facade_plain'])

    # ---------------------------------------------------------------- ground
    U.box('sidewalk_near', (140, STREET_Y0 - fy + 0.2, 0.18), loc=(0, (fy + STREET_Y0) / 2, STREET_Z + 0.09), coll=coll, mat=M['sidewalk'])
    U.box('street', (140, STREET_Y1 - STREET_Y0, 0.1), loc=(0, (STREET_Y0 + STREET_Y1) / 2, STREET_Z), coll=coll, mat=M['asphalt'])
    U.box('sidewalk_far', (140, OPP_Y - STREET_Y1, 0.18), loc=(0, (STREET_Y1 + OPP_Y) / 2, STREET_Z + 0.09), coll=coll, mat=M['sidewalk'])
    U.box('ground_far', (600, 600, 0.1), loc=(0, 300, STREET_Z - 0.06), coll=coll, mat=M['asphalt'])
    # lane markings
    for i in range(-30, 31):
        U.box('lane', (2.2, 0.12, 0.01), loc=(i * 4.5, (STREET_Y0 + STREET_Y1) / 2, STREET_Z + 0.055), coll=coll, mat=M['paint_white'])

    # ---------------------------------------------------------------- buildings across the street (detailed row)
    x = -70.0
    i = 0
    while x < 70:
        w = 10 + U.hash1(i * 17 + 3) * 10
        h = 9 + U.hash1(i * 29 + 1) * 7      # low-rise across the street: we look over their roofs
        if -14 < x + w / 2 < 10:
            h = 13.0  # the one we fly over
        if i % 5 == 3:
            h = 24 + U.hash1(i) * 8
        b, rz, _ = building(f'opp_{i}', x, x + w - 0.4, OPP_Y, OPP_Y + 16, h, coll, M, details=True, seed=i + 1)
        C['buildings'].append(b)
        x += w
        i += 1
    # neon sign on the building across
    sign = U.text('neon', 'OPEN 24H', None, 1.1, loc=(-6.0, OPP_Y - 0.15, STREET_Z + 4.2), rot=(math.radians(90), 0, 0), coll=coll, mat=M['sign_pink'])
    sign.data.align_x = 'CENTER'
    sign['glow'] = 1.0
    sign2 = U.text('neon2', 'ramen', None, 0.9, loc=(14.0, OPP_Y - 0.15, STREET_Z + 3.6), rot=(math.radians(90), 0, 0), coll=coll, mat=M['sign_blue'])
    sign2['glow'] = 1.0
    C['signs'] = [sign, sign2]
    # antenna with a red beacon on the tallest nearby roof
    ant_base = Vector((-4.0, OPP_Y + 11.0, STREET_Z + 13.0))
    U.cylinder('antenna', 0.06, 9.0, loc=ant_base + Vector((0, 0, 4.5)), coll=coll, mat=M['metal_dark'])
    beacon = U.sphere('beacon', 0.18, loc=ant_base + Vector((0, 0, 9.1)), coll=coll, mat=M['red_beacon'])
    beacon['glow'] = 1.0
    C['beacons'].append(beacon)

    # ---------------------------------------------------------------- deeper rows: the skyline
    for row, (y0, hmin, hmax) in enumerate([(42, 14, 30), (70, 25, 60), (105, 30, 90), (150, 40, 120), (210, 40, 140)]):
        x = -160.0
        k = 0
        while x < 160:
            w = 12 + U.hash1(row * 1000 + k * 7) * 18
            h = hmin + U.hash1(row * 777 + k * 13) * (hmax - hmin)
            if U.hash1(row * 31 + k) > 0.12:
                b, _, _ = building(f'sky_{row}_{k}', x, x + w - 2, y0, y0 + 18, h, coll, M, details=row < 2, seed=row * 100 + k)
                C['buildings'].append(b)
                if h > 60 and U.hash1(k * 3 + row) > 0.5:
                    bc = U.sphere(f'beacon_{row}_{k}', 0.6, loc=(x + w / 2, y0 + 9, STREET_Z + h + 2.5), coll=coll, mat=M['red_beacon'])
                    bc['glow'] = 1.0
                    C['beacons'].append(bc)
            x += w
            k += 1
    # buildings on our side of the street, left and right of our building (seen in the flight)
    for side, xs in (('l', range(-80, -20, 14)), ('r', range(22, 80, 14))):
        for k, x0 in enumerate(xs):
            h = 20 + U.hash1(k * 5 + (7 if side == 'l' else 3)) * 20
            b, _, _ = building(f'side_{side}_{k}', x0, x0 + 13, -16, fy, h, coll, M, details=False, seed=50 + k)
            C['buildings'].append(b)

    # ---------------------------------------------------------------- street lamps
    for side_y, facing in ((STREET_Y0 + 0.5, 1), (STREET_Y1 - 0.5, -1)):
        for i in range(-5, 6):
            lx = i * 14.0 + (7.0 if facing < 0 else 0.0)
            pole = U.cylinder('lamp_pole', 0.08, 6.5, loc=(lx, side_y, STREET_Z + 3.25), coll=coll, mat=M['metal_dark'])
            arm = U.box('lamp_arm', (0.08, 1.4, 0.08), loc=(lx, side_y + facing * 0.7, STREET_Z + 6.45), coll=coll, mat=M['metal_dark'])
            head = U.box('lamp_head', (0.35, 0.55, 0.12), loc=(lx, side_y + facing * 1.35, STREET_Z + 6.38), coll=coll, mat=M['lamp_sodium'], bevel=0.02)
            head['glow'] = 1.0
            li = U.spot_light('lamp_light', 900.0, (1.0, 0.62, 0.32), (lx, side_y + facing * 1.35, STREET_Z + 6.25), (0, 0, 0), angle=math.radians(120), blend=0.6, radius=0.25, coll=coll)
            C['lamps'].append((head, li))

    # ---------------------------------------------------------------- cars (animated later)
    for i in range(6):
        lane_y = 6.2 if i % 2 == 0 else 11.0
        car = bpy.data.objects.new(f'car_{i}', None)
        U.link(car, coll)
        body = U.box(f'car_body_{i}', (4.3, 1.8, 0.8), loc=(0, 0, 0.6), coll=coll, mat=M['car_paint'], bevel=0.15, segments=3)
        body.parent = car
        cab = U.box(f'car_cab_{i}', (2.2, 1.6, 0.55), loc=(-0.2, 0, 1.25), coll=coll, mat=M['dark_glass'], bevel=0.12, segments=3)
        cab.parent = car
        for sy in (-0.65, 0.65):
            hl = U.sphere('headlight', 0.11, loc=(2.16, sy, 0.7), coll=coll, mat=M['headlight'], segs=10, rings=6)
            hl.parent = car
            hl['glow'] = 1.0
            tl = U.box('taillight', (0.04, 0.35, 0.12), loc=(-2.16, sy, 0.75), coll=coll, mat=M['taillight'])
            tl.parent = car
            tl['glow'] = 1.0
        beam = U.spot_light(f'car_beam_{i}', 1500.0, (1.0, 0.93, 0.82), (2.3, 0, 0.7), (0, math.radians(-85), 0), angle=math.radians(50), blend=0.4, radius=0.2, coll=coll)
        beam.parent = car
        C['cars'].append(dict(obj=car, lane_y=lane_y, dir=1 if i % 2 == 0 else -1, speed=9 + U.hash1(i * 7) * 6, offset=U.hash1(i * 13) * 140))
    return C
