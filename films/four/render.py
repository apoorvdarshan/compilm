# four: renders the layers of the film, frame by frame, straight from code (no .blend file, no keyframes).
#
#   B=/Applications/Blender.app/Contents/MacOS/Blender
#   $B -b --factory-startup -P render.py -- --range=1-1440            the whole film's layers -> out/layers
#   $B -b --factory-startup -P render.py -- --frames=200,450,900 --out=out/test
#   options: --gpu=1 (Metal), --percent=50, --samples=24, --resume=1
#
# A frame whose layer is in the same state as on the frame before (the character is drawn on twos and most
# cameras stand still) is copied instead of rendered again.  Then: python3 compose.py, audio/mix.py, encode.sh.
import os
import shutil
import sys
import time
import bpy
from mathutils import Vector

ROOT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ROOT)
from scene import story, look, render_setup  # noqa: E402
from scene.character import Character  # noqa: E402
from scene.lift import Lift  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
args = dict(a.lstrip('-').split('=', 1) if '=' in a else (a.lstrip('-'), '1') for a in argv if a.startswith('--'))
percent = int(args.get('percent', 100))
out = os.path.join(ROOT, args.get('out', 'out/layers'))

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.name = 'four'
render_setup.setup(sc, samples=int(args.get('samples', 24)), percent=percent)
if args.get('gpu'):
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'METAL'
    prefs.refresh_devices()
    for d in prefs.devices:
        d.use = (d.type == 'METAL')
    sc.cycles.device = 'GPU'
look.defaults(sc)
ch = Character().build()
lift = Lift().build()
cam = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
sc.collection.objects.link(cam)
cam.data.sensor_width = 36.0
cam.data.clip_start, cam.data.clip_end = 0.05, 60.0
sc.camera = cam
trk = story.tracks(ROOT)
figure = list(ch.col.objects)
HEAD = Vector((0.0, 0.0, 0.09))

if 'frames' in args:
    frames = [int(x) for x in args['frames'].split(',')]
else:
    a, b = args.get('range', f'1-{story.FRAMES}').split('-')
    frames = list(range(int(a), int(b) + 1))


def rnd(v):
    if isinstance(v, dict):
        return tuple((k, rnd(x)) for k, x in sorted(v.items()) if k not in ('head_fn', 't'))
    if isinstance(v, (tuple, list)):
        return tuple(rnd(x) for x in v)
    return round(v, 5) if isinstance(v, float) else v


def signature(layer):
    p = layer['pose']
    past = tuple(rnd(p['head_fn'](p['t'] - d)) for d in (0.08, 0.2, 0.4)) if p else ()
    return repr((rnd({k: v for k, v in layer.items() if k != 'pose'}), rnd(p) if p else None, past))


def apply(layer, frame):
    c = layer['cam']
    pos, aim = Vector(c['pos']), Vector(c['look'])
    cam.data.lens = c['lens']
    cam.location = pos
    quat = (aim - pos).to_track_quat('-Z', 'Y')
    cam.rotation_euler = quat.to_euler()
    m = quat.to_matrix()
    dist = (HEAD - pos).length
    p = layer['pose']
    for ob in figure:
        ob.hide_render = p is None
    if p is not None:
        ch.pose(yaw=p['yaw'], pitch=p['pitch'], roll=p['roll'], line=story.LINE * (dist / 1.50) ** 0.45,
                pen=(dist / 1.5) ** 0.55, detail=0.0 if dist >= 2.2 else 1.0 if dist >= 1.0 else 2.0,
                head_fn=p['head_fn'], t=p['t'], cam_right=tuple(m.col[0]), cam_up=tuple(m.col[1]),
                cam_dir=tuple(-m.col[2]), rise=p.get('rise', 0.0), **p['face'])
        lx, ly, lz = layer.get('light') or (story.LIGHT_HI if dist >= 2.0 else story.LIGHT_FACE)
        if not layer.get('light'):
            lx += 0.78 * max(0.0, min(1.0, p['yaw'] / 55.0))      # the light goes round with her face when she turns from it
        look.set_light(sc, (lx, ly, lz))
    lift.show(*layer['show'])
    lift.digit(layer['digit'], layer.get('arrow', True))
    lift.doors(layer['doors'])
    sc['at_band'], sc['at_band_x'], sc['at_cold'], sc['at_dim'] = layer['band'], 0.0, layer['cold'], layer['dim']
    sc['at_phone'] = layer.get('phone', 0.0)
    sc.render.film_transparent = bool(layer['alpha'])
    sc.render.image_settings.color_mode = 'RGBA' if layer['alpha'] else 'RGB'
    sc.frame_set(frame + 1)


last = {}                   # layer name -> (signature, path)
t_all = time.time()
rendered = copied = 0
# One kind of layer at a time, not one frame at a time: switching between clear and solid film makes the
# graphics card prepare its kernels again, which costs more than the frame itself.
plan = {f: story.layers(f - 1, trk) for f in frames}
jobs = [(f, plan[f][0], layer) for name in ('mir', 'bg', 'figb', 'figa', 'main') for f in frames
        for layer in plan[f][1] if layer['name'] == name]
for f, shot, layer in jobs:
    if True:
        d = os.path.join(out, layer['name'])
        os.makedirs(d, exist_ok=True)
        path = os.path.join(d, f'f{f:05d}.png')
        sig = signature(layer)
        prev = last.get(layer['name'])
        last[layer['name']] = (sig, path)
        if args.get('resume') and os.path.exists(path):
            continue
        if prev and prev[0] == sig and os.path.exists(prev[1]):
            shutil.copyfile(prev[1], path)
            copied += 1
            continue
        t = time.time()
        apply(layer, f - 1)
        sc.render.filepath = path
        bpy.ops.render.render(write_still=True)
        rendered += 1
        print(f'FRAME {f} {shot} {layer["name"]} {time.time() - t:.1f}s', flush=True)
print(f'DONE rendered {rendered}, copied {copied}, in {time.time() - t_all:.0f}s', flush=True)
