# Cameras: one per shot, bound to timeline markers. Focus follows whatever the shot is about.
import math
import bpy
from mathutils import Vector
from . import util as U
from . import laptop as LP
from . import room as RM
from .anim import SHOTS, T, F, FPS, HOME
from .character import SIZE

SENSOR = 36.0


def make_cam(name, coll):
    cd = bpy.data.cameras.new(name)
    cd.sensor_width = SENSOR
    cd.dof.use_dof = True
    cd.clip_start = 0.002
    cd.clip_end = 2000
    ob = bpy.data.objects.new(name, cd)
    U.link(ob, coll)
    return ob


def build(ch, coll):
    L = ch.L
    sc = bpy.context.scene
    SC = LP.term_to_world(L, 0, 0, 0)
    HC = ch.cell_world(*HOME)
    END_CELL = ch.cell_world(4, 17)
    n = ch.n
    KA = ch.key_top('A')

    def cursor_c(t):
        vis, p, q, s, g, e = ch.cursor_state(t)
        return p + (q @ Vector((0, 0, SIZE['h'] * 0.5 * s.z)))

    def hand(t, amp=0.002, seed=1, freq=0.6):
        return Vector((U.fbm(t * freq, seed) * amp, U.fbm(t * freq, seed + 5) * amp, U.fbm(t * freq, seed + 9) * amp * 0.6))

    shots = {}

    def s01(t):
        u = U.smooth(U.inv(0, 7.8, t))
        pos = Vector((0.34, -1.02, 1.20)).lerp(Vector((0.29, -0.90, 1.16)), u) + hand(t, 0.004)
        return pos, Vector((-0.02, 0.11, 0.885)), 35, 2.0, SC
    shots['S01_desk'] = s01

    def s02(t):
        u = U.smooth(U.inv(7.8, 10.5, t))
        tgt = HC + Vector((0.045, 0, 0.004))
        pos = HC + n * U.lerp(0.25, 0.20, u) + Vector((0.07, 0.0, 0.03)) + hand(t, 0.0012, 2)
        return pos, tgt, 50, 4.0, HC
    shots['S02_screen'] = s02

    def s03(t):
        # extreme macro on the prompt; pulls back as it pops out, then tilts down after it
        d = U.lerp(0.042, 0.050, U.smooth(U.inv(10.5, 14.3, t)))
        back = U.smooth(U.inv(T['pop'] - 0.05, T['pop'] + 0.25, t))
        d += 0.05 * back
        tgt = HC.copy()
        if t > T['pop']:
            tgt = HC.lerp(cursor_c(t), U.smooth(U.inv(T['pop'], 14.75, t)))
        pos = HC + n * d + Vector((0, 0, 0.004)) - Vector((0, 0, 0.03)) * U.smooth(U.inv(14.5, 14.75, t)) + hand(t, 0.0004, 3, 1.0)
        focus = HC if t < T['pop'] else cursor_c(t)
        return pos, tgt, 100, 9.0, focus
    shots['S03_macro'] = s03

    def s04(t):
        u = U.smooth(U.inv(14.75, 18.4, t))
        look_up = U.smooth(U.inv(17.8, 18.3, t))
        pos = KA + Vector((-0.05, -0.088, 0.020)) + Vector((0.008, 0.012, 0.0)) * u + hand(t, 0.0012, 4)
        tgt = KA + Vector((0.004, 0.0, 0.010 + 0.035 * look_up))
        return pos, tgt, 50, 4.0, cursor_c(t)
    shots['S04_landing'] = s04

    def s05(t):
        c = cursor_c(t)
        u = U.smooth(U.inv(18.4, 22.0, t))
        pos = Vector((0.065, -0.205, 0.862)).lerp(Vector((0.075, -0.19, 0.858)), u) + hand(t, 0.0015, 5)
        tgt = Vector((-0.03, 0.02, 0.79)).lerp(c, 0.3)
        return pos, tgt, 35, 5.6, c
    shots['S05_hops'] = s05
    shots['S05c_off'] = s05

    def s05b(t):
        # the screen as the hops type "hello"
        u = U.smooth(U.inv(20.25, 21.45, t))
        tgt = ch.cell_world(6, 12)
        pos = tgt + n * U.lerp(0.17, 0.15, u) + Vector((0.012, 0.0, 0.014)) + hand(t, 0.0006, 50)
        return pos, tgt, 50, 5.6, tgt
    shots['S05b_text'] = s05b

    def s06(t):
        c = cursor_c(t)
        u = U.smooth(U.inv(22.0, 27.05, t))
        # side-on: the cursor on the left, the mug's glossy wall (and its reflection) on the right
        pos = Vector((0.236, -0.175, 0.781)).lerp(Vector((0.234, -0.160, 0.779)), u) + hand(t, 0.0008, 6)
        tgt = Vector((0.236, -0.004, 0.769))
        if t < 22.6:  # catch it as it jumps down from the laptop
            tgt = c.lerp(tgt, U.smooth(U.inv(22.0, 22.6, t)))
        focus = c.lerp(Vector((0.224, -0.004, 0.76)), 0.5) if t > 23.0 else c
        return pos, tgt, 50, 8.0, focus
    shots['S06_mug'] = s06

    def s07(t):
        c = cursor_c(t)
        pen = ch.pen_state(t)[0]
        pos = Vector((0.32, -0.40, 0.84)) + hand(t, 0.0008, 7)
        tgt = Vector((0.19, -0.16, 0.755))
        focus = pen if T['bump'] < t < T['fall'] + 0.1 else c
        if t > T['bump'] and t < T['fall'] + 0.3:
            tgt = tgt.lerp(Vector((pen.x, pen.y, 0.758)), 0.5)
        return pos, tgt, 35, 9.0, focus
    shots['S07_pen'] = s07

    def s08(t):
        c = cursor_c(t)
        u = U.smooth(U.inv(31.6, 35.9, t))
        pos = Vector((0.16, -0.13, 0.80)).lerp(Vector((0.15, -0.09, 0.86)), u) + hand(t, 0.0015, 8)
        tgt = c + Vector((0, 0.02, 0.03))
        return pos, tgt, 32, 4.0, c
    shots['S08_climb'] = s08

    def s09(t):
        c = cursor_c(t)
        top = ch.L['lid'].matrix_world @ Vector((0.10, 0.00275, ch.L['lid_h']))
        u = U.smooth(U.inv(35.9, 40.55, t))
        pos = top + Vector((0.03, -0.14, 0.012)) + Vector((0.0, 0.05, 0.01)) * U.smooth(U.inv(T['leap'], T['sill'], t)) + hand(t, 0.0012, 9)
        tgt = top + Vector((-0.02, 0.40, 0.05))
        return pos, tgt, 32, 3.5, c
    shots['S09_top'] = s09

    def s10(t):
        c = cursor_c(t)
        pos = Vector((0.175, 0.385, 0.902)) + hand(t, 0.0008, 10)
        tgt = Vector((0.10, 0.52, 0.898)).lerp(c, 0.4)
        return pos, tgt, 32, 3.2, c
    shots['S10_gap'] = s10

    def s11(t):
        c = cursor_c(t)
        if t < T['jump']:
            pos = Vector((0.115, 0.522, 1.02)) + hand(t, 0.0008, 11)
            tgt = Vector((0.10, 1.40, 0.30))
            return pos, tgt, 24, 4.0, c
        # follow the dive and the swoop over the street
        v = ch.flight.vel(t)
        f = v.normalized() if v.length > 0.1 else Vector((0, 1, 0))
        chase = c - f * 0.22 + Vector((0, 0, 0.06))
        start = Vector((0.115, 0.522, 1.02))
        k = U.smooth(U.inv(T['jump'], 45.9, t))
        pos = start.lerp(chase, k) + hand(t, 0.004, 11, 1.2)
        tgt = c + f * 0.3 * k
        return pos, tgt, 28, 2.8, c
    shots['S11_ledge'] = s11

    def chase(t, back=0.22, up=0.05, side=0.0, lead=0.35, seed=12):
        c = cursor_c(t)
        v = ch.flight.vel(t)
        f = v.normalized() if v.length > 0.1 else Vector((0, 1, 0))
        r = f.cross(Vector((0, 0, 1)))
        r = r.normalized() if r.length > 1e-4 else Vector((1, 0, 0))
        pos = c - f * back + Vector((0, 0, up)) + r * side + hand(t, 0.006, seed, 1.5)
        return pos, c + f * lead, c

    def s12(t):
        side = 0.08 * math.sin(t * 0.7)
        pos, tgt, c = chase(t, 0.26, 0.11, side, 0.4, 12)
        tgt = tgt - Vector((0, 0, 0.16))  # keep the city in the frame, not just sky
        return pos, tgt, 28, 2.8, c
    shots['S12_roofs'] = s12

    def s13(t):
        c = cursor_c(t)
        u = U.smooth(U.inv(58.8, 63.0, t))
        pos = c + Vector((0.10 - 0.06 * u, -0.48 + 0.08 * u, 0.02 + 0.01 * u))
        tgt = c + Vector((0.0, 10.0, 0.35 + 0.25 * u))
        return pos, tgt, 40, 4.0, c
    shots['S13_dawn'] = s13

    def s14(t):
        pos, tgt, c = chase(t, 0.30, 0.07, 0.0, 0.5, 14)
        park = Vector((0.16, 1.35, 1.0))
        k = U.smooth(U.inv(66.6, 67.25, t))
        pos = pos.lerp(park, k)
        tgt = tgt.lerp(Vector((0.10, 0.50, 0.90)), k)
        return pos, tgt, 30, 2.8, c
    shots['S14_race'] = s14

    def s15(t):
        c = cursor_c(t)
        pos = Vector((0.085, -0.31, 0.965)) + hand(t, 0.0012, 15)
        tgt = Vector((-0.04, 0.10, 0.895)).lerp(c, 0.25)
        focus = c if t < T['dive'] + 0.1 else ch.cell_world(9, 12)
        return pos, tgt, 33, 4.5, focus
    shots['S15_home'] = s15

    def s16(t):
        if t < 72.7:
            u = U.smooth(U.inv(69.95, 72.7, t))
            pos = Vector((0.34, -1.02, 1.20)).lerp(Vector((0.31, -0.95, 1.18)), u) + hand(t, 0.004, 16)
            return pos, Vector((-0.02, 0.11, 0.885)), 35, 2.2, SC
        # close on the text: git status / world/
        u = U.smooth(U.inv(72.7, 75.6, t))
        tgt = ch.cell_world(9, 14)
        pos = tgt + n * U.lerp(0.22, 0.18, u) + Vector((0.025, 0.0, 0.02)) + hand(t, 0.0008, 17)
        return pos, tgt, 50, 5.6, tgt
    shots['S16_return'] = s16

    def s17(t):
        u = U.smooth(U.inv(75.6, 78.6, t))
        tgt = END_CELL + Vector((0.004, 0, 0.0))
        pos = END_CELL + n * U.lerp(0.075, 0.058, u) + Vector((0.006, 0, 0.004)) + hand(t, 0.0004, 18, 1.0)
        return pos, tgt, 100, 8.0, END_CELL
    shots['S17_wink'] = s17

    cams = {}
    for name, t0, t1 in SHOTS:
        if name == 'S18_title':
            continue
        cam = make_cam(name, coll)
        cams[name] = cam
        fn = shots[name]
        f0, f1 = max(1, F(t0) - 1), F(t1) + 1
        for f in range(f0, f1 + 1):
            t = (f - 1) / FPS
            pos, tgt, lens, fstop, focus = fn(t)
            cam.location = pos
            d = tgt - pos
            cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
            cam.data.lens = lens
            cam.data.dof.aperture_fstop = fstop
            cam.data.dof.focus_distance = max(0.003, (focus - pos).dot(d.normalized()))
            cam.keyframe_insert('location', frame=f)
            cam.keyframe_insert('rotation_euler', frame=f)
            cam.data.keyframe_insert('lens', frame=f)
            cam.data.dof.keyframe_insert('aperture_fstop', frame=f)
            cam.data.dof.keyframe_insert('focus_distance', frame=f)
        m = sc.timeline_markers.new(name, frame=F(t0) if t0 > 0 else 1)
        m.camera = cam
    sc.camera = cams['S01_desk']
    # per-shot exposure, like a camera operator would set it
    EXPOSURE = {'S01_desk': 0.6, 'S02_screen': 0.2, 'S03_macro': -0.3, 'S04_landing': 0.6, 'S05_hops': 0.9, 'S05b_text': 0.2, 'S05c_off': 0.9, 'S06_mug': 0.9,
                'S07_pen': 1.0, 'S08_climb': 0.5, 'S09_top': 0.4, 'S10_gap': 0.1, 'S11_ledge': 0.4, 'S12_roofs': 0.4,
                'S13_dawn': 0.2, 'S14_race': 0.4, 'S15_home': 0.5, 'S16_return': 0.4, 'S17_wink': -0.2, 'S18_title': 0.0}
    vs = sc.view_settings
    for name, t0, t1 in SHOTS:
        vs.exposure = EXPOSURE[name]
        vs.keyframe_insert('exposure', frame=F(t0) if t0 > 0 else 1)
        vs.keyframe_insert('exposure', frame=F(t1) - 1)
    return cams


