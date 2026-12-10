# Debug: a map of the ground under the orbit, seen from far above: land grey, the city lights orange, as the film
# places the globe. The satellite is at the centre, flying up the image (+Y).
#   blender -b --factory-startup -P tools/debug_map.py -- --rot=0,0,0 --name=map
import os
import sys
import math
import bpy
from mathutils import Vector, Euler

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from scene import util as U, earth, space, render_setup, story as ST  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
args = dict(a.lstrip('-').split('=', 1) for a in argv)
out = os.path.join(ROOT, 'out', 'debug')
os.makedirs(out, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
cols = {k: U.collection(k) for k in ('earth', 'light', 'cameras')}
cd = bpy.data.cameras.new('cam')
cd.sensor_width = 36
cd.clip_end = 40000
cd.lens = float(args.get('lens', 24))
cd.sensor_fit = 'HORIZONTAL'
cam = bpy.data.objects.new('cam', cd)
U.link(cam, cols['cameras'])
sc.camera = cam
cam.location = (0.0, 0.0, float(args.get('alt', 3000.0)))
cam.rotation_euler = Euler((0, 0, 0))
sun = ST.sun(0.0)
space.build(cols['light'], sun)
earth.build(cols['earth'], sun)
land = Vector((-1.0, 1.0, 1.0)).normalized()
yaw0, ahead = math.radians(ST.CAM_YAW), math.radians(7.0)
target = Vector((-math.sin(yaw0) * math.sin(ahead), math.cos(yaw0) * math.sin(ahead), math.cos(ahead)))
base = land.rotation_difference(target)
extra = Euler([math.radians(float(x)) for x in args.get('rot', '0,0,0').split(',')]).to_quaternion()
earth.STATE['globe'].rotation_euler = (extra @ base).to_euler()
earth.set_value('city_k', 4.0)
render_setup.setup(samples=8, percent=100)
sc.render.resolution_x = sc.render.resolution_y = int(args.get('res', 900))
render_setup.gpu()
sc.render.use_motion_blur = False
for o in bpy.data.objects:
    if o.name in ('earth_clouds', 'earth_atmo'):
        o.hide_render = True
d = earth.STATE['dbg']
nt = d['nt']
mix = nt.nodes.new('ShaderNodeMix')
mix.data_type = 'RGBA'
nt.links.new(d['land'], mix.inputs[0])
mix.inputs[6].default_value = (0.0, 0.01, 0.03, 1)
mix.inputs[7].default_value = (0.06, 0.06, 0.06, 1)
cm = nt.nodes.new('ShaderNodeMix')
cm.data_type = 'RGBA'
cm.blend_type = 'ADD'
cm.inputs[0].default_value = 1.0
nt.links.new(mix.outputs[2], cm.inputs[6])
sc_ = nt.nodes.new('ShaderNodeMath')
sc_.operation = 'MULTIPLY'
nt.links.new(d['dens'], sc_.inputs[0])
sc_.inputs[1].default_value = 3.0
cr = nt.nodes.new('ShaderNodeCombineColor')
nt.links.new(sc_.outputs[0], cr.inputs[0])
sc2 = nt.nodes.new('ShaderNodeMath')
sc2.operation = 'MULTIPLY'
nt.links.new(sc_.outputs[0], sc2.inputs[0])
sc2.inputs[1].default_value = 0.5
nt.links.new(sc2.outputs[0], cr.inputs[1])
nt.links.new(cr.outputs[0], cm.inputs[7])
em = nt.nodes.new('ShaderNodeEmission')
nt.links.new(cm.outputs[2], em.inputs['Color'])
nt.links.new(em.outputs[0], d['out'].inputs['Surface'])
sc.view_settings.view_transform = 'Standard'
sc.view_settings.look = 'None'
sc.render.filepath = os.path.join(out, f"{args.get('name', 'map')}.png")
bpy.ops.render.render(write_still=True)
print('MAP DONE')
