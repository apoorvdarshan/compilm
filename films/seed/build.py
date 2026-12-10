# Builds the whole film from code into seed.blend, and its cue sheet into audio/cues.json.
#   blender -b --factory-startup -P build.py
import os
import sys
import json
import math
import time
import bpy
from mathutils import Vector

ROOT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ROOT)

from scene import util as U, tree as TR, city as CT, props as PR, sky as SK, veg as VG, fx as FX, shots as SH, story as ST, render_setup  # noqa: E402


def main():
    t_start = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'
    sc = bpy.context.scene
    sc.name = 'seed'
    sc.render.fps = ST.FPS
    sc.frame_start, sc.frame_end = 1, int(round(ST.DURATION * ST.FPS))
    fonts = {'regular': bpy.data.fonts.load(os.path.join(ROOT, 'assets', 'JetBrainsMono-Regular.woff2'))}
    M = {}
    cols = {k: U.collection(k) for k in ('city', 'tree', 'flora', 'fx', 'light', 'cameras', 'title')}
    C = CT.build(M, cols['city'])
    P = PR.build(M, cols['city'])
    tree = TR.build(M, cols['tree'])
    tree.location = CT.TREE
    SK.build(cols['light'])
    V = VG.build(M, cols['flora'], C['towers'], CT.TREE)
    cues = []

    def cue(t, name, **kw):
        cues.append(dict(t=round(t, 3), name=name, **kw))

    # ---- the key that falls, lands in the crack and sprouts; it rots away in its first year
    seed = P['seed']
    s_start, s_end = CT.TREE + Vector((2.4, -1.6, 5.8)), CT.TREE + Vector((0.02, 0.0, 0.003))
    FX.key_seed(seed, s_start, s_end, 7.0, ST.LAND)
    for (tt, s) in ((ST.LAND, 1.0), (16.5, 1.0), (21.0, 0.55), (24.0, 0.0)):
        seed.scale = (s, s, s)
        seed.keyframe_insert('scale', frame=ST.F(tt))
    cue(7.0, 'seed_whirr', dur=ST.LAND - 7.0)
    cue(ST.LAND, 'seed_land')
    # ---- the second key, from the giant's crown, a thousand years on
    key2 = PR.samara(cols['fx'], M)
    k_start = CT.TREE + Vector((13.5, -8.0, 15.5))                 # from the lower edge of the giant's crown, into the open
    k_end = k_start + Vector((2.2, -1.5, -7.5))
    FX.key_seed(key2, k_start, k_end, 76.8, 84.0, spin=3.0)
    FX.show_between(key2.children[0], 76.0, 84.0)
    FX.show_between(key2.children[1], 76.0, 84.0)
    cue(77.0, 'seed_whirr', dur=6.5)
    # ---- weather and events
    r3 = FX.rain('rain_crack', cols['fx'], CT.TREE + Vector((0.3, 0.2, 0.0)), Vector((2.2, 2.2, 2.4)), 1400, speed=6.5, length=0.12)
    FX.show_between(r3, 13.2, 17.0)
    rs = FX.rain('rain_storm', cols['fx'], Vector((4.0, -8.0, 0.0)), Vector((60.0, 60.0, 30.0)), 16000, speed=13.0, length=0.55, seed=5)
    FX.show_between(rs, 36.0, 48.0)
    cue(13.3, 'rain_light', dur=3.8)
    cue(36.0, 'storm', dur=12.0)
    strikes = [37.3, 39.8, 41.2, 42.5]
    FX.lightning(cols['fx'], Vector((-60.0, -80.0, 220.0)), strikes)
    for t in strikes:
        cue(t + 0.35, 'thunder')
    # the tower that falls: the tall one on the north-west corner, behind the tree as the storm cameras see it
    best = bpy.data.objects['tower_nw']
    bh = max((best.matrix_world @ Vector(c)).z for c in best.bound_box)
    eye = Vector((8.5, -13.5, 1.8))
    away = (sum([best.matrix_world @ Vector(c) for c in best.bound_box], Vector()) / 8 - eye)
    away.z = 0
    away.normalize()
    FX.collapse(best, 43.0, 3.4, away)
    base = sum([best.matrix_world @ Vector(c) for c in best.bound_box], Vector()) / 8
    base.z = 0
    FX.dust('tower_dust', cols['fx'], M, base, 45.6, 4.0)
    cue(43.0, 'tower_groan')
    cue(45.4, 'tower_crash')
    print('FALLS', best.name, round(bh, 1), 'm')
    # ---- cameras and title
    SH.build(cols['cameras'], {'seed_at': lambda t: FX.seed_path(min(max(t, 7.0), ST.LAND), s_start, s_end, 7.0, ST.LAND),
                               'key2_at': lambda t: FX.seed_path(min(max(t, 76.8), 84.0), k_start, k_end, 76.8, 84.0),
                               'falls_at': base})
    SH.title(M, fonts, cols['title'])
    # ambience under each part of the story
    cue(0.0, 'wind_ruins', dur=13.2)
    cue(13.6, 'growth_swell')
    cue(17.0, 'seasons', dur=19.0)
    cue(29.8, 'growth_swell')
    cue(47.6, 'centuries', dur=16.6)
    cue(64.0, 'forest_morning', dur=26.0)
    cue(76.0, 'leaves_rustle', dur=8.0)
    # ---- the clock: every value, every frame
    lamp = C['lamp']
    dists = {tw.name: (sum([tw.matrix_world @ Vector(c) for c in tw.bound_box], Vector()) / 8 - CT.TREE).length for tw in C['towers']}
    gid = None
    for f in range(1, sc.frame_end + 2):
        t = (f - 1) / ST.FPS
        y, s = ST.year(t), ST.season(t)
        TR.set_inputs(tree, frame=f, year=y, season=s, wind=ST.wind(t), leaf_size=0.14)
        g = ST.giant(t)
        tree.scale = (g, g, g)
        tree.keyframe_insert('scale', frame=f)
        if f % 2 == 1:
            for ft in V['forest']:
                TR.set_inputs(ft, frame=f, season=s, wind=0.6 * ST.wind(t))
            VG.set_flora(V['flora'], frame=f, year=y, season=s, grass=ST.grass(t), forest=1.0 if y > 30 else 0.0)
            CT.key_value('green', f, ST.green(t))
            CT.key_value('snow', f, ST.snow(t))
            CT.key_value('wet', f, ST.wet(t))
            CT.key_value('decay', f, ST.decay(t))
            CT.key_value('rust', f, 0.4 + 0.6 * U.smooth(U.inv(0.0, 300.0, max(0.0, y))))
            lamp.rotation_euler = (ST.lamp_lean(t), -0.6 * ST.lamp_lean(t), 0.0)
            lamp.keyframe_insert('rotation_euler', frame=f)
            el, az, en, col, skyk, haze, ex = ST.light(t)
            SK.set_sun(el, az, frame=f, energy=en, color=col, sky_strength=skyk, haze=haze)
            SK.set_clouds(f, *ST.clouds(t))
            sc.view_settings.exposure = ex
            sc.view_settings.keyframe_insert('exposure', frame=f)
        if f % 12 == 1 and t >= 47.0:
            VG.set_crumble([tw for tw in C['towers'] if tw.name != best.name], lambda tw: ST.crumble(t, dists[tw.name]), frame=f)
    VG.set_crumble(C['towers'], 0.0, frame=1)
    render_setup.setup(samples=24)
    sc.render.use_motion_blur = True
    os.makedirs(os.path.join(ROOT, 'out'), exist_ok=True)
    os.makedirs(os.path.join(ROOT, 'audio'), exist_ok=True)
    with open(os.path.join(ROOT, 'audio', 'cues.json'), 'w') as fh:
        json.dump(sorted(cues, key=lambda c: c['t']), fh, indent=1)
    sc.frame_set(1)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'seed.blend'))
    print(f'BUILD OK in {time.time() - t_start:.1f}s  objects={len(bpy.data.objects)}  frames={sc.frame_end}  cues={len(cues)}')


main()
