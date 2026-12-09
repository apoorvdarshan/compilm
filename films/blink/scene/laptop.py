# The laptop: aluminium base, backlit keyboard, trackpad, lid with a glass screen and a live terminal.
import math
import bpy
from mathutils import Vector, Matrix
from . import util as U
from .materials import bind_screen_space

BASE = dict(w=0.310, d=0.215, h=0.0145)
POS = Vector((0.0, -0.02, 0.75))      # base centre on the desk
LID_TILT = math.radians(-18.0)        # lid leans back 18 degrees from vertical
SCREEN = dict(w=0.285, h=0.180, cz=0.111)  # display area, centre height on the lid
KEY_PITCH = 0.0187
KEY_CAP = 0.0158
FN_PITCH = 0.0106

# terminal grid
COLS = 80
CHAR_W = 0.003375
FONT_SIZE = CHAR_W / 0.6
LINE_H = 0.0071
TERM_X0 = -SCREEN['w'] / 2 + 0.0075   # left edge of column 0 (screen-local)
TERM_Y0 = SCREEN['h'] / 2 - 0.0125    # baseline of row 0 (screen-local)


def cell_local(col, row):
    """Screen-local (x, y) of the centre of a character cell."""
    return (TERM_X0 + (col + 0.5) * CHAR_W, TERM_Y0 - row * LINE_H + LINE_H * 0.30)


ROWS_LAYOUT = [
    # (row name, keys: (label, width units))
    ('fn', [('esc', 1.5)] + [(f'F{i}', 1) for i in range(1, 13)] + [('', 1)]),
    ('num', [('`', 1)] + [(str(i % 10), 1) for i in range(1, 11)] + [('-', 1), ('=', 1), ('del', 1.5)]),
    ('top', [('tab', 1.5)] + [(c, 1) for c in 'QWERTYUIOP[]\\']),
    ('home', [('caps', 1.75)] + [(c, 1) for c in "ASDFGHJKL;'"] + [('enter', 1.75)]),
    ('bottom', [('shift', 2.25)] + [(c, 1) for c in 'ZXCVBNM,./'] + [('shift', 2.25)]),
    ('space', [('fn', 1), ('ctrl', 1), ('alt', 1), ('', 1.25), ('', 5), ('', 1.25), ('alt', 1), ('', 1), ('', 1), ('', 1)]),
]


