# What moves in the room, and what is not solid: the door and its handle, the lights, the dressing gown, the clock's
# figures, the tree in the wind, a car going by, breath in the cold, and the title. All of it reads story.py.
import math
import bpy
from mathutils import Vector
from . import util as U
from . import story as ST
from . import room as RM

HALL_W = 190.0           # the hall lamp
FAN_W = 1.4              # what of it comes through the glass over the door
FOG_YOU, FOG_IT = 0.115, 0.27      # how much of what is behind it one shell of a fresh breath hides: yours, and its
GAIN_YOU, GAIN_IT = 0.42, 0.75     # and how much light it throws on


def breath(coll, M):
    """One small cloud for every breath you can see: a loose cluster of thin shells of mist, each fading to nothing at
    its edge. (Shells rather than a volume: this close to the eye a volume renders as grain.) Your own breath is the
    faintest haze; its breath is thicker. Returns [(the shells, puff)]."""
    out = []
    for i, p in enumerate(ST.puffs()):
        ob = U.sphere(f'breath_{i:02d}', 1.0, coll=coll, mat=M['breath'], segs=32, rings=16)
        shells = [ob]
        for k in range(5 if p[0] == 'it' else 2):           # (yours is so faint that two more would only cost time)
            a, b = 2.4 * k + 1.3 * i, 1.7 * k + 0.9 * i
            off = (0.62 * math.cos(a) * math.cos(b), 0.62 * math.sin(a) * math.cos(b) + 0.15, 0.5 * math.sin(b))
            s = U.sphere(f'breath_{i:02d}_{k}', 0.50 + 0.18 * math.sin(3.1 * k + i), loc=off, coll=coll, mat=M['breath'], segs=24, rings=12)
            s.scale = (1.0 + 0.3 * math.sin(a), 1.0 + 0.3 * math.cos(b), 0.8)
            s.parent = ob
            shells.append(s)
        for n, s in enumerate(shells):
            s['fog'], s['seed'], s['gain'] = 0.0, float(i) * 3.7 + 1.9 * n, (GAIN_IT if p[0] == 'it' else GAIN_YOU)
            s.visible_shadow = False
        out.append((shells, p))
    return out


