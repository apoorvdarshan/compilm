# Builds the horde (the walkers coming across the plain) into horde.blend, and audio/cues_horde.json.
#   blender -b --factory-startup -P build_horde.py
import os
import sys
import json
import math
import time
import bpy
from mathutils import Vector, Matrix

ROOT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ROOT)

from scene import util as U, materials, render_setup, planet as PL, horde as H, walk as WK  # noqa: E402
from scene.materials import keyed_values  # noqa: E402

FPS = 24
EXPOSURE = {'H1_wall': 0.6, 'H2_front': 0.5, 'H3_under': 0.5}
UNDER = (7.0, 11.0)     # a third shot, under one of them as it strides past (cut in after the other two)
FLOW_T0 = 64.0          # the world's own clock (its shaders) carries on from the horizon shot


def F(t):
    return int(round(t * FPS)) + 1


def make_cam(name, coll):
    cd = bpy.data.cameras.new(name)
    cd.sensor_width = 36.0
    cd.clip_start = 0.1
    cd.clip_end = 6000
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
    sc.name = 'horde'
    H.SHOTS.append(('H3_under', *UNDER))
    n = F(UNDER[1]) - 1
    sc.frame_start, sc.frame_end = 1, n
    sc.render.fps = FPS
    M = materials.build_library()
    materials.build_world_library(M)
    H.materials(M)
    coll = U.collection('world')
    PL.build(M, coll)
    poses = bpy.data.collections.new('wstride')
    H.bake_stride(M, poses)
    _, pts = H.horde(coll, poses, bpy.data.objects['ground_far'])
    for f in range(1, n + 2):
        for nd in keyed_values('flow'):
            nd.outputs[0].default_value = (FLOW_T0 + (f - 1) / FPS) * 0.16
            nd.outputs[0].keyframe_insert('default_value', frame=f)
    cams = U.collection('cameras')
    P0 = PL.P0

    def g(x, y, z):
        return Vector((P0.x + x, y, WK.ground(P0.x + x, y) + z))

    def h1(t):
        # from the rim, a long lens: the red lights are eyes; a wall of machines coming through the smoke
        u = U.smooth(U.inv(0.0, 3.5, t))
        pos = g(7.0, -15.0, 1.7) + hand(t, 0.03, 1)
        tgt = g(9.0, -420.0, 16.0).lerp(g(13.0, -420.0, 13.0), u)
        return pos, look(pos, tgt), U.lerp(90, 100, u), 400.0, 8.0

    def h2(t):
        # lower and nearer, out on the plain: the front of them striding on, legs stabbing the ash
        u = U.smooth(U.inv(3.5, 7.0, t))
        pos = g(-20.0, -158.0, 1.2).lerp(g(-18.5, -161.0, 1.1), u) + hand(t, 0.05, 2)
        tgt = g(12.0, -240.0, 10.0)
        return pos, look(pos, tgt), 24, 60.0, 5.6

    # the one that passes over: the nearest of them to the crater, near the middle of the plain
    wx, wy, _ = max((p for p in pts if abs(p[0]) < 80.0), key=lambda p: p[1])
    t_over = UNDER[0] + 3.0                                      # when it is abreast of the camera

    def wpos(t):
        return P0.x + wx, wy + H.SPEED * t

    cx, cy = wpos(t_over)

    def h3(t):
        # low on the ash beside its path, looking out at them: it comes on out of the smoke and strides over the lens, its
        # legs stabbing down round it, and behind it more of them keep coming
        u = U.smooth(U.inv(UNDER[0], UNDER[1], t))
        bx, by = wpos(t)
        stomp = sum(math.exp(-max(0.0, t - ts) * 9.0) * (1.0 if t >= ts else 0.0) for ts in STOMPS)
        pos = Vector((cx + 12.0, cy, WK.ground(cx + 12.0, cy) + 1.1)) + hand(t, 0.02, 3) \
            + Vector((0, 0, 0.05 * stomp * math.sin(t * 90.0)))
        body = Vector((bx, by, WK.ground(bx, by) + 6.0))
        far = Vector((cx - 6.0, cy - 80.0, WK.ground(cx - 6.0, cy - 80.0) + 9.0))
        tgt = body.lerp(far, 0.3)
        return pos, look(pos, tgt), 18, (body - pos).length, 5.6

    STOMPS = [UNDER[0] + 0.25, UNDER[0] + 0.8, UNDER[0] + 1.35, UNDER[0] + 1.9]      # while its legs are in the frame
    fns = {'H1_wall': h1, 'H2_front': h2, 'H3_under': h3}
    for name, a, b in H.SHOTS:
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
    sc.camera = bpy.data.objects['H1_wall']
    render_setup.setup(samples=16)
    sc.render.use_motion_blur = True
    vs = sc.view_settings
    for name, a, b in H.SHOTS:
        vs.exposure = EXPOSURE[name]
        vs.keyframe_insert('exposure', frame=F(a) if a > 0 else 1)
        vs.keyframe_insert('exposure', frame=F(b) - 1)
    with open(os.path.join(ROOT, 'audio', 'cues_horde.json'), 'w') as f:
        json.dump(H.cues(), f, indent=1)
    under = [dict(t=0.0, name='horde_distant', dur=UNDER[1] - UNDER[0]), dict(t=0.5, name='machine_roar')]
    under += [dict(t=round(ts - UNDER[0], 3), name='machine_step') for ts in STOMPS]
    with open(os.path.join(ROOT, 'audio', 'cues_under.json'), 'w') as f:
        json.dump(under, f, indent=1)
    print('UNDER walker', round(wx, 1), round(wy, 1), 'over at', round(cx, 1), round(cy, 1))
    sc.frame_set(1)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'horde.blend'))
    print(f'BUILD OK in {time.time() - t0:.1f}s  objects={len(bpy.data.objects)}  frames={sc.frame_end}')


main()