def build(M, fonts, coll):
    L = {}
    # ---------------------------------------------------------------- base
    base = U.box('laptop_base', (BASE['w'], BASE['d'], BASE['h']), loc=POS + Vector((0, 0, BASE['h'] / 2)), coll=coll, mat=M['aluminium'], bevel=0.0035, segments=5)
    top = POS.z + BASE['h']
    L['base'] = base
    L['top_z'] = top
    # keyboard well
    kb_depth = FN_PITCH + 5 * KEY_PITCH
    kb_back = POS.y + BASE['d'] / 2 - 0.026
    kb_front = kb_back - kb_depth
    well = U.box('kb_well', (14.5 * KEY_PITCH + 0.004, kb_depth + 0.004, 0.0006), loc=(POS.x, (kb_back + kb_front) / 2, top + 0.0001), coll=coll, mat=M['kb_well'], bevel=0.0012, segments=2)

    # ---------------------------------------------------------------- keys
    keys = {}
    key_h = 0.0011
    kb_left = POS.x - 14.5 * KEY_PITCH / 2
    y = kb_back
    for ri, (rname, row) in enumerate(ROWS_LAYOUT):
        pitch = FN_PITCH if rname == 'fn' else KEY_PITCH
        cap_d = pitch - (KEY_PITCH - KEY_CAP)
        cy = y - pitch / 2
        x = kb_left
        for label, wu in row:
            w = wu * KEY_PITCH - (KEY_PITCH - KEY_CAP)
            cx = x + wu * KEY_PITCH / 2
            name = f'key_{rname}_{label or "blank"}_{len(keys)}'
            k = U.box(name, (w, cap_d, key_h), loc=(cx, cy, top + 0.0006 + key_h / 2), coll=coll, mat=M['keycap'], bevel=0.0007, segments=3)
            k['glow'] = 0.0
            # backlight bleed ring just under the key
            ring = U.box(name + '_bl', (w + 0.0006, cap_d + 0.0006, 0.0003), loc=(cx, cy, top + 0.00045), coll=coll, mat=M['backlight'])
            ring['glow'] = 0.0
            ring.parent = None
            info = dict(obj=k, ring=ring, x=cx, y=cy, w=w, d=cap_d, top=top + 0.0006 + key_h, label=label, legend=None)
            if label:
                small = len(label) > 1 and not label.startswith('F') or label in ('↑↓',)
                size = 0.0026 if small else 0.0042
                if label.startswith('F') and len(label) > 1:
                    size = 0.0022
                lx = cx - w / 2 + 0.0018 if small else cx
                ly = cy - cap_d / 2 + 0.0018 if small else cy - size * 0.36
                align = 'LEFT' if small else 'CENTER'
                t = U.text(name + '_lg', label.lower() if small else label, fonts['regular'], size, loc=(lx - cx, ly - cy, key_h / 2 + 0.00005), coll=coll, mat=M['legend'], align=align, parent=k)
                t['glow'] = 0.0
                info['legend'] = t
            keys.setdefault(label, []).append(info)
            x += wu * KEY_PITCH
        y -= pitch
    L['keys'] = keys

    # ---------------------------------------------------------------- trackpad
    tp_w, tp_d = 0.120, 0.070
    tp_y = POS.y - BASE['d'] / 2 + 0.010 + tp_d / 2
    U.box('trackpad', (tp_w, tp_d, 0.0004), loc=(POS.x, tp_y, top + 0.0001), coll=coll, mat=M['trackpad'], bevel=0.0018, segments=3)

    # ---------------------------------------------------------------- lid (origin on the hinge)
    hinge = Vector((POS.x, POS.y + BASE['d'] / 2 - 0.004, top + 0.0012))
    lid = bpy.data.objects.new('lid', None)
    U.link(lid, coll)
    lid.location = hinge
    lid.rotation_euler = (LID_TILT, 0, 0)
    L['lid'] = lid
    lid_h = 0.212
    shell = U.box('lid_shell', (BASE['w'], 0.0055, lid_h), loc=(0, 0.00275, lid_h / 2), coll=coll, mat=M['aluminium'], bevel=0.003, segments=5)
    shell.parent = lid
    bezel = U.plane('bezel', BASE['w'] - 0.006, lid_h - 0.006, loc=(0, -0.0002, lid_h / 2), rot=(math.radians(90), 0, 0), coll=coll, mat=M['bezel'])
    bezel.parent = lid
    screen = U.plane('screen', SCREEN['w'], SCREEN['h'], loc=(0, -0.0004, SCREEN['cz']), rot=(math.radians(90), 0, 0), coll=coll, mat=M['screen'])
    screen.parent = lid
    screen['bright'] = 1.0
    L['screen'] = screen
    cam_dot = U.cylinder('webcam', 0.0009, 0.0003, loc=(0, -0.0004, lid_h - 0.0045), rot=(math.radians(90), 0, 0), coll=coll, mat=M['bezel'])
    cam_dot.parent = lid
    hinge_bar = U.cylinder('hinge', 0.0035, BASE['w'] - 0.04, loc=(0, 0.002, 0.0), rot=(0, math.radians(90), 0), coll=coll, mat=M['metal_dark'])
    hinge_bar.parent = lid
    # the terminal's faint light on the keyboard (a dark screen still glows a little)
    glow = U.area_light('screen_glow', SCREEN['w'], 0.9, (0.70, 0.78, 1.0), (0, -0.004, SCREEN['cz']), (math.radians(90), 0, 0), coll=coll, size_y=SCREEN['h'])
    glow.parent = lid
    # make sure parent matrices are evaluated before anyone asks for world positions
    bpy.context.view_layer.update()
    bind_screen_space(screen)

    # ---------------------------------------------------------------- terminal
    # A container on the screen surface: text and the 2D cursor live in its local XY plane.
    term = bpy.data.objects.new('terminal', None)
    U.link(term, coll)
    term.parent = lid
    term.location = (0, -0.0007, SCREEN['cz'])
    term.rotation_euler = (math.radians(90), 0, 0)
    L['term'] = term
    L['hinge'] = hinge
    L['lid_h'] = lid_h
    bpy.context.view_layer.update()
    return L


def term_to_world(L, x, y, z=0.0):
    """Screen-local (x right, y up, z out of the screen) -> world."""
    return L['term'].matrix_world @ Vector((x, y, z))


def screen_normal(L):
    return (L['term'].matrix_world.to_3x3() @ Vector((0, 0, 1))).normalized()


def add_text_line(L, M, fonts, row, col, body, mat_name, coll, name):
    x, _ = cell_local(col, row)
    x -= CHAR_W / 2
    y = TERM_Y0 - row * LINE_H
    t = U.text(name, body, fonts['regular'], FONT_SIZE, loc=(x, y, 0.0), coll=coll, mat=M[mat_name], parent=L['term'])
    t['glow'] = 0.0
    return t
