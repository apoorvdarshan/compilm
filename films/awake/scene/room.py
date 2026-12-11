# The bedroom, the hallway beyond its door, and what is outside its window. Axes: x to your right as you lie in bed,
# y from your head towards the door, z up; metres. Everything here stands still: what moves is keyed in build.py.
import math
import random
import bpy
import bmesh
from mathutils import Vector, Matrix
from . import util as U
from . import story as ST

XL, XR = -2.05, 1.75                 # the left wall (the window is in it) and the right wall
YH, YF = -0.20, 3.55                 # the wall behind your head, and the far wall with the door in it
ZC = 2.50                            # the ceiling
WT = 0.14                            # how thick the inside walls are
WO = 0.26                            # and the outside wall
DOOR_X0, DOOR_X1, DOOR_H = 0.20, 1.05, 2.03
FAN_Z0, FAN_Z1 = 2.09, 2.42          # the glass over the door
WIN_Y0, WIN_Y1, WIN_Z0, WIN_Z1 = 0.45, 2.35, 0.95, 2.15
HALL_Y = 5.05                        # the far wall of the hallway
SCONCE = (0.62, HALL_Y - 0.10, 1.83) # the lamp on it
LEAF_W, LEAF_H, LEAF_T = 0.826, 2.008, 0.040
HINGE = (DOOR_X1 - 0.012, YF, 0.011)
HOOK = (-0.42, YF - 0.035, 1.84)     # where the dressing gown hangs
CLOCK = (1.47, 1.55, 0.825)
MOON = Vector((0.957, -0.100, -0.276)).normalized()      # the way the moonlight travels
STREET = Vector((-10.0, -2.0, -2.5))                     # the street lamp, below and across the road


def wbox(name, x0, x1, y0, y1, z0, z1, coll, mat, bevel=0.0):
    return U.box(name, (x1 - x0, y1 - y0, z1 - z0), loc=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), coll=coll, mat=mat, bevel=bevel)


def add_box(bm, x0, x1, y0, y1, z0, z1):
    m = Matrix.Translation(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)) @ Matrix.Diagonal((x1 - x0, y1 - y0, z1 - z0, 1.0))
    bmesh.ops.create_cube(bm, size=1.0, matrix=m)


def bevelled(ob, width=0.004, segments=2):
    m = ob.modifiers.new('bevel', 'BEVEL')
    m.width = width
    m.segments = segments
    m.limit_method = 'ANGLE'
    m.angle_limit = math.radians(40)
    m.harden_normals = True
    for p in ob.data.polygons:
        p.use_smooth = True
    return ob


def panel_leaf(name, w, h, t, coll, mat, stile=0.105, top=0.11, lock=(0.88, 1.08), bottom=0.20, muntin=0.09, inset=0.012):
    """A panelled door, its hinge edge on the local z axis: x from -w to 0, y from 0 to t, z from 0 to h."""
    bm = bmesh.new()
    add_box(bm, -w, -w + stile, 0, t, 0, h)
    add_box(bm, -stile, 0, 0, t, 0, h)
    rails = [(0.0, bottom), (h - top, h)] + ([lock] if lock else [])
    for z0, z1 in rails:
        add_box(bm, -w + stile, -stile, 0, t, z0, z1)
    add_box(bm, -w / 2 - muntin / 2, -w / 2 + muntin / 2, 0, t, bottom, h - top)
    add_box(bm, -w + stile - 0.002, -stile + 0.002, inset, t - inset, bottom - 0.002, h - top + 0.002)       # the panels
    return bevelled(U.mesh_obj(name, bm, coll, mat), 0.005, 2)


