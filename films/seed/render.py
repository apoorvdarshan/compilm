# Render frames from seed.blend.
#   blender -b seed.blend -P render.py -- --frames=1,120,240 --percent=50 --samples=24 --out=out/stills
#   blender -b seed.blend -P render.py -- --range=1-2016 --out=out/frames          (final)
import os
import sys
import time
import bpy

ROOT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ROOT)
from scene import render_setup  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
args = dict(a.lstrip('-').split('=', 1) if '=' in a else (a.lstrip('-'), '1') for a in argv)

sc = bpy.context.scene
render_setup.gpu()
if 'samples' in args:
    sc.cycles.samples = int(args['samples'])
if 'percent' in args:
    sc.render.resolution_percentage = int(args['percent'])
if args.get('noblur'):
    sc.render.use_motion_blur = False
out = os.path.join(ROOT, args.get('out', 'out/stills'))
os.makedirs(out, exist_ok=True)

if 'frames' in args:
    frames = [int(x) for x in args['frames'].split(',')]
else:
    a, b = args.get('range', f'{sc.frame_start}-{sc.frame_end}').split('-')
    frames = list(range(int(a), int(b) + 1, int(args.get('step', 1))))

skip_existing = bool(args.get('resume'))
from scene import story  # noqa: E402
marks = sorted((m.frame, m.name) for m in sc.timeline_markers)


def shot_of(f):
    name = marks[0][1]
    for fr, nm in marks:
        if fr <= f:
            name = nm
    return name


t_all = time.time()
for i, f in enumerate(frames):
    path = os.path.join(out, f'f{f:05d}.png')
    if skip_existing and os.path.exists(path):
        continue
    # motion blur costs three evaluations of the growing forest: only where it shows (unless --noblur)
    sc.render.use_motion_blur = (not args.get('noblur')) and shot_of(f) in story.BLUR_SHOTS
    sc.frame_set(f)
    sc.render.filepath = path
    t = time.time()
    bpy.ops.render.render(write_still=True)
    print(f'FRAME {f} {time.time() - t:.1f}s  ({i + 1}/{len(frames)})', flush=True)
print(f'DONE {len(frames)} frames in {time.time() - t_all:.0f}s', flush=True)
