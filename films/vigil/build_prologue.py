# Builds the prologue (in orbit over the burning world) into prologue.blend, and audio/cues_prologue.json.
#   blender -b --factory-startup -P build_prologue.py
import os
import sys
import json
import math
import time
import bpy
from mathutils import Vector

ROOT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ROOT)

from scene import util as U, materials, render_setup, space  # noqa: E402

FPS = 24
SHOTS = [('P1_void', 0.0, 5.0), ('P2_fleet', 5.0, 10.0), ('P2b_armada', 10.0, 13.5), ('P3_flank', 13.5, 17.5)]
EXPOSURE = {'P1_void': 0.2, 'P2_fleet': 0.3, 'P2b_armada': 0.4, 'P3_flank': 0.0}
ARMADA = 3.5            # the wide of the whole fleet, cut in before the push into the hangar
# the fleet: the warship and these others in formation round it (offset, scale, yaw)
FLEET = [((-2200, -1500, 420), 0.8, 0.02), ((2600, -900, -320), 0.7, -0.03), ((-4200, 800, -600), 0.65, 0.01), ((3800, 1600, 700), 0.75, 0.03),
         ((-1200, -4200, 900), 0.6, -0.02), ((1500, -3600, -500), 0.7, 0.02), ((-5200, -2600, 200), 0.55, -0.01), ((5400, -2000, -200), 0.6, 0.02),
         ((600, 2600, 1200), 0.6, -0.03), ((-3100, 3400, 300), 0.5, 0.02), ((4300, 4200, -400), 0.55, -0.02), ((-600, -6400, 300), 0.5, 0.01),
         ((2900, -6100, 800), 0.55, -0.02), ((-6400, 1900, 900), 0.45, 0.03), ((6800, 600, 500), 0.5, -0.01), ((-2700, -7600, -300), 0.45, 0.02)]


def F(t):
    return int(round(t * FPS)) + 1


def make_cam(name, coll):
    cd = bpy.data.cameras.new(name)
    cd.sensor_width = 36.0
    cd.clip_start = 0.5
    cd.clip_end = 80000
    cd.dof.use_dof = False
    ob = bpy.data.objects.new(name, cd)
    U.link(ob, coll)
    return ob


