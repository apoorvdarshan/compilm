
import os, sys, math, bpy
from mathutils import Euler, Vector
ROOT = os.path.expanduser('~/compilm/films/satellite'); sys.path.insert(0, ROOT)
from scene import util as U, earth, space, render_setup
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
cols = {k: U.collection(k) for k in ('earth', 'light', 'cameras')}
cd = bpy.data.cameras.new('cam'); cd.sensor_width = 36; cd.clip_end = 100000; cd.lens = 50
cam = bpy.data.objects.new('cam', cd); U.link(cam, cols['cameras']); sc.camera = cam
sun = space.sun_vec(-80, -12); space.build(cols['light'], sun)
earth.build(cols['earth'], sun, cam=None)
root = earth.STATE['root']; root.location = (0, 0, 0)
render_setup.setup(samples=4, percent=25); render_setup.gpu(); sc.render.use_motion_blur = False
sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'
sc.render.use_compositing = False
for o in bpy.data.objects:
    if o.name in ('earth_clouds', 'earth_atmo'): o.hide_render = True
d = earth.STATE['dbg']; nt = d['nt']; em = nt.nodes.new('ShaderNodeEmission')
mm = nt.nodes.new('ShaderNodeMath'); mm.operation='MULTIPLY'; nt.links.new(d['land'], mm.inputs[0]); nt.links.new(d['pop'], mm.inputs[1]); nt.links.new(mm.outputs[0], em.inputs['Color']); nt.links.new(em.outputs[0], d['out'].inputs['Surface'])
import itertools
DIRS=[Vector(v).normalized() for v in itertools.product((-1,0,1),repeat=3) if any(v)]
for i, vv in enumerate(DIRS):
    dx,dy,dz=vv
    v = Vector((dx, dy, dz)) * 30000
    cam.location = v
    cam.rotation_euler = (-v).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = os.path.join(ROOT, 'out', 'debug', f'globe_pop_{i}.png')
    bpy.ops.render.render(write_still=True)
print('DONE')
