# Look at what each light does on its own: blender -b awake.blend -P tools/passes.py -- --time=14.0
#   --only=moon,hall_light   which lights (also: world, glow)      --hide=it_   leave out objects whose names start so
#   --tag=name               added to the file names
import os
import sys
import bpy

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from scene import render_setup, story as ST  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
args = dict(a.lstrip('-').split('=', 1) if '=' in a else (a.lstrip('-'), '1') for a in argv)
t = float(args.get('time', 14.0))
sc = bpy.context.scene
render_setup.gpu()
sc.cycles.samples = int(args.get('samples', 48))
sc.render.resolution_percentage = int(args.get('percent', 50))
sc.render.use_motion_blur = False
sc.frame_set(ST.F(t))
out = os.path.join(ROOT, 'out', 'passes')
os.makedirs(out, exist_ok=True)
lights = {ob.name: ob for ob in bpy.data.objects if ob.type == 'LIGHT'}
glows = [ob for ob in bpy.data.objects if 'glow' in ob.keys() or 'on' in ob.keys()]
world = sc.world.node_tree.nodes['Background'].inputs[1]
base = {n: ob.data.energy for n, ob in lights.items()}
for ob in lights.values():
    if ob.data.animation_data:
        ob.data.animation_data_clear()
for ob in glows:
    ob.animation_data_clear()
for ob in bpy.data.objects:
    if 'hide' in args and ob.name.startswith(args['hide']):
        ob.animation_data_clear()
        ob.hide_render = True
tag = args.get('tag', '')
w0 = world.default_value
gl0 = {ob.name: {k: ob[k] for k in ('glow', 'on') if k in ob.keys()} for ob in glows}
for only in args.get('only', 'moon,street_lamp,fanlight,hall_light,world,glow').split(','):
    for n, ob in lights.items():
        ob.data.energy = base[n] if n == only else 0.0
    world.default_value = w0 if only == 'world' else 0.0
    for ob in glows:
        for k, v in gl0[ob.name].items():
            ob[k] = v if only == 'glow' else 0.0
        ob.update_tag()
    sc.render.filepath = os.path.join(out, f'{t:06.2f}_{only}{tag}.png')
    bpy.ops.render.render(write_still=True)
    print('PASS', only, flush=True)