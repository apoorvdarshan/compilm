# Look-dev of the set: the crossroads, the towers, the lamp post and the maple, under a low sun with haze.
#   blender -b --factory-startup -P tools/look_set.py -- --year=40 --season=0.55 --views=street,corner,crane --percent=40
import os
import sys
import math
import time
import bpy
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from scene import util as U, tree, city, sky, props, veg, render_setup  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
args = dict(a.lstrip('-').split('=', 1) for a in argv)
year, season = float(args.get('year', 40)), float(args.get('season', 0.55))
out = os.path.join(ROOT, args.get('out', 'out/look'))
os.makedirs(out, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'
sc = bpy.context.scene
M = {}
cols = {k: U.collection(k) for k in ('city', 'tree', 'light', 'cameras')}
C = city.build(M, cols['city'])
P = props.build(M, cols['city'])
seed = P['seed']
seed.location = city.TREE + Vector((0.02, 0.0, 0.003))
seed.rotation_euler = (0.1, -0.06, 0.4)
T = tree.build(M, cols['tree'])
T.location = city.TREE
tree.set_inputs(T, year=year, season=season, wind=0.0, leaf_size=0.14)
sky.build(cols['light'], haze=float(args.get('haze', 0.0025)))
V = veg.build(M, cols['city'], C['towers'], city.TREE)
veg.set_flora(V['flora'], year=year, season=season, grass=float(args.get('grass', 0.0)), forest=1.0)
veg.set_crumble(C['towers'], float(args.get('crumble', 0.0)))
sky.set_sun(float(args.get('el', 14)), float(args.get('az', 250)), sky_strength=float(args.get('skyk', 0.22)))
for nm, v in (('green', float(args.get('green', 0.0))), ('decay', float(args.get('decay', 0.2))), ('wet', 0.0), ('snow', 0.0)):
    for nd in city.KEYED.get(nm, []):
        nd.outputs[0].default_value = v
render_setup.setup(samples=int(args.get('samples', 24)), percent=int(args.get('percent', 40)))
render_setup.gpu()
sc.render.use_motion_blur = False
sc.view_settings.exposure = float(args.get('exposure', 0.0))
cd = bpy.data.cameras.new('cam')
cd.sensor_width = 36
cd.clip_end = 3000
cam = bpy.data.objects.new('cam', cd)
U.link(cam, cols['cameras'])
sc.camera = cam
tp = city.TREE
VIEWS = {
    # down the east street at eye height, towards the junction and the corner where the seed comes down
    'street': (Vector((46.0, -3.2, 1.7)), tp + Vector((0, 2.0, 4.0)), 30),
    # across the junction from the north-east corner, the tree against the low ruin and the street running west
    'corner': (Vector((5.5, 4.0, 1.6)), tp + Vector((0, 0, 3.2)), 28),
    # high over the junction
    'crane': (Vector((9.0, -2.0, 55.0)), Vector((-8.0, -8.0, 0.0)), 22),
    # low at the foot of the lamp post, the crack in the slab
    'ground': (tp + Vector((1.1, 0.9, 0.25)), tp + Vector((0, 0, 0.12)), 50),
}
VIEWS['seed'] = (tp + Vector((0.17, 0.07, 0.032)), tp + Vector((-0.01, 0.0, 0.008)), 60)
for v in args.get('views', 'street,corner,crane').split(','):
    pos, tgt, lens = VIEWS[v]
    cam.location = pos
    cam.rotation_euler = (tgt - pos).to_track_quat('-Z', 'Y').to_euler()
    cd.lens = lens
    cd.clip_start = 0.002 if v == 'seed' else 0.05
    cd.dof.use_dof = v in ('seed', 'ground')
    cd.dof.focus_distance = (tgt - pos).length
    cd.dof.aperture_fstop = 2.0
    sc.render.filepath = os.path.join(out, f'set_{v}_y{year:g}.png')
    t0 = time.time()
    bpy.ops.render.render(write_still=True)
    print(f'LOOK {v} year {year:g} {time.time() - t0:.1f}s', flush=True)
