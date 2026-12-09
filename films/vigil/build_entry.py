# Builds the entry (the pod meeting the air) into entry.blend, and audio/cues_entry.json.
#   blender -b --factory-startup -P build_entry.py
import os
import sys
import json
import math
import time
import bpy
from mathutils import Vector, Matrix

ROOT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ROOT)

from scene import util as U, materials, render_setup, space, launch as LA, entry as E  # noqa: E402
from scene.materials import keyed_values  # noqa: E402

FPS = 24
EXPOSURE = {'E1_burn': -0.2, 'E2_fall': -0.3}


def F(t):
    return int(round(t * FPS)) + 1


def make_cam(name, coll):
    cd = bpy.data.cameras.new(name)
    cd.sensor_width = 36.0
    cd.clip_start = 0.05
    cd.clip_end = 150000
    cd.dof.use_dof = True
    ob = bpy.data.objects.new(name, cd)
    U.link(ob, coll)
    return ob


def look(pos, tgt, up=Vector((0, 0, 1))):
    d = (tgt - pos).normalized()
    x = d.cross(up).normalized()
    y = x.cross(d)
    return Matrix((x, y, -d)).transposed().to_euler()


def shake(t, amp, seed, freq=11.0):
    return Vector((U.fbm(t * freq, seed) * amp, U.fbm(t * freq, seed + 4) * amp, U.fbm(t * freq, seed + 8) * amp))


def main():
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'
    sc = bpy.context.scene
    sc.name = 'entry'
    n = F(E.DURATION) - 1
    sc.frame_start, sc.frame_end = 1, n
    sc.render.fps = FPS
    M = materials.build_library()
    materials.build_world_library(M)
    space.materials(M)                                   # the starfield
    M['_starfade'].outputs[0].default_value = 0.6
    coll = U.collection('air')
    ground = U.sphere('planet', LA.PLANET_R, loc=(0, 0, -LA.PLANET_R), coll=coll, mat=LA.ground_material(M), segs=512, rings=256)
    ground.rotation_euler = (math.pi / 2, 0, 0)
    atmo = U.sphere('atmo', LA.PLANET_R + 380.0, loc=(0, 0, -LA.PLANET_R), coll=coll, mat=M['atmo_far'], segs=512, rings=256)
    atmo.rotation_euler = (math.pi / 2, 0, 0)
    atmo.visible_shadow = False
    glow_d = bpy.data.lights.new('planetglow', 'SUN')
    glow_d.energy = 2.0
    glow_d.color = (1.0, 0.38, 0.12)
    glow_d.angle = math.radians(40)
    glow = bpy.data.objects.new('planetglow', glow_d)
    U.link(glow, coll)
    glow.rotation_euler = Vector((0, 0.15, 1.0)).normalized().to_track_quat('-Z', 'Y').to_euler()
    sun_d = bpy.data.lights.new('star', 'SUN')
    sun_d.energy = 1.2
    sun_d.color = (1.0, 0.9, 0.8)
    sun = bpy.data.objects.new('star', sun_d)
    U.link(sun, coll)
    sun.rotation_euler = (-space.SUN_DIR).to_track_quat('-Z', 'Y').to_euler()
    S = E.build(M, coll)
    far = E.far_streaks(M, coll)
    E.bake(S, far)
    for f in range(1, n + 2):
        for nd in keyed_values('flow'):
            nd.outputs[0].default_value = (f - 1) / FPS * 0.16
            nd.outputs[0].keyframe_insert('default_value', frame=f)

    cams = U.collection('cameras')
    side = E.AXIS.cross(Vector((0, 0, 1))).normalized()
    up_path = -E.AXIS

    def e1(t):
        # beside it, falling with it, a little above the shield: the fire takes hold
        p = E.pod_pos(t)
        u = U.smooth(U.inv(0.0, 3.0, t))
        pos = p + side * U.lerp(11.0, 8.5, u) + up_path * 3.2 + shake(t, 0.03 + 0.12 * E.heat(t), 3)
        tgt = p + up_path * 1.2
        return pos, look(pos, tgt), 30, (p - pos).length, 4.0

    def e2(t):
        # above it, looking down past it at the world it is falling into
        p = E.pod_pos(t)
        u = U.smooth(U.inv(3.0, 6.0, t))
        pos = p + up_path * 12.0 + side * 6.0 + shake(t, 0.08, 5)
        tgt = p + E.AXIS * 70.0 - side * 4.0
        return pos, look(pos, tgt, side.cross(E.AXIS)), U.lerp(26, 24, u), (p - pos).length, 5.6

    fns = {'E1_burn': e1, 'E2_fall': e2}
    for name, a, b in E.SHOTS:
        cam = make_cam(name, cams)
        cam.rotation_mode = 'XYZ'
        prev = None
        for f in range(max(1, F(a) - 1), F(b) + 2):
            t = (f - 1) / FPS
            pos, rot, lens, fd, fs = fns[name](t)
            if prev is not None:
                rot = rot.to_quaternion().to_euler('XYZ', prev)
            prev = rot.copy()
            cam.location = pos
            cam.rotation_euler = rot
            cam.data.lens = lens
            cam.data.dof.focus_distance = fd
            cam.data.dof.aperture_fstop = fs
            for path in ('location', 'rotation_euler'):
                cam.keyframe_insert(path, frame=f)
            cam.data.keyframe_insert('lens', frame=f)
            cam.data.dof.keyframe_insert('focus_distance', frame=f)
            cam.data.dof.keyframe_insert('aperture_fstop', frame=f)
        m = sc.timeline_markers.new(name, frame=F(a) if a > 0 else 1)
        m.camera = cam
    sc.camera = bpy.data.objects['E1_burn']
    render_setup.setup(samples=32)
    sc.render.use_motion_blur = True
    vs = sc.view_settings
    for name, a, b in E.SHOTS:
        vs.exposure = EXPOSURE[name]
        vs.keyframe_insert('exposure', frame=F(a) if a > 0 else 1)
        vs.keyframe_insert('exposure', frame=F(b) - 1)
    with open(os.path.join(ROOT, 'audio', 'cues_entry.json'), 'w') as f:
        json.dump(E.cues(), f, indent=1)
    sc.frame_set(1)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'entry.blend'))
    print(f'BUILD OK in {time.time() - t0:.1f}s  objects={len(bpy.data.objects)}  frames={sc.frame_end}')


main()
