# Look test: the satellite over the night side of the Earth, one still per variant.
#   blender -b --factory-startup -P tools/look.py -- --variants=A,B,C --percent=50 --samples=32
import os
import sys
import math
import time
import bpy
from mathutils import Vector, Euler

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from scene import util as U, earth, satellite, space, render_setup  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
args = dict(a.lstrip('-').split('=', 1) for a in argv)
out = os.path.join(ROOT, args.get('out', 'out/look'))
os.makedirs(out, exist_ok=True)

# variant: sun azimuth/elevation (relative to the camera's forward), satellite yaw, camera lens
VARIANTS = {
    'A': dict(az=-125, el=-11, yaw=-90, lens=30),   # sun behind-left: cells and body lit, the Earth below all night
    'B': dict(az=-80, el=-13, yaw=-70, lens=30),    # side light: the terminator crosses the horizon on the left
    'C': dict(az=-38, el=-15, yaw=-110, lens=30),   # sun ahead-left, low: dawn on the limb, the satellite rim-lit
    'D': dict(az=-100, el=-15, yaw=-90, lens=30),   # sun left and a little behind: lit body, dusk band on the left limb
    'E': dict(az=-112, el=-17, yaw=-80, lens=30),
    'F': dict(az=-135, el=-12, yaw=-95, lens=30),   # sun behind-left: the whole visible Earth at night, body lit
}

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
cols = {k: U.collection(k) for k in ('sat', 'earth', 'light', 'cameras')}
cd = bpy.data.cameras.new('cam')
cd.sensor_width = 36
cd.clip_start = 0.05
cd.clip_end = 20000
cam = bpy.data.objects.new('cam', cd)
U.link(cam, cols['cameras'])
sc.camera = cam
cam.location = (-2.6, -8.5, float(args.get('camz', 5.5)))
cam.rotation_euler = Euler((math.radians(90 - 24), 0.0, math.radians(-5)))   # pitched 24 degrees down, a little right

sun0 = space.sun_vec(-125, -11)
sun_ob = space.build(cols['light'], sun0, energy=float(args.get('energy', 4.5)))
earth.build(cols['earth'], sun0, cam=cam)
land = Vector([float(x) for x in args.get('land', '-1,1,1').split(',')]).normalized()
ahead = math.radians(float(args.get('ahead', 7.0)))        # how far ahead of the satellite, as an angle at the centre
yaw0 = cam.rotation_euler.z
target = Vector((-math.sin(yaw0) * math.sin(ahead), math.cos(yaw0) * math.sin(ahead), math.cos(ahead)))
earth.STATE['root'].rotation_euler = land.rotation_difference(target).to_euler()
earth.set_value('blackout', float(args.get('blackout', 0.0)))
earth.set_value('city_k', float(args.get('city', 4.0)))
earth.set_value('atmo_k', float(args.get('atmo', 3.0)))
earth.set_value('airglow_k', float(args.get('airglow', 1.0)))
sat, wings = satellite.build(cols['sat'])
render_setup.setup(samples=int(args.get('samples', 32)), percent=int(args.get('percent', 50)))
render_setup.gpu()
sc.render.use_motion_blur = False
sc.view_settings.exposure = float(args.get('exposure', 0.0))

for v in args.get('variants', 'A,B,C').split(','):
    p = VARIANTS[v]
    # forward is the camera's own heading, so azimuths are relative to what we see
    fwd_yaw = cam.rotation_euler.z
    sun = space.sun_vec(p['az'], p['el'])
    sun = Vector((sun.x * math.cos(fwd_yaw) - sun.y * math.sin(fwd_yaw), sun.x * math.sin(fwd_yaw) + sun.y * math.cos(fwd_yaw), sun.z))
    space.aim(sun_ob, sun)
    earth.set_sun(sun)
    sat.rotation_euler = (math.radians(4), math.radians(-6), math.radians(p['yaw']))
    bpy.context.view_layer.update()
    satellite.track_sun(sat, wings, sun)
    cd.lens = p['lens']
    sc.render.filepath = os.path.join(out, f'look_{v}.png')
    t0 = time.time()
    bpy.ops.render.render(write_still=True)
    print(f'LOOK {v} {time.time() - t0:.1f}s', flush=True)
if args.get('save'):
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'out', 'look.blend'))
