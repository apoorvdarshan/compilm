# The prologue: in orbit over the burning world. A field of stars, the planet's night side laced with fire,
# and a warship two kilometres long sliding overhead. Its flank opens on the glow of the forge inside.
import math
import random
import bpy
import bmesh
from mathutils import Vector, Matrix
from . import util as U
from .util import octo
from .nodes import new
from .materials import edge_mask, glow_mat, time_value

FPS = 24
DURATION = 14.0
PLANET_C = Vector((0.0, 9000.0, -10500.0))
PLANET_R = 9000.0
SUN_DIR = Vector((0.25, 0.85, 0.30)).normalized()      # towards the sun: ahead, a little up, behind the planet's limb


def ship_y(t):
    return -1782.0 + 110.0 * t


def materials(M):
    # stars and a faint dust of nebula, procedural, in the world
    w = bpy.data.worlds.new('space')
    bpy.context.scene.world = w
    w.use_nodes = True
    nt = w.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new('ShaderNodeOutputWorld')
    tc = nt.nodes.new('ShaderNodeTexCoord')
    vor = nt.nodes.new('ShaderNodeTexVoronoi')
    vor.inputs['Scale'].default_value = 900.0
    nt.links.new(tc.outputs['Generated'], vor.inputs['Vector'])
    star = nt.nodes.new('ShaderNodeMath'); star.operation = 'LESS_THAN'
    nt.links.new(vor.outputs['Distance'], star.inputs[0]); star.inputs[1].default_value = 0.085
    vis = nt.nodes.new('ShaderNodeMath'); vis.operation = 'GREATER_THAN'
    nt.links.new(vor.outputs['Color'], vis.inputs[0]); vis.inputs[1].default_value = 0.93
    bright = nt.nodes.new('ShaderNodeMath'); bright.operation = 'MULTIPLY'
    nt.links.new(star.outputs[0], bright.inputs[0]); nt.links.new(vis.outputs[0], bright.inputs[1])
    neb = nt.nodes.new('ShaderNodeTexNoise')
    neb.inputs['Scale'].default_value = 2.2
    neb.inputs['Detail'].default_value = 8.0
    nt.links.new(tc.outputs['Generated'], neb.inputs['Vector'])
    nramp = nt.nodes.new('ShaderNodeValToRGB')
    nramp.color_ramp.elements[0].position = 0.55
    nramp.color_ramp.elements[0].color = (0, 0, 0, 1)
    nramp.color_ramp.elements[1].position = 0.85
    nramp.color_ramp.elements[1].color = (0.010, 0.0025, 0.004, 1)
    nt.links.new(neb.outputs['Fac'], nramp.inputs[0])
    add = nt.nodes.new('ShaderNodeMix'); add.data_type = 'RGBA'; add.blend_type = 'ADD'
    add.inputs[0].default_value = 1.0
    nt.links.new(nramp.outputs[0], add.inputs[6])
    sc = nt.nodes.new('ShaderNodeMath'); sc.operation = 'MULTIPLY'
    nt.links.new(bright.outputs[0], sc.inputs[0]); sc.inputs[1].default_value = 7.0
    comb = nt.nodes.new('ShaderNodeCombineColor')
    for i in range(3):
        nt.links.new(sc.outputs[0], comb.inputs[i])
    nt.links.new(comb.outputs[0], add.inputs[7])
    bg = nt.nodes.new('ShaderNodeBackground')
    nt.links.new(add.outputs[2], bg.inputs['Color'])
    fade = nt.nodes.new('ShaderNodeValue'); fade.label = 'starfade'
    nt.links.new(fade.outputs[0], bg.inputs['Strength'])
    nt.links.new(bg.outputs[0], out.inputs['Surface'])
    M['_starfade'] = fade

    # the planet: night side scorched dark, veins of fire; the lit crescent rust and ash
    m, g = new('planet')
    co = g.coords('Object')
    vor = g.node('ShaderNodeTexVoronoi', Scale=0.0016, _feature='DISTANCE_TO_EDGE')
    g.link(co, vor.inputs['Vector'])
    vor2 = g.node('ShaderNodeTexVoronoi', Scale=0.006, _feature='DISTANCE_TO_EDGE')
    g.link(co, vor2.inputs['Vector'])
    mask = g.noise(co, scale=0.0004, detail=5, rough=0.6)
    veins = g.math('MAXIMUM', g.math('LESS_THAN', vor.outputs['Distance'], 0.012), g.math('MULTIPLY', g.math('LESS_THAN', vor2.outputs['Distance'], 0.02), 0.6))
    fire = g.math('MULTIPLY', veins, g.math('MULTIPLY', g.math('SUBTRACT', mask.outputs['Fac'], 0.42), 4.0, clamp=True))
    ground = g.mix(mask.outputs['Fac'], (0.025, 0.012, 0.008), (0.09, 0.045, 0.025))
    b = g.bsdf(base=ground, rough=0.95, spec=0.2, emit=(1.0, 0.32, 0.06))
    g.link(g.math('MULTIPLY', fire, 6.0), b.inputs['Emission Strength'])
    g.output(b)
    M['planet'] = m
    # its thin burning atmosphere: an emissive rim, transparent where it faces the camera
    m, g = new('atmo')
    lw = g.node('ShaderNodeLayerWeight', Blend=0.35)
    rim = g.math('POWER', lw.outputs['Facing'], 4.0)
    em = g.node('ShaderNodeEmission', Color=(1.0, 0.30, 0.10))
    g.link(g.math('MULTIPLY', rim, 3.0), em.inputs['Strength'])
    tr = g.node('ShaderNodeBsdfTransparent')
    ad = g.node('ShaderNodeAddShader')
    g.link(em.outputs[0], ad.inputs[0])
    g.link(tr.outputs[0], ad.inputs[1])
    g.output(ad)
    M['atmo'] = m
    # the hull: the armour's gunmetal, in plates, with soft grime
    m, g = new('hull')
    co = g.coords('Object')
    n1 = g.noise(co, scale=0.02, detail=6, rough=0.6)
    vor = g.node('ShaderNodeTexVoronoi', Scale=0.05, _feature='F1')
    g.link(co, vor.inputs['Vector'])
    col = g.mix(n1.outputs['Fac'], (0.025, 0.026, 0.029), (0.075, 0.076, 0.082))
    col = g.mix(g.math('MULTIPLY', vor.outputs['Distance'], 0.6), col, (0.10, 0.10, 0.11))
    edge, bev_n = edge_mask(g, 0.6, 12.0)
    col = g.mix(g.math('MULTIPLY', edge, 0.5), col, (0.22, 0.22, 0.23))
    g.output(g.bsdf(base=col, metal=0.75, rough=g.ramp(n1.outputs['Fac'], [(0.3, (0.3, 0.3, 0.3)), (0.7, (0.55, 0.55, 0.55))]), normal=bev_n))
    M['hull'] = m
    M['window'] = glow_mat('window', (1.0, 0.78, 0.50), 9.0)
    M['engine'] = glow_mat('engine', (0.55, 0.75, 1.0), 40.0, core=(0.95, 0.97, 1.0))
    M['hangar'] = glow_mat('hangar', (1.0, 0.42, 0.10), 22.0, core=(1.0, 0.75, 0.40))
    return M