def main():
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'
    sc = bpy.context.scene
    sc.name = 'prologue'
    sc.render.fps = FPS
    M = materials.build_library()
    space.DURATION = 17.5
    n = F(space.DURATION) - 1
    sc.frame_start, sc.frame_end = 1, n
    coll = U.collection('orbit')
    ships = U.collection('warship')
    ship = space.build(M, coll, ships)
    for k, (off, s, yaw) in enumerate(FLEET):       # the rest of the fleet: instances of the warship, moving with it
        inst = bpy.data.objects.new(f'fleet{k}', None)
        inst.instance_type = 'COLLECTION'
        inst.instance_collection = ships
        inst.location = off
        inst.scale = (s, s, s)
        inst.rotation_euler = (0, 0, yaw)
        U.link(inst, coll)
    for f in (1, n):
        t = (f - 1) / FPS
        ship.location = (0, space.ship_y(t), 0)
        ship.keyframe_insert('location', frame=f)
    fade = M['_starfade']
    for (tt, v) in ((0.0, 0.0), (0.3, 0.0), (2.8, 1.0)):
        fade.outputs[0].default_value = v
        fade.outputs[0].keyframe_insert('default_value', frame=F(tt))
    planet = bpy.data.objects['planet']
    for (tt, a) in ((0.0, 0.0), (space.DURATION, 0.012)):
        planet.rotation_euler = (0, 0, a)
        planet.keyframe_insert('rotation_euler', frame=F(tt))
    cams = U.collection('cameras')

    def hangar(t):
        return Vector((152.0, -120.0 + space.ship_y(t), -10.0))

    def p1(t):
        u = U.smooth(U.inv(0.0, 5.0, t))
        pos = Vector((-3000, 0, 600)).lerp(Vector((-2950, 150, 560)), u)
        return pos, Vector((0, 9000, -1700)), 35

    def p2(t):
        u = U.smooth(U.inv(5.0, 10.0, t))
        pos = Vector((60, -600, -270)).lerp(Vector((50, -560, -262)), u)
        return pos + Vector((0, 0, 0)), pos + Vector((-10, 380, 640)), 18

    def p2b(t):
        # far behind and above the fleet: warships in formation over the burning world, the planet's limb ahead
        u = U.smooth(U.inv(10.0, 13.5, t))
        sy = space.ship_y(t)
        pos = Vector((-3400, -9800 + sy, 2600)).lerp(Vector((-3000, -9000 + sy, 2300)), u)
        return pos, Vector((300, 2500 + sy, -1400)), 35

    def p3(t):
        t = t - ARMADA                           # (the push into the hangar, as it was before the wide went in)
        u = U.ease_in_out(U.inv(10.0, 14.0, t))
        h = hangar(t)
        pos = h + Vector((1300, 260, 300)).lerp(Vector((150, 0, 8)), u)
        return pos, h + Vector((0, 0, 4)), U.lerp(35, 28, u)

    fns = {'P1_void': p1, 'P2_fleet': p2, 'P2b_armada': p2b, 'P3_flank': p3}
    for name, a, b in SHOTS:
        cam = make_cam(name, cams)
        for f in range(max(1, F(a) - 1), F(b) + 2):
            t = (f - 1) / FPS
            pos, tgt, lens = fns[name](t)
            cam.location = pos
            cam.rotation_euler = (tgt - pos).to_track_quat('-Z', 'Y').to_euler()
            cam.data.lens = lens
            cam.keyframe_insert('location', frame=f)
            cam.keyframe_insert('rotation_euler', frame=f)
            cam.data.keyframe_insert('lens', frame=f)
        m = sc.timeline_markers.new(name, frame=F(a) if a > 0 else 1)
        m.camera = cam
    sc.camera = bpy.data.objects['P1_void']
    # "Compilm presents", over the stars as they come up
    font = bpy.data.fonts.load(os.path.join(ROOT, 'assets', 'JetBrainsMono-Regular.woff2'))
    card = U.text('presents', 'Compilm presents', font, 0.0105, loc=(0, 0.072, -0.6), coll=cams, mat=M['title_white'], align='CENTER')
    card.parent = bpy.data.objects['P1_void']
    for (tt, g) in ((0.6, 0.0), (1.4, 1.0), (3.4, 1.0), (4.3, 0.0)):
        card['glow'] = g
        card.keyframe_insert('["glow"]', frame=F(tt))
    render_setup.setup(samples=32)
    sc.cycles.use_denoising = False      # stars and window lights are single pixels; a denoiser smears them
    sc.render.use_motion_blur = True
    vs = sc.view_settings
    for name, a, b in SHOTS:
        vs.exposure = EXPOSURE[name]
        vs.keyframe_insert('exposure', frame=F(a) if a > 0 else 1)
        vs.keyframe_insert('exposure', frame=F(b) - 1)
    # the push into the hangar ends in its light, which becomes the forge's molten pour
    for (tt, e) in ((12.6 + ARMADA, 0.0), (13.7 + ARMADA, 2.2), (13.95 + ARMADA, 3.5)):
        vs.exposure = e
        vs.keyframe_insert('exposure', frame=F(tt))
    cues = [dict(t=0.0, name='space_drone', dur=space.DURATION), dict(t=5.0, name='ship_engines', dur=9.0 + ARMADA), dict(t=6.4, name='ship_pass'),
            dict(t=10.0, name='fleet_drone', dur=ARMADA + 0.4), dict(t=10.2 + ARMADA, name='hangar_roar', dur=3.8), dict(t=13.85 + ARMADA, name='cut_boom')]
    with open(os.path.join(ROOT, 'audio', 'cues_prologue.json'), 'w') as f:
        json.dump(cues, f, indent=1)
    sc.frame_set(1)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'prologue.blend'))
    print(f'BUILD OK in {time.time() - t0:.1f}s  objects={len(bpy.data.objects)}  frames={sc.frame_end}')


main()
