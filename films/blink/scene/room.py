# The room: desk, wall with a rainy window, sills, props, fairy lights, the hallway light.
import math
import bpy
from mathutils import Vector
from . import util as U

DESK_TOP = 0.75
WALL_Y = 0.42          # interior face of the back wall
WALL_T = 0.22          # wall thickness
WIN = dict(x0=-0.55, x1=0.55, z0=0.88, z1=2.02)
SASH_GAP = 0.016       # the lower sash is raised a crack: the cursor has to squeeze under it
GLASS_Y_LOWER = 0.515
GLASS_Y_UPPER = 0.555
SILL_IN = dict(y0=0.33, y1=0.50, z=0.88, t=0.025)
SILL_OUT = dict(y0=0.60, y1=0.74, z=0.866, t=0.05)
MUG_POS = Vector((0.265, 0.0, DESK_TOP))
PEN_POS = Vector((0.200, -0.125, DESK_TOP + 0.0046))
PEN_LEN = 0.142


def build(M, fonts, coll):
    R = {}
    # ---------------------------------------------------------------- floor, walls, ceiling
    U.box('floor', (6.0, 6.0, 0.02), loc=(0, -1.6, -0.01), coll=coll, mat=M['wood_floor'])
    wy = WALL_Y + WALL_T / 2
    # back wall pieces around the window opening
    U.box('wall_left', (2.5, WALL_T, 3.0), loc=(WIN['x0'] - 1.25, wy, 1.5), coll=coll, mat=M['plaster'])
    U.box('wall_right', (2.5, WALL_T, 3.0), loc=(WIN['x1'] + 1.25, wy, 1.5), coll=coll, mat=M['plaster'])
    U.box('wall_low', (WIN['x1'] - WIN['x0'], WALL_T, WIN['z0']), loc=(0, wy, WIN['z0'] / 2), coll=coll, mat=M['plaster'])
    U.box('wall_high', (WIN['x1'] - WIN['x0'], WALL_T, 3.0 - WIN['z1']), loc=(0, wy, (3.0 + WIN['z1']) / 2), coll=coll, mat=M['plaster'])
    U.box('wall_side_l', (0.2, 4.5, 3.0), loc=(-1.75, -1.8, 1.5), coll=coll, mat=M['plaster'])
    U.box('wall_side_r', (0.2, 4.5, 3.0), loc=(1.75, -1.8, 1.5), coll=coll, mat=M['plaster'])
    U.box('ceiling', (3.6, 4.6, 0.1), loc=(0, -1.8, 3.05), coll=coll, mat=M['plaster'])
    U.box('wall_front', (3.6, 0.2, 3.0), loc=(0, -4.0, 1.5), coll=coll, mat=M['plaster'])

    # ---------------------------------------------------------------- desk
    U.box('desk_top', (1.40, 0.70, 0.032), loc=(0.0, 0.05, DESK_TOP - 0.016), coll=coll, mat=M['wood_desk'], bevel=0.003, segments=4)
    for sx in (-0.66, 0.66):
        for sy in (-0.26, 0.36):
            U.box('desk_leg', (0.04, 0.04, DESK_TOP - 0.032), loc=(sx, sy, (DESK_TOP - 0.032) / 2), coll=coll, mat=M['metal_dark'], bevel=0.003)

    # ---------------------------------------------------------------- window
    # reveal (the opening's inner surfaces)
    U.box('reveal_l', (0.02, WALL_T, WIN['z1'] - WIN['z0']), loc=(WIN['x0'] - 0.01, wy, (WIN['z0'] + WIN['z1']) / 2), coll=coll, mat=M['plaster'])
    U.box('reveal_r', (0.02, WALL_T, WIN['z1'] - WIN['z0']), loc=(WIN['x1'] + 0.01, wy, (WIN['z0'] + WIN['z1']) / 2), coll=coll, mat=M['plaster'])
    # interior sill
    U.box('sill_in', (WIN['x1'] - WIN['x0'] + 0.14, SILL_IN['y1'] - SILL_IN['y0'], SILL_IN['t']),
          loc=(0, (SILL_IN['y0'] + SILL_IN['y1']) / 2, SILL_IN['z'] - SILL_IN['t'] / 2), coll=coll, mat=M['paint_white'], bevel=0.004)
    # exterior sill (stone)
    U.box('sill_out', (WIN['x1'] - WIN['x0'] + 0.10, SILL_OUT['y1'] - SILL_OUT['y0'], SILL_OUT['t']),
          loc=(0, (SILL_OUT['y0'] + SILL_OUT['y1']) / 2, SILL_OUT['z'] - SILL_OUT['t'] / 2), coll=coll, mat=M['facade_plain'], bevel=0.004)
    # frame
    fw = 0.05
    fd = 0.10
    fy = 0.535
    W = WIN['x1'] - WIN['x0']
    Hh = WIN['z1'] - WIN['z0']
    U.box('frame_l', (fw, fd, Hh), loc=(WIN['x0'] + fw / 2, fy, WIN['z0'] + Hh / 2), coll=coll, mat=M['paint_white'], bevel=0.003)
    U.box('frame_r', (fw, fd, Hh), loc=(WIN['x1'] - fw / 2, fy, WIN['z0'] + Hh / 2), coll=coll, mat=M['paint_white'], bevel=0.003)
    U.box('frame_t', (W, fd, fw), loc=(0, fy, WIN['z1'] - fw / 2), coll=coll, mat=M['paint_white'], bevel=0.003)
    U.box('frame_b', (W, fd, 0.012), loc=(0, fy, WIN['z0'] + 0.006), coll=coll, mat=M['paint_white'], bevel=0.002)
    inner_w = W - 2 * fw
    # sashes (double hung): lower sash raised by SASH_GAP
    def sash(name, z0, z1, gy):
        rail = 0.042
        h = z1 - z0
        parts = [
            U.box(name + '_b', (inner_w, 0.035, rail), loc=(0, gy, z0 + rail / 2), coll=coll, mat=M['paint_white'], bevel=0.003),
            U.box(name + '_t', (inner_w, 0.035, rail * 0.7), loc=(0, gy, z1 - rail * 0.35), coll=coll, mat=M['paint_white'], bevel=0.003),
            U.box(name + '_l', (rail * 0.8, 0.035, h), loc=(-inner_w / 2 + rail * 0.4, gy, z0 + h / 2), coll=coll, mat=M['paint_white'], bevel=0.003),
            U.box(name + '_r', (rail * 0.8, 0.035, h), loc=(inner_w / 2 - rail * 0.4, gy, z0 + h / 2), coll=coll, mat=M['paint_white'], bevel=0.003),
        ]
        glass = U.plane(name + '_glass', inner_w - rail * 1.6, h - rail * 1.7, loc=(0, gy, z0 + rail + (h - rail * 1.7) / 2), rot=(math.radians(90), 0, 0), coll=coll, mat=M['glass_rain'])
        return parts, glass
    mid = (WIN['z0'] + WIN['z1']) / 2 + 0.02
    sash('sash_lo', WIN['z0'] + 0.012 + SASH_GAP, mid + 0.03, GLASS_Y_LOWER)
    sash('sash_hi', mid - 0.01, WIN['z1'] - fw, GLASS_Y_UPPER)

    # ---------------------------------------------------------------- fairy lights along the window top and sides
    bulbs = []
    path = []
    n = 34
    for i in range(n):
        u = i / (n - 1)
        # drape: up the left side, along the top with sag, down the right side
        if u < 0.22:
            k = u / 0.22
            p = Vector((WIN['x0'] - 0.035, WALL_Y - 0.01, 0.95 + k * 0.98))
        elif u < 0.78:
            k = (u - 0.22) / 0.56
            sag = math.sin(k * math.pi * 3) ** 2 * 0.05
            p = Vector((WIN['x0'] - 0.035 + k * (W + 0.07), WALL_Y - 0.02, WIN['z1'] + 0.03 - sag))
        else:
            k = (u - 0.78) / 0.22
            p = Vector((WIN['x1'] + 0.035, WALL_Y - 0.01, 1.93 - k * 0.98))
        path.append(p)
    U.curve_tube('fairy_wire', [p + Vector((0, 0, 0.004)) for p in path], 0.0012, coll=coll, mat=M['wire'])
    for i, p in enumerate(path):
        b = U.sphere(f'bulb_{i}', 0.0045, loc=p, coll=coll, mat=M['bulb'], segs=12, rings=6)
        b['glow'] = 0.75 + 0.25 * U.hash1(i * 13)
        bulbs.append(b)
    R['bulbs'] = bulbs

    # ---------------------------------------------------------------- props on the desk
    # mug: outer wall, inner wall, handle, coffee
    mug_r, mug_h = 0.041, 0.096
    prof = [(mug_r * 0.93, 0.0), (mug_r, 0.006), (mug_r, mug_h - 0.003), (mug_r - 0.0015, mug_h), (mug_r - 0.004, mug_h - 0.002), (mug_r - 0.0045, 0.012), (0.0, 0.010)]
    mug = U.lathe('mug', prof, coll=coll, mat=M['mug'], loc=MUG_POS)
    bm_bot = U.cylinder('mug_base', mug_r * 0.93, 0.002, loc=MUG_POS + Vector((0, 0, 0.001)), coll=coll, mat=M['mug'])
    handle = U.curve_tube('mug_handle', [MUG_POS + Vector((mug_r - 0.002, 0, 0.078)), MUG_POS + Vector((mug_r + 0.028, 0, 0.068)),
                                         MUG_POS + Vector((mug_r + 0.030, 0, 0.032)), MUG_POS + Vector((mug_r - 0.002, 0, 0.022))], 0.0055, coll=coll, mat=M['mug'])
    coffee = U.cylinder('coffee', mug_r - 0.0045, 0.002, loc=MUG_POS + Vector((0, 0, mug_h - 0.022)), coll=coll, mat=M['coffee'])
    R['mug'] = mug

    # pen: body, cap, clip (lying along x, can roll)
    pen = bpy.data.objects.new('pen', None)
    U.link(pen, coll)
    pen.location = PEN_POS
    pen.rotation_euler = (0, 0, math.radians(8))
    body = U.cylinder('pencil_body', 0.0046, PEN_LEN * 0.78, loc=(-PEN_LEN * 0.03, 0, 0), rot=(0, math.radians(90), 0), coll=coll, mat=M['pencil'], verts=6)
    body.parent = pen
    cone = U.lathe('pencil_wood', [(0.0046, 0.0), (0.0012, 0.017), (0.0004, 0.019), (0.0, 0.0195)], coll=coll, mat=M['pencil_wood'], segments=24)
    cone.parent = pen
    cone.location = (-PEN_LEN * 0.42, 0, 0)
    cone.rotation_euler = (0, math.radians(-90), 0)
    ferrule = U.cylinder('pencil_ferrule', 0.0048, 0.011, loc=(PEN_LEN * 0.415, 0, 0), rot=(0, math.radians(90), 0), coll=coll, mat=M['chrome'], verts=24)
    ferrule.parent = pen
    eraser = U.cylinder('pencil_eraser', 0.0045, 0.008, loc=(PEN_LEN * 0.475, 0, 0), rot=(0, math.radians(90), 0), coll=coll, mat=M['eraser'], verts=24, bevel=0.001)
    eraser.parent = pen
    R['pen'] = pen

    # phone face down, books, charger cable
    U.box('phone', (0.072, 0.150, 0.0078), loc=(-0.36, 0.02, DESK_TOP + 0.0039), rot=(0, 0, math.radians(-12)), coll=coll, mat=M['phone'], bevel=0.0035, segments=4)
    U.cylinder('phone_cam', 0.006, 0.0012, loc=(-0.375, 0.07, DESK_TOP + 0.0084), coll=coll, mat=M['bezel'])
    by = 0.22
    for i, (nm, w, d, h, rz) in enumerate([('book_a', 0.24, 0.17, 0.028, 4), ('book_b', 0.22, 0.155, 0.022, -6), ('book_c', 0.20, 0.14, 0.03, 2)]):
        z = DESK_TOP + sum([0.028, 0.022, 0.03][:i]) + h / 2
        U.box(f'book_{i}', (w, d, h), loc=(0.52, by, z), rot=(0, 0, math.radians(rz)), coll=coll, mat=M[nm], bevel=0.0015)
        U.box(f'pages_{i}', (w - 0.006, d - 0.004, h - 0.004), loc=(0.52 + 0.004, by, z), rot=(0, 0, math.radians(rz)), coll=coll, mat=M['pages'])
    cable = U.curve_tube('cable', [Vector((0.15, 0.06, 0.758)), Vector((0.22, 0.13, 0.7535)), Vector((0.36, 0.30, 0.7535)), Vector((0.40, 0.39, 0.7535)), Vector((0.40, 0.42, 0.72)), Vector((0.40, 0.43, 0.5))], 0.0021, coll=coll, mat=M['rubber_white'])

    # plant on the inner sill (silhouette against the window)
    pot = U.lathe('pot', [(0.032, 0.0), (0.040, 0.05), (0.043, 0.06), (0.0, 0.061)], coll=coll, mat=M['terracotta'], loc=(0.40, 0.43, SILL_IN['z']))
    for i in range(14):
        a = i * 2.4
        L = 0.05 + 0.04 * U.hash1(i * 7)
        tipp = Vector((0.40 + math.cos(a) * L * 0.7, 0.43 + math.sin(a) * L * 0.5, SILL_IN['z'] + 0.06 + L * 0.9))
        U.curve_tube(f'leaf_{i}', [Vector((0.40, 0.43, SILL_IN['z'] + 0.055)), (Vector((0.40, 0.43, SILL_IN['z'] + 0.06)) + tipp) / 2 + Vector((0, 0, 0.02)), tipp], 0.004 + 0.002 * U.hash1(i), coll=coll, mat=M['leaf'])

    # ---------------------------------------------------------------- practical lights
    # moon/city light coming through the window (cool)
    U.area_light('window_fill', 1.0, 2.2, (0.55, 0.65, 1.0), (0, 0.40, 1.45), (math.radians(-90), 0, 0), coll=coll, size_y=1.0, spread=math.radians(150))
    # hallway light spilling through the door gap (warm), switched by animation
    hall = U.area_light('hallway', 0.12, 22.0, (1.0, 0.62, 0.32), (-1.62, -1.6, 1.05), (0, math.radians(-90), math.radians(-25)), coll=coll, size_y=2.0)
    R['hall'] = hall
    # a dim warm bounce so the room isn't pure black
    U.area_light('room_fill', 2.0, 0.5, (0.7, 0.75, 1.0), (0.0, -1.5, 2.9), (0, 0, 0), coll=coll)
    # the fairy lights' combined warm glow on the wall and desk
    U.area_light('fairy_glow', 1.2, 2.2, (1.0, 0.55, 0.25), (0.0, WALL_Y - 0.05, WIN['z1'] + 0.02), (math.radians(180), 0, 0), coll=coll, size_y=0.06)
    return R
