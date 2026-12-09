# The launch: the warship's belly opens and the drop pods fall out of it towards the burning world, a ripple of
# bays running down two racks under the hull. Each pod's booster lights once it is clear and drives it down; lower
# down the air sets it burning. Built as its own scene (launch.blend) and cut in after the cabin.
import math
import random
import bpy
import bmesh
from mathutils import Vector
from . import util as U
from .nodes import new
from .materials import glow_mat, time_value
from . import pod as PD

FPS = 24
DURATION = 11.0
SHOTS = [('L1_bays', 0.0, 4.0), ('L2_release', 4.0, 7.5), ('L3_rain', 7.5, 11.0)]

RACKS = (56.0, -56.0)       # rack centres in x (starboard, port), under the belly either side of the keel
ROW_DX = 5.0                # each rack holds two rows of bays
ROWS = (RACKS[0] + ROW_DX, RACKS[0] - ROW_DX, RACKS[1] + ROW_DX, RACKS[1] - ROW_DX)
ROW_BASE = (0.90, 1.00, 1.15, 1.25)   # when each row starts letting go (from the stern)
RIPPLE = 0.08               # and how fast the release runs forward along it
BAY = 7.0                   # the square opening
PITCH = 22.0
K = 24                      # bays per row
Y0 = -440.0                 # the sternmost bay
ZB = -118.0                 # the racks' underside: the door plane
DEPTH = 9.5                 # each bay is a lit shaft this deep
TOP = -84.0                 # the racks run up into the hull
POD_Z = 0.3                 # a pod hangs this far above the doors
G = 9.8
V0 = 4.0                    # the rams push a pod out at this speed
BOOST = 42.0                # the booster's push (m/s^2)
BURN = 5.0                  # seconds of burn
AIR = 300.0                 # below this depth the air sets a pod burning
PLANET_R = 60000.0
ALT = 3200.0                # from the ship down to the ground
HERO = (2, 1)               # (row, bay): the hero's pod, the last to let go
NOZZLE_TOP = 4.42           # the booster's bell on the pod's nose
DOOR_LEAD = 0.55            # the doors open this long before the pod lets go
HERO_DOORS = 4.15
HERO_RELEASE = 4.8
CAM_BAY = (0, 1)            # the bay the launch opens on
LIT = [(0, k) for k in range(5)] + [(1, k) for k in range(5)] + [HERO]   # pods whose boosters light the set


def F(t):
    return int(round(t * FPS)) + 1


def bay_xy(row, k):
    return ROWS[row], Y0 + k * PITCH


def release_time(row, k):
    if (row, k) == HERO:
        return HERO_RELEASE
    return ROW_BASE[row] + k * RIPPLE


class Fall:
    """One pod's fall, as a function of time: pushed out, falling, the booster, then the air."""

    def __init__(self, row, k, rnd):
        self.row, self.k = row, k
        self.t0 = release_time(row, k)
        self.ign = rnd.uniform(1.15, 1.5) if (row, k) not in (HERO, CAM_BAY) else 1.15 if (row, k) == HERO else 1.2
        self.drift = Vector((rnd.uniform(-0.6, 0.6), rnd.uniform(-0.6, 0.6), 0.0))
        self.spin = (math.radians(rnd.uniform(-6, 6)), math.radians(rnd.uniform(-6, 6)), math.radians(rnd.uniform(-4, 4)))
        self.seed = rnd.randint(0, 9999)
        x, y = bay_xy(row, k)
        self.rest = Vector((x, y, ZB + POD_Z))

    def depth(self, tau):
        if tau <= 0:
            return 0.0
        d = V0 * tau + 0.5 * G * tau * tau
        b = max(0.0, tau - self.ign)
        bb = min(b, BURN)
        return d + 0.5 * BOOST * bb * bb + BOOST * BURN * max(0.0, b - BURN)

    def at(self, t):
        """(location, rotation) at time t."""
        tau = t - self.t0
        if tau <= 0:
            return self.rest.copy(), (0.0, 0.0, 0.0)
        pos = self.rest + self.drift * tau - Vector((0, 0, self.depth(tau)))
        free = min(tau, self.ign)                                       # it tumbles until the booster steadies it
        settle = 1.0 - 0.7 * U.smooth(U.inv(self.ign, self.ign + 1.0, tau))
        rot = tuple(w * free * settle for w in self.spin)
        return pos, rot

    def burn(self, t):
        """The booster's brightness: a flash at ignition, a flickering burn, out at the end."""
        b = t - self.t0 - self.ign
        if b <= 0:
            return 0.0
        g = 1.4 * math.exp(-b * 8.0) + U.smooth(U.inv(0.0, 0.12, b))
        g *= 1.0 + 0.25 * U.fbm(t * 9.0, self.seed)
        return g * (1.0 - U.smooth(U.inv(BURN - 0.3, BURN, b)))

    def heat(self, t):
        return U.smooth(U.inv(AIR, AIR + 450.0, self.depth(t - self.t0)))


