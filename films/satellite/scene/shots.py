# The cameras: one per shot, every position, aim, lens and focus a function of film time. The satellite sits at the
# origin, nadir-pointing; +Y is the direction of flight, +Z the zenith, the Earth's centre 6,771 km below.
import math
import bpy
from mathutils import Vector
from . import util as U
from . import story as ST

F = ST.F


def hand(t, amp, seed, freq=0.35):
    """A very slow drift, as a camera on a free-flying platform would have."""
    return Vector((U.fbm(t * freq, seed) * amp, U.fbm(t * freq, seed + 5) * amp, U.fbm(t * freq, seed + 9) * amp * 0.6))


def look(yaw, pitch):
    """Unit view direction: yaw degrees right of the direction of flight, pitch degrees above the horizontal."""
    y, p = math.radians(yaw), math.radians(pitch)
    return Vector((math.sin(y) * math.cos(p), math.cos(y) * math.cos(p), math.sin(p)))


def make_cam(name, coll):
    cd = bpy.data.cameras.new(name)
    cd.sensor_width = 36.0
    cd.clip_start = 0.02
    cd.clip_end = 30000.0
    ob = bpy.data.objects.new(name, cd)
    U.link(ob, coll)
    return ob


def dish_frame():
    """The dish's centre and its axis (towards the Earth) in world space, and a sideways vector."""
    d = bpy.data.objects['dish_root']
    bpy.context.view_layer.update()
    mw = d.matrix_world
    c = mw.translation.copy()
    axis = (mw.to_3x3() @ Vector((0, 0, 1))).normalized()
    side = axis.cross(Vector((0, 0, 1))).normalized()
    return c, axis, side