def lever(name, coll, mat, y_room=-0.055, y_hall=0.055, t=LEAF_T):
    """A lever handle on both faces of a door, on one spindle. Its origin is the spindle: turn it about local y."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=16, radius1=0.008, radius2=0.008, depth=t + 0.11,
                          matrix=Matrix.Translation((0, t / 2, 0)) @ Matrix.Rotation(math.radians(90), 4, 'X'))
    for y in (y_room, t + y_hall):
        bmesh.ops.create_cone(bm, cap_ends=True, segments=16, radius1=0.0095, radius2=0.0075, depth=0.125,
                              matrix=Matrix.Translation((0.055, y, 0)) @ Matrix.Rotation(math.radians(90), 4, 'Y'))
        bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=8, radius=0.011, matrix=Matrix.Translation((0.0, y, 0)))
        bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=8, radius=0.0085, matrix=Matrix.Translation((0.1175, y, 0)))
    ob = U.mesh_obj(name, bm, coll, mat, smooth_shade=True)
    return ob


def shell(coll, M):
    """Walls, floor and ceilings of the room and the hallway."""
    out = []
    A = lambda *a, **k: out.append(wbox(*a, coll=coll, **k))
    x0h, x1h = -1.40, 2.90                                                    # how far the hallway runs either way
    A('floor', XL - WO, x1h, YH - WT, HALL_Y + WT, -0.12, 0.0, mat=M['floor'])
    A('ceiling', XL - WO, XR + WT, YH - WT, YF + WT, ZC, ZC + 0.12, mat=M['plaster'])
    A('ceiling_hall', x0h - WT, x1h + WT, YF, HALL_Y + WT, ZC, ZC + 0.12, mat=M['plaster'])
    A('wall_head', XL - WO, XR + WT, YH - WT, YH, 0.0, ZC, mat=M['wall'])
    A('wall_right', XR, XR + WT, YH, YF, 0.0, ZC, mat=M['wall'])
    A('wall_far_l', XL - WO, DOOR_X0, YF, YF + WT, 0.0, ZC, mat=M['wall'])
    A('wall_far_r', DOOR_X1, XR + WT, YF, YF + WT, 0.0, ZC, mat=M['wall'])
    A('wall_far_top', DOOR_X0, DOOR_X1, YF, YF + WT, FAN_Z1, ZC, mat=M['wall'])
    A('wall_left_low', XL - WO, XL, YH, YF, 0.0, WIN_Z0, mat=M['wall'])
    A('wall_left_top', XL - WO, XL, YH, YF, WIN_Z1, ZC, mat=M['wall'])
    A('wall_left_a', XL - WO, XL, YH, WIN_Y0, WIN_Z0, WIN_Z1, mat=M['wall'])
    A('wall_left_b', XL - WO, XL, WIN_Y1, YF, WIN_Z0, WIN_Z1, mat=M['wall'])
    A('hall_far', x0h - WT, x1h + WT, HALL_Y, HALL_Y + WT, 0.0, ZC, mat=M['wall_hall'])
    A('hall_end_l', x0h - WT, x0h, YF + WT, HALL_Y, 0.0, ZC, mat=M['wall_hall'])
    A('hall_end_r', x1h, x1h + WT, YF + WT, HALL_Y, 0.0, ZC, mat=M['wall_hall'])
    A('hall_near_l', x0h, XL - WO, YF + WT - 0.02, YF + WT, 0.0, ZC, mat=M['wall_hall'])
    A('hall_near_r', XR + WT, x1h, YF + WT - 0.02, YF + WT, 0.0, ZC, mat=M['wall_hall'])
    # the hallway side of the bedroom's far wall is papered like the hallway
    A('hall_face_l', XL - WO, DOOR_X0 - 0.07, YF + WT, YF + WT + 0.004, 0.0, ZC, mat=M['wall_hall'])
    A('hall_face_r', DOOR_X1 + 0.07, XR + WT, YF + WT, YF + WT + 0.004, 0.0, ZC, mat=M['wall_hall'])
    A('hall_face_t', DOOR_X0 - 0.07, DOOR_X1 + 0.07, YF + WT, YF + WT + 0.004, FAN_Z1 + 0.07, ZC, mat=M['wall_hall'])
    # skirting boards
    sk = dict(mat=M['trim'], bevel=0.004)
    A('skirt_far_l', XL, DOOR_X0 - 0.075, YF - 0.018, YF, 0.0, 0.13, **sk)
    A('skirt_far_r', DOOR_X1 + 0.075, XR, YF - 0.018, YF, 0.0, 0.13, **sk)
    A('skirt_right', XR - 0.018, XR, YH, YF, 0.0, 0.13, **sk)
    A('skirt_left', XL, XL + 0.018, YH, YF, 0.0, 0.13, **sk)
    A('skirt_hall', x0h, x1h, HALL_Y - 0.018, HALL_Y, 0.0, 0.13, **sk)
    # a picture rail round the room, and the door's frame
    A('rail_far_l', XL, DOOR_X0 - 0.075, YF - 0.022, YF, 2.14, 2.18, **sk)
    A('rail_far_r', DOOR_X1 + 0.075, XR, YF - 0.022, YF, 2.14, 2.18, **sk)
    A('rail_right', XR - 0.022, XR, YH, YF, 2.14, 2.18, **sk)
    A('rail_left_a', XL, XL + 0.022, YH, WIN_Y0 - 0.12, 2.14, 2.18, **sk)
    A('rail_left_b', XL, XL + 0.022, WIN_Y1 + 0.12, YF, 2.14, 2.18, **sk)
    for side, y0, y1 in (('room', YF - 0.020, YF), ('hall', YF + WT, YF + WT + 0.020)):
        A(f'arch_{side}_l', DOOR_X0 - 0.075, DOOR_X0, y0, y1, 0.0, FAN_Z1 + 0.075, **sk)
        A(f'arch_{side}_r', DOOR_X1, DOOR_X1 + 0.075, y0, y1, 0.0, FAN_Z1 + 0.075, **sk)
        A(f'arch_{side}_t', DOOR_X0, DOOR_X1, y0, y1, FAN_Z1, FAN_Z1 + 0.075, **sk)
    A('jamb_l', DOOR_X0, DOOR_X0 + 0.010, YF, YF + WT, 0.0, FAN_Z1, mat=M['trim'])
    A('jamb_r', DOOR_X1 - 0.010, DOOR_X1, YF, YF + WT, 0.0, FAN_Z1, mat=M['trim'])
    A('jamb_t', DOOR_X0, DOOR_X1, YF, YF + WT, FAN_Z1 - 0.010, FAN_Z1, mat=M['trim'])
    A('fan_bar', DOOR_X0, DOOR_X1, YF, YF + WT, DOOR_H - 0.012, FAN_Z0, mat=M['trim'], bevel=0.004)
    A('fan_mullion', 0.5 * (DOOR_X0 + DOOR_X1) - 0.016, 0.5 * (DOOR_X0 + DOOR_X1) + 0.016, YF + 0.03, YF + WT - 0.03, FAN_Z0, FAN_Z1, mat=M['trim'], bevel=0.004)
    A('stop_l', DOOR_X0 + 0.010, DOOR_X0 + 0.022, YF + LEAF_T + 0.002, YF + LEAF_T + 0.016, 0.0, DOOR_H - 0.01, mat=M['trim'])
    A('stop_t', DOOR_X0 + 0.010, DOOR_X1 - 0.010, YF + LEAF_T + 0.002, YF + LEAF_T + 0.016, DOOR_H - 0.022, DOOR_H - 0.010, mat=M['trim'])
    A('threshold', DOOR_X0, DOOR_X1, YF, YF + WT, 0.0, 0.004, mat=M['wood_dark'], bevel=0.002)
    A('switch', DOOR_X0 - 0.21, DOOR_X0 - 0.125, YF - 0.008, YF, 1.17, 1.255, mat=M['white_plastic'], bevel=0.003)
    A('switch_rocker', DOOR_X0 - 0.178, DOOR_X0 - 0.157, YF - 0.013, YF - 0.006, 1.195, 1.230, mat=M['white_plastic'], bevel=0.002)
    return out


def fanlight(coll, M):
    """The pane over the door: the hall light shows through it, so you can tell from the bed whether it is on."""
    gl = U.plane('fan_glass', DOOR_X1 - DOOR_X0 - 0.02, FAN_Z1 - FAN_Z0, loc=(0.5 * (DOOR_X0 + DOOR_X1), YF + 0.07, 0.5 * (FAN_Z0 + FAN_Z1)),
                 rot=(math.radians(90), 0, 0), coll=coll, mat=M['fan_glass'])
    gl['glow'] = 1.0
    lt = U.area_light('fanlight', DOOR_X1 - DOOR_X0 - 0.06, 1.4, (1.0, 0.66, 0.38), (0.5 * (DOOR_X0 + DOOR_X1), YF - 0.012, 0.5 * (FAN_Z0 + FAN_Z1)),
                      (math.radians(-68), 0, 0), coll=coll, size_y=FAN_Z1 - FAN_Z0 - 0.04)
    return gl, lt


def door(coll, M):
    """The door (hinged on your right, opening into the room) and its handle. Returns (door, handle): turn the door
    about z to open it, the handle about y to press it down."""
    root = bpy.data.objects.new('door', None)
    U.link(root, coll)
    root.location = HINGE
    leaf = panel_leaf('door_leaf', LEAF_W, LEAF_H, LEAF_T, coll, M['door'])
    leaf.parent = root
    hx, hz = -LEAF_W + 0.062, 0.99
    for i, y in enumerate((-0.004, LEAF_T)):
        pl = U.box(f'door_plate_{i}', (0.042, 0.004, 0.21), loc=(hx, y + 0.002, hz - 0.045), coll=coll, mat=M['brass'], bevel=0.0015)
        pl.parent = root
        kh = U.cylinder(f'door_keyhole_{i}', 0.0045, 0.002, loc=(hx, y + (-0.0005 if i == 0 else 0.0045), hz - 0.105), coll=coll, mat=M['void'], verts=12, rot=(math.radians(90), 0, 0))
        kh.parent = root
    hd = lever('door_handle', coll, M['brass'])
    hd.parent = root
    hd.location = (hx, 0.0, hz)
    hd.rotation_mode = 'XYZ'
    for z in (0.22, 1.0, 1.78):
        hg = U.cylinder(f'door_hinge_{z}', 0.007, 0.09, loc=(0.004, -0.004, z), coll=coll, mat=M['brass'], verts=12)
        hg.parent = root
    return root, hd


def window(coll, M):
    xo = XL - WO + 0.035                                                     # the frame sits near the outside face
    T = M['trim']
    f = 0.05
    wbox('win_sill', XL - WO + 0.02, XL + 0.045, WIN_Y0 - 0.03, WIN_Y1 + 0.03, WIN_Z0 - 0.03, WIN_Z0, coll, T, bevel=0.006)
    wbox('win_reveal_a', XL - WO, XL, WIN_Y0, WIN_Y0 + 0.006, WIN_Z0, WIN_Z1, coll, M['plaster'])
    wbox('win_reveal_b', XL - WO, XL, WIN_Y1 - 0.006, WIN_Y1, WIN_Z0, WIN_Z1, coll, M['plaster'])
    wbox('win_reveal_t', XL - WO, XL, WIN_Y0, WIN_Y1, WIN_Z1 - 0.006, WIN_Z1, coll, M['plaster'])
    wbox('win_frame_a', xo, xo + 0.055, WIN_Y0, WIN_Y0 + f, WIN_Z0, WIN_Z1, coll, T, bevel=0.004)
    wbox('win_frame_b', xo, xo + 0.055, WIN_Y1 - f, WIN_Y1, WIN_Z0, WIN_Z1, coll, T, bevel=0.004)
    wbox('win_frame_t', xo, xo + 0.055, WIN_Y0, WIN_Y1, WIN_Z1 - f, WIN_Z1, coll, T, bevel=0.004)
    wbox('win_frame_d', xo, xo + 0.055, WIN_Y0, WIN_Y1, WIN_Z0, WIN_Z0 + f + 0.01, coll, T, bevel=0.004)
    wy = (WIN_Y1 - WIN_Y0) / 3
    for i in (1, 2):
        y = WIN_Y0 + wy * i
        wbox(f'win_bar_{i}', xo + 0.008, xo + 0.046, y - 0.019, y + 0.019, WIN_Z0, WIN_Z1, coll, T, bevel=0.004)
    zb = 0.5 * (WIN_Z0 + WIN_Z1) + 0.06
    wbox('win_bar_h', xo + 0.008, xo + 0.046, WIN_Y0, WIN_Y1, zb - 0.019, zb + 0.019, coll, T, bevel=0.004)
    wbox('win_catch', xo + 0.046, xo + 0.066, WIN_Y0 + wy * 1.5 - 0.035, WIN_Y0 + wy * 1.5 + 0.035, zb - 0.008, zb + 0.008, coll, M['brass'], bevel=0.002)
    gl = U.plane('win_glass', WIN_Y1 - WIN_Y0, WIN_Z1 - WIN_Z0, loc=(xo + 0.027, 0.5 * (WIN_Y0 + WIN_Y1), 0.5 * (WIN_Z0 + WIN_Z1)),
                 rot=(math.radians(90), 0, math.radians(90)), coll=coll, mat=M['glass'])
    gl.visible_shadow = False
    return gl


def drape(name, y0, y1, coll, mat, seed, x=XL + 0.075, z_top=2.27, z_bot=0.035, folds=7):
    """A heavy curtain drawn back to one side of the window: deep folds from the rings to the floor."""
    rnd = random.Random(seed)
    nu, nv = folds * 16, 40
    ph = [rnd.uniform(0, 6.28) for _ in range(4)]
    bm = bmesh.new()
    grid = []
    for j in range(nv + 1):
        v = j / nv
        z = z_top + (z_bot - z_top) * v
        row = []
        for i in range(nu + 1):
            u = i / nu
            a = 2 * math.pi * folds * u
            amp = 0.030 + 0.022 * v + 0.012 * math.sin(3.1 * v + ph[0])
            dx = amp * math.sin(a + 0.5 * math.sin(2.2 * v + ph[1])) + 0.008 * math.sin(2.3 * a + ph[2] + 2.0 * v)
            spread = 1.0 + 0.10 * v * math.sin(ph[3] + 2.0 * u)
            y = y0 + (y1 - y0) * (0.5 + (u - 0.5) * spread)
            row.append(bm.verts.new((x + dx + 0.010 * v, y, z)))
        grid.append(row)
    for j in range(nv):
        for i in range(nu):
            bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
    bm.normal_update()
    ob = U.mesh_obj(name, bm, coll, mat, smooth_shade=True)
    m = ob.modifiers.new('thick', 'SOLIDIFY')
    m.thickness = 0.004
    return ob


def curtains(coll, M):
    U.cylinder('curtain_rod', 0.011, WIN_Y1 - WIN_Y0 + 0.95, loc=(XL + 0.075, 0.5 * (WIN_Y0 + WIN_Y1), 2.285), coll=coll, mat=M['iron'], verts=16, rot=(math.radians(90), 0, 0))
    for y in (WIN_Y0 - 0.475, WIN_Y1 + 0.475):
        U.sphere('rod_end', 0.022, loc=(XL + 0.075, y, 2.285), coll=coll, mat=M['iron'], segs=16, rings=8)
    for y in (WIN_Y0 - 0.33, WIN_Y1 + 0.33):
        U.cylinder('rod_bracket', 0.006, 0.075, loc=(XL + 0.0375, y, 2.285), coll=coll, mat=M['iron'], verts=10, rot=(0, math.radians(90), 0))
    drape('drape_a', WIN_Y0 - 0.40, WIN_Y0 + 0.03, coll, M['drape'], 3)
    drape('drape_b', WIN_Y1 - 0.03, WIN_Y1 + 0.40, coll, M['drape'], 8)


def wardrobe(coll, M):
    W = M['wood_dark']
    x0, x1, y0, y1 = XL + 0.02, -1.00, YF - 0.60, YF - 0.02
    wbox('wardrobe_plinth', x0 + 0.02, x1 - 0.02, y0 + 0.03, y1, 0.0, 0.09, coll, W, bevel=0.003)
    wbox('wardrobe_body', x0, x1, y0, y1, 0.09, 2.02, coll, W, bevel=0.004)
    wbox('wardrobe_top', x0 - 0.03, x1 + 0.03, y0 - 0.035, y1, 2.02, 2.085, coll, W, bevel=0.012)
    w = (x1 - x0 - 0.03) / 2
    for i in range(2):
        lf = panel_leaf(f'wardrobe_door_{i}', w, 1.86, 0.022, coll, W, stile=0.07, top=0.08, lock=None, bottom=0.10, muntin=0.0, inset=0.008)
        lf.location = (x1 - 0.012 - i * (w + 0.006), y0 - 0.022, 0.125)
        kx = x1 - 0.012 - w + 0.035 if i == 0 else x1 - 0.012 - w - 0.006 - 0.035
        U.sphere(f'wardrobe_knob_{i}', 0.014, loc=(kx, y0 - 0.036, 1.05), coll=coll, mat=M['brass'], segs=16, rings=8)


def seven_segments(cx, cz, w=0.024, h=0.045, t=0.0056, slant=0.10):
    """The seven bars of one figure, as rectangles (x0, x1, z0, z1), and which of them each number lights."""
    g = 0.0012
    hw, hh = w / 2, h / 2
    seg = {'a': (-hw + t / 2 + g, hw - t / 2 - g, hh - t, hh), 'd': (-hw + t / 2 + g, hw - t / 2 - g, -hh, -hh + t),
           'g': (-hw + t / 2 + g, hw - t / 2 - g, -t / 2, t / 2),
           'b': (hw - t, hw, t / 2 + g, hh - t / 2 - g), 'c': (hw - t, hw, -hh + t / 2 + g, -t / 2 - g),
           'f': (-hw, -hw + t, t / 2 + g, hh - t / 2 - g), 'e': (-hw, -hw + t, -hh + t / 2 + g, -t / 2 - g)}
    return {k: (cx + a, cx + b, cz + c, cz + d) for k, (a, b, c, d) in seg.items()}, slant


DIGITS = {0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgecd', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg'}


def clock(coll, M):
    """The clock on the dresser, turned towards your pillow. Returns its lights: {('h'|'t'|'u', segment): object} and
    the two dots of the colon, each lit by its own "on" property."""
    root = bpy.data.objects.new('clock', None)
    U.link(root, coll)
    root.location = CLOCK
    to_eye = Vector((ST.EYE[0] - CLOCK[0], ST.EYE[1] - CLOCK[1]))
    root.rotation_euler = (0.0, 0.0, math.atan2(to_eye.x, -to_eye.y))
    W, D, H = 0.168, 0.062, 0.084
    body = U.box('clock_body', (W, D, H), loc=(0, 0, H / 2), coll=coll, mat=M['clock_body'], bevel=0.008)
    body.parent = root
    face = U.box('clock_face', (W - 0.018, 0.002, H - 0.018), loc=(0, -D / 2 - 0.0005, H / 2), coll=coll, mat=M['clock_face'], bevel=0.0008)
    face.parent = root
    yf = -D / 2 - 0.0021
    leds = {}

    def bar(name, x0, x1, z0, z1, slant):
        bm = bmesh.new()
        vs = [bm.verts.new((x + slant * (z - H / 2), yf, z)) for x, z in ((x0, z0), (x1, z0), (x1, z1), (x0, z1))]
        bm.faces.new(vs)
        ob = U.mesh_obj(name, bm, coll, M['led'])
        ob.parent = root
        ob['on'] = 1.0
        ob.visible_shadow = False
        return ob
    for key, cx in (('h', -0.044), ('t', 0.006), ('u', 0.040)):
        segs, sl = seven_segments(cx, H / 2)
        for s, (x0, x1, z0, z1) in segs.items():
            leds[(key, s)] = bar(f'led_{key}_{s}', x0, x1, z0, z1, sl)
    for i, z in enumerate((H / 2 + 0.0095, H / 2 - 0.0095)):
        leds[('colon', i)] = bar(f'led_colon_{i}', -0.0215, -0.0155, z - 0.003, z + 0.003, 0.10)
    glow = U.area_light('clock_glow', 0.10, 0.012, (1.0, 0.05, 0.02), (0, -D / 2 - 0.004, H / 2), (math.radians(90), 0, 0), coll=coll, size_y=0.04)
    glow.parent = root
    return root, leds, glow


def dresser(coll, M):
    W = M['wood_dark']
    x0, x1, y0, y1 = 1.30, XR - 0.02, 1.05, 2.05
    wbox('dresser_body', x0, x1, y0, y1, 0.07, 0.80, coll, W, bevel=0.003)
    wbox('dresser_top', x0 - 0.02, x1, y0 - 0.02, y1 + 0.02, 0.80, 0.825, coll, W, bevel=0.006)
    for x, y in ((x0 + 0.04, y0 + 0.05), (x0 + 0.04, y1 - 0.05), (x1 - 0.04, y0 + 0.05), (x1 - 0.04, y1 - 0.05)):
        U.cylinder('dresser_foot', 0.022, 0.07, loc=(x, y, 0.035), coll=coll, mat=W, verts=12)
    for i, (z0, z1) in enumerate(((0.105, 0.315), (0.345, 0.555), (0.585, 0.775))):
        wbox(f'drawer_{i}', x0 - 0.016, x0, y0 + 0.03, y1 - 0.03, z0, z1, coll, W, bevel=0.004)
        for y in (y0 + 0.24, y1 - 0.24):
            U.sphere(f'drawer_knob_{i}', 0.015, loc=(x0 - 0.030, y, 0.5 * (z0 + z1)), coll=coll, mat=M['brass'], segs=16, rings=8)
    # a lamp that is off, and a book
    lx, ly = 1.52, 1.87
    U.lathe('lamp_base', [(0.055, 0.0), (0.058, 0.012), (0.030, 0.030), (0.018, 0.06), (0.024, 0.12), (0.012, 0.19), (0.010, 0.26)], coll=coll, mat=M['brass'], segments=32, loc=(lx, ly, 0.825))
    sh = U.lathe('lamp_shade', [(0.125, 0.0), (0.075, 0.17)], coll=coll, mat=M['shade'], segments=48, loc=(lx, ly, 1.045))
    sh.modifiers.new('thick', 'SOLIDIFY').thickness = 0.002
    bk = U.box('book', (0.135, 0.20, 0.030), loc=(1.50, 1.24, 0.842), coll=coll, mat=M['book'], bevel=0.002, rot=(0, 0, math.radians(11)))
    U.box('book_pages', (0.127, 0.202, 0.024), loc=(1.497, 1.241, 0.842), coll=coll, mat=M['pages'], rot=(0, 0, math.radians(11)))
    return bk


def pendant(coll, M):
    px, py = -0.15, 1.72
    U.cylinder('rose', 0.055, 0.03, loc=(px, py, ZC - 0.015), coll=coll, mat=M['white_plastic'], verts=32, bevel=0.006)
    U.cylinder('flex', 0.003, 0.28, loc=(px, py, ZC - 0.17), coll=coll, mat=M['white_plastic'], verts=8)
    sh = U.lathe('pendant_shade', [(0.205, 0.0), (0.205, 0.24)], coll=coll, mat=M['shade'], segments=64, loc=(px, py, ZC - 0.50))
    sh.modifiers.new('thick', 'SOLIDIFY').thickness = 0.002
    U.sphere('bulb', 0.03, loc=(px, py, ZC - 0.36), coll=coll, mat=M['white_plastic'], segs=16, rings=10)
    U.cylinder('lampholder', 0.018, 0.06, loc=(px, py, ZC - 0.31), coll=coll, mat=M['white_plastic'], verts=16)


def gown(coll, M):
    """The dressing gown on its hook: it hangs from its collar, shoulders and all, like someone standing against the
    wall. Returns the object to swing (about y, through the hook)."""
    root = bpy.data.objects.new('gown', None)
    U.link(root, coll)
    root.location = HOOK
    root.rotation_mode = 'XYZ'
    hook = U.curve_tube('hook', [Vector((HOOK[0], YF, HOOK[2] + 0.02)), Vector((HOOK[0], YF - 0.04, HOOK[2] + 0.005)), Vector((HOOK[0], YF - 0.05, HOOK[2] + 0.04))], 0.004, coll=coll, mat=M['brass'])
    wbox('hook_plate', HOOK[0] - 0.02, HOOK[0] + 0.02, YF - 0.004, YF, HOOK[2] - 0.03, HOOK[2] + 0.05, coll, M['brass'], bevel=0.002)
    rnd = random.Random(11)
    L, nv, nu = 1.24, 70, 96
    ph = [rnd.uniform(0, 6.28) for _ in range(6)]

    def body(v, a):
        """Half-width and half-depth of the gown, v down its length (0 at the hook), with its folds."""
        s = U.smooth(v / 0.15)
        hw = 0.028 + 0.175 * s - 0.022 * math.exp(-((v - 0.42) / 0.10) ** 2) + 0.035 * U.smooth((v - 0.55) / 0.45)
        hd = 0.030 + 0.045 * s + 0.012 * v
        f = 0.25 * U.smooth((v - 0.10) / 0.30) * (0.6 + 0.4 * v)
        k = 1.0 + f * (0.55 * math.sin(6 * a + ph[0] + 1.5 * v) + 0.45 * math.sin(11 * a + ph[1] - 2.0 * v)) * (0.5 + 0.5 * abs(math.sin(a)))
        return hw * k, hd * (1.0 + 0.6 * f * math.sin(5 * a + ph[2]))
    bm = bmesh.new()
    rings = []
    for j in range(nv + 1):
        v = j / nv
        ring = []
        for i in range(nu):
            a = 2 * math.pi * i / nu
            hw, hd = body(v, a)
            sag = 0.035 * U.smooth(v / 0.15) * (1 - math.cos(a)) * 0.0
            ring.append(bm.verts.new((hw * math.sin(a), -hd - 0.012 + hd * math.cos(a), -L * v - 0.03 * U.smooth(v / 0.12) * abs(math.sin(a)) + sag)))
        rings.append(ring)
    for j in range(nv):
        for i in range(nu):
            i2 = (i + 1) % nu
            bm.faces.new((rings[j][i], rings[j][i2], rings[j + 1][i2], rings[j + 1][i]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])
    # the sleeves, hanging empty at its sides
    for side in (-1.0, 1.0):
        sl = []
        n2, m2 = 32, 28
        for j in range(m2 + 1):
            v = j / m2
            ring = []
            cx = side * (0.165 + 0.035 * v)
            cz = -0.14 - 0.60 * v
            r = 0.050 + 0.018 * v
            for i in range(n2):
                a = 2 * math.pi * i / n2
                k = 1.0 + 0.22 * math.sin(3 * a + ph[3] + side) * U.smooth(v / 0.3)
                ring.append(bm.verts.new((cx + r * k * math.sin(a) * 0.85, -0.06 - 0.02 * v + r * k * math.cos(a) * 0.62, cz)))
            sl.append(ring)
        for j in range(m2):
            for i in range(n2):
                i2 = (i + 1) % n2
                bm.faces.new((sl[j][i], sl[j][i2], sl[j + 1][i2], sl[j + 1][i]))
        bm.faces.new(sl[0][::-1])
        bm.faces.new(sl[-1])
    bm.normal_update()
    ob = U.mesh_obj('gown_cloth', bm, coll, M['gown'], smooth_shade=True)
    ob.parent = root
    # its belt, hanging from one loop
    for i, (x, l) in enumerate(((0.19, 0.52), (0.205, 0.40))):
        b = U.box(f'gown_belt_{i}', (0.035, 0.006, l), loc=(x, -0.075, -0.55 - l / 2), coll=coll, mat=M['gown'], bevel=0.002)
        b.parent = root
    return root


def hallway(coll, M):
    """What you can see through the door: the lamp on the far wall, a picture, a runner on the floor.
    Returns (the lamp's glass, its light)."""
    sx, sy, sz = SCONCE
    U.cylinder('sconce_plate', 0.048, 0.012, loc=(sx, HALL_Y - 0.006, sz - 0.10), coll=coll, mat=M['brass'], verts=32, rot=(math.radians(90), 0, 0), bevel=0.003)
    U.curve_tube('sconce_arm', [Vector((sx, HALL_Y - 0.01, sz - 0.10)), Vector((sx, sy - 0.01, sz - 0.125)), Vector((sx, sy, sz - 0.075))], 0.006, coll=coll, mat=M['brass'])
    U.lathe('sconce_cup', [(0.008, -0.085), (0.026, -0.075), (0.030, -0.058)], coll=coll, mat=M['brass'], segments=32, loc=(sx, sy, sz))
    glass = U.lathe('sconce_glass', [(0.028, -0.06), (0.040, -0.035), (0.052, 0.0), (0.066, 0.045), (0.078, 0.075), (0.081, 0.082)], coll=coll, mat=M['sconce_glass'], segments=48, loc=(sx, sy, sz))
    glass.modifiers.new('thick', 'SOLIDIFY').thickness = 0.003
    glass['glow'] = 1.0
    glass.visible_shadow = False
    lamp = U.point_light('hall_light', 190.0, (1.0, 0.64, 0.36), (sx, sy, sz + 0.01), radius=0.03, coll=coll)
    # a picture, and a runner
    px, pz = 1.22, 1.52
    wbox('picture_frame', px - 0.20, px + 0.20, HALL_Y - 0.022, HALL_Y, pz - 0.27, pz + 0.27, coll, M['wood_dark'], bevel=0.006)
    wbox('picture_mount', px - 0.17, px + 0.17, HALL_Y - 0.024, HALL_Y - 0.020, pz - 0.24, pz + 0.24, coll, M['pages'])
    wbox('picture', px - 0.12, px + 0.12, HALL_Y - 0.0255, HALL_Y - 0.0235, pz - 0.18, pz + 0.18, coll, M['picture'])
    rn = U.plane('runner', 0.74, 3.6, loc=(0.9, 0.5 * (YF + WT + HALL_Y), 0.006), rot=(0, 0, math.radians(90)), coll=coll, mat=M['rug'])
    return glass, lamp


def rug(coll, M):
    r = U.plane('rug', 1.25, 1.9, loc=(1.02, 2.72, 0.005), rot=(0, 0, math.radians(-4)), coll=coll, mat=M['rug'])
    r.modifiers.new('thick', 'SOLIDIFY').thickness = 0.009
    return r


def bough(pts, r0, rnd, depth, out, twigs=3):
    """One limb of the tree as a list of (point, radius), with smaller limbs growing off it."""
    out.append([(p, r0 * (1.0 - 0.75 * i / (len(pts) - 1))) for i, p in enumerate(pts)])
    if depth == 0:
        return
    for k in range(twigs):
        i = rnd.randint(1, len(pts) - 2)
        base = pts[i]
        along = (pts[i + 1] - pts[i - 1]).normalized()
        side = along.cross(Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-0.3, 1)))).normalized()
        d = (along * rnd.uniform(0.5, 1.0) + side * rnd.uniform(0.5, 1.1)).normalized()
        ln = (pts[-1] - pts[0]).length * rnd.uniform(0.35, 0.6)
        n = 6
        sub = [base]
        for j in range(1, n + 1):
            d = (d + Vector((rnd.uniform(-0.25, 0.25), rnd.uniform(-0.25, 0.25), rnd.uniform(-0.12, 0.22)))).normalized()
            sub.append(sub[-1] + d * ln / n)
        bough(sub, r0 * (1.0 - 0.75 * i / (len(pts) - 1)) * 0.62, rnd, depth - 1, out, twigs)


