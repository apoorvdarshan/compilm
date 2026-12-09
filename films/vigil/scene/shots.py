# Cameras: one per shot, each a function of time (position, target, lens, f-stop, focus point), bound to
# timeline markers so the film is cut before a frame is rendered. The end title has its own black set.
import math
import bpy
from mathutils import Vector
from . import util as U
from .anim import SHOTS, T, F, FPS

SENSOR = 36.0


def make_cam(name, coll):
    cd = bpy.data.cameras.new(name)
    cd.sensor_width = SENSOR
    cd.dof.use_dof = True
    cd.clip_start = 0.01
    cd.clip_end = 400
    ob = bpy.data.objects.new(name, cd)
    U.link(ob, coll)
    return ob


def hand(t, amp, seed, freq=0.5):
    """Handheld drift: slow, small, never the same twice."""
    return Vector((U.fbm(t * freq, seed) * amp, U.fbm(t * freq, seed + 5) * amp, U.fbm(t * freq, seed + 9) * amp * 0.6))


def build(ch, FX, coll):
    R = ch.R
    sc = bpy.context.scene
    spout = FX['spout']

    def joint_at(name, t):
        ch.apply_pose(t)
        bpy.context.view_layer.update()
        return R.J[name].matrix_world.copy()

    shots = {}

    def s01(t):
        u = U.smooth(U.inv(0.0, 4.5, t))
        pos = spout + Vector((2.6, -2.5, -0.9)).lerp(Vector((2.3, -2.2, -0.8)), u) + hand(t, 0.02, 1)
        tgt = spout + Vector((0.0, 0.35, -0.35))
        return pos, tgt, 50, 2.8, spout
    shots['S01_pour'] = s01

    def s02(t):
        u = U.smooth(U.inv(4.5, 9.5, t))
        pos = Vector((6.4, -12.6, 2.0)).lerp(Vector((5.3, -10.6, 2.25)), u) + hand(t, 0.04, 2, 0.3)
        tgt = Vector((-0.4, 0.8, 2.3))
        return pos, tgt, 38, 8.0, Vector((0, 0, 1.4))
    shots['S02_hall'] = s02

    def s03(t):
        u = U.smooth(U.inv(9.5, 12.4, t))
        up = U.smooth(U.inv(10.9, 12.2, t))
        pos = Vector((0.95, -1.75, 0.60)).lerp(Vector((0.72, -1.58, 0.72)), u) + hand(t, 0.008, 3)
        tgt = Vector((0.04, -0.06, 0.55)).lerp(Vector((0.04, -0.06, 1.0)), up)
        return pos, tgt, 40, 2.8, tgt
    shots['S03_boots'] = s03

    def s04(t):
        u = U.smooth(U.inv(12.4, 16.4, t))
        pos = Vector((-1.6, -2.6, 1.70)).lerp(Vector((-1.28, -2.28, 1.95)), u) + hand(t, 0.01, 4)
        tgt = Vector((0, 0, 1.72)).lerp(Vector((0, 0, 1.95)), u)
        return pos, tgt, 45, 4.0, tgt
    shots['S04_torso'] = s04

    def s05(t):
        u = U.smooth(U.inv(16.4, 19.4, t))
        sh = R.J['shoulder_L'].matrix_world.translation
        pos = Vector((1.60, -1.50, 2.78)).lerp(Vector((1.38, -1.30, 2.62)), u) + hand(t, 0.008, 5)
        tgt = sh + Vector((0.14, 0.0, -0.02))
        return pos, tgt, 60, 4.0, tgt
    shots['S05_shoulder'] = s05

    def s06(t):
        u = U.smooth(U.inv(19.4, 22.0, t))
        w = R.J['wrist_L'].matrix_world.translation
        pos = Vector((1.28, -1.28, 1.36)).lerp(Vector((1.16, -1.16, 1.42)), u) + hand(t, 0.006, 6)
        tgt = w + Vector((0.0, 0.0, -0.10))
        return pos, tgt, 55, 3.2, tgt
    shots['S06_hands'] = s06

    def s07(t):
        u = U.smooth(U.inv(22.0, 26.4, t))
        head = R.J['head'].matrix_world.translation
        pos = Vector((0.55, -2.30, 1.22)).lerp(Vector((0.42, -2.05, 1.30)), u) + hand(t, 0.008, 7)
        tgt = head + Vector((0, -0.05, 0.25 - 0.12 * U.smooth(U.inv(22.0, 24.4, t))))
        return pos, tgt, 35, 4.0, head
    shots['S07_helm'] = s07

    def s08(t):
        hm = joint_at('head', t)
        visor = hm @ Vector((0.0, -0.215, 0.14))
        face = (hm.to_3x3() @ Vector((0, -1, 0))).normalized()
        d = U.lerp(0.62, 0.46, U.smooth(U.inv(26.4, 30.0, t)))
        pos = visor + face * d + Vector((0.07, 0.0, -0.04)) + hand(t, 0.002, 8, 0.7)
        return pos, visor, 85, 2.0, visor
    shots['S08_visor'] = s08

    def s09(t):
        u = U.smooth(U.inv(30.0, 33.5, t))
        pos = Vector((0.28, -4.5, 0.92)).lerp(Vector((0.20, -3.7, 1.04)), u) + hand(t, 0.01, 9)
        tgt = Vector((0, 0, 1.72)).lerp(Vector((0, 0, 1.98)), u)
        return pos, tgt, 30, 4.0, Vector((0, 0, 1.9))
    shots['S09_lift'] = s09

    cams = {}
    for name, t0, t1 in SHOTS:
        if name == 'S10_title':
            continue
        cam = make_cam(name, coll)
        cams[name] = cam
        fn = shots[name]
        f0, f1 = max(1, F(t0) - 1), F(t1) + 1
        for f in range(f0, f1 + 1):
            t = (f - 1) / FPS
            pos, tgt, lens, fstop, focus = fn(t)
            d = tgt - pos
            cam.location = pos
            cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
            cam.data.lens = lens
            cam.data.dof.aperture_fstop = fstop
            cam.data.dof.focus_distance = max(0.05, (focus - pos).dot(d.normalized()))
            cam.keyframe_insert('location', frame=f)
            cam.keyframe_insert('rotation_euler', frame=f)
            cam.data.keyframe_insert('lens', frame=f)
            cam.data.dof.keyframe_insert('aperture_fstop', frame=f)
            cam.data.dof.keyframe_insert('focus_distance', frame=f)
        m = sc.timeline_markers.new(name, frame=F(t0) if t0 > 0 else 1)
        m.camera = cam
    sc.camera = cams['S01_pour']
    ch.apply_pose(0.0)
    EXPOSURE = {'S01_pour': -0.4, 'S02_hall': 0.2, 'S03_boots': 0.2, 'S04_torso': 0.0, 'S05_shoulder': 0.1, 'S06_hands': 0.1,
                'S07_helm': 0.2, 'S08_visor': 0.0, 'S09_lift': 0.3, 'S10_title': 0.0}
    vs = sc.view_settings
    for name, t0, t1 in SHOTS:
        vs.exposure = EXPOSURE[name]
        vs.keyframe_insert('exposure', frame=F(t0) if t0 > 0 else 1)
        vs.keyframe_insert('exposure', frame=F(t1) - 1)
    return cams


