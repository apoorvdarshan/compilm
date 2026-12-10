# Debug: each factor of the city-light shader shown on its own, looking straight down from orbit.
import os
import sys
import math
import bpy
from mathutils import Euler

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from scene import util as U, earth, space, render_setup  # noqa: E402

out = os.path.join(ROOT, 'out', 'debug')
os.makedirs(out, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
cols = {k: U.collection(k) for k in ('earth', 'light', 'cameras')}
cd = bpy.data.cameras.new('cam')
cd.sensor_width = 36
cd.clip_end = 20000
cd.lens = 24
cam = bpy.data.objects.new('cam', cd)
U.link(cam, cols['cameras'])
sc.camera = cam
cam.rotation_euler = Euler((math.radians(35), 0, 0))
sun = space.sun_vec(-80, -12)
space.build(cols['light'], sun)
earth.build(cols['earth'], sun, cam=cam)
render_setup.setup(samples=8, percent=30)
render_setup.gpu()
sc.render.use_motion_blur = False
for o in bpy.data.objects:
    if o.name in ('earth_clouds', 'earth_atmo'):
        o.hide_render = True
d = earth.STATE['dbg']
nt = d['nt']
em = nt.nodes.new('ShaderNodeEmission')
for name in ('land', 'pop', 'cities', 'towns', 'roads', 'glow', 'night', 'sd01'):
    nt.links.new(d[name], em.inputs['Color'])
    nt.links.new(em.outputs[0], d['out'].inputs['Surface'])
    sc.render.filepath = os.path.join(out, f'city_{name}.png')
    bpy.ops.render.render(write_still=True)
print('DEBUG DONE')
