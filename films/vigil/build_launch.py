# Builds the launch (the pods falling out of the warship's belly) into launch.blend, and audio/cues_launch.json.
#   blender -b --factory-startup -P build_launch.py
import os
import sys
import json
import math
import time
import bpy
from mathutils import Vector, Matrix

ROOT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ROOT)

from scene import util as U, materials, render_setup, space, launch as L  # noqa: E402
from scene.materials import keyed_values  # noqa: E402

FPS = 24
EXPOSURE = {'L1_bays': 0.6, 'L2_release': -0.2, 'L3_rain': 0.6}
DENOISE = {'L1_bays': True, 'L2_release': True, 'L3_rain': False}   # L3's stars and distant pods are single pixels


def F(t):
    return int(round(t * FPS)) + 1


def make_cam(name, coll, dof=False):
    cd = bpy.data.cameras.new(name)
    cd.sensor_width = 36.0
    cd.clip_start = 0.05
    cd.clip_end = 120000
    cd.dof.use_dof = dof
    ob = bpy.data.objects.new(name, cd)
    U.link(ob, coll)
    return ob


def look(pos, tgt, up=Vector((0, 0, 1))):
    """Camera rotation looking from pos at tgt, with `up` as up on screen (stable even looking straight down)."""
    d = (tgt - pos).normalized()
    x = d.cross(up).normalized()
    y = x.cross(d)
    return Matrix((x, y, -d)).transposed().to_euler()


def shake(t, amp, seed, freq=7.0):
    return Vector((U.fbm(t * freq, seed) * amp, U.fbm(t * freq, seed + 4) * amp, U.fbm(t * freq, seed + 8) * amp))


