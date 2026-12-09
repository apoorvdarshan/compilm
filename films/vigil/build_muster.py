# Builds the muster (the host in its hall, waking in a wave from the new soldier) into muster.blend, and
# audio/cues_muster.json.
#   blender -b --factory-startup -P build_muster.py
import os
import sys
import json
import math
import time
import bpy
from mathutils import Vector, Matrix

ROOT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ROOT)

from scene import util as U, materials, render_setup, muster as MU  # noqa: E402

FPS = 24
EXPOSURE = {'M1_ranks': 0.15, 'M2_wave': 0.5, 'M3_host': 0.5}
VBOOST = {'M1_ranks': 2.0, 'M2_wave': 14.0, 'M3_host': 4.0}
STAMP = 8.25


def F(t):
    return int(round(t * FPS)) + 1


def make_cam(name, coll):
    cd = bpy.data.cameras.new(name)
    cd.sensor_width = 36.0
    cd.clip_start = 0.05
    cd.clip_end = 500
    cd.dof.use_dof = True
    ob = bpy.data.objects.new(name, cd)
    U.link(ob, coll)
    return ob


def look(pos, tgt, up=Vector((0, 0, 1))):
    d = (tgt - pos).normalized()
    x = d.cross(up).normalized()
    y = x.cross(d)
    return Matrix((x, y, -d)).transposed().to_euler()


def hand(t, amp, seed, freq=0.5):
    return Vector((U.fbm(t * freq, seed) * amp, U.fbm(t * freq, seed + 5) * amp, U.fbm(t * freq, seed + 9) * amp * 0.6))


def main():
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'
    sc = bpy.context.scene
    sc.name = 'muster'
    n = F(MU.DURATION) - 1
    sc.frame_start, sc.frame_end = 1, n
    sc.render.fps = FPS
    M = materials.build_library()
    MU.materials(M)
    coll = U.collection('hold')
    MU.hall(M, coll)
    body, head, neck = MU.bake_trooper(M, U.collection('trooper'))
    host, pts = MU.ranks(coll, body, head, neck)
    for (tt, z) in ((0.0, 0.0), (STAMP - 0.08, 0.0), (STAMP, -0.03), (STAMP + 0.16, 0.0)):   # the host stamps once, as one
        host.location = (0, 0, z)
        host.keyframe_insert('location', frame=F(tt))
    cams = U.collection('cameras')
    helm = Vector((0.0, -0.02, 2.06))

    def m1(t):
        # along the front rank at helm height: bowed, dark heads; at the end of the line, one lit visor
        u = U.smooth(U.inv(0.0, 3.5, t))
        x = U.lerp(-11.0, -1.7, u)
        pos = Vector((x, -2.35, 1.55)) + hand(t, 0.015, 1)
        tgt = Vector((x + 4.0, 6.0, 2.3)).lerp(helm, U.smooth(U.inv(2.0, 3.5, t)))
        near = Vector((x + 2.2 * (1 - U.smooth(U.inv(2.0, 3.5, t))), 0.0, 2.0)).lerp(helm, U.smooth(U.inv(2.0, 3.5, t)))
        return pos, look(pos, tgt), 35, (near - pos).length, 2.8

    def m2(t):
        # high, from the front of the hall: the wave runs out from him through the whole host
        u = U.smooth(U.inv(3.5, 6.5, t))
        pos = Vector((0.0, -21.5, 12.5)).lerp(Vector((0.0, -19.0, 10.8)), u) + hand(t, 0.05, 2)
        tgt = Vector((0.0, 14.0, 0.0))
        return pos, look(pos, tgt), 24, 26.0, 8.0

    def m3(t):
        # low, close on him; the host lit behind him in the haze
        u = U.smooth(U.inv(6.5, 10.0, t))
        k = math.exp(-max(0.0, t - STAMP) * 6.0) * (1.0 if t > STAMP else 0.0)
        pos = Vector((1.45, -3.5, 1.66)).lerp(Vector((1.2, -2.95, 1.72)), u) + hand(t, 0.01, 3) + Vector((0, 0, -0.03 * k))
        tgt = Vector((0.45, 3.0, 2.3))
        return pos, look(pos, tgt), 50, (helm - pos).length, 2.4

    fns = {'M1_ranks': m1, 'M2_wave': m2, 'M3_host': m3}
    for name, a, b in MU.SHOTS:
        cam = make_cam(name, cams)
        cam.rotation_mode = 'XYZ'
        for f in range(max(1, F(a) - 1), F(b) + 2):
            t = (f - 1) / FPS
            pos, rot, lens, fd, fs = fns[name](t)
            cam.location = pos
            cam.rotation_euler = rot
            cam.data.lens = lens
            cam.data.dof.focus_distance = fd
            cam.data.dof.aperture_fstop = fs
            cam.keyframe_insert('location', frame=f)
            cam.keyframe_insert('rotation_euler', frame=f)
            cam.data.keyframe_insert('lens', frame=f)
            cam.data.dof.keyframe_insert('focus_distance', frame=f)
            cam.data.dof.keyframe_insert('aperture_fstop', frame=f)
        m = sc.timeline_markers.new(name, frame=F(a) if a > 0 else 1)
        m.camera = cam
    sc.camera = bpy.data.objects['M1_ranks']
    render_setup.setup(samples=32)
    sc.render.use_motion_blur = True
    vs = sc.view_settings
    from scene.materials import keyed_values
    boosts = keyed_values('vboost')
    for name, a, b in MU.SHOTS:
        for nd in boosts:
            nd.outputs[0].default_value = VBOOST[name]
            nd.outputs[0].keyframe_insert('default_value', frame=F(a) if a > 0 else 1)
            nd.outputs[0].keyframe_insert('default_value', frame=F(b) - 1)
        vs.exposure = EXPOSURE[name]
        vs.keyframe_insert('exposure', frame=F(a) if a > 0 else 1)
        vs.keyframe_insert('exposure', frame=F(b) - 1)
    c = MU.cues() + [dict(t=STAMP - 0.02, name='host_stamp')]
    with open(os.path.join(ROOT, 'audio', 'cues_muster.json'), 'w') as f:
        json.dump(sorted(c, key=lambda e: e['t']), f, indent=1)
    sc.frame_set(1)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'muster.blend'))
    print(f'BUILD OK in {time.time() - t0:.1f}s  objects={len(bpy.data.objects)}  soldiers={len(pts)}  frames={sc.frame_end}')


main()
