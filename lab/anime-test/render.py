# Renders the clip, frame by frame, straight from code (no .blend file is needed).
#
#   blender -b --factory-startup -P render.py -- --range=1-240 --out=out/frames --resume      (the whole clip)
#   blender -b --factory-startup -P render.py -- --frames=1,60,120,200 --percent=50 --out=out/stills
#   .venv/bin/python render.py --range=1-240 --out=out/frames --resume                        (bpy as a Python module)
#
# Frames are numbered 1..240 on disk (f00001.png ...).  Each frame is a pure function of its number, so the
# range can be split across several runs or machines in any order.
import os
import sys
import time
import bpy

ROOT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ROOT)
from scene import film, acting, render_setup  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
args = dict(a.lstrip('-').split('=', 1) if '=' in a else (a.lstrip('-'), '1') for a in argv if a.startswith('--'))

percent = int(args.get('percent', 100))
fm = film.Film(ROOT, samples=int(args.get('samples', 24)), percent=percent, take=args.get('take', 'line_v4'))
sc = fm.sc
out = os.path.join(ROOT, args.get('out', 'out/frames'))
os.makedirs(out, exist_ok=True)

if 'frames' in args:
    frames = [int(x) for x in args['frames'].split(',')]
else:
    a, b = args.get('range', f'1-{acting.FRAMES}').split('-')
    frames = list(range(int(a), int(b) + 1, int(args.get('step', 1))))


def black(path):
    w, h = render_setup.WIDTH * percent // 100, render_setup.HEIGHT * percent // 100
    img = bpy.data.images.new('black', w, h, alpha=False)
    img.pixels.foreach_set([0.0, 0.0, 0.0, 1.0] * (w * h))
    img.filepath_raw = path
    img.file_format = 'PNG'
    img.save()
    bpy.data.images.remove(img)


t_all = time.time()
done = 0
for i, f in enumerate(frames):
    path = os.path.join(out, f'f{f:05d}.png')
    if args.get('resume') and os.path.exists(path):
        continue
    t = time.time()
    shot = fm.apply(f - 1)
    if shot == 'black':
        black(path)
    else:
        sc.render.filepath = path
        bpy.ops.render.render(write_still=True)
    done += 1
    print(f'FRAME {f} shot {shot} {time.time() - t:.1f}s  ({i + 1}/{len(frames)})', flush=True)
print(f'DONE {done} frames in {time.time() - t_all:.0f}s', flush=True)