def tree(coll, M):
    """A bare tree in the street: some of its limbs cross the moon as you see it from the bed, and some stand between
    the street lamp and the window. Returns its limbs, each to be rocked a little by the wind."""
    rnd = random.Random(5)
    win = Vector((XL - WO, 0.5 * (WIN_Y0 + WIN_Y1), 0.5 * (WIN_Z0 + WIN_Z1)))
    limbs = []
    specs = []
    for k in range(3):                                   # between the moon and the window
        c = win - MOON * rnd.uniform(2.6, 3.6) + Vector((0, rnd.uniform(-0.8, 0.9), rnd.uniform(-0.1, 0.75)))
        specs.append((c, rnd.uniform(0.020, 0.030)))
    for k in range(8):                                   # between the street lamp and the window
        d = (win - STREET).normalized()
        c = win - d * rnd.uniform(1.8, 3.6) + Vector((0, rnd.uniform(-1.1, 1.1), rnd.uniform(-0.6, 0.6)))
        specs.append((c, rnd.uniform(0.020, 0.034)))
    trunk = Vector((-5.6, 4.6, -3.0))
    for n, (c, r0) in enumerate(specs):
        start = trunk + Vector((rnd.uniform(-0.3, 0.3), rnd.uniform(-0.3, 0.3), rnd.uniform(0.5, 2.0)))
        end = c + (c - start).normalized() * rnd.uniform(1.0, 1.8)
        pts = []
        for j in range(9):
            u = j / 8
            p = start.lerp(end, u) + Vector((0, 0, 0.5 * math.sin(math.pi * u))) + Vector((rnd.uniform(-0.12, 0.12), rnd.uniform(-0.12, 0.12), rnd.uniform(-0.1, 0.1))) * (1 if 0 < j < 8 else 0)
            pts.append(p)
        splines = []
        bough(pts, r0 * 2.2, rnd, 3, splines, twigs=5)
        cu = bpy.data.curves.new(f'limb_{n}', 'CURVE')
        cu.dimensions = '3D'
        cu.bevel_depth = 1.0
        cu.bevel_resolution = 2
        for sp_pts in splines:
            sp = cu.splines.new('POLY')
            sp.points.add(len(sp_pts) - 1)
            for q, (p, r) in zip(sp.points, sp_pts):
                q.co = (p.x - start.x, p.y - start.y, p.z - start.z, 1.0)
                q.radius = max(r, 0.0025)
        ob = bpy.data.objects.new(f'limb_{n}', cu)
        U.link(ob, coll)
        ob.location = start
        ob.rotation_mode = 'XYZ'
        cu.materials.append(M['bark'])
        limbs.append(ob)
    return limbs


