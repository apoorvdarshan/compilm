# The cameras: one per shot, every position, aim, lens and focus a function of film time.
import math
import bpy
from mathutils import Vector
from . import util as U
from . import story as ST
from . import city as CT
from . import fx as FX

F = ST.F
T = CT.TREE


def hand(t, amp, seed, freq=0.5):
    return Vector((U.fbm(t * freq, seed) * amp, U.fbm(t * freq, seed + 5) * amp, U.fbm(t * freq, seed + 9) * amp * 0.6))


def make_cam(name, coll):
    cd = bpy.data.cameras.new(name)
    cd.sensor_width = 36.0
    cd.clip_start = 0.01
    cd.clip_end = 3000.0
    ob = bpy.data.objects.new(name, cd)
    U.link(ob, coll)
    return ob


def build(coll, ctx):
    """ctx: things the cameras follow (the seed's path, the second key's path, the tower that falls)."""
    S = {}

    def s1(t):          # down the east street at eye height, slowly, towards the junction
        u = U.smooth(U.inv(0.0, 7.0, t))
        pos = Vector((62.0, -2.6, 1.55)).lerp(Vector((50.0, -2.9, 1.65)), u) + hand(t, 0.02, 1)
        return pos, T + Vector((2.0, 1.5, 6.0)), 32, 40.0, 8.0

    def s2(t):          # with the falling key, from below it: the wing turning against the sky and the light that broke through
        p = ctx['seed_at'](t)
        land = U.smooth(U.inv(11.2, 12.4, t))
        off = Vector((0.34, 0.14, -0.17)).lerp(Vector((0.3, 0.1, 0.04)), land)
        pos = p + off + hand(t, 0.004, 2, 1.0)
        pos.z = max(pos.z, CT.TREE.z + 0.03)
        return pos, p, 85, (p - pos).length, 4.0

    def s3(t):          # low at the crack, looking down the street: the seed splits and the first leaves open
        u = U.smooth(U.inv(13.0, 22.0, t))
        pos = T + Vector((-0.42, -0.16, 0.07)).lerp(Vector((-0.55, -0.2, 0.17)), u)
        tgt = T + Vector((0.0, 0.0, 0.03)).lerp(Vector((0.0, 0.0, 0.18)), U.smooth(U.inv(15.0, 22.0, t)))
        return pos, tgt, 50, (tgt - pos).length, 3.2

    def s4(t):          # a little back and low, the street running away behind it: the sapling through its years
        u = U.smooth(U.inv(22.0, 30.0, t))
        pos = T + Vector((-1.25, -0.5, 0.32)).lerp(Vector((-2.6, -1.0, 0.75)), u) + hand(t, 0.01, 4)
        tgt = T + Vector((0.0, 0.0, 0.45)).lerp(Vector((0.0, 0.0, 1.3)), u)
        return pos, tgt, 35, (tgt - pos).length, 5.6

    def s5(t):          # from the street, the low sun behind us: the decades raise it into a tree against the lit towers
        u = U.smooth(U.inv(30.0, 36.0, t))
        pos = (T + Vector((-5.0, 4.0, 1.0))).lerp(T + Vector((-12.5, 8.0, 1.6)), u)
        tgt = T + Vector((0.0, 0.0, 1.4)).lerp(Vector((0.0, 0.0, 5.2)), u)
        return pos, tgt, 24, (tgt - pos).length, 8.0

    def s6(t):          # the storm: from the south-east corner, the tree thrashing against the last light, the tower behind
        u = U.smooth(U.inv(36.0, 42.0, t))
        pos = Vector((8.5, -13.5, 1.8)).lerp(Vector((7.6, -12.6, 1.9)), u) + hand(t, 0.03, 6, 2.0)
        return pos, T + Vector((-1.5, 1.0, 6.5)), 24, 20.0, 8.0

    def s7(t):          # further back: the tower beyond the tree gives way
        u = U.smooth(U.inv(42.0, 48.0, t))
        tw = ctx['falls_at']
        pos = Vector((4.5, -30.0, 2.4)).lerp(Vector((4.0, -28.5, 2.6)), u) + hand(t, 0.04, 7, 2.0)
        return pos, (T + Vector((0, 0, 7.0))).lerp(tw + Vector((0, 0, 20.0)), 0.6), 24, 30.0, 8.0

    def s8(t):          # the centuries: rising up and back over the junction
        u = U.ease_in_out(U.inv(48.0, 64.0, t))
        h = 1 - (1 - U.inv(48.0, 64.0, t)) ** 2                                       # it rises first, then draws back
        pos = Vector((12.0 + 50.0 * u, -1.5 - 1.5 * u, 3.0 + 63.0 * h))              # up over the east street, clear of the towers
        tgt = (T + Vector((0, 0, 5.0))).lerp(T + Vector((-4.0, 2.0, 0.0)), u)
        return pos, tgt, U.lerp(26, 22, u), (tgt - pos).length, 11.0

    def s9(t):          # a thousand years on: from the edge of its clearing, the giant against the light, rays through the mist
        u = U.smooth(U.inv(64.0, 76.0, t))
        pos = (T + Vector((15.0, 8.5, 1.5))).lerp(T + Vector((12.5, 7.0, 1.9)), u) + hand(t, 0.01, 9)
        tgt = T + Vector((0.0, 0.0, 9.0 + 2.5 * u))
        return pos, tgt, 22, (T - pos).length, 8.0

    def s10(t):         # in the gold crown: a new key lets go and spins down through the light
        p = ctx['key2_at'](t)
        pos = p + Vector((0.58, 0.26, 0.06)) + hand(t, 0.004, 10, 1.0)        # looking into the low sun: the wing glows
        return pos, p, 75, (p - pos).length, 3.2

    def s11(t):         # the title
        return Vector((0.0, -6.0, -300.0)), Vector((0.0, 0.0, -300.0)), 50, 6.0, 16.0

    fns = {'S1_street': s1, 'S2_fall': s2, 'S3_sprout': s3, 'S4_seasons': s4, 'S5_growth': s5, 'S6_storm': s6, 'S7_tower': s7,
           'S8_ages': s8, 'S9_forest': s9, 'S10_key': s10, 'S11_title': s11}
    sc = bpy.context.scene
    for name, a, b in ST.SHOTS:
        cam = make_cam(name, coll)
        cam.rotation_mode = 'XYZ'
        cam.data.dof.use_dof = True
        prev = None
        for f in range(max(1, F(a) - 1), F(b) + 2):
            t = (f - 1) / ST.FPS
            pos, tgt, lens, fd, fs = fns[name](t)
            q = (tgt - pos).to_track_quat('-Z', 'Y')
            e = q.to_euler('XYZ', prev) if prev is not None else q.to_euler('XYZ')
            prev = e.copy()
            cam.location = pos
            cam.rotation_euler = e
            cam.data.lens = lens
            cam.data.dof.focus_distance = max(0.02, fd)
            cam.data.dof.aperture_fstop = fs
            cam.keyframe_insert('location', frame=f)
            cam.keyframe_insert('rotation_euler', frame=f)
            cam.data.keyframe_insert('lens', frame=f)
            cam.data.dof.keyframe_insert('focus_distance', frame=f)
            cam.data.dof.keyframe_insert('aperture_fstop', frame=f)
        if name in ('S2_fall', 'S3_sprout', 'S10_key'):
            cam.data.clip_start = 0.002
        m = sc.timeline_markers.new(name, frame=F(a) if a > 0 else 1)
        m.camera = cam
    sc.camera = bpy.data.objects['S1_street']
    r = sc.render
    for name, a, b in ST.SHOTS:
        r.motion_blur_shutter = 0.5 if name in ('S1_street', 'S2_fall', 'S6_storm', 'S7_tower', 'S9_forest', 'S10_key') else 0.02
        r.keyframe_insert('motion_blur_shutter', frame=F(a) if a > 0 else 1)
        r.keyframe_insert('motion_blur_shutter', frame=F(b) - 1)
    return S