def build_title(M, fonts, coll, cue):
    """End title on its own black set: a visor slit opens, then the name."""
    sc = bpy.context.scene
    O = Vector((1000, 0, 0))
    U.box('title_room', (6, 6, 6), loc=O, coll=coll, mat=M['pure_black'])
    t0 = T['cut']
    cam = make_cam('S10_title', coll)
    cam.location = O + Vector((0, -1.2, 0))
    cam.rotation_euler = (math.radians(90), 0, 0)
    cam.data.lens = 50
    cam.data.dof.use_dof = False
    m = sc.timeline_markers.new('S10_title', frame=F(t0))
    m.camera = cam
    # the slit: a thin bar that opens from the centre
    bar = U.box('title_slit', (1.0, 0.002, 0.0035), loc=O + Vector((0, 0, -0.045)), coll=coll, mat=M['title_ember'])
    for (tt, w, g) in ((t0, 0.001, 0.0), (t0 + 0.4, 0.001, 1.0), (t0 + 1.1, 0.36, 1.0), (t0 + 3.9, 0.36, 1.0), (t0 + 4.4, 0.36, 0.0)):
        bar.scale = (w, 1, 1)
        bar['glow'] = g
        bar.keyframe_insert('scale', frame=F(tt))
        bar.keyframe_insert('["glow"]', frame=F(tt))
    word = U.text('title_word', 'vigil', fonts['bold'], 0.13, loc=O + Vector((0, 0, -0.02)), rot=(math.radians(90), 0, 0), coll=coll,
                  mat=M['title_white'], align='CENTER')
    for (tt, g) in ((t0 + 1.0, 0.0), (t0 + 1.7, 1.0), (t0 + 3.9, 1.0), (t0 + 4.4, 0.0)):
        word['glow'] = g
        word.keyframe_insert('["glow"]', frame=F(tt))
    sub = U.text('title_sub', 'a Compilm film', fonts['regular'], 0.022, loc=O + Vector((0, 0, -0.095)), rot=(math.radians(90), 0, 0), coll=coll,
                 mat=M['title_grey'], align='CENTER')
    by = U.text('title_by', 'made entirely in code by Claude Opus 5.5', fonts['regular'], 0.022, loc=O + Vector((0, 0, -0.135)),
                rot=(math.radians(90), 0, 0), coll=coll, mat=M['title_grey'], align='CENTER')
    for ob, a in ((sub, 1.9), (by, 2.4)):
        for (tt, g) in ((t0 + a, 0.0), (t0 + a + 0.6, 1.0), (t0 + 3.9, 1.0), (t0 + 4.4, 0.0)):
            ob['glow'] = g
            ob.keyframe_insert('["glow"]', frame=F(tt))
    cue(t0 + 0.4, 'title_slit')