def materials(M):
    M['baylight'] = glow_mat('baylight', (1.0, 0.55, 0.22), 7.0, core=(1.0, 0.80, 0.55))
    M['bay_lamp'] = glow_mat('bay_lamp', (1.0, 0.05, 0.02), 40.0)
    # the booster's plume: white-hot at the nozzle, blue down its length, flickering (object z runs 0..1 along it)
    m, g = new('booster')
    co = g.coords('Object')
    sep = g.node('ShaderNodeSeparateXYZ')
    g.link(co, sep.inputs[0])
    along = sep.outputs[2]
    t = time_value(g, 'flow')
    nz = g.n.new('ShaderNodeTexNoise')
    nz.noise_dimensions = '4D'
    nz.inputs['Scale'].default_value = 5.0
    nz.inputs['Detail'].default_value = 4.0
    g.link(co, nz.inputs['Vector'])
    g.link(g.math('MULTIPLY', t, 60.0), nz.inputs['W'])
    col = g.ramp(along, [(0.0, (0.85, 0.92, 1.0)), (0.15, (0.42, 0.62, 1.0)), (1.0, (0.12, 0.26, 1.0))])
    em = g.node('ShaderNodeEmission')
    g.link(col.outputs[0], em.inputs['Color'])
    fall = g.math('POWER', g.math('SUBTRACT', 1.0, along, clamp=True), 2.4)
    k = g.math('MULTIPLY', fall, g.math('ADD', 0.35, nz.outputs['Fac']))
    g.link(g.math('MULTIPLY', g.math('MULTIPLY', k, 9.0), g.attr('glow').outputs['Fac']), em.inputs['Strength'])
    tr = g.node('ShaderNodeBsdfTransparent')
    add = g.node('ShaderNodeAddShader')
    g.link(em.outputs[0], add.inputs[0])
    g.link(tr.outputs[0], add.inputs[1])
    g.output(add)
    m.surface_render_method = 'BLENDED'
    M['booster'] = m