def build(coll, ctx=None):
    """Returns {shot name: fn(t) -> (position, target, lens, focus distance, f-stop)}.
    ctx: things the cameras follow ('last_at': where the last city is at time t)."""
    ctx = ctx or {}
    dc, da, ds = dish_frame()
    sat = Vector((0.0, 0.0, 0.0))

    def s1(t):          # the night side: looking ahead and down along the track, tilting up to the horizon
        u = U.smooth(U.inv(0.0, 8.0, t))
        pos = Vector((0.0, 60.0, 4.0)) + hand(t, 0.3, 1)
        d = look(-4.0 + 3.0 * u, U.lerp(-44.0, -17.0, u))
        return pos, pos + d * 100.0, 24.0, 1000.0, 16.0

    def s2(t):          # the approved look F, pushing in slowly
        u = U.smooth(U.inv(8.0, 16.0, t))
        d = look(5.0, -24.0)
        pos = Vector((-2.6, -8.5, 5.5)) - d * U.lerp(1.4, 0.0, u) + hand(t, 0.05, 2)
        return pos, pos + d * 10.0, 30.0, 9.5, 11.0

    def s3(t):          # beside the dish, the bus behind it, looking down past it at the cities it serves
        u = U.smooth(U.inv(16.0, 22.0, t))
        pos = dc + Vector((-3.11, -1.1, 0.59)) + Vector((0.3, 0.2, 0.08)) * u + hand(t, 0.02, 3)
        tgt = dc + Vector((0.09, 0.3, -0.21))
        return pos, tgt, 28.0, (dc - pos).length, 8.0

    def s4(t):          # the dish's view, straight down: the first city, followed as the Earth turns beneath
        pos = Vector((0.3, 0.6, -1.6)) + hand(t, 0.01, 4)
        if 'first_at' in ctx:
            c = ctx['first_at'](t)
            d = (c - pos).normalized()
            u = U.smooth(U.inv(22.0, 30.0, t))
            return pos, pos + d * 100.0, U.lerp(42.0, 34.0, u), 3000.0, 11.0
        d = look(4.0, -62.0)
        return pos, pos + d * 100.0, 42.0, 3000.0, 11.0

    def s5(t):          # from beside the satellite, looking out across the Earth to the horizon: the dark spreads
        u = U.smooth(U.inv(30.0, 40.0, t))
        pos = Vector((-1.2, 1.6, 1.6)) + hand(t, 0.02, 5)
        d = look(U.lerp(-21.0, -24.0, u), U.lerp(-31.0, -28.5, u))
        return pos, pos + d * 100.0, 24.0, 3000.0, 11.0

    def s6(t):          # a long lens on the horizon, following the last city as the Earth turns
        pos = Vector((0.0, 5.0, 2.0)) + hand(t, 0.01, 6)
        if 'last_at' in ctx:
            c = ctx['last_at'](t)
            d = (c - pos).normalized()
            d = (d + Vector((0, 0, 1)) * 0.042).normalized()            # the city below centre, the limb above it
            return pos, pos + d * 100.0, 85.0, 3000.0, 11.0
        u = U.smooth(U.inv(40.0, 47.0, t))
        d = look(9.0, U.lerp(-24.6, -24.45, u))
        return pos, pos + d * 100.0, 85.0, 3000.0, 11.0

    def s7(t):          # alone: wide, slowly drawing back
        u = U.smooth(U.inv(47.0, 58.0, t))
        pos = Vector((-7.0, -19.0, 6.5)).lerp(Vector((-9.5, -27.0, 8.5)), u) + hand(t, 0.06, 7)
        tgt = Vector((1.0, 6.0, -1.5))
        return pos, tgt, 32.0, (pos - sat).length, 11.0

    def s8(t):          # the dish turns, searching
        u = U.smooth(U.inv(58.0, 64.0, t))
        pos = dc + Vector((-1.81, -2.0, 0.49)) + Vector((-0.15, -0.1, 0.0)) * u + hand(t, 0.01, 8)
        tgt = dc + Vector((-0.01, 0.1, -0.21))
        return pos, tgt, 30.0, (dc - pos).length, 8.0

    def s9(t):          # low and wide, the satellite against the airglow: the sunlight on it goes orange, red, out
        u = U.smooth(U.inv(64.0, 74.0, t))
        d = look(-6.0, -19.2)
        pos = sat - d * U.lerp(16.5, 18.0, u) + Vector((0.0, 0.0, 0.6)) + hand(t, 0.04, 9)
        return pos, pos + d * 100.0, 30.0, (pos - sat).length, 11.0

    def s10(t):         # the dark: the satellite's silhouette over the airglow; far below, one light comes on
        u = U.smooth(U.inv(74.0, 80.0, t))
        d = look(-6.0, -23.5)
        pos = sat - look(-6.0, -19.4) * 16.0 + Vector((0.0, 0.0, -1.2)) + hand(t, 0.03, 10)
        return pos, pos + d * 100.0, U.lerp(30.0, 38.0, u), (pos - sat).length, 11.0

    def s11(t):         # the title
        return Vector((0.0, -1.2, 5000.0)), Vector((0.0, 0.0, 5000.0)), 50.0, 1.2, 16.0

    return {'S1_night': s1, 'S2_satellite': s2, 'S3_dish': s3, 'S4_first': s4, 'S5_spread': s5, 'S6_last': s6,
            'S7_alone': s7, 'S8_search': s8, 'S9_sunset': s9, 'S10_light': s10, 'S11_title': s11}


def key_cameras(coll, fns):
    sc = bpy.context.scene
    cams = {}
    for name, a, b in ST.SHOTS:
        cam = make_cam(name, coll)
        cam.rotation_mode = 'XYZ'
        cam.data.dof.use_dof = name not in ('S11_title',)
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
            cam.data.dof.focus_distance = max(0.05, fd)
            cam.data.dof.aperture_fstop = fs
            cam.keyframe_insert('location', frame=f)
            cam.keyframe_insert('rotation_euler', frame=f)
            cam.data.keyframe_insert('lens', frame=f)
            cam.data.dof.keyframe_insert('focus_distance', frame=f)
            cam.data.dof.keyframe_insert('aperture_fstop', frame=f)
        m = sc.timeline_markers.new(name, frame=F(a) if a > 0 else 1)
        m.camera = cam
        cams[name] = cam
    sc.camera = cams['S1_night']
    return cams