def lights(coll):
    """The moon, the street lamp, and a car's headlights. (The hall light is made with the hallway.)"""
    md = bpy.data.lights.new('moon', 'SUN')
    md.energy = 0.55
    md.color = (0.56, 0.70, 1.0)
    md.angle = math.radians(0.9)
    moon = bpy.data.objects.new('moon', md)
    U.link(moon, coll)
    moon.rotation_euler = MOON.to_track_quat('-Z', 'Y').to_euler()
    win = Vector((XL - WO, 0.5 * (WIN_Y0 + WIN_Y1), 0.5 * (WIN_Z0 + WIN_Z1)))
    aim = (win - STREET)
    street = U.spot_light('street_lamp', 1500.0, (1.0, 0.50, 0.16), STREET, aim.to_track_quat('-Z', 'Y').to_euler(), angle=math.radians(24), blend=0.3, radius=0.04, coll=coll)
    car = U.spot_light('car', 0.0, (1.0, 0.93, 0.80), (-9.0, 0.0, -2.2), (0, 0, 0), angle=math.radians(30), blend=0.5, radius=0.22, coll=coll)
    car.rotation_mode = 'XYZ'
    # the night sky itself, through the window: a little cold light with no direction to it
    sky = U.area_light('skylight', WIN_Y1 - WIN_Y0 - 0.1, 3.0, (0.42, 0.55, 1.0), (XL - 0.02, 0.5 * (WIN_Y0 + WIN_Y1), 0.5 * (WIN_Z0 + WIN_Z1)),
                       (0, math.radians(-90), 0), coll=coll, size_y=WIN_Z1 - WIN_Z0 - 0.1)
    return moon, street, car


