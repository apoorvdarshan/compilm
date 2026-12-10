# Builds the whole film from code into satellite.blend, and its cue sheet into audio/cues.json.
#   blender -b --factory-startup -P build.py
import os
import sys
import json
import math
import time
import bpy
from mathutils import Vector

ROOT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ROOT)

from scene import util as U, earth as E, satellite as SA, space as SP, shots as SH, story as ST, render_setup  # noqa: E402

SAT_ROT = (math.radians(4), math.radians(-6), math.radians(-95))      # the approved look F
DISH_ROT = math.radians(200)


def dish_slew(t):
    """The dish's search (degrees about its two gimbal axes): still, then one way, then the other."""
    a = 10.0 * U.smoother(U.inv(58.5, 61.0, t)) - 17.0 * U.smoother(U.inv(61.4, 64.6, t))
    b = 4.0 * U.smoother(U.inv(59.0, 61.0, t)) - 7.0 * U.smoother(U.inv(61.6, 64.4, t))
    return a, b


def globe_at(t, world_point):
    """A world point, as the shader's unit vector on the globe, with the Earth turned as it is at film time t."""
    root = E.STATE['root']
    root.rotation_euler = ST.orbit_matrix(t).to_euler()
    bpy.context.view_layer.update()
    return E.to_globe(world_point)


def aim_hit(fns, shot, t, dx=0.0, dy=0.0):
    """Where a shot's camera looks at the Earth at film time t (dx, dy: offset in the frame, fractions of its width)."""
    pos, tgt, lens, _, _ = fns[shot](t)
    fwd = (tgt - pos).normalized()
    right = fwd.cross(Vector((0, 0, 1))).normalized()
    up = right.cross(fwd).normalized()
    k = 36.0 / lens
    d = (fwd + right * (dx * k) + up * (dy * k)).normalized()
    return E.ray_hit(pos, d)


