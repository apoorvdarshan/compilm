# Builds the burn inside (the cabin as the pod meets the air) into cabin.blend, and audio/cues_cabin.json.
# The same cabin and the same soldier as the shot before the launch, three seconds into the fire: the cabin shakes
# itself apart round him, the red lamps strobe, the walls start to glow with the heat outside, his visor burns.
#   blender -b --factory-startup -P build_cabin.py
import os
import sys
import json
import math
import time
import bpy
from mathutils import Vector, Matrix

ROOT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ROOT)

from scene import util as U, materials, render_setup, armour, pod as PD  # noqa: E402

FPS = 24
DURATION = 3.0


def F(t):
    return int(round(t * FPS)) + 1


def shake(t, amp, seed, freq=14.0):
    return Vector((U.fbm(t * freq, seed) * amp, U.fbm(t * freq, seed + 4) * amp, U.fbm(t * freq, seed + 8) * amp))


def main():
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'
    sc = bpy.context.scene
    sc.name = 'cabin'
    n = F(DURATION) - 1
    sc.frame_start, sc.frame_end = 1, n
    sc.render.fps = FPS
    M = materials.build_library()
    materials.build_world_library(M)
    coll = U.collection('cabin')
    C = PD.build_cabin(M, coll)
    O = PD.CABIN
    B = armour.build(M, coll, prefix='cabin')
    B.J['root'].location = O + Vector((0, 0, 0.005))
    armour.set_glow(B, 1.0)
    for s, sd in ((1, 'L'), (-1, 'R')):
        B.J[f'shoulder_{sd}'].rotation_euler = (0, -s * math.radians(12), 0)
        B.J[f'elbow_{sd}'].rotation_euler = (math.radians(-18), 0, 0)
    # the heat outside coming through: an orange glow low on the walls, rising
    heat = U.point_light('cabin_heat', 0.0, (1.0, 0.36, 0.08), O + Vector((0.0, 0.2, 0.25)), radius=0.6, coll=coll)
    heat2 = U.point_light('cabin_heat2', 0.0, (1.0, 0.30, 0.06), O + Vector((-0.9, -0.4, 1.0)), radius=0.4, coll=coll)
    w = bpy.data.worlds.new('dark')
    sc.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0, 0, 0, 1)
    for f in range(1, n + 2):
        t = (f - 1) / FPS
        k = 0.8 + 0.6 * U.smooth(U.inv(0.0, 2.5, t))
        B.J['chest'].rotation_euler = (0.035 * k * U.noise1(t * 21, 4), 0.03 * k * U.noise1(t * 19, 5), 0.01 * k * U.noise1(t * 17, 8))
        B.J['head'].rotation_euler = (math.radians(-3) + 0.05 * k * U.noise1(t * 25, 6), 0.04 * k * U.noise1(t * 15, 7), 0)
        B.J['root'].location = O + Vector((0, 0, 0.005)) + shake(t, 0.012 * k, 9, 18)
        for nm in ('chest', 'head'):
            B.J[nm].keyframe_insert('rotation_euler', frame=f)
        B.J['root'].keyframe_insert('location', frame=f)
        pulse = 0.5 + 0.5 * math.cos(2 * math.pi * t / 0.38)                  # the lamps strobe now
        for lamp in C['lamps']:
            lamp['glow'] = 0.15 + 0.85 * pulse
            lamp.keyframe_insert('["glow"]', frame=f)
        C['red'].data.energy = 8 + 60 * pulse
        C['red'].data.keyframe_insert('energy', frame=f)
        h = U.smooth(U.inv(0.2, 2.6, t)) * (0.75 + 0.5 * U.fbm(t * 13, 3))
        heat.data.energy = 380.0 * h
        heat2.data.energy = 160.0 * h
        heat.data.keyframe_insert('energy', frame=f)
        heat2.data.keyframe_insert('energy', frame=f)
        for o in B.glows:
            if 'visor' in o.name:
                o['glow'] = 1.0 + 0.4 * U.smooth(U.inv(1.6, 2.4, t))
                o.keyframe_insert('["glow"]', frame=f)
    cd = bpy.data.cameras.new('C1_burn')
    cd.sensor_width = 36.0
    cd.clip_start = 0.01
    cd.dof.use_dof = True
    cam = bpy.data.objects.new('C1_burn', cd)
    U.link(cam, U.collection('cameras'))
    cam.rotation_mode = 'XYZ'
    prev = None
    for f in range(1, n + 2):
        t = (f - 1) / FPS
        u = U.smooth(U.inv(0.0, DURATION, t))
        k = 0.8 + 0.8 * U.smooth(U.inv(0.0, 2.5, t))
        pos = O + Vector((0.18, -0.92, 1.98)).lerp(Vector((0.12, -0.78, 2.04)), u) + shake(t, 0.012 * k, 11, 16)
        tgt = O + Vector((0.0, -0.18, 2.12)) + shake(t, 0.008 * k, 12, 13)
        d = tgt - pos
        e = d.to_track_quat('-Z', 'Y').to_euler('XYZ', prev) if prev is not None else d.to_track_quat('-Z', 'Y').to_euler()
        prev = e.copy()
        cam.location = pos
        cam.rotation_euler = e
        cd.lens = 26
        cd.dof.aperture_fstop = 2.4
        cd.dof.focus_distance = (O + Vector((0, -0.2, 2.15)) - pos).length
        cam.keyframe_insert('location', frame=f)
        cam.keyframe_insert('rotation_euler', frame=f)
        cd.dof.keyframe_insert('focus_distance', frame=f)
    sc.camera = cam
    render_setup.setup(samples=24)
    sc.render.use_motion_blur = True
    sc.view_settings.exposure = 0.3
    with open(os.path.join(ROOT, 'audio', 'cues_cabin.json'), 'w') as f:
        json.dump([dict(t=0.0, name='cabin_rumble', dur=DURATION), dict(t=0.0, name='alarm_beeps', dur=DURATION),
                   dict(t=0.9, name='electric_zap'), dict(t=1.8, name='metal_creak')], f, indent=1)
    sc.frame_set(1)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'cabin.blend'))
    print(f'BUILD OK in {time.time() - t0:.1f}s  objects={len(bpy.data.objects)}  frames={sc.frame_end}')


main()
