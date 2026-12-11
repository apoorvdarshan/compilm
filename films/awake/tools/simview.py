# Look at the simulated blanket without building the room: the bed, a raking light, and a camera.
#   blender -b --factory-startup -P tools/simview.py -- --name=test --times=0,28,41 --views=pov,side --show=1
import math
import os
import sys
import bpy
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from scene import util as U, story as ST, bed as BED, pov as POV, render_setup  # noqa: E402
from scene.nodes import new as new_mat  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
args = dict(a.lstrip('-').split('=', 1) if '=' in a else (a.lstrip('-'), '1') for a in argv)
name = args.get('name', 'blanket')
times = [float(x) for x in args.get('times', '0,20,28,31,34,37,41,45,48,51.5,54,60').split(',')]
views = args.get('views', 'pov,side').split(',')
show = args.get('show', '0') == '1'
percent = int(args.get('percent', 50))
out = os.path.join(ROOT, args.get('out', 'out/sim'))
os.makedirs(out, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.fps = ST.FPS
sc.frame_start, sc.frame_end = 1, ST.F(ST.T_TITLE)
coll = U.collection('bed')
mats = {}
for nm, rgb, rough in (('cloth', (0.72, 0.72, 0.70), 0.9), ('sheet', (0.80, 0.80, 0.80), 0.9), ('floor', (0.18, 0.16, 0.14), 0.7),
                       ('red', (0.8, 0.08, 0.05), 0.6), ('lid', (0.0, 0.0, 0.0), 1.0), ('you', (0.30, 0.31, 0.34), 0.8)):
    m, g = new_mat(nm)
    g.output(g.bsdf(base=rgb, rough=rough))
    mats[nm] = m
BED.mattress(coll, mats['sheet'])
bl = BED.blanket(coll, mats['cloth'], name=name, levels=int(args.get('levels', 1)), quilt=args.get('quilt', '1') == '1')
if args.get('hide'):
    bl.hide_render = True
U.plane('floor', 12, 12, loc=(0, 1.5, 0), coll=coll, mat=mats['floor'])
U.box('base', (1.58, 2.01, 0.22), loc=(0.0, 0.935, 0.19), coll=coll, mat=mats['floor'])
for i, c in enumerate(ST.colliders(0.0)):          # you and the pillows, as the simulation sees them
    if c[-1] != 'under' or (c[0] != 'c' and c[2][2] < 1e-4):
        continue
    if c[0] == 'p':
        BED.superquad(f'pillow_{i}', c[1], c[2], ST.PILLOW_P, coll, mats['sheet'])
    elif c[0] == 'c':
        BED.capsule(f'you_{i}', c[1], c[2], c[3], coll, mats['you'])
    else:
        BED.ellipsoid(f'you_{i}', c[1], c[2], coll, mats['you'])
sun = bpy.data.lights.new('moon', 'SUN')
sun.energy = 3.0
sun.angle = math.radians(1.0)
so = bpy.data.objects.new('moon', sun)
U.link(so, coll)
so.rotation_euler = Vector((0.957, -0.10, -0.276)).to_track_quat('-Z', 'Y').to_euler()
back = U.area_light('door', 0.6, 220.0, (1.0, 0.75, 0.5), (0.62, 4.9, 1.75), (0, 0, 0), coll=coll)
back.rotation_euler = (Vector((0.62, 4.9, 1.75)) - Vector((0.2, 1.0, 0.6))).to_track_quat('Z', 'Y').to_euler()
w = bpy.data.worlds.new('w')
w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (0.05, 0.06, 0.08, 1)
w.node_tree.nodes['Background'].inputs[1].default_value = 1.0
sc.world = w
cam, lids = POV.build(coll, mats['lid'])
cams = {'pov': cam}
for nm, pos, tgt, lens in (('side', (-2.3, 3.4, 2.2), (0.0, 0.9, 0.55), 30.0), ('top', (0.0, 0.95, 4.6), (0.0, 0.95, 0.0), 50.0),
                           ('foot', (0.1, 3.9, 1.25), (0.0, 0.8, 0.6), 35.0), ('left', (-2.6, 0.55, 1.0), (0.0, 0.75, 0.62), 35.0),
                           ('head', (-0.75, -0.55, 1.15), (-0.15, 0.6, 0.6), 24.0)):
    cd = bpy.data.cameras.new(nm)
    cd.lens = lens
    ob = bpy.data.objects.new(nm, cd)
    U.link(ob, coll)
    ob.location = pos
    d = Vector(tgt) - Vector(pos)
    ob.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler() if nm != 'top' else (0.0, 0.0, 0.0)
    cams[nm] = ob
render_setup.setup(samples=int(args.get('samples', 24)), percent=percent)
render_setup.gpu()
sc.render.use_motion_blur = False
sc.render.use_compositing = False
sc.view_settings.exposure = float(args.get('exposure', 0.0))
gaze = args.get('gaze')
for t in times:
    f = ST.F(t)
    tmp = BED.colliders_at(t, coll, mats['red'], moving=True) if show else []
    for v in views:
        sc.camera = cams[v]
        for lid in lids:
            lid.hide_render = v != 'pov'
        if v == 'pov':
            POV.pose(cam, lids, t)
            if gaze:
                gy, gp, gf = [float(x) for x in gaze.split(':')]
                y, p = math.radians(gy), math.radians(gp)
                cam.rotation_euler = Vector((math.sin(y) * math.cos(p), math.cos(y) * math.cos(p), math.sin(p))).to_track_quat('-Z', 'Y').to_euler()
                cam.data.dof.focus_distance = gf
                lids[0].location.y, lids[1].location.y = 1.0, -1.0
        sc.frame_set(f)
        sc.render.filepath = os.path.join(out, f'{name}_{v}_{t:06.2f}.png')
        bpy.ops.render.render(write_still=True)
        print('VIEW', v, t, flush=True)
    for ob in tmp:
        bpy.data.objects.remove(ob, do_unlink=True)
print('SIMVIEW OK', flush=True)