# The drop pod (exterior, for the fall and the landing) and its cabin (a separate small set for the shot inside).
import math
import bpy
import bmesh
from mathutils import Vector, Matrix
from . import util as U
from .util import octo

CABIN = Vector((-1000.0, 0.0, 0.0))
FLOOR_Z = 0.42          # height of the pod's floor above its base
HATCH_W, HATCH_H = 1.5, 2.6


def build_pod(M, coll, emblem=True):
    P = {}
    root = bpy.data.objects.new('pod_root', None)
    U.link(root, coll)
    root.rotation_mode = 'XYZ'
    P['root'] = root
    hull = U.loft('pod_hull', [(0.30, octo(2.55, 2.55, 0.3)), (0.55, octo(2.40, 2.40, 0.3)), (2.65, octo(2.05, 2.05, 0.3)),
                               (3.40, octo(1.35, 1.35, 0.3)), (3.85, octo(0.62, 0.62, 0.3))], coll=coll, mat=M['pod_hull'])
    U.bevel(hull, 0.03, 2)
    cut = U.box('pod_cut', (HATCH_W, 1.9, HATCH_H), loc=(0, -0.55, FLOOR_Z + HATCH_H / 2), coll=coll)
    cut.hide_render = True
    cut.hide_viewport = True
    bo = hull.modifiers.new('cavity', 'BOOLEAN')
    bo.operation = 'DIFFERENCE'
    bo.object = cut
    bo.solver = 'EXACT'
    hull.modifiers.move(len(hull.modifiers) - 1, 0)
    hull.parent = root
    cut.parent = root
    shield = U.loft('pod_shield', [(0.0, octo(2.2, 2.2, 0.3)), (0.12, octo(2.6, 2.6, 0.3)), (0.32, octo(2.7, 2.7, 0.3))], coll=coll, mat=M['pod_hull'])
    U.bevel(shield, 0.02, 2)
    shield.parent = root
    P['shield'] = shield
    for k in range(4):  # fins on the four corners
        a = math.pi / 4 + k * math.pi / 2
        fin = U.loft(f'pod_fin{k}', [(0.45, octo(0.12, 0.95, 0.3)), (2.4, octo(0.10, 0.55, 0.3))], coll=coll, mat=M['pod_hull'])
        U.bevel(fin, 0.01, 2)
        fin.parent = root
        fin.location = (math.cos(a) * 1.28, math.sin(a) * 1.28, 0)
        fin.rotation_euler = (0, 0, a + math.pi / 2)
    floor = U.box('pod_floor', (HATCH_W + 0.1, 1.7, 0.1), loc=(0, -0.45, FLOOR_Z - 0.05), coll=coll, mat=M['cabin'])
    floor.parent = root
    for s in (1, -1):  # harness posts inside, seen through the open hatch
        post = U.box(f'pod_post_{s}', (0.10, 0.10, HATCH_H - 0.1), loc=(s * 0.70, 0.55, FLOOR_Z + HATCH_H / 2), coll=coll, mat=M['steel_dark'])
        post.parent = root
    red = U.point_light('pod_red', 0.0, (1.0, 0.05, 0.02), (0, 0.1, FLOOR_Z + HATCH_H - 0.2), radius=0.1, coll=coll)
    red.parent = root
    P['red'] = red
    # the hatch: a heavy door in the front opening; it blows off on landing
    hatch = U.loft('pod_hatch', [(-HATCH_H / 2, octo(HATCH_W - 0.04, 0.16, 0.2)), (HATCH_H / 2, octo(HATCH_W - 0.04, 0.16, 0.2))], coll=coll, mat=M['pod_hull'])
    U.bevel(hatch, 0.015, 2)
    for z in (-0.8, 0.0, 0.8):
        rib = U.box(f'pod_hatchrib{z}', (HATCH_W - 0.2, 0.06, 0.12), loc=(0, -0.10, z), coll=coll, mat=M['steel_dark'], bevel=0.01)
        rib.parent = hatch
    hatch.parent = root
    hatch.rotation_mode = 'XYZ'
    hatch['rest_loc'] = (0.0, -1.06, FLOOR_Z + HATCH_H / 2)
    hatch.location = hatch['rest_loc']
    hatch.rotation_euler = (math.radians(-4), 0, 0)
    P['hatch'] = hatch
    if emblem:
        ring = U.lathe('pod_emblem_ring', [(0.30, -0.01), (0.36, -0.01), (0.36, 0.01), (0.30, 0.01), (0.30, -0.01)], coll=coll, mat=M['inlay'], segments=48)
        bar = U.box('pod_emblem_bar', (0.09, 0.30, 0.02), coll=coll, mat=M['inlay'], bevel=0.004)
        for ob in (ring, bar):
            ob.parent = root
            ob.location = (1.10, 0.0, 1.6)
            ob.rotation_euler = (0, math.radians(90 - 4), 0)
    # re-entry: the fire trail (its local -z runs back along the path), the plasma sheath under the shield
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=False, segments=32, radius1=3.2, radius2=0.8, depth=70.0)
    bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, -35.0))
    trail = U.mesh_obj('pod_trail', bm, coll, M['trail'], smooth_shade=True)
    trail.parent = root
    trail.rotation_euler = (math.pi, 0, 0)
    trail.location = (0, 0, 3.7)
    trail['glow'] = 0.0
    trail.visible_shadow = False
    P['trail'] = trail
    sheath = U.sphere('pod_sheath', 1.0, coll=coll, mat=M['ember'], segs=32, rings=16)
    sheath.parent = root
    sheath.scale = (1.55, 1.55, 0.55)
    sheath.location = (0, 0, 0.05)
    sheath['glow'] = 0.0
    sheath.visible_shadow = False
    P['sheath'] = sheath
    return P