def title(M, fonts, coll):
    """White on black, far below the city in a box of its own: the title, the studio, the credit."""
    from .nodes import new as new_mat
    m, g = new_mat('title_white')
    em = g.node('ShaderNodeEmission', Color=(0.92, 0.94, 1.0), Strength=g.attr('glow', 'OBJECT').outputs['Fac'])
    g.output(em)
    mb, gb = new_mat('title_black')
    gb.output(gb.bsdf(base=(0.0, 0.0, 0.0), rough=1.0))
    box = U.box('title_box', (40.0, 40.0, 40.0), loc=(0.0, 0.0, -300.0), coll=coll, mat=mb)
    for f in box.data.polygons:
        f.flip() if False else None
    bm_flip = box.data
    for p in bm_flip.polygons:
        p.flip()
    items = []
    for (txt, font, size, z) in (('seed', 'regular', 1.05, 0.25), ('a Compilm film', 'regular', 0.17, -0.62), ('made entirely in code by Claude Opus 5.5', 'regular', 0.13, -0.92)):
        ob = U.text(f'title_{len(items)}', txt, fonts[font], size, loc=(0.0, 0.0, -300.0 + z), rot=(math.pi / 2, 0, 0), coll=coll, mat=m, align='CENTER')
        items.append(ob)
    a = 84.0
    for k, ob in enumerate(items):
        t_in = a + 0.6 + 0.9 * k
        for (tt, gl) in ((a, 0.0), (t_in, 0.0), (t_in + 1.2, 1.0), (89.2, 1.0), (89.95, 0.0)):
            ob['glow'] = gl
            ob.keyframe_insert('["glow"]', frame=F(tt))
    return items