def build_title(M, fonts, coll):
    """End title on its own black set, far from everything else."""
    from .materials import new as new_mat
    sc = bpy.context.scene
    O = Vector((1000, 0, 0))
    mb, g = new_mat('pure_black')
    g.output(g.bsdf(base=(0, 0, 0), rough=1.0, spec=0.0))
    U.box('title_room', (6, 6, 6), loc=O, coll=coll, mat=mb)
    for (nm, rgb, k) in (('title_white', (0.95, 0.96, 1.0), 2.2), ('title_grey', (0.35, 0.40, 0.55), 1.0), ('title_block', (0.80, 1.0, 0.92), 6.0)):
        m, g = new_mat(nm)
        em = g.node('ShaderNodeEmission', Color=rgb)
        g.link(g.math('MULTIPLY', g.attr('glow').outputs['Fac'], k), em.inputs['Strength'])
        g.output(em)
        M[nm] = m
    cam = make_cam('S18_title', coll)
    cam.location = O + Vector((0, -1.2, 0))
    cam.rotation_euler = (math.radians(90), 0, 0)
    cam.data.lens = 50
    cam.data.dof.use_dof = False
    m = sc.timeline_markers.new('S18_title', frame=F(78.6))
    m.camera = cam
    size = 0.16
    adv = size * 0.6
    word = 'blink'
    x0 = O.x - adv * 3
    letters = []
    times = [79.35, 79.52, 79.67, 79.86, 80.02]
    for i, ch in enumerate(word):
        t = U.text(f'title_{ch}{i}', ch, fonts['bold'], size, loc=(x0 + i * adv, O.y, O.z + 0.012), rot=(math.radians(90), 0, 0), coll=coll, mat=M['title_white'])
        t['glow'] = 0.0
        t.keyframe_insert('["glow"]', frame=F(times[i]) - 1)
        t['glow'] = 1.0
        t.keyframe_insert('["glow"]', frame=F(times[i]))
        t['glow'] = 1.0
        t.keyframe_insert('["glow"]', frame=F(82.6))
        t['glow'] = 0.0
        t.keyframe_insert('["glow"]', frame=F(83.6))
        letters.append(t)
    blk = U.plane('title_cursor', adv * 0.92, size * 1.0, coll=coll, mat=M['title_block'], rot=(math.radians(90), 0, 0))
    for f in range(F(78.6), F(84.0) + 1):
        t = (f - 1) / FPS
        k = sum(1 for x in times if t >= x)
        blk.location = (x0 + k * adv + adv * 0.5, O.y - 0.001, O.z + 0.012 + size * 0.36)
        last = times[k - 1] if k else 78.9
        since = t - last
        on = 1.0 if since < 0.5 else (0.0 if ((since - 0.5) % 1.0) < 0.5 else 1.0)
        if t < 78.95:
            on = 0.0
        on *= 1 - U.smooth(U.inv(82.8, 83.6, t))
        blk['glow'] = on
        blk.keyframe_insert('location', frame=f)
        blk.keyframe_insert('["glow"]', frame=f)
    sub = U.text('title_sub', 'a Compilm film', fonts['regular'], 0.024, loc=(O.x, O.y, O.z - 0.098), rot=(math.radians(90), 0, 0), coll=coll, mat=M['title_grey'], align='CENTER')
    for (tt, v) in ((80.4, 0.0), (81.1, 1.0), (82.9, 1.0), (83.6, 0.0)):
        sub['glow'] = v
        sub.keyframe_insert('["glow"]', frame=F(tt))
    by = U.text('title_by', 'made entirely in code by Claude Opus 5.5', fonts['regular'], 0.024, loc=(O.x, O.y, O.z - 0.140), rot=(math.radians(90), 0, 0), coll=coll, mat=M['title_grey'], align='CENTER')
    for (tt, v) in ((81.0, 0.0), (81.7, 1.0), (82.9, 1.0), (83.6, 0.0)):
        by['glow'] = v
        by.keyframe_insert('["glow"]', frame=F(tt))
    return times
