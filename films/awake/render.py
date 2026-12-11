# Render frames from awake.blend.
#   blender -b awake.blend -P render.py -- --frames=1,200,400 --percent=50 --samples=32 --out=out/stills
#   blender -b awake.blend -P render.py -- --range=1-2160 --out=out/frames --resume          (final)
import os
import sys
import time
import bpy

ROOT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ROOT)
from scene import render_setup, story as ST  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
args = dict(a.lstrip('-').split('=', 1) if '=' in a else (a.lstrip('-'), '1') for a in argv)

sc = bpy.context.scene
render_setup.gpu()
if 'samples' in args:
    sc.cycles.samples = int(args['samples'])
if 'percent' in args:
    sc.render.resolution_percentage = int(args['percent'])
if 'noblur' in args:
    sc.render.use_motion_blur = False
if 'expose' in args:                                   # (for look tests: add stops to every frame)
    extra = float(args['expose'])
    ad = sc.animation_data
    sc.animation_data_clear()
else:
    extra = None
out = os.path.join(ROOT, args.get('out', 'out/stills'))
os.makedirs(out, exist_ok=True)

if 'times' in args:
    frames = [ST.F(float(x)) for x in args['times'].split(',')]
elif 'frames' in args:
    frames = [int(x) for x in args['frames'].split(',')]
else:
    a, b = args.get('range', f'{sc.frame_start}-{sc.frame_end}').split('-')
    frames = list(range(int(a), int(b) + 1, int(args.get('step', 1))))

skip_existing = bool(args.get('resume'))
t_all = time.time()
for i, f in enumerate(frames):
    path = os.path.join(out, f'f{f:05d}.png')
    if skip_existing and os.path.exists(path):
        continue
    sc.frame_set(f)
    if extra is not None:
        sc.view_settings.exposure = ST.exposure((f - 1) / ST.FPS) + extra
    sc.render.filepath = path
    t = time.time()
    bpy.ops.render.render(write_still=True)
    print(f'FRAME {f} {time.time() - t:.1f}s  ({i + 1}/{len(frames)})', flush=True)
print(f'DONE {len(frames)} frames in {time.time() - t_all:.0f}s', flush=True)