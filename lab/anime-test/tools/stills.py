# Stills of the character for the design rounds: the face from three angles, the eyes close, the head lowered.
#   .venv/bin/python tools/stills.py --out=out/stills [--round=1] [--views=front,quarter,side,eyes,low] [--percent=100]
import os
import sys
import time
import math
import bpy

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from scene import look, geo, render_setup  # noqa: E402
from scene.character import Character      # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
args = dict(a.lstrip('-').split('=', 1) if '=' in a else (a.lstrip('-'), '1') for a in argv if a.startswith('--'))

VIEWS = {   # name: (yaw, pitch, camera distance, look-at height, ink line width, pose)
    'bust':    (0.0, 0.0, 3.00, 0.020, 0.0020, {'pen': 1.4, 'detail': 0.0}),
    'bust_q':  (-38.0, 0.0, 3.00, 0.020, 0.0020, {'pen': 1.4, 'detail': 0.0}),
    'bust_low': (-38.0, 26.0, 3.00, 0.020, 0.0020, {'pen': 1.4, 'detail': 0.0, 'blink': 0.5}),
    'front':   (0.0, 0.0, 1.78, 0.094, 0.0020, {}),
    'quarter': (-38.0, 0.0, 1.78, 0.094, 0.0020, {}),
    'side':    (-90.0, 0.0, 1.78, 0.094, 0.0020, {}),
    'low':     (-38.0, 24.0, 1.78, 0.086, 0.0020, {}),
    'eyes':    (0.0, 0.0, 0.86, 0.094, 0.0020, {'pen': 0.62, 'detail': 2.0}),
    'eyes_q':  (-32.0, 0.0, 0.86, 0.094, 0.0020, {'pen': 0.62}),
    'blink':   (0.0, 0.0, 0.86, 0.094, 0.0020, {'pen': 0.62, 'blink': 1.0}),
    'half':    (0.0, 0.0, 0.86, 0.094, 0.0020, {'pen': 0.62, 'blink': 0.5}),
    'wide':    (0.0, 0.0, 0.86, 0.094, 0.0020, {'pen': 0.62, 'detail': 2.0, 'wide': 1.0, 'pupil': 0.40, 'window': 1.4}),
    'tight':   (0.0, 0.0, 0.86, 0.094, 0.0020, {'pen': 0.62, 'tight': 1.0, 'brow': 1.0}),
}
for _k in (25, 50, 75, 100):
    VIEWS[f'thing{_k}'] = (0.0, 0.0, 0.62, 0.0895, 0.0020, {'pen': 0.66, 'detail': 2.0, 'wide': _k / 100.0, 'pupil': 0.40, 'thing': _k / 100.0, 'window': 1.4})
for _v in ('A', 'I', 'U', 'E', 'O', 'MBP', 'FV', 'rest'):
    VIEWS['m' + _v] = (0.0, 0.0, 0.80, 0.026, 0.0020, {'pen': 0.62, 'mouth': {_v: 1.0}})
    VIEWS['q' + _v] = (-38.0, 0.0, 0.80, 0.026, 0.0020, {'pen': 0.62, 'mouth': {_v: 1.0}})


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    render_setup.setup(sc, samples=int(args.get('samples', 24)), percent=int(args.get('percent', 100)))
    look.defaults(sc)
    look.set_light(sc, (-0.45, -0.75, 0.50))
    bald = bool(args.get('bald'))
    ch = Character(hair=not bald, body=not bald).build()
    wall = look.mat_flat('wall', float(args.get('wall', 0.0)))      # plain paper behind the head
    geo.mesh_object('wall', [[-3, 1.2, -2], [3, 1.2, -2], [3, 1.2, 3], [-3, 1.2, 3]], [[0, 1, 2, 3]],
                    smooth=False, materials=[wall])
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    sc.collection.objects.link(cam)
    cam.data.lens, cam.data.clip_start, cam.data.clip_end = 100.0, 0.05, 50.0
    cam.rotation_euler = (math.pi / 2, 0, 0)
    sc.camera = cam
    out = os.path.join(ROOT, args.get('out', 'out/stills'))
    os.makedirs(out, exist_ok=True)
    prefix = f"round{args['round']}_" if 'round' in args else ''
    for name in args.get('views', 'front,quarter,side,eyes,low').split(','):
        yaw, pitch, dist, zc, line, pose = VIEWS[name]
        cam.location = (0.0, -dist, zc)
        # the outline grows with the drawing, but less than in proportion (a close-up is not drawn with a brush)
        line = line * (dist / 1.78) ** 0.45
        ch.pose(yaw=yaw, pitch=pitch, line=line, **pose)
        sc.render.filepath = os.path.join(out, f'{prefix}{name}.png')
        t = time.time()
        bpy.ops.render.render(write_still=True)
        print(f'STILL {name} {time.time() - t:.1f}s -> {sc.render.filepath}', flush=True)


main()