def pose(R, puffs, t, f):
    """Everything that moves, as it is at film time t; keyed at frame f."""
    d = R['door']
    d.rotation_euler = (0.0, 0.0, math.radians(ST.door(t)))
    d.keyframe_insert('rotation_euler', frame=f, index=2)
    h = R['handle']
    h.rotation_euler = (0.0, math.radians(ST.handle(t)), 0.0)
    h.keyframe_insert('rotation_euler', frame=f, index=1)
    k = ST.hall(t)
    lamp = R['hall_light']
    lamp.data.energy = HALL_W * k
    lamp.data.keyframe_insert('energy', frame=f)
    fan = R['fanlight']
    fan.data.energy = FAN_W * k
    fan.data.keyframe_insert('energy', frame=f)
    for ob in (R['sconce_glass'], R['fan_glass']):
        ob['glow'] = k
        ob.keyframe_insert('["glow"]', frame=f)
    g = R['gown']
    g.rotation_euler = (0.0, math.radians(ST.gown(t)), 0.0)
    g.keyframe_insert('rotation_euler', frame=f, index=1)
    # the clock
    hh, mm = ST.clock(t)
    for key, n in (('h', hh % 10), ('t', mm // 10), ('u', mm % 10)):
        for s in 'abcdefg':
            ob = R['leds'][(key, s)]
            ob['on'] = 1.0 if s in RM.DIGITS[n] else 0.0
            ob.keyframe_insert('["on"]', frame=f)
    for i in (0, 1):
        ob = R['leds'][('colon', i)]
        ob['on'] = 1.0 if (t % 1.0) < 0.5 else 0.0
        ob.keyframe_insert('["on"]', frame=f)
    # the tree
    for i, ob in enumerate(R['limbs']):
        gust = 0.6 + 0.4 * U.fbm(t * 0.11, 40)
        ob.rotation_euler = (math.radians(gust * (0.9 * U.fbm(t * 0.33, 50 + i) + 0.25 * math.sin(t * (1.7 + 0.2 * i) + i))),
                             math.radians(gust * 0.7 * U.fbm(t * 0.29, 70 + i)), math.radians(gust * 0.5 * U.fbm(t * 0.21, 90 + i)))
        ob.keyframe_insert('rotation_euler', frame=f)
    # a car in the street
    car = R['car']
    u = ST.car(t)
    car.data.energy = RM.car_pose(car, u) if u is not None else 0.0
    car.data.keyframe_insert('energy', frame=f)
    car.keyframe_insert('location', frame=f)
    car.keyframe_insert('rotation_euler', frame=f)
    # breath
    for shells, (who, t0, dur, start, vel, r0, r1, dens) in puffs:
        ob = shells[0]
        age = t - t0
        live = 0.0 <= age <= dur
        for o in shells:
            o.hide_render = not live
            o.keyframe_insert('hide_render', frame=f)
        if not live:
            continue
        tau = 1.1
        s = tau * (1.0 - math.exp(-age / tau))                    # it slows as it goes
        ob.location = (start[0] + vel[0] * s, start[1] + vel[1] * s, start[2] + vel[2] * s + 0.02 * age * age)
        r = U.lerp(r0, r1, U.smooth(age / dur) ** 0.6)
        ob.scale = (r * 1.1, r * 1.3, r * 0.85)
        ob.rotation_euler = (0.0, 0.0, 0.5 * age)
        fog = (FOG_IT if who == 'it' else FOG_YOU) * dens * U.smooth(age / 0.6) * (1.0 - U.smooth(age / dur)) ** 1.5 * (r0 / r) ** 0.25
        for o in shells:
            o['fog'] = fog
            o.keyframe_insert('["fog"]', frame=f)
        ob.keyframe_insert('location', frame=f)
        ob.keyframe_insert('scale', frame=f)
        ob.keyframe_insert('rotation_euler', frame=f)


def it(coll, M):
    """What casts its shadow: soft shapes that no camera ray and no bounce of light can see, only the lamps.
    Returns {name: object}."""
    out = {}
    for name, a, b, r in ST.figure(30.0):
        ob = U.sphere('it_' + name, 1.0, coll=coll, mat=M['it'], segs=32, rings=16)
        ob.rotation_mode = 'QUATERNION'
        ob.visible_camera = False
        ob.visible_diffuse = False
        ob.visible_glossy = False
        ob.visible_transmission = False
        ob.visible_volume_scatter = False
        ob.visible_shadow = True
        ob['solid'] = 0.0
        out[name] = ob
    return out


def pose_it(parts, t, f, prev):
    """Its shapes as they are at film time t; keyed at frame f. prev: the last rotations, to turn the short way."""
    fig = {n: (a, b, r) for n, a, b, r in ST.figure(t)}
    solid = ST.presence(t)
    for name, ob in parts.items():
        there = name in fig and fig[name][2] > 1e-4
        ob.hide_render = not there
        ob.keyframe_insert('hide_render', frame=f)
        ob['solid'] = solid
        ob.keyframe_insert('["solid"]', frame=f)
        if not there:
            continue
        a, b, r = fig[name]
        a, b = Vector(a), Vector(b)
        d = b - a
        ob.location = (a + b) / 2
        ob.scale = (r, r, d.length / 2 + r)
        if d.length > 1e-5:
            q = d.to_track_quat('Z', 'Y')
            if name in prev and prev[name].dot(q) < 0.0:
                q.negate()
            prev[name] = q.copy()
            ob.rotation_quaternion = q
        ob.keyframe_insert('location', frame=f)
        ob.keyframe_insert('scale', frame=f)
        ob.keyframe_insert('rotation_quaternion', frame=f)


def constant(R):
    """Switches are switches: the clock's figures and what is hidden change between frames, not across them."""
    for ob in bpy.data.objects:
        ad = ob.animation_data
        if not ad or not ad.action:
            continue
        for fc in fcurves(ad.action):
            if fc.data_path in ('["on"]', 'hide_render'):
                for kp in fc.keyframe_points:
                    kp.interpolation = 'CONSTANT'


def fcurves(action):
    """Every curve of an action (Blender 5 keeps them in layers and strips)."""
    try:
        return list(action.fcurves)
    except AttributeError:
        out = []
        for layer in action.layers:
            for strip in layer.strips:
                for bag in strip.channelbags:
                    out.extend(bag.fcurves)
        return out


def title(fonts, coll, M, t0=ST.T_TITLE, t1=ST.DURATION):
    """White on black, far from the room in a box of its own: `awake` typed out with a cursor, then the studio and
    the credit. Returns its camera."""
    F = ST.F
    O = Vector((0.0, 0.0, 5000.0))
    box = U.box('title_room', (6.0, 6.0, 6.0), loc=O, coll=coll, mat=M['void'])
    for poly in box.data.polygons:
        poly.flip()
    cd = bpy.data.cameras.new('title_cam')
    cd.sensor_width = 36.0
    cd.lens = 50.0
    cam = bpy.data.objects.new('title_cam', cd)
    U.link(cam, coll)
    cam.location = O + Vector((0.0, -1.2, 0.0))
    cam.rotation_euler = (math.radians(90), 0.0, 0.0)
    size = 0.1
    adv = size * 0.6
    word = 'awake'
    x0 = O.x - adv * len(word) / 2
    times = [t0 + 0.9 + 0.17 * i + (0.08 if i == 2 else 0.0) for i in range(len(word))]
    fade_a, fade_b = t1 - 1.3, t1 - 0.35
    rot = (math.radians(90), 0, 0)
    for i, ch in enumerate(word):
        ob = U.text(f'title_{i}', ch, fonts['regular'], size, loc=(x0 + i * adv, O.y, O.z + 0.012), rot=rot, coll=coll, mat=M['title_white'])
        for (tt, v) in ((times[i] - 1 / ST.FPS, 0.0), (times[i], 1.0), (fade_a, 1.0), (fade_b, 0.0)):
            ob['glow'] = v
            ob.keyframe_insert('["glow"]', frame=F(tt))
    blk = U.plane('title_cursor', adv * 0.92, size * 1.0, coll=coll, mat=M['title_white'], rot=rot)
    for f in range(F(t0), F(t1) + 1):
        t = (f - 1) / ST.FPS
        k = sum(1 for x in times if t >= x)
        blk.location = (x0 + k * adv + adv * 0.5, O.y - 0.001, O.z + 0.012 + size * 0.36)
        last = times[k - 1] if k else t0 + 0.2
        since = t - last
        on = 1.0 if since < 0.5 else (0.0 if ((since - 0.5) % 1.0) < 0.5 else 1.0)
        if t < t0 + 0.3:
            on = 0.0
        on *= 1 - U.smooth(U.inv(fade_a, fade_b, t))
        blk['glow'] = on
        blk.keyframe_insert('location', frame=f)
        blk.keyframe_insert('["glow"]', frame=f)
    sub = U.text('title_sub', 'a Compilm film', fonts['regular'], 0.024, loc=(O.x, O.y, O.z - 0.075), rot=rot, coll=coll, mat=M['title_grey'], align='CENTER')
    by = U.text('title_by', 'made entirely in code by Claude Fable 5.2', fonts['regular'], 0.024, loc=(O.x, O.y, O.z - 0.112), rot=rot, coll=coll, mat=M['title_grey'], align='CENTER')
    for ob, a in ((sub, times[-1] + 0.5), (by, times[-1] + 1.1)):
        for (tt, v) in ((a, 0.0), (a + 0.7, 1.0), (fade_a, 1.0), (fade_b, 0.0)):
            ob['glow'] = v
            ob.keyframe_insert('["glow"]', frame=F(tt))
    return cam