# Builds the march (the host filing down the launch deck to the pods) into march.blend, and audio/cues_march.json.
#   blender -b --factory-startup -P build_march.py
import os
import sys
import json
import math
import time
import bpy
from mathutils import Vector, Matrix

ROOT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ROOT)

from scene import util as U, materials, render_setup, muster as MU, march as K  # noqa: E402
from scene import standard as ST  # noqa: E402
from scene.materials import keyed_values  # noqa: E402

FPS = 24
EXPOSURE = {'K1_boots': 0.4, 'K2_deck': 0.9, 'K3_standard': 0.6}


def F(t):
    return int(round(t * FPS)) + 1


def make_cam(name, coll):
    cd = bpy.data.cameras.new(name)
    cd.sensor_width = 36.0
    cd.clip_start = 0.05
    cd.clip_end = 600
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
    sc.name = 'march'
    K.SHOTS.append(('K3_standard', ST.T0, ST.T1))     # the standard: a third shot, cut in after the march
    n = F(ST.T1) - 1
    sc.frame_start, sc.frame_end = 1, n
    sc.render.fps = FPS
    M = materials.build_library()
    materials.build_world_library(M)
    MU.materials(M)
    K.materials(M)
    coll = U.collection('deck')
    poses = bpy.data.collections.new('stride')            # never linked to the scene: only instanced
    K.bake_stride(M, poses)
    pod_me = K.open_pod_mesh(M)
    K.deck(M, coll, pod_me)
    K.host(coll, poses, y_front=-9.5)
    for f in range(1, n + 2):
        for nd in keyed_values('flow'):
            nd.outputs[0].default_value = (f - 1) / FPS * 0.16
            nd.outputs[0].keyframe_insert('default_value', frame=f)
    cams = U.collection('cameras')

    def k1(t):
        # at boot height in front of the columns as they come on
        u = U.smooth(U.inv(0.0, 3.5, t))
        pos = Vector((2.4, -15.8, 0.55)).lerp(Vector((2.3, -17.0, 0.6)), u) + hand(t, 0.01, 1)
        front = -9.5 - K.SPEED * t
        return pos, look(pos, Vector((0.4, 12.0, 1.7))), 22, max(1.2, abs(front - pos.y) + 0.6), 4.0

    def k2(t):
        # high over the pods: the columns flowing down the deck, visors lit, beacons turning
        u = U.smooth(U.inv(3.5, 7.0, t))
        pos = Vector((-12.5, -40.0, 15.0)).lerp(Vector((-12.0, -37.5, 13.8)), u) + hand(t, 0.05, 2)
        return pos, look(pos, Vector((0.5, 2.0, 0.5))), 26, 38.0, 8.0

    bearer, std_cues = ST.bake(M, coll)

    def k3(t):
        # in front of the bearer at the head of the host, tracking back with him, low on his left: up from his helm to
        # the banner against the deck's lights
        u = U.smooth(U.inv(ST.T0, ST.T1, t))
        by = ST.bearer_y(t)
        pos = Vector((1.25, by - 3.4, U.lerp(0.75, 0.95, u))) + hand(t, 0.01, 3)
        tgt = Vector((0.25, by, U.lerp(2.1, 2.75, u)))
        return pos, look(pos, tgt), 28, (tgt - pos).length, 2.8

    fns = {'K1_boots': k1, 'K2_deck': k2, 'K3_standard': k3}
    for name, a, b in K.SHOTS:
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
            cam.keyframe_insert('location', frame=f)
            cam.keyframe_insert('rotation_euler', frame=f)
            cam.data.keyframe_insert('lens', frame=f)
            cam.data.dof.keyframe_insert('focus_distance', frame=f)
            cam.data.dof.keyframe_insert('aperture_fstop', frame=f)
        m = sc.timeline_markers.new(name, frame=F(a) if a > 0 else 1)
        m.camera = cam
    sc.camera = bpy.data.objects['K1_boots']
    render_setup.setup(samples=24)
    sc.render.use_motion_blur = True
    vs = sc.view_settings
    for name, a, b in K.SHOTS:
        vs.exposure = EXPOSURE[name]
        vs.keyframe_insert('exposure', frame=F(a) if a > 0 else 1)
        vs.keyframe_insert('exposure', frame=F(b) - 1)
    with open(os.path.join(ROOT, 'audio', 'cues_march.json'), 'w') as f:
        json.dump(K.cues(), f, indent=1)
    with open(os.path.join(ROOT, 'audio', 'cues_standard.json'), 'w') as f:
        json.dump(std_cues, f, indent=1)
    sc.frame_set(1)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'march.blend'))
    print(f'BUILD OK in {time.time() - t0:.1f}s  objects={len(bpy.data.objects)}  frames={sc.frame_end}')


main()