def ground_material(M):
    """The burning world from a few kilometres up: dark ash, fire veins only across some regions, broken up."""
    m, g = new('ground_far')
    co = g.coords('Object')
    warp = g.node('ShaderNodeTexNoise', Scale=0.0005, Detail=3.0)              # bend the cells so the veins wander
    g.link(co, warp.inputs['Vector'])
    off = g.vmath('SCALE', g.vmath('SUBTRACT', warp.outputs['Color'], (0.5, 0.5, 0.5)).outputs[0])
    off.inputs['Scale'].default_value = 900.0
    co = g.vmath('ADD', co, off.outputs[0]).outputs[0]
    vor = g.node('ShaderNodeTexVoronoi', Scale=0.0009, _feature='DISTANCE_TO_EDGE')
    g.link(co, vor.inputs['Vector'])
    vor2 = g.node('ShaderNodeTexVoronoi', Scale=0.0034, _feature='DISTANCE_TO_EDGE')
    g.link(co, vor2.inputs['Vector'])
    vor3 = g.node('ShaderNodeTexVoronoi', Scale=0.013, _feature='DISTANCE_TO_EDGE')
    g.link(co, vor3.inputs['Vector'])
    region = g.noise(co, scale=0.00016, detail=5, rough=0.6)
    brk = g.noise(co, scale=0.0011, detail=3, rough=0.5)
    veins = g.math('MAXIMUM', g.math('LESS_THAN', vor.outputs['Distance'], 0.005),
                   g.math('MULTIPLY', g.math('LESS_THAN', vor2.outputs['Distance'], 0.011), 0.45))
    veins = g.math('MAXIMUM', veins, g.math('MULTIPLY', g.math('LESS_THAN', vor3.outputs['Distance'], 0.03), 0.22))
    active = g.math('MULTIPLY', g.math('SUBTRACT', region.outputs['Fac'], 0.47), 5.0, clamp=True)
    broken = g.math('MULTIPLY', g.math('SUBTRACT', brk.outputs['Fac'], 0.38), 3.0, clamp=True)
    fire = g.math('MULTIPLY', g.math('MULTIPLY', veins, active), broken)
    ground = g.mix(brk.outputs['Fac'], (0.018, 0.010, 0.007), (0.06, 0.035, 0.022))
    b = g.bsdf(base=ground, rough=0.95, spec=0.2, emit=(1.0, 0.30, 0.05))
    g.link(g.math('MULTIPLY', fire, 5.0), b.inputs['Emission Strength'])
    g.output(b)
    M['ground_far'] = m
    # its atmosphere: a thin burning rim on the horizon
    m, g = new('atmo_far')
    lw = g.node('ShaderNodeLayerWeight', Blend=0.35)
    rim = g.math('POWER', lw.outputs['Facing'], 7.0)
    em = g.node('ShaderNodeEmission', Color=(1.0, 0.26, 0.07))
    g.link(g.math('MULTIPLY', rim, 2.2), em.inputs['Strength'])
    tr = g.node('ShaderNodeBsdfTransparent')
    ad = g.node('ShaderNodeAddShader')
    g.link(em.outputs[0], ad.inputs[0])
    g.link(tr.outputs[0], ad.inputs[1])
    g.output(ad)
    M['atmo_far'] = m
    return M['ground_far']


def _box(bm, c, s, mi=0):
    x, y, z = c
    a, b, h = s[0] / 2, s[1] / 2, s[2] / 2
    vs = [bm.verts.new((x + sx * a, y + sy * b, z + sz * h)) for sz in (-1, 1) for sy in (-1, 1) for sx in (-1, 1)]
    for f in ((0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)):
        bm.faces.new([vs[i] for i in f]).material_index = mi


def _obj(name, bm, coll, mats):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = U.mesh_obj(name, bm, coll)
    for m in mats:
        ob.data.materials.append(m)
    return ob


