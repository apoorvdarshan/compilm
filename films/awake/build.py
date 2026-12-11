# Builds the whole film from code into awake.blend, and its cue sheet into audio/cues.json.
#   blender -b --factory-startup -P sim.py -- --cell=0.016       (once: the blanket, about 8 minutes)
#   blender -b --factory-startup -P build.py -- --samples=64     (options: --cache=name for another simulation, --levels=2 for a finer quilt)
import json
import math
import os
import sys
import time
import bpy
from mathutils import Vector

ROOT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ROOT)
from scene import util as U, story as ST, materials as MT, room as RM, bed as BED, pov as POV, fx as FX, render_setup  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
args = dict(a.lstrip('-').split('=', 1) if '=' in a else (a.lstrip('-'), '1') for a in argv)


def main():
    t_start = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'
    sc = bpy.context.scene
    sc.name = 'awake'
    sc.render.fps = ST.FPS
    sc.frame_start, sc.frame_end = 1, int(round(ST.DURATION * ST.FPS))
    fonts = {'regular': bpy.data.fonts.load(os.path.join(ROOT, 'assets', 'JetBrainsMono-Regular.woff2'))}
    cols = {k: U.collection(k) for k in ('room', 'bed', 'eye', 'fx', 'title')}
    M = MT.build()
    sc.world = RM.world()
    R = RM.build(cols['room'], M)
    B = BED.build(cols['bed'], M, cache=args.get('cache', 'blanket'), levels=int(args.get('levels', 1)))
    cam, lids = POV.build(cols['eye'], M['lid'])
    puffs = FX.breath(cols['fx'], M)
    it = FX.it(cols['fx'], M)
    turned = {}
    tcam = FX.title(fonts, cols['title'], M)
    for name, t0, ob in (('POV', 0.0, cam), ('TITLE', ST.T_TITLE, tcam)):
        m = sc.timeline_markers.new(name, frame=ST.F(t0))
        m.camera = ob
    sc.camera = cam
    # ---- the clock: every value, every frame
    f_pov = ST.F(ST.T_TITLE)
    prev = None
    for f in range(1, sc.frame_end + 1):
        t = (f - 1) / ST.FPS
        if f <= f_pov:
            prev = POV.pose(cam, lids, t, frame=f, prev=prev)
        BED.pose(B, min(t, ST.T_TITLE), frame=f)
        FX.pose(R, puffs, t, f)
        FX.pose_it(it, t, f, turned)
        sc.view_settings.exposure = ST.exposure(t)
        sc.view_settings.keyframe_insert('exposure', frame=f)
    FX.constant(R)
    render_setup.setup(samples=int(args.get('samples', 96)))
    sc.frame_set(1)
    os.makedirs(os.path.join(ROOT, 'audio'), exist_ok=True)
    cues = ST.cues()
    with open(os.path.join(ROOT, 'audio', 'cues.json'), 'w') as fh:
        json.dump(cues, fh, indent=1)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, args.get('blend', 'awake.blend')))
    print(f'BUILD OK in {time.time() - t_start:.1f}s  objects={len(bpy.data.objects)}  frames={sc.frame_end}  cues={len(cues)}')


main()