def car_pose(car, u):
    """A car going by below: u from 0 to 1 along the street. Its lamps swing their light across your ceiling."""
    win = Vector((XL - WO, 0.5 * (WIN_Y0 + WIN_Y1), 0.5 * (WIN_Z0 + WIN_Z1)))
    pos = Vector((-9.5, U.lerp(-13.0, 17.0, u), -2.3))
    car.location = pos
    car.rotation_euler = (win - pos).to_track_quat('-Z', 'Y').to_euler('XYZ', car.rotation_euler)
    return 1250.0 * U.smooth(U.inv(0.0, 0.25, u)) * (1.0 - U.smooth(U.inv(0.7, 1.0, u)))


def world(strength=1.0):
    """The night sky you can see a piece of: darker overhead, a little town glow low down."""
    w = bpy.data.worlds.new('night')
    w.use_nodes = True
    nt = w.node_tree
    bg = nt.nodes['Background']
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sp = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(tc.outputs['Generated'], sp.inputs[0])
    rp = nt.nodes.new('ShaderNodeValToRGB')
    cr = rp.color_ramp
    cr.elements[0].position, cr.elements[0].color = 0.0, (0.030, 0.026, 0.030, 1.0)
    cr.elements[1].position, cr.elements[1].color = 1.0, (0.004, 0.008, 0.022, 1.0)
    e = cr.elements.new(0.18)
    e.color = (0.012, 0.020, 0.045, 1.0)
    nt.links.new(sp.outputs[2], rp.inputs[0])
    nt.links.new(rp.outputs[0], bg.inputs[0])
    bg.inputs[1].default_value = strength
    return w


def build(coll, M):
    """Everything that stands in the room. Returns what build.py animates."""
    shell(coll, M)
    d, handle = door(coll, M)
    window(coll, M)
    curtains(coll, M)
    wardrobe(coll, M)
    dresser(coll, M)
    pendant(coll, M)
    rug(coll, M)
    g = gown(coll, M)
    ck, leds, glow = clock(coll, M)
    glass, lamp = hallway(coll, M)
    fan_glass, fan = fanlight(coll, M)
    limbs = tree(coll, M)
    moon, street, car = lights(coll)
    return dict(door=d, handle=handle, gown=g, clock=ck, leds=leds, clock_glow=glow, sconce_glass=glass, hall_light=lamp,
                limbs=limbs, moon=moon, street=street, car=car, fan_glass=fan_glass, fanlight=fan)