def build_rack(M, coll, rx, tag):
    """A long rack under the belly: plated sides, an underside with two rows of square openings, a lit shaft
    above each one."""
    bm = bmesh.new()
    y_a, y_b = Y0 - 16.0, Y0 + (K - 1) * PITCH + 16.0
    L, yc = y_b - y_a, (y_a + y_b) / 2
    zc, H = (ZB + TOP) / 2, TOP - ZB
    for s in (-1, 1):
        _box(bm, (rx + s * 12.75, yc, zc), (0.5, L, H))
        for i in range(int(L // 11)):                         # ribs down the outside
            _box(bm, (rx + s * 13.2, y_a + 6 + i * 11, zc - 2), (0.6, 1.2, H - 6))
        _box(bm, (rx + s * 10.75, yc, ZB + 0.5), (4.5, L, 1.0))
    for y in (y_a + 0.25, y_b - 0.25):
        _box(bm, (rx, y, zc), (26.0, 0.5, H))
    _box(bm, (rx, yc, ZB + 0.5), (3.0, L, 1.0))
    edges = [y_a] + [Y0 + k * PITCH + sg * BAY / 2 for k in range(K) for sg in (-1, 1)] + [y_b]
    for i in range(0, len(edges), 2):
        a, b = edges[i], edges[i + 1]
        _box(bm, (rx, (a + b) / 2, ZB + 0.5), (17.0, b - a, 1.0))
        _box(bm, (rx, (a + b) / 2, ZB - 0.25), (16.0, 0.8, 0.5))          # a raised seam across the underside
    for dx in (-ROW_DX, ROW_DX):
        for k in range(K):
            cx, cy = rx + dx, Y0 + k * PITCH
            for s in (-1, 1):
                _box(bm, (cx + s * (BAY / 2 + 0.15), cy, ZB + DEPTH / 2), (0.3, BAY + 0.6, DEPTH), 1)
                _box(bm, (cx, cy + s * (BAY / 2 + 0.15), ZB + DEPTH / 2), (BAY + 0.6, 0.3, DEPTH), 1)
                for z in (ZB + 2.0, ZB + 4.4):                               # ribs round the inside of the shaft
                    _box(bm, (cx + s * (BAY / 2 - 0.1), cy, z), (0.2, BAY, 0.22), 1)
                    _box(bm, (cx, cy + s * (BAY / 2 - 0.1), z), (BAY, 0.2, 0.22), 1)
                for j in (-1, 1):                                             # rails in the corners
                    _box(bm, (cx + s * (BAY / 2 - 0.25), cy + j * (BAY / 2 - 0.25), ZB + DEPTH / 2), (0.3, 0.3, DEPTH), 1)
    rack = _obj(f'rack_{tag}', bm, coll, [M['hull'], M['steel_dark']])
    bm = bmesh.new()
    for dx in (-ROW_DX, ROW_DX):
        for k in range(K):
            cx, cy = rx + dx, Y0 + k * PITCH
            for i in (-1, 0, 1):                                              # three light bars in each ceiling
                _box(bm, (cx + i * 2.2, cy, ZB + DEPTH - 0.15), (1.1, BAY - 0.6, 0.2))
    ceil = _obj(f'rack_{tag}_lights', bm, coll, [M['baylight']])
    ceil['glow'] = 1.0
    bm = bmesh.new()                                                          # a lit rim round every opening
    for dx in (-ROW_DX, ROW_DX):
        for k in range(K):
            cx, cy = rx + dx, Y0 + k * PITCH
            for s in (-1, 1):
                _box(bm, (cx + s * (BAY / 2 + 0.2), cy, ZB - 0.03), (0.22, BAY + 0.6, 0.06))
                _box(bm, (cx, cy + s * (BAY / 2 + 0.2), ZB - 0.03), (BAY + 0.6, 0.22, 0.06))
    rim = _obj(f'rack_{tag}_rims', bm, coll, [M['baylight']])
    rim['glow'] = 0.35
    bm = bmesh.new()
    for dx in (-ROW_DX, ROW_DX):
        for k in range(K):
            cx, cy = rx + dx, Y0 + k * PITCH
            _box(bm, (cx, cy, ZB + DEPTH + 0.05), (BAY, BAY, 0.1))
    _obj(f'rack_{tag}_ceiling', bm, coll, [M['steel_dark']])
    return rack


def add_nozzle(me, M):
    """The booster on the pod's nose: a collar, a flared bell, four thrust vents round it."""
    bm = bmesh.new()
    bm.from_mesh(me)
    names = [m.name if m else '' for m in me.materials]
    if M['steel_dark'].name not in names:
        me.materials.append(M['steel_dark'])
        names.append(M['steel_dark'].name)
    mi = names.index(M['steel_dark'].name)
    new_faces = []

    def ring_loft(profile, seg=24):
        rings = [[bm.verts.new((r * math.cos(2 * math.pi * i / seg), r * math.sin(2 * math.pi * i / seg), z)) for i in range(seg)] for r, z in profile]
        for a, b in zip(rings, rings[1:]):
            for i in range(seg):
                j = (i + 1) % seg
                new_faces.append(bm.faces.new((a[i], a[j], b[j], b[i])))
        return rings

    n0 = len(new_faces)
    rings = ring_loft([(0.34, 3.80), (0.36, 3.98), (0.26, 4.02), (0.22, 4.10), (0.30, 4.25), (0.40, NOZZLE_TOP), (0.36, NOZZLE_TOP),
                       (0.27, 4.26), (0.18, 4.14)])
    inner = new_faces[n0 + 24 * 6:]                       # the inside of the bell, sooted black
    inner.append(bm.faces.new(list(reversed(rings[-1]))))
    new_faces.append(inner[-1])
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        c = Vector((math.cos(a) * 0.48, math.sin(a) * 0.48, 3.84))
        vs = [bm.verts.new(c + Vector((sx * 0.09, sy * 0.09, sz * 0.07))) for sz in (-1, 1) for sy in (-1, 1) for sx in (-1, 1)]
        for f in ((0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)):
            new_faces.append(bm.faces.new([vs[i] for i in f]))
    names2 = [m.name if m else '' for m in me.materials]
    if 'soot' not in bpy.data.materials:
        soot = bpy.data.materials.new('soot')
        soot.use_nodes = True
        bsdf = soot.node_tree.nodes['Principled BSDF']
        bsdf.inputs['Base Color'].default_value = (0.012, 0.011, 0.010, 1)
        bsdf.inputs['Roughness'].default_value = 0.9
    if 'soot' not in names2:
        me.materials.append(bpy.data.materials['soot'])
        names2.append('soot')
    si = names2.index('soot')
    for f in new_faces:
        f.material_index = si if f in inner else mi
        f.smooth = True
    bmesh.ops.recalc_face_normals(bm, faces=new_faces)
    bm.to_mesh(me)
    bm.free()


def door_mesh(M):
    bm = bmesh.new()
    _box(bm, (BAY / 4, 0, -0.175), (BAY / 2, BAY + 0.2, 0.35))
    for j in (-2.4, 0.0, 2.4):
        _box(bm, (BAY / 4, j, -0.42), (BAY / 2 - 0.4, 0.35, 0.16))
    _box(bm, (0.15, 0, -0.30), (0.3, BAY, 0.25))                              # the hinge
    me = bpy.data.meshes.new('bay_door')
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(M['hull'])
    return me


def bake_pod_mesh(P, name):
    """Every visible part of a built pod, modifiers applied, as one mesh in the pod's own frame (so many pods can share it)."""
    dg = bpy.context.evaluated_depsgraph_get()
    root = P['root']
    inv = root.matrix_world.inverted()
    skip = {P['trail'].name, P['sheath'].name}
    parts = [ob for ob in bpy.data.objects if ob.type == 'MESH' and ob.name.startswith('pod_') and ob.name not in skip and not ob.hide_render]
    bm = bmesh.new()
    mats = []
    for ob in parts:
        me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
        me.transform(inv @ ob.matrix_world)
        remap = []
        for m in me.materials:
            if m not in mats:
                mats.append(m)
            remap.append(mats.index(m))
        for p in me.polygons:
            p.material_index = remap[p.material_index] if remap else 0
        bm.from_mesh(me)
        bpy.data.meshes.remove(me)
    out = bpy.data.meshes.new(name)
    bm.to_mesh(out)
    bm.free()
    for m in mats:
        out.materials.append(m)
    for ob in list(bpy.data.objects):
        if ob.name.startswith('pod_'):
            bpy.data.objects.remove(ob)
    return out


def build(M, coll):
    """The racks, every bay's doors and red lamps, the hero bay's clamps, and the pods with their boosters and trails."""
    materials(M)
    rnd = random.Random(11)
    S = {'racks': [build_rack(M, coll, RACKS[0], 'stbd'), build_rack(M, coll, RACKS[1], 'port')]}
    P = PD.build_pod(M, coll, emblem=True)
    bpy.context.view_layer.update()
    pod_me = bake_pod_mesh(P, 'pod_shared')
    add_nozzle(pod_me, M)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=False, segments=24, radius1=3.2, radius2=0.8, depth=70.0)
    bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, -35.0))
    trail_me = bpy.data.meshes.new('launch_trail')
    bm.to_mesh(trail_me)
    bm.free()
    for p in trail_me.polygons:
        p.use_smooth = True
    trail_me.materials.append(M['trail'])
    plume = U.lathe('booster_src', [(0.02, 0.0), (0.32, 0.0), (0.55, 0.08), (0.5, 0.35), (0.28, 0.7), (0.02, 1.0)], coll=coll, mat=M['booster'], segments=24)
    plume_me = plume.data
    bpy.data.objects.remove(plume)
    door_me = door_mesh(M)
    S['falls'], S['pods'], S['plumes'], S['trails'], S['lights'], S['doors'], S['lamps'] = [], [], [], [], [], [], []
    for row in range(4):
        for k in range(K):
            fl = Fall(row, k, rnd)
            S['falls'].append(fl)
            cx, cy = bay_xy(row, k)
            pod = bpy.data.objects.new(f'lpod_{row}_{k}', pod_me)
            U.link(pod, coll)
            pod.location = fl.rest
            pod.rotation_mode = 'XYZ'
            pod['heat'] = 0.0
            S['pods'].append(pod)
            pl = bpy.data.objects.new(f'lplume_{row}_{k}', plume_me)
            U.link(pl, coll)
            pl.parent = pod
            pl.location = (0, 0, NOZZLE_TOP)
            pl['glow'] = 0.0
            pl.visible_shadow = False
            S['plumes'].append(pl)
            tr = bpy.data.objects.new(f'ltrail_{row}_{k}', trail_me)
            U.link(tr, coll)
            tr.parent = pod
            tr.rotation_euler = (math.pi, 0, 0)
            tr.location = (0, 0, 3.6)
            tr['glow'] = 0.0
            tr.visible_shadow = False
            S['trails'].append(tr)
            if (row, k) in LIT:
                lt = U.point_light(f'lboost_{row}_{k}', 0.0, (0.42, 0.62, 1.0), (0, 0, 7.0), radius=1.5, coll=coll)
                lt.parent = pod
                S['lights'].append((fl, lt))
            for s in (-1, 1):                                       # two doors, hinged on the opening's long edges
                d = bpy.data.objects.new(f'ldoor_{row}_{k}_{s}', door_me)
                U.link(d, coll)
                d.location = (cx + s * BAY / 2, cy, ZB)
                d.rotation_mode = 'XYZ'
                d.rotation_euler = (0, 0, 0 if s < 0 else math.pi)
                S['doors'].append((fl, d))
            side = 1 if cx > (RACKS[0] if cx > 0 else RACKS[1]) else -1      # the lamp sits on the opening's outer edge
            bm = bmesh.new()
            _box(bm, (cx + side * (BAY / 2 + 0.7), cy - 2.4, ZB - 0.08), (0.5, 1.4, 0.16))
            _box(bm, (cx + side * (BAY / 2 - 0.08), cy + 2.4, ZB + 7.0), (0.12, 0.9, 0.35))
            lamp = _obj(f'llamp_{row}_{k}', bm, coll, [M['bay_lamp']])
            lamp['glow'] = 0.0
            S['lamps'].append((fl, lamp))
    for row in range(4):
        for k in range(K):
            if row in (0, 1) or (row, k) == HERO:
                cx, cy = bay_xy(row, k)
                U.spot_light(f'lbay_{row}_{k}', 2500.0 if (row, k) != HERO else 700.0, (1.0, 0.62, 0.32), (cx, cy, ZB + DEPTH - 0.6), (0, 0, 0), angle=math.radians(75),
                             blend=0.8, radius=0.8, coll=coll)
    # the hero's bay: two clamp arms that let go
    hx, hy = bay_xy(*HERO)
    S['clamps'] = []
    for s in (-1, 1):
        bm = bmesh.new()
        _box(bm, (1.2, 0, 0), (2.4, 0.7, 0.45))
        _box(bm, (2.35, 0, 0), (0.25, 1.3, 0.7))
        _box(bm, (0.3, 0, 0.35), (0.6, 0.9, 0.5))
        arm = _obj(f'lclamp_{s}', bm, coll, [M['steel_dark']])
        arm.location = (hx + s * BAY / 2, hy, ZB + POD_Z + 2.3)
        arm.rotation_mode = 'XYZ'
        arm.rotation_euler = (0, 0, 0 if s < 0 else math.pi)
        S['clamps'].append(arm)
    return S