def build_ship(M, coll):
    """A warship about two kilometres long: a keeled hull, a stepped dorsal spine, buttress fins, five engines,
    thousands of lit windows, and the emblem on its flank. Prow along +y."""
    random.seed(7)
    root = bpy.data.objects.new('ship', None)
    U.link(root, coll)
    hull = U.loft('ship_hull', [(-820, octo(250, 150, 0.3)), (-520, octo(300, 190, 0.28, front=20)), (0, octo(280, 175, 0.3, front=30)),
                                (420, octo(190, 120, 0.3, front=25)), (700, octo(80, 55, 0.3, front=10)), (830, octo(14, 12, 0.3))],
                  coll=coll, mat=M['hull'], axis='Y')
    U.bevel(hull, 3.0, 2)
    hull.parent = root
    keel = U.loft('ship_keel', [(-640, octo(40, 70, 0.3)), (480, octo(20, 30, 0.3))], coll=coll, mat=M['hull'], axis='Y')
    keel.parent = root
    keel.location = (0, 0, -115)
    # dorsal spine: stepped blocks, a tall command tower near the stern
    y = -700.0
    k = 0
    while y < 360:
        L = random.uniform(40, 110)
        h = max(18.0, 140 - (y + 700) * 0.11 + random.uniform(-20, 20))
        w = random.uniform(60, 130) * (1 - (y + 700) / 1400)
        b = U.box(f'ship_spine{k}', (w, L, h), loc=(0, y + L / 2, 80 + h / 2), coll=coll, mat=M['hull'], bevel=1.5)
        b.parent = root
        y += L + random.uniform(4, 20)
        k += 1
    tower = U.loft('ship_tower', [(0, octo(70, 90, 0.3)), (160, octo(55, 70, 0.3)), (230, octo(25, 30, 0.3))], coll=coll, mat=M['hull'])
    tower.parent = root
    tower.location = (0, -560, 90)
    for s in (1, -1):
        for i in range(6):
            fy = -560 + i * 190
            fin = U.loft(f'ship_fin{i}_{s}', [(0, octo(16, 90, 0.3)), (80 - i * 6, octo(8, 40, 0.3))], coll=coll, mat=M['hull'])
            fin.parent = root
            fin.location = (s * 130, fy, -20)
            fin.rotation_euler = (0, s * math.radians(70), 0)
    for i, (ex, ez) in enumerate(((0, 0), (-80, -30), (80, -30), (-80, 40), (80, 40))):
        bell = U.cylinder(f'ship_bell{i}', 34, 60, loc=(ex, -850, ez), rot=(math.pi / 2, 0, 0), coll=coll, mat=M['hull'], verts=32, cap=False)
        bell.parent = root
        core = U.cylinder(f'ship_engine{i}', 30, 2, loc=(ex, -860, ez), rot=(math.pi / 2, 0, 0), coll=coll, mat=M['engine'], verts=32)
        core['glow'] = 1.0
        core.parent = root
        lt = U.point_light(f'ship_enginelight{i}', 8.0e6, (0.55, 0.75, 1.0), (ex, -920, ez), radius=30, coll=coll)
        lt.parent = root
    # greebles: boxes strewn over the hull's sides and top
    me = hull.data
    faces = [p for p in me.polygons if p.area > 50]
    for i in range(700):
        p = random.choice(faces)
        c = p.center + p.normal * 2
        sz = (random.uniform(4, 30), random.uniform(6, 45), random.uniform(2, 14))
        gb = U.box(f'ship_greeble{i}', sz, loc=c, coll=coll, mat=M['hull'])
        gb.rotation_euler = p.normal.to_track_quat('Z', 'Y').to_euler()
        gb.parent = root
    # windows: geometry nodes scatter tiny lit cells over the hull
    ng = bpy.data.node_groups.new('windows', 'GeometryNodeTree')
    ng.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry')
    ng.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    N, L = ng.nodes, ng.links
    gi, go = N.new('NodeGroupInput'), N.new('NodeGroupOutput')
    dist = N.new('GeometryNodeDistributePointsOnFaces')
    dist.inputs['Density'].default_value = 0.0022
    L.new(gi.outputs[0], dist.inputs['Mesh'])
    cube = N.new('GeometryNodeMeshCube')
    cube.inputs['Size'].default_value = (3.2, 3.2, 1.0)
    inst = N.new('GeometryNodeInstanceOnPoints')
    L.new(dist.outputs['Points'], inst.inputs['Points'])
    L.new(cube.outputs[0], inst.inputs['Instance'])
    L.new(dist.outputs['Rotation'], inst.inputs['Rotation'])
    sm = N.new('GeometryNodeSetMaterial')
    sm.inputs['Material'].default_value = M['window']
    L.new(inst.outputs[0], sm.inputs['Geometry'])
    join = N.new('GeometryNodeJoinGeometry')
    L.new(sm.outputs[0], join.inputs[0])
    L.new(gi.outputs[0], join.inputs[0])
    L.new(join.outputs[0], go.inputs[0])
    mod = hull.modifiers.new('windows', 'NODES')
    mod.node_group = ng
    hull["glow"] = 1.0   # the window cells read it (geometry-node instances of the hull)
    # the emblem on the flank, and the hangar mouth glowing with the forge inside
    for s in (1,):
        ring = U.lathe('ship_emblem_ring', [(62, -2), (74, -2), (74, 2), (62, 2), (62, -2)], coll=coll, mat=M['inlay'], segments=96)
        ring.parent = root
        ring.location = (s * 150, 120, 10)
        ring.rotation_euler = (0, s * math.radians(90), 0)
        bar = U.box('ship_emblem_bar', (4, 22, 70), loc=(s * 151, 120, 10), coll=coll, mat=M['inlay'])
        bar.parent = root
    hangar = U.box('ship_hangar', (4, 70, 34), loc=(152, -120, -10), coll=coll, mat=M['hangar'])
    hangar['glow'] = 1.0
    hangar.parent = root
    hl = U.area_light('ship_hangarlight', 70, 4.0e6, (1.0, 0.45, 0.12), (165, -120, -10), (0, math.radians(90), 0), coll, size_y=34)
    hl.parent = root
    return root


