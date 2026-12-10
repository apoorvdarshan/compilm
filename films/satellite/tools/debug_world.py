# Debug: what the world shader's texture coordinates look like, and the Earth alone from orbit.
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
cam.location = (0, 0, 0)
sun = space.sun_vec(-80, -12)
space.build(cols['light'], sun)
render_setup.setup(samples=16, percent=40)
render_setup.gpu()
sc.render.use_motion_blur = False
# 1) world coordinates as colour, looking up
w = sc.world
nt = w.node_tree
tc = [n for n in nt.nodes if n.bl_idname == 'ShaderNodeTexCoord'][0]
outn = [n for n in nt.nodes if n.bl_idname == 'ShaderNodeOutputWorld'][0]
keep = outn.inputs['Surface'].links[0].from_socket
bg = nt.nodes.new('ShaderNodeBackground')
nt.links.new(tc.outputs['Generated'], bg.inputs['Color'])
nt.links.new(bg.outputs[0], outn.inputs['Surface'])
cam.rotation_euler = Euler((math.radians(120), 0, 0))
sc.render.filepath = os.path.join(out, 'world_generated.png')
bpy.ops.render.render(write_still=True)
nt.links.new(keep, outn.inputs['Surface'])
sc.render.filepath = os.path.join(out, 'world_stars.png')
bpy.ops.render.render(write_still=True)
# 2) the Earth alone: looking at the horizon, then straight down
earth.build(cols['earth'], sun, cam=cam)
for name, rx, rz in (('earth_horizon_left', 72, 60), ('earth_horizon', 72, 0), ('earth_down', 20, 0)):
    cam.rotation_euler = Euler((math.radians(rx), 0, math.radians(rz)))
    sc.render.filepath = os.path.join(out, name + '.png')
    bpy.ops.render.render(write_still=True)
print('DEBUG DONE')