def build_rain(M, coll, S, n=240, seed=5):
    rnd = random.Random(seed)
    trail_me = bpy.data.meshes['launch_trail']
    plume_me = S['plumes'][0].data
    S['rain'] = []
    for i in range(n):
        fl = Fall(0, 0, rnd)
        fl.t0 = rnd.uniform(-1.5, 9.0)
        fl.rest = Vector((rnd.choice((-1, 1)) * rnd.uniform(25.0, 95.0), rnd.uniform(-780.0, 640.0), ZB + POD_Z))
        tr = bpy.data.objects.new(f'lrain_{i}', trail_me)
        U.link(tr, coll)
        tr.rotation_euler = (math.pi, 0, 0)
        tr['glow'] = 0.0
        tr.visible_shadow = False
        pl = bpy.data.objects.new(f'lrainplume_{i}', plume_me)
        U.link(pl, coll)
        pl['glow'] = 0.0
        pl.visible_shadow = False
        S['rain'].append((fl, tr, pl))


def bake_rain(S, t_a, t_b):
    for fl, tr, pl in S['rain']:
        for ob in (tr, pl):
            ob.hide_render = True
            ob.keyframe_insert('hide_render', frame=1)
            ob.hide_render = False
            ob.keyframe_insert('hide_render', frame=F(t_a) - 1)
        for f in range(F(t_a) - 1, F(t_b) + 2):
            t = (f - 1) / FPS
            pos, _ = fl.at(t)
            h = fl.heat(t)
            tr.location = pos + Vector((0, 0, 3.6))
            tr['glow'] = 1.6 * h
            tr.scale = (1.2, 1.2, 0.4 + 2.0 * h)
            g = fl.burn(t)
            pl.location = pos + Vector((0, 0, NOZZLE_TOP))
            pl['glow'] = 1.6 * g
            b = t - fl.t0 - fl.ign
            ln = 13.0 * U.smooth(U.inv(0.0, 0.25, b)) if b > 0 else 0.0
            pl.scale = (2.0, 2.0, max(0.01, ln))
            for ob, props in ((tr, ('location', '["glow"]', 'scale')), (pl, ('location', '["glow"]', 'scale'))):
                for pr in props:
                    ob.keyframe_insert(pr, frame=f)


