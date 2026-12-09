# The forge: a vast dark hall. A channel of molten metal runs along the floor from the furnace at the back,
# a crucible pours into it, moonlight falls through roof slits into the haze, and in the middle stands the
# dais where the armour is assembled, under a gantry that lowers the plates on cables.
import math
import bpy
from mathutils import Vector
from . import util as U
from .util import octo

DAIS_TOP = 0.36
CHANNEL_X = -4.6
CRUCIBLE = Vector((-4.6, 5.2, 3.6))   # pivot of the pouring crucible
GANTRY_Z = 7.2
POUR_TILT = math.radians(52)
FURNACE_Y = 19.0


def column(name, x, y, h, coll, M):
    """An H-section iron column with a base plate."""
    U.box(f'{name}_web', (0.06, 0.42, h), loc=(x, y, h / 2), coll=coll, mat=M['iron'], bevel=0.01)
    for d in (-0.2, 0.2):
        U.box(f'{name}_fl{d}', (0.44, 0.05, h), loc=(x, y + d, h / 2), coll=coll, mat=M['iron'], bevel=0.01)
    U.box(f'{name}_base', (0.7, 0.7, 0.08), loc=(x, y, 0.04), coll=coll, mat=M['iron'], bevel=0.01)


def build(M, coll):
    F = {}
    # ---------------------------------------------------------------- floor, walls, roof
    U.plane('floor', 70, 70, coll=coll, mat=M['floor'])
    for x in (-15.0, 15.0):
        U.box(f'wall_{x:+.0f}', (0.6, 60, 20), loc=(x, 0, 10), coll=coll, mat=M['iron'])
    U.box('wall_back', (32, 0.6, 20), loc=(0, 26, 10), coll=coll, mat=M['iron'])
    U.box('wall_front', (32, 0.6, 20), loc=(0, -30, 10), coll=coll, mat=M['iron'])
    U.box('roof', (32, 60, 0.4), loc=(0, 0, 18.2), coll=coll, mat=M['iron'])
    for i, y in enumerate(range(-26, 26, 6)):
        for x in (-13.4, 13.4):
            column(f'col_{i}_{x:+.0f}', x, y, 17.8, coll, M)
        U.box(f'truss_{i}', (27, 0.35, 0.9), loc=(0, y, 16.8), coll=coll, mat=M['iron'], bevel=0.02)
        U.box(f'trussb_{i}', (27, 0.15, 0.15), loc=(0, y, 15.9), coll=coll, mat=M['iron'])
    # roof slits: cold light comes through; the spot lights below make the shafts in the haze
    for k, (x, y) in enumerate(((3.5, -6.0), (-2.0, 2.0), (6.0, 10.0))):
        U.plane(f'slit_{k}', 0.6, 5.0, loc=(x, y, 17.95), rot=(math.pi, 0, 0), coll=coll, mat=M['title_white'])['glow'] = 0.8
        U.spot_light(f'moon_{k}', 40000, (0.55, 0.68, 1.0), (x, y, 17.6), (math.radians(14), math.radians(-6), 0),
                     angle=math.radians(11), blend=0.6, radius=0.4, coll=coll)

    # ---------------------------------------------------------------- the dais and the gantry
    dais = U.loft('dais', [(0.0, octo(3.4, 3.4, 0.3)), (0.28, octo(3.4, 3.4, 0.3)), (DAIS_TOP, octo(3.1, 3.1, 0.3))], coll=coll, mat=M['iron'])
    U.bevel(dais, 0.02, 2)
    grate = U.loft('dais_ring', [(DAIS_TOP, octo(1.6, 1.6, 0.3)), (DAIS_TOP + 0.02, octo(1.6, 1.6, 0.3))], coll=coll, mat=M['steel_dark'])
    for k in range(8):  # amber floor lights set into the dais edge
        a = 2 * math.pi * k / 8 + math.pi / 8
        lamp = U.box(f'daislamp_{k}', (0.18, 0.04, 0.03), loc=(1.62 * math.cos(a), 1.62 * math.sin(a), DAIS_TOP - 0.03), rot=(0, 0, a + math.pi / 2),
                     coll=coll, mat=M['vent'])
        lamp['glow'] = 0.6
    for s in (1, -1):
        p = U.box(f'gantry_leg_{s}', (0.5, 0.5, GANTRY_Z), loc=(s * 2.6, 0.4, GANTRY_Z / 2), coll=coll, mat=M['iron'], bevel=0.02)
        U.box(f'gantry_foot_{s}', (1.0, 1.0, 0.2), loc=(s * 2.6, 0.4, 0.1), coll=coll, mat=M['iron'], bevel=0.02)
        for z in (1.4, 2.9, 4.4):
            U.box(f'gantry_clamp_{s}_{z}', (0.9, 0.18, 0.18), loc=(s * 2.1, 0.4, z), coll=coll, mat=M['steel_dark'], bevel=0.01)
        lamp = U.box(f'gantry_red_{s}', (0.10, 0.10, 0.16), loc=(s * 2.6, -0.17, 6.6), coll=coll, mat=M['lamp_red'])
        lamp['glow'] = 0.5
    U.box('gantry_beam', (5.8, 0.7, 0.7), loc=(0, 0.4, GANTRY_Z + 0.35), coll=coll, mat=M['iron'], bevel=0.02)
    U.box('gantry_rail', (5.8, 0.2, 0.2), loc=(0, 0.4, GANTRY_Z - 0.1), coll=coll, mat=M['steel_dark'])
    # work lights on the gantry: a warm downlight and two cold rims behind the figure
    U.spot_light('work_down', 1500, (0.78, 0.87, 1.0), (0, -0.8, GANTRY_Z - 0.3), (math.radians(-14), 0, 0), angle=math.radians(34), blend=0.5, radius=0.25, coll=coll)
    U.area_light('rim_L', 0.6, 1600, (0.60, 0.72, 1.0), (-2.2, 2.6, 3.6), (math.radians(-52), 0, math.radians(-140)), coll)
    U.area_light('rim_R', 0.6, 1300, (0.60, 0.72, 1.0), (2.2, 2.6, 3.4), (math.radians(-52), 0, math.radians(140)), coll)

    # ---------------------------------------------------------------- molten channel along the floor
    length = 46.0
    y0 = FURNACE_Y - length / 2
    for s in (1, -1):
        U.box(f'channel_wall_{s}', (0.35, length, 0.42), loc=(CHANNEL_X + s * 0.62, y0, 0.12), coll=coll, mat=M['iron'], bevel=0.03)
    molten = U.plane('channel_molten', 0.9, length, loc=(CHANNEL_X, y0, 0.05), coll=coll, mat=M['molten'], subdiv=1)
    for k in range(7):
        U.point_light(f'channel_glow_{k}', 650, (1.0, 0.36, 0.08), (CHANNEL_X, -12 + k * 5.0, 0.45), radius=0.4, coll=coll)

    # ---------------------------------------------------------------- the furnace at the back of the hall
    U.box('furnace', (9, 4, 9), loc=(CHANNEL_X + 1.5, FURNACE_Y + 3.0, 4.5), coll=coll, mat=M['iron'], bevel=0.05)
    mouth = U.plane('furnace_mouth', 3.2, 2.2, loc=(CHANNEL_X, FURNACE_Y + 0.95, 1.4), rot=(math.radians(90), 0, 0), coll=coll, mat=M['molten'], subdiv=1)
    U.area_light('furnace_light', 3.0, 5000, (1.0, 0.40, 0.10), (CHANNEL_X, FURNACE_Y + 0.6, 1.4), (math.radians(-90), 0, 0), coll, size_y=2.0)
    U.cylinder('chimney', 1.2, 10, loc=(CHANNEL_X + 3.5, FURNACE_Y + 3.0, 13), coll=coll, mat=M['iron'], verts=24)

    # ---------------------------------------------------------------- the crucible: hangs from chains, tilts to pour
    piv = bpy.data.objects.new('crucible_pivot', None)
    U.link(piv, coll)
    piv.location = CRUCIBLE
    pot = U.lathe('crucible', [(0.0, -0.75), (0.55, -0.72), (0.78, -0.4), (0.86, 0.35), (0.92, 0.48), (0.80, 0.48), (0.74, 0.30), (0.68, -0.55), (0.0, -0.58)],
                  coll=coll, mat=M['iron'], segments=48)
    pot.parent = piv
    lip = U.box('crucible_spout', (0.24, 0.36, 0.10), loc=(0.0, -0.96, 0.44), coll=coll, mat=M['iron'], bevel=0.02)
    lip.parent = piv
    melt = U.cylinder('crucible_melt', 0.70, 0.02, loc=(0, 0, 0.30), coll=coll, mat=M['molten'], verts=48)
    melt.parent = piv
    for s in (1, -1):
        trun = U.cylinder(f'trunnion_{s}', 0.12, 0.3, loc=(s * 0.98, 0, 0.0), rot=(0, math.pi / 2, 0), coll=coll, mat=M['steel_dark'])
        U.curve_tube(f'chain_{s}', [CRUCIBLE + Vector((s * 1.05, 0, 0)), CRUCIBLE + Vector((s * 0.6, 0, 6.0)), Vector((CRUCIBLE.x, CRUCIBLE.y, 15.8))],
                     0.035, coll=coll, mat=M['cable'])
        trun.parent = piv
    F['crucible'] = piv
    U.point_light('crucible_glow', 900, (1.0, 0.45, 0.12), CRUCIBLE + Vector((0, -0.6, 1.0)), radius=0.3, coll=coll)

    # the stream it pours, from the spout (with the crucible tilted) down into the channel; shown only while pouring
    piv.rotation_euler = (POUR_TILT, 0, 0)
    bpy.context.view_layer.update()
    spout = piv.matrix_world @ Vector((0.0, -1.0, 0.42))
    stream = U.curve_tube('pour_stream', [spout, spout + Vector((0, -0.16, -0.30)), Vector((CHANNEL_X, spout.y - 0.24, 1.2)),
                                          Vector((CHANNEL_X, spout.y - 0.27, 0.05))], 0.055, coll=coll, mat=M['molten'], res=16)
    F['stream'] = stream
    F['spout'] = spout
    U.point_light('pour_splash', 1400, (1.0, 0.42, 0.10), (CHANNEL_X, spout.y - 0.27, 0.4), radius=0.3, coll=coll)

    # ---------------------------------------------------------------- hanging chains and pipes for depth
    for k in range(14):
        x = -12 + (k * 7.31) % 24
        y = -20 + (k * 11.7) % 40
        if abs(x) < 3.5 and abs(y) < 3.5:
            continue
        drop = 4 + (k * 3.1) % 8
        U.curve_tube(f'hang_{k}', [Vector((x, y, 16.5)), Vector((x + 0.05, y, 16.5 - drop * 0.5)), Vector((x, y, 16.5 - drop))], 0.025, coll=coll, mat=M['cable'])
        U.box(f'hook_{k}', (0.12, 0.05, 0.3), loc=(x, y, 16.4 - drop), coll=coll, mat=M['iron'])
    for k, z in enumerate((5.5, 7.0, 11.0)):
        for x in (-14.4, 14.4):
            U.cylinder(f'pipe_{k}_{x:+.0f}', 0.22 - k * 0.04, 58, loc=(x, 0, z), rot=(math.pi / 2, 0, 0), coll=coll, mat=M['steel_dark'], verts=24)

    # ---------------------------------------------------------------- the haze that holds the light
    vol = U.box('haze', (29, 55, 17.5), loc=(0, -1, 8.8), coll=coll)
    hm = bpy.data.materials.new('haze')
    hm.use_nodes = True
    nt = hm.node_tree
    for n in list(nt.nodes):
        if n.type != 'OUTPUT_MATERIAL':
            nt.nodes.remove(n)
    pv = nt.nodes.new('ShaderNodeVolumePrincipled')
    pv.inputs['Density'].default_value = 0.0022
    pv.inputs['Anisotropy'].default_value = 0.35
    pv.inputs['Color'].default_value = (0.62, 0.62, 0.64, 1)
    nt.links.new(pv.outputs[0], nt.nodes['Material Output'].inputs['Volume'])
    vol.data.materials.append(hm)
    vol.visible_shadow = False
    F['haze'] = pv

    w = bpy.data.worlds.new('night')
    bpy.context.scene.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.0015, 0.0018, 0.0025, 1)
    return F