def main():
    t_start = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'
    sc = bpy.context.scene
    sc.name = 'satellite'
    sc.render.fps = ST.FPS
    sc.frame_start, sc.frame_end = 1, int(round(ST.DURATION * ST.FPS))
    fonts = {'regular': bpy.data.fonts.load(os.path.join(ROOT, 'assets', 'JetBrainsMono-Regular.woff2'))}
    cols = {k: U.collection(k) for k in ('sat', 'earth', 'light', 'cameras', 'title')}
    s0 = ST.sun(0.0)
    sun_ob = SP.build(cols['light'], s0, energy=4.5)
    E.build(cols['earth'], s0)
    # which part of the planet lies under the orbit: the same as the look test (a coast with cities, 7 degrees ahead)
    land = Vector((-1.0, 1.0, 1.0)).normalized()
    yaw0, ahead = math.radians(ST.CAM_YAW), math.radians(7.0)
    target = Vector((-math.sin(yaw0) * math.sin(ahead), math.cos(yaw0) * math.sin(ahead), math.cos(ahead)))
    E.STATE['globe'].rotation_euler = land.rotation_difference(target).to_euler()
    E.set_value('city_k', 8.0)
    E.set_value('atmo_k', 3.0)
    E.set_value('airglow_k', 1.0)
    sat, wings = SA.build(cols['sat'])
    sat.rotation_euler = SAT_ROT
    dish = bpy.data.objects['dish_root']
    bpy.context.view_layer.update()
    # ---- cameras
    fns = SH.build(cols['cameras'])
    # ---- the marked places on the globe: where the dark begins, the last city, and the light at the end
    marks = {'first': (ST.FIRST_OUT, aim_hit(fns, 'S4_first', ST.FIRST_OUT, 0.0, 0.0)),
             'last': (42.6, aim_hit(fns, 'S6_last', 42.6, 0.0, 0.0)),
             'one': (ST.ONE_ON, aim_hit(fns, 'S10_light', ST.ONE_ON, 0.0, -0.075))}
    for name, (t, hit) in marks.items():
        if hit is None:
            raise SystemExit(f'the {name} mark misses the Earth')
        g = globe_at(t, hit)
        E.set_point(name, g)
        print('MARK', name, tuple(round(x, 4) for x in g))
    # the cameras on the first and the last city follow them as the Earth turns under the satellite
    c0 = E.STATE['root'].matrix_world.translation.copy()
    follow = {}
    for name in ('first', 'last'):
        tm, hit = marks[name]
        rel = ST.orbit_matrix(tm).inverted() @ (hit - c0)
        follow[name + '_at'] = (lambda r: (lambda t: c0 + ST.orbit_matrix(t) @ r))(rel)
    fns = SH.build(cols['cameras'], follow)
    SH.key_cameras(cols['cameras'], fns)
    SH.title(fonts, cols['title'])
    # ---- the clock: every value, every frame
    root = E.STATE['root']
    for f in range(1, sc.frame_end + 2):
        t = (f - 1) / ST.FPS
        root.rotation_euler = ST.orbit_matrix(t).to_euler()
        root.keyframe_insert('rotation_euler', frame=f)
        s = ST.sun(t)
        SP.aim(sun_ob, s, frame=f)
        E.set_sun(s, frame=f)
        k, col = ST.sun_light(t)
        sun_ob.data.energy = 4.5 * k
        sun_ob.data.color = col
        sun_ob.data.keyframe_insert('energy', frame=f)
        sun_ob.data.keyframe_insert('color', frame=f)
        SA.track_sun(sat, wings, s, frame=f)
        E.set_value('blackout', ST.blackout(t), frame=f)
        E.set_value('flick_t', t * 6.0, frame=f)
        E.set_value('one_light', ST.one_light(t), frame=f)
        E.set_value('first_on', ST.first_on(t), frame=f)
        a, b = dish_slew(t)
        dish.rotation_euler = (math.radians(a), DISH_ROT + math.radians(b), 0.0)
        dish.keyframe_insert('rotation_euler', frame=f)
        sc.view_settings.exposure = ST.exposure(t)
        sc.view_settings.keyframe_insert('exposure', frame=f)
    # ---- the cue sheet
    cues = []

    def cue(t, name, **kw):
        cues.append(dict(t=round(t, 3), name=name, **kw))

    cue(0.0, 'craft_hum', dur=80.0)
    cue(0.6, 'radio_busy', dur=ST.FIRST_OUT + 3.0)
    cue(ST.FIRST_OUT + 1.15, 'radio_cut')
    cue(ST.FIRST_OUT + 1.5, 'radio_thin', dur=14.0)
    cue(31.6, 'radio_cut')
    cue(36.2, 'radio_cut')
    cue(35.0, 'radio_static', dur=ST.LAST_OUT + 0.6 - 35.0)
    cue(ST.LAST_OUT, 'radio_cut')
    for i in range(int((80.0 - 9.0) / 2.0) + 1):          # under the voices at first; alone, it is all there is
        tb = 9.0 + 2.0 * i
        cue(tb, 'telemetry_beep', db=-7.0 if tb < 44.0 else 0.0)
    cue(58.4, 'dish_servo', dur=2.8)
    cue(61.3, 'dish_servo', dur=3.4)
    cue(70.6, 'thermal_creak')
    cue(73.4, 'thermal_creak')
    cue(ST.ONE_ON, 'answer_blip')
    # ---- render settings
    render_setup.setup(samples=64)
    sc.render.use_motion_blur = False
    sc.frame_set(1)
    os.makedirs(os.path.join(ROOT, 'audio'), exist_ok=True)
    with open(os.path.join(ROOT, 'audio', 'cues.json'), 'w') as fh:
        json.dump(sorted(cues, key=lambda c: c['t']), fh, indent=1)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'satellite.blend'))
    print(f'BUILD OK in {time.time() - t_start:.1f}s  objects={len(bpy.data.objects)}  frames={sc.frame_end}  cues={len(cues)}')


main()