def build(M, coll, ship_coll=None):
    materials(M)
    planet = U.sphere('planet', PLANET_R, loc=PLANET_C, coll=coll, mat=M['planet'], segs=128, rings=64)
    atmo = U.sphere('atmo', PLANET_R * 1.012, loc=PLANET_C, coll=coll, mat=M['atmo'], segs=128, rings=64)
    atmo.visible_shadow = False
    sun_d = bpy.data.lights.new('star', 'SUN')
    sun_d.energy = 3.0
    sun_d.color = (1.0, 0.92, 0.82)
    sun_d.angle = math.radians(0.6)
    sun = bpy.data.objects.new('star', sun_d)
    U.link(sun, coll)
    sun.rotation_euler = (-SUN_DIR).to_track_quat('-Z', 'Y').to_euler()
    glow_d = bpy.data.lights.new('planetglow', 'SUN')    # the burning world lights everything from below, orange
    glow_d.energy = 2.2
    glow_d.color = (1.0, 0.38, 0.12)
    glow_d.angle = math.radians(20)
    glow = bpy.data.objects.new('planetglow', glow_d)
    U.link(glow, coll)
    glow.rotation_euler = (0, 0, 0)                      # pointing straight up from below (-Z is its direction; flipped below)
    glow.rotation_euler = Vector((0, 0.3, 1.0)).normalized().to_track_quat('-Z', 'Y').to_euler()
    ship = build_ship(M, ship_coll or coll)
    return ship