def bake(S):
    n = F(DURATION) - 1
    sc = bpy.context.scene
    for fl, pod, pl, tr in zip(S['falls'], S['pods'], S['plumes'], S['trails']):
        f0 = F(fl.t0)
        for f in [1, f0] + list(range(f0 + 1, n + 2)):
            t = (f - 1) / FPS
            pos, rot = fl.at(t)
            pod.location = pos
            pod.rotation_euler = rot
            pod.keyframe_insert('location', frame=f)
            pod.keyframe_insert('rotation_euler', frame=f)
        fi = F(fl.t0 + fl.ign) - 1
        for f in [1, fi] + list(range(fi + 1, n + 2)):
            t = (f - 1) / FPS
            g = fl.burn(t)
            pl['glow'] = g
            pl.keyframe_insert('["glow"]', frame=f)
            b = t - fl.t0 - fl.ign
            ln = 6.5 * U.smooth(U.inv(0.0, 0.25, b)) * (1.0 + 0.12 * U.fbm(t * 11.0, fl.seed + 3)) if b > 0 else 0.0
            w = 1.0 + ln / 30.0
            pl.scale = (w, w, max(0.01, ln))
            pl.keyframe_insert('scale', frame=f)
            h = fl.heat(t)
            tr['glow'] = 1.6 * h
            tr.scale = (1.0, 1.0, 0.4 + 1.8 * h)
            tr.keyframe_insert('["glow"]', frame=f)
            tr.keyframe_insert('scale', frame=f)
            pod['heat'] = 0.6 * h
            pod.keyframe_insert('["heat"]', frame=f)
    for fl, lt in S['lights']:
        fi = F(fl.t0 + fl.ign) - 1
        for f in [1, fi] + list(range(fi + 1, n + 2)):
            lt.data.energy = 1.4e4 * fl.burn((f - 1) / FPS)
            lt.data.keyframe_insert('energy', frame=f)
    for fl, d in S['doors']:
        t_open = HERO_DOORS if (fl.row, fl.k) == HERO else fl.t0 - DOOR_LEAD
        base = d.rotation_euler[2]
        for f in range(max(1, F(t_open) - 1), F(t_open + 0.6) + 2):
            t = (f - 1) / FPS
            a = U.ease_out_back(U.clamp(U.inv(t_open, t_open + 0.55, t)), 1.2) * math.radians(100)
            d.rotation_euler = (0, a, base)
            d.keyframe_insert('rotation_euler', frame=f)
        if F(t_open) - 1 > 1:
            d.rotation_euler = (0, 0, base)
            d.keyframe_insert('rotation_euler', frame=1)
    for fl, lamp in S['lamps']:
        t_open = HERO_DOORS if (fl.row, fl.k) == HERO else fl.t0 - DOOR_LEAD
        keys = [(0.0, 0.0)]
        for i in range(4):                                     # three quick blinks before the doors, then steady until it goes
            a = t_open - 1.0 + i * 0.32
            keys += [(a - 0.01, 0.0), (a, 1.0), (a + 0.16, 1.0), (a + 0.17, 0.0)]
        keys += [(t_open, 1.0), (fl.t0 + 0.4, 1.0), (fl.t0 + 0.45, 0.0)]
        for (tt, v) in sorted(k for k in keys if k[0] >= 0):
            lamp['glow'] = v
            lamp.keyframe_insert('["glow"]', frame=max(1, F(tt)))
    for arm in S['clamps']:
        base = arm.rotation_euler[2]
        for (tt, a) in ((0.0, 0.0), (HERO_RELEASE - 0.04, 0.0), (HERO_RELEASE + 0.14, math.radians(84)), (HERO_RELEASE + 0.22, math.radians(78))):
            arm.rotation_euler = (0, a, base)
            arm.keyframe_insert('rotation_euler', frame=F(tt))
    sc.frame_set(1)


