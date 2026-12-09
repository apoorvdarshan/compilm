# Look test: the armour alone in a dark studio with a warm key from below and a cold rim.
#   blender -b --factory-startup -P tools/look_armour.py -- --out=out/look --percent=50 --samples=32 --views=front,threeq,back,face
import os
import sys
import math
import bpy
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from scene import util as U, materials, armour, render_setup  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
args = dict(a.lstrip('-').split('=', 1) for a in argv if '=' in a)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
M = materials.build_library()
coll = U.collection('hero')
R = armour.build(M, coll)
R.J['root'].location.z = 0.005
for s, side in ((1, 'L'), (-1, 'R')):
    R.J[f'shoulder_{side}'].rotation_euler.y = -s * math.radians(10)
    R.J[f'elbow_{side}'].rotation_euler.x = math.radians(-12)
R.J['head'].rotation_euler.x = math.radians(float(args.get('bow', 0)))
armour.set_glow(R, float(args.get('glow', 1.0)))
floor = U.plane('floor', 30, 30, coll=coll, mat=M['floor'])
U.area_light('key', 1.2, 160, (1.0, 0.55, 0.28), (1.8, -2.6, 0.6), (math.radians(78), 0, math.radians(35)), coll)
U.area_light('rimL', 0.8, 900, (0.62, 0.74, 1.0), (-2.4, 2.6, 2.8), (math.radians(-55), 0, math.radians(-138)), coll)
U.area_light('rimR', 0.8, 700, (0.62, 0.74, 1.0), (2.6, 2.4, 2.6), (math.radians(-55), 0, math.radians(135)), coll)
U.area_light('fill', 3.0, 25, (0.6, 0.7, 1.0), (-3.0, -3.0, 2.0), (math.radians(60), 0, math.radians(-45)), coll)
strip = U.plane('strip', 8.0, 0.5, loc=(0, 6.0, 4.0), rot=(math.radians(90), 0, 0), coll=coll, mat=M['title_white'])
strip['glow'] = 0.25
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (0.004, 0.0045, 0.006, 1)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); U.link(cam, coll); sc.camera = cam
render_setup.setup(samples=int(args.get('samples', 32)), percent=int(args.get('percent', 50)))
render_setup.gpu()
sc.render.use_motion_blur = False
VIEWS = {
    'front': ((0.0, -6.5, 1.35), (0, 0, 1.2), 35),
    'threeq': ((3.6, -4.8, 1.7), (0, 0, 1.25), 35),
    'back': ((-3.0, 5.4, 1.9), (0, 0, 1.3), 35),
    'face': ((0.35, -1.05, 2.2), (0, -0.1, 2.12), 60),
    'low': ((0.8, -1.8, 0.35), (0, 0, 1.6), 28),
}
out = os.path.join(ROOT, args.get('out', 'out/look'))
os.makedirs(out, exist_ok=True)
for v in args.get('views', 'front,threeq,back,face').split(','):
    pos, tgt, lens = VIEWS[v]
    cam.location = pos
    cam.rotation_euler = (Vector(tgt) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = lens
    cam.data.dof.use_dof = False
    sc.render.filepath = os.path.join(out, f'{v}.png')
    bpy.ops.render.render(write_still=True)
    print('wrote', v, flush=True)