def build_cabin(M, coll):
    """The cabin as a separate set: an octagonal steel room barely bigger than the armour, lit red."""
    C = {}
    O = CABIN
    bm = bmesh.new()
    rings = [(0.0, octo(2.6, 2.6, 0.3)), (3.0, octo(2.6, 2.6, 0.3))]
    vs = [[bm.verts.new((x, y, z)) for (x, y) in pts] for z, pts in rings]
    n = len(vs[0])
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((vs[0][j], vs[0][i], vs[1][i], vs[1][j]))   # facing inwards
    bm.faces.new(vs[0])
    bm.faces.new(list(reversed(vs[1])))
    walls = U.mesh_obj('cabin_walls', bm, coll, M['cabin'])
    walls.location = O
    for k in range(10):  # ribs around the walls
        a = 2 * math.pi * k / 10
        rib = U.box(f'cabin_rib{k}', (0.08, 0.12, 2.9), loc=O + Vector((math.cos(a) * 1.2, math.sin(a) * 1.2, 1.5)), rot=(0, 0, a), coll=coll,
                    mat=M['steel_dark'], bevel=0.01)
    for s in (1, -1):
        U.box(f'cabin_post_{s}', (0.10, 0.10, 2.9), loc=O + Vector((s * 0.68, 0.30, 1.45)), coll=coll, mat=M['steel_dark'], bevel=0.01)
        U.box(f'cabin_clamp_{s}', (0.32, 0.36, 0.12), loc=O + Vector((s * 0.52, 0.10, 2.32)), coll=coll, mat=M['steel'], bevel=0.015)
        U.box(f'cabin_arm_{s}', (0.45, 0.08, 0.08), loc=O + Vector((s * 0.50, 0.30, 2.40)), coll=coll, mat=M['steel_dark'])
    U.box('cabin_chestbar', (1.3, 0.08, 0.08), loc=O + Vector((0, -0.42, 1.62)), coll=coll, mat=M['steel'], bevel=0.01)
    C['lamps'] = []
    for s in (1, -1):
        lamp = U.box(f'cabin_lamp_{s}', (0.06, 0.6, 0.04), loc=O + Vector((s * 0.9, -0.3, 2.85)), coll=coll, mat=M['red_lamp'])
        lamp['glow'] = 0.0
        C['lamps'].append(lamp)
    C['red'] = U.point_light('cabin_red', 0.0, (1.0, 0.05, 0.02), O + Vector((0, -0.6, 2.6)), radius=0.15, coll=coll)
    panel = U.box('cabin_panel', (0.5, 0.05, 0.3), loc=O + Vector((0.85, -0.75, 1.55)), rot=(0, 0, math.radians(-35)), coll=coll, mat=M['steel_dark'])
    for k in range(6):
        b = U.box(f'cabin_led{k}', (0.03, 0.02, 0.02), loc=O + Vector((0.72 + 0.045 * k, -0.85 + 0.03 * k, 1.60 - 0.05 * (k % 2))), coll=coll,
                  mat=M['panel_lights'])
        b['glow'] = 1.0 if k % 3 else 0.3
    C['spark_point'] = O + Vector((-0.95, -0.55, 2.2))
    U.point_light('cabin_fill', 45.0, (0.6, 0.72, 1.0), O + Vector((0.3, -1.0, 0.9)), radius=0.3, coll=coll)
    U.point_light('cabin_panel_glow', 12.0, (0.3, 1.0, 0.6), O + Vector((0.75, -0.8, 1.6)), radius=0.1, coll=coll)
    return C
