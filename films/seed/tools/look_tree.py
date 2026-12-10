# Look-dev: the maple alone on bare ground under a physical sky, at several ages and seasons.
#   blender -b --factory-startup -P tools/look_tree.py -- --years=1,5,15,40,120,600 --season=0.55 --percent=40 --out=out/look
import os
import sys
import math
import time
import bpy
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from scene import util as U, tree, render_setup  # noqa: E402
from scene.nodes import new as new_mat  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
args = dict(a.lstrip('-').split('=', 1) for a in argv)
years = [float(y) for y in args.get('years', '1,5,15,40,120,600').split(',')]
seasons = [float(s) for s in args.get('season', '0.55').split(',')]
out = os.path.join(ROOT, args.get('out', 'out/look'))
os.makedirs(out, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
M = {}
coll = U.collection('look')
ob = tree.build(M, coll)
m, g = new_mat('ground')
nz = g.noise(g.coords('Object'), scale=0.6, detail=6)
g.output(g.bsdf(base=g.mix(nz.outputs['Fac'], (0.05, 0.045, 0.035), (0.11, 0.1, 0.08)), rough=0.95))
U.plane('ground', 400, 400, coll=coll, mat=m)
w = bpy.data.worlds.new('sky')
sc.world = w
w.use_nodes = True
nt = w.node_tree
sky = nt.nodes.new('ShaderNodeTexSky')
sky.sky_type = 'MULTIPLE_SCATTERING'
SUN_EL, SUN_AZ = math.radians(24), math.radians(140)
for k, v in (('sun_elevation', SUN_EL), ('sun_rotation', SUN_AZ), ('sun_disc', False)):
    try:
        setattr(sky, k, v)
    except Exception as e:
        print('sky', k, e)
bg = nt.nodes['Background']
nt.links.new(sky.outputs[0], bg.inputs[0])
bg.inputs[1].default_value = 0.3
sd = bpy.data.lights.new('sun', 'SUN')
sd.energy, sd.angle, sd.color = 4.0, math.radians(1.2), (1.0, 0.86, 0.68)
sun = bpy.data.objects.new('sun', sd)
U.link(sun, coll)
d = Vector((math.cos(SUN_EL) * math.sin(SUN_AZ), math.cos(SUN_EL) * math.cos(SUN_AZ), math.sin(SUN_EL)))
sun.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
cd = bpy.data.cameras.new('cam')
cd.lens, cd.sensor_width = 35, 36
cam = bpy.data.objects.new('cam', cd)
U.link(cam, coll)
sc.camera = cam
render_setup.setup(samples=int(args.get('samples', 24)), percent=int(args.get('percent', 40)))
render_setup.gpu()
sc.view_settings.exposure = float(args.get('exposure', -0.4))
CLOSE = float(args.get('close', 1.0))
sc.render.use_motion_blur = False
for yr in years:
    for se in seasons:
        h = max(0.3, 20.1 * (1 - math.exp(-yr / 34.0)))
        tree.set_inputs(ob, year=yr, season=se, wind=0.0, leaf_size=0.14)
        target = Vector((0, 0, 0.48 * h))
        cam.location = target + Vector((-0.55, -2.4, 0.02)) * (h * 1.15 + 0.2) * CLOSE
        cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()
        cd.clip_start = max(0.005, h * 0.01)
        sc.render.filepath = os.path.join(out, f'tree_y{yr:g}_s{se:g}.png')
        t0 = time.time()
        bpy.ops.render.render(write_still=True)
        print(f'LOOK year {yr:g} season {se:g} {time.time() - t0:.1f}s', flush=True)