def cues():
    """Sound events (seconds from the cut into the launch)."""
    t_cam = release_time(*CAM_BAY)
    c = [dict(t=0.0, name='space_drone', dur=DURATION), dict(t=0.0, name='ship_engines', dur=SHOTS[1][2]),
         dict(t=t_cam - DOOR_LEAD, name='bay_door_open'), dict(t=t_cam - DOOR_LEAD + 0.3, name='bay_doors', dur=3.2),
         dict(t=t_cam, name='clamp_release'), dict(t=t_cam + 0.05, name='pod_drop'), dict(t=t_cam + 1.2, name='booster_ignite')]
    for t in (t_cam + 0.25, t_cam + 0.55, t_cam + 0.9, t_cam + 1.3):
        c.append(dict(t=t, name='clamp_far'))
    for t in (t_cam + 1.6, t_cam + 2.0, t_cam + 2.45):
        c.append(dict(t=t, name='booster_far'))
    c += [dict(t=HERO_DOORS, name='bay_door_open'), dict(t=HERO_RELEASE, name='clamp_release'), dict(t=HERO_RELEASE + 0.05, name='pod_drop'),
          dict(t=HERO_RELEASE + 1.15, name='booster_ignite')]
    c += [dict(t=SHOTS[2][1], name='pods_rain', dur=SHOTS[2][2] - SHOTS[2][1]), dict(t=DURATION - 1.4, name='reentry_roar', dur=1.4)]
    return c