def main():
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'
    sc = bpy.context.scene
    sc.name = 'launch'
    n = F(L.DURATION) - 1
    sc.frame_start, sc.frame_end = 1, n
    sc.render.fps = FPS
    M = materials.build_library()
    materials.build_world_library(M)
    space.materials(M)                   # its starfield becomes the world
    coll = U.collection('orbit')
    # the burning world below, far bigger than in the prologue: here we are just over it
    planet = U.sphere('planet', L.PLANET_R, loc=(0, 0, -L.ALT - L.PLANET_R), coll=coll, mat=L.ground_material(M), segs=512, rings=256)
    planet.rotation_euler = (math.pi / 2, 0, 0)
    atmo = U.sphere('atmo', L.PLANET_R + 380.0, loc=(0, 0, -L.ALT - L.PLANET_R), coll=coll, mat=M['atmo_far'], segs=512, rings=256)
    atmo.rotation_euler = (math.pi / 2, 0, 0)
    atmo.visible_shadow = False
    sun_d = bpy.data.lights.new('star', 'SUN')
    sun_d.energy = 3.0
    sun_d.color = (1.0, 0.92, 0.82)
    sun_d.angle = math.radians(0.6)
    sun = bpy.data.objects.new('star', sun_d)
    U.link(sun, coll)
    sun.rotation_euler = (-space.SUN_DIR).to_track_quat('-Z', 'Y').to_euler()
    glow_d = bpy.data.lights.new('planetglow', 'SUN')
    glow_d.energy = 3.0
    glow_d.color = (1.0, 0.38, 0.12)
    glow_d.angle = math.radians(40)
    glow = bpy.data.objects.new('planetglow', glow_d)
    U.link(glow, coll)
    glow.rotation_euler = Vector((0, 0.15, 1.0)).normalized().to_track_quat('-Z', 'Y').to_euler()
    fleet = U.collection('fleet')                  # the ship, its racks and its pods; two more copies of it fly further off
    space.build_ship(M, fleet)
    S = L.build(M, fleet)
    L.bake(S)
    L.build_rain(M, fleet, S)
    L.bake_rain(S, L.SHOTS[2][1], L.DURATION)
    for name, loc, rz in (('ship_b', (-1500.0, 1650.0, 0.0), 0.05), ('ship_c', (-2400.0, 600.0, 20.0), -0.04)):
        inst = bpy.data.objects.new(name, None)
        inst.instance_type = 'COLLECTION'
        inst.instance_collection = fleet
        inst.location = loc
        inst.rotation_euler = (0, 0, rz)
        U.link(inst, coll)
    hull = bpy.data.objects['ship_hull']            # its windows: dimmer close up under the belly, all lit from far off
    for (tt, v) in ((0.0, 0.3), (7.45, 0.3), (7.5, 1.0)):
        hull['glow'] = v
        hull.keyframe_insert('["glow"]', frame=F(tt))
    fade = M['_starfade']
    fade.outputs[0].default_value = 1.0
    flows = keyed_values('flow')
    for f in range(1, n + 2):
        for nd in flows:
            nd.outputs[0].default_value = (f - 1) / FPS * 0.16
            nd.outputs[0].keyframe_insert('default_value', frame=f)

    cams = U.collection('cameras')
    hx, hy = L.bay_xy(*L.HERO)
    hero = next(fl for fl in S['falls'] if (fl.row, fl.k) == L.HERO)

    def l1(t):
        # under one bay as its doors open; its pod drops past us and lights; then along the rack as the wave runs on
        cx, cy = L.bay_xy(*L.CAM_BAY)
        pos = Vector((cx + 7.5, cy - 9.0, L.ZB - 12.0)) + Vector((0.6, -1.4, -0.8)) * U.smooth(U.inv(0.0, 4.0, t))
        ign = L.release_time(*L.CAM_BAY) + 1.2
        kick = math.exp(-max(0.0, t - ign) * 3.0) * (1.0 if t > ign else 0.0)
        pos += shake(t, 0.02 + 0.10 * kick, 3)
        d0 = (Vector((cx - 0.5, cy + 1.0, L.ZB + 1.0)) - pos).normalized()
        d2 = (Vector((L.RACKS[0] - 14.0, L.Y0 + 420.0, L.ZB - 105.0)) - pos).normalized()
        d = d0.lerp(d2, U.smooth(U.inv(1.15, 3.0, t))).normalized()
        return pos, look(pos, pos + d), 24, None

    def l2(t):
        rel = L.HERO_RELEASE
        k = math.exp(-max(0.0, t - rel) * 4.0) * (1.0 if t > rel else 0.0)
        k2 = math.exp(-max(0.0, t - rel - hero.ign) * 3.0) * (1.0 if t > rel + hero.ign else 0.0)
        pos = Vector((hx + 0.7, hy - 0.6, L.ZB + L.DEPTH - 0.5)) + shake(t, 0.01 + 0.05 * k + 0.08 * k2, 5, 9.0)
        tgt = Vector((hx - 0.3, hy + 0.25, L.ZB - 300.0))
        nose = hero.at(t)[0] + Vector((0, 0, 3.85))
        return pos, look(pos, tgt, Vector((0, 1, 0))), 24, ((nose - pos).length, 2.8)

    def l3(t):
        u = U.smooth(U.inv(L.SHOTS[2][1], L.DURATION, t))
        pos = Vector((700.0, -650.0, -90.0)).lerp(Vector((690.0, -610.0, -96.0)), u) + shake(t, 0.25, 7, 0.6)
        tgt = Vector((0.0, -150.0, -330.0))
        return pos, look(pos, tgt), 20, None

    fns = {'L1_bays': l1, 'L2_release': l2, 'L3_rain': l3}
    for name, a, b in L.SHOTS:
        cam = make_cam(name, cams, dof=(name == 'L2_release'))
        cam.rotation_mode = 'XYZ'
        for f in range(max(1, F(a) - 1), F(b) + 2):
            t = (f - 1) / FPS
            pos, rot, lens, dof = fns[name](t)
            cam.location = pos
            cam.rotation_euler = rot
            cam.data.lens = lens
            cam.keyframe_insert('location', frame=f)
            cam.keyframe_insert('rotation_euler', frame=f)
            cam.data.keyframe_insert('lens', frame=f)
            if dof:
                cam.data.dof.focus_distance, cam.data.dof.aperture_fstop = dof
                cam.data.dof.keyframe_insert('focus_distance', frame=f)
                cam.data.dof.keyframe_insert('aperture_fstop', frame=f)
        m = sc.timeline_markers.new(name, frame=F(a) if a > 0 else 1)
        m.camera = cam
    sc.camera = bpy.data.objects['L1_bays']
    render_setup.setup(samples=32)
    sc.render.use_motion_blur = True
    vs = sc.view_settings
    for name, a, b in L.SHOTS:
        vs.exposure = EXPOSURE[name]
        vs.keyframe_insert('exposure', frame=F(a) if a > 0 else 1)
        vs.keyframe_insert('exposure', frame=F(b) - 1)
        sc.cycles.use_denoising = DENOISE[name]
        sc.cycles.keyframe_insert('use_denoising', frame=F(a) if a > 0 else 1)
    with open(os.path.join(ROOT, 'audio', 'cues_launch.json'), 'w') as f:
        json.dump(L.cues(), f, indent=1)
    sc.frame_set(1)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'launch.blend'))
    print(f'BUILD OK in {time.time() - t0:.1f}s  objects={len(bpy.data.objects)}  frames={sc.frame_end}')


main()
