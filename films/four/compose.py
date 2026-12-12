# four: puts the layers of each shot together into the finished frames (out/layers -> out/frames), with ffmpeg.
#
#   python3 compose.py [--layers=out/layers] [--out=out/frames] [--frames=200,450]     (any Python 3; needs ffmpeg)
#
# The recipes are in scene/story.py: the mirror's picture is flipped and cooled, the main picture (rendered with a
# hole where the glass is) goes over it.
import importlib.util
import os
import subprocess
import sys
import types

ROOT = os.path.dirname(os.path.abspath(__file__))
# story.py only needs two numbers from the lift module here; give it a stand-in so that no Blender is needed
pkg = types.ModuleType('scene'); pkg.__path__ = [os.path.join(ROOT, 'scene')]; sys.modules['scene'] = pkg
lift = types.ModuleType('scene.lift'); lift.BACK_Y, lift.DISPLAY = 0.55, (0.60, 0.17); sys.modules['scene.lift'] = lift
for name in ('lipsync', 'story'):
    spec = importlib.util.spec_from_file_location('scene.' + name, os.path.join(ROOT, 'scene', name + '.py'))
    mod = importlib.util.module_from_spec(spec); sys.modules['scene.' + name] = mod; spec.loader.exec_module(mod)
story = sys.modules['scene.story']

args = dict(a.lstrip('-').split('=', 1) for a in sys.argv[1:] if '=' in a)
src = os.path.join(ROOT, args.get('layers', 'out/layers'))
dst = os.path.join(ROOT, args.get('out', 'out/frames'))
os.makedirs(dst, exist_ok=True)
only = [int(x) for x in args['frames'].split(',')] if 'frames' in args else None


def run(first, count, shot):
    recipe = story.RECIPES[shot]
    cmd = ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y']
    for layer, _ in recipe:
        cmd += ['-framerate', '24', '-start_number', str(first), '-i', os.path.join(src, layer, 'f%05d.png')]
    parts, prev = [], None
    for i, (layer, flt) in enumerate(recipe):
        parts.append(f'[{i}:v]{flt or "null"}[l{i}]')
        if prev is None:
            prev = f'[l{i}]'
        else:
            parts.append(f'{prev}[l{i}]overlay=format=auto[o{i}]')
            prev = f'[o{i}]'
    parts.append(f'{prev}format=rgb24[out]')
    cmd += ['-filter_complex', ';'.join(parts), '-map', '[out]', '-frames:v', str(count), '-start_number', str(first),
            os.path.join(dst, 'f%05d.png')]
    subprocess.run(cmd, check=True)


if only:
    for f in only:
        run(f, 1, story.shot((f - 1) / story.FPS)[0])
else:
    bounds = [int(round(s * story.FPS)) + 1 for _, s in story.SHOTS] + [story.FRAMES + 1]
    for (name, _), a, b in zip(story.SHOTS, bounds, bounds[1:]):
        run(a, b - a, name)
        print(f'{name}: frames {a}-{b - 1}', flush=True)
