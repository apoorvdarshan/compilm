# Builds the whole film from code into blink2.blend.
#   blender -b --factory-startup -P build.py
import os
import sys
import json
import time
import bpy

ROOT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ROOT)

from scene import util as U, materials, laptop, room, city, character, anim, shots, render_setup  # noqa: E402


def main():
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'
    sc = bpy.context.scene
    sc.name = 'blink'
    fonts = {
        'regular': bpy.data.fonts.load(os.path.join(ROOT, 'assets', 'JetBrainsMono-Regular.woff2')),
        'bold': bpy.data.fonts.load(os.path.join(ROOT, 'assets', 'JetBrainsMono-Bold.woff2')),
    }
    M = materials.build_library()
    cols = {k: U.collection(k) for k in ('room', 'laptop', 'city', 'character', 'cameras', 'title')}
    C = city.build(M, cols['city'])
    R = room.build(M, fonts, cols['room'])
    L = laptop.build(M, fonts, cols['laptop'])
    Ch = character.build(M, cols['character'])
    ch = anim.Choreo(L, R, C, Ch, M, fonts, cols['laptop'])
    ch.bake()
    shots.build(ch, cols['cameras'])
    title_times = shots.build_title(M, fonts, cols['title'])
    for i, t in enumerate(title_times):
        ch.cue(t, 'title_key')
    render_setup.setup()
    out = os.path.join(ROOT, 'out')
    os.makedirs(out, exist_ok=True)
    with open(os.path.join(ROOT, 'audio', 'cues.json'), 'w') as f:
        json.dump(sorted(ch.cues, key=lambda c: c['t']), f, indent=1)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'blink2.blend'))
    print(f'BUILD OK in {time.time() - t0:.1f}s  objects={len(bpy.data.objects)}  frames={sc.frame_end}')


main()