def title(fonts, coll, t0=80.0, t1=86.0):
    """White on black, far above everything in a box of its own: `satellite` typed out in JetBrains Mono with a
    cursor (the blink style), then the studio and the credit."""
    from .nodes import new as new_mat
    sc = bpy.context.scene
    O = Vector((0.0, 0.0, 5000.0))
    mb, gb = new_mat('title_black')
    gb.output(gb.bsdf(base=(0.0, 0.0, 0.0), rough=1.0, spec=0.0))
    box = U.box('title_room', (6.0, 6.0, 6.0), loc=O, coll=coll, mat=mb)
    for poly in box.data.polygons:
        poly.flip()
    M = {}
    for (nm, rgb, k) in (('title_white', (0.95, 0.96, 1.0), 2.2), ('title_grey', (0.35, 0.40, 0.55), 1.0), ('title_block', (0.95, 0.96, 1.0), 2.2)):
        m, g = new_mat(nm)
        em = g.node('ShaderNodeEmission', Color=rgb)
        g.link(g.math('MULTIPLY', g.attr('glow').outputs['Fac'], k), em.inputs['Strength'])
        g.output(em)
        M[nm] = m
    size = 0.1
    adv = size * 0.6
    word = 'satellite'
    x0 = O.x - adv * len(word) / 2
    times = [t0 + 0.75 + 0.13 * i + (0.05 if i in (3, 6) else 0.0) for i in range(len(word))]
    fade_a, fade_b = t1 - 1.3, t1 - 0.35
    for i, ch in enumerate(word):
        ob = U.text(f'title_{i}', ch, fonts['regular'], size, loc=(x0 + i * adv, O.y, O.z + 0.012), rot=(math.radians(90), 0, 0), coll=coll, mat=M['title_white'])
        for (tt, v) in ((times[i] - 1 / ST.FPS, 0.0), (times[i], 1.0), (fade_a, 1.0), (fade_b, 0.0)):
            ob['glow'] = v
            ob.keyframe_insert('["glow"]', frame=F(tt))
    blk = U.plane('title_cursor', adv * 0.92, size * 1.0, coll=coll, mat=M['title_block'], rot=(math.radians(90), 0, 0))
    for f in range(F(t0), F(t1) + 1):
        t = (f - 1) / ST.FPS
        k = sum(1 for x in times if t >= x)
        blk.location = (x0 + k * adv + adv * 0.5, O.y - 0.001, O.z + 0.012 + size * 0.36)
        last = times[k - 1] if k else t0 + 0.2
        since = t - last
        on = 1.0 if since < 0.5 else (0.0 if ((since - 0.5) % 1.0) < 0.5 else 1.0)
        if t < t0 + 0.25:
            on = 0.0
        on *= 1 - U.smooth(U.inv(fade_a, fade_b, t))
        blk['glow'] = on
        blk.keyframe_insert('location', frame=f)
        blk.keyframe_insert('["glow"]', frame=f)
    sub = U.text('title_sub', 'a Compilm film', fonts['regular'], 0.024, loc=(O.x, O.y, O.z - 0.075), rot=(math.radians(90), 0, 0), coll=coll, mat=M['title_grey'], align='CENTER')
    by = U.text('title_by', 'made entirely in code by Claude Opus 5.5', fonts['regular'], 0.024, loc=(O.x, O.y, O.z - 0.112), rot=(math.radians(90), 0, 0), coll=coll, mat=M['title_grey'], align='CENTER')
    for ob, a in ((sub, times[-1] + 0.5), (by, times[-1] + 1.1)):
        for (tt, v) in ((a, 0.0), (a + 0.7, 1.0), (fade_a, 1.0), (fade_b, 0.0)):
            ob['glow'] = v
            ob.keyframe_insert('["glow"]', frame=F(tt))
    return times
