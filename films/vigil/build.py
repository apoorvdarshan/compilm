# Builds the whole film from code into vigil.blend (and the sound cue sheet, audio/cues.json).
#   blender -b --factory-startup -P build.py
import os
import sys
import json
import time
import bpy

ROOT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ROOT)

from scene import util as U, materials, armour, foundry, anim, shots, render_setup, planet, pod, drop, stand, epilogue, battle, coda, fallen, oath, fall, ranks, resolve, seven, relight, six, nod, night, cry, final  # noqa: E402


def main():
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'
    sc = bpy.context.scene
    sc.name = 'vigil'
    fonts = {
        'regular': bpy.data.fonts.load(os.path.join(ROOT, 'assets', 'JetBrainsMono-Regular.woff2')),
        'bold': bpy.data.fonts.load(os.path.join(ROOT, 'assets', 'JetBrainsMono-Bold.woff2')),
    }
    M = materials.build_library()
    materials.build_world_library(M)
    cols = {k: U.collection(k) for k in ('forge', 'hero', 'fx', 'cameras', 'title', 'world', 'pod', 'cabin', 'cabin_rig', 'walker', 'squad')}
    FX = foundry.build(M, cols['forge'])
    W = planet.build(M, cols['world'])
    P = pod.build_pod(M, cols['pod'])
    C = pod.build_cabin(M, cols['cabin'])
    R = armour.build(M, cols['hero'])
    RB = armour.build(M, cols['cabin_rig'], prefix='cabin')
    RC = armour.build(M, cols['walker'], prefix='walker')
    # the ranks: down the line, brother by brother, to him (before the oath; the machines wait for it too)
    ranks.configure()
    anim.apply_insert(ranks.AT, ranks.DUR, ranks.SHOTS)
    stand.apply_insert(ranks.AT, ranks.DUR)
    epilogue.apply_insert(ranks.AT, ranks.DUR)
    battle.shift(ranks.DUR)
    # the oath: the line raises its blades before the machines come out of the smoke (the machines wait for it)
    oath.configure()
    anim.apply_insert(oath.AT, oath.DUR, oath.SHOTS)
    stand.apply_insert(oath.AT, oath.DUR)
    epilogue.apply_insert(oath.AT, oath.DUR)
    battle.shift(oath.DUR)
    # the cry: he throws his blade out at the machines and the line roars (where the charge began; the battle moves on)
    cry.configure()
    anim.apply_insert(cry.AT, cry.DUR, cry.SHOTS)
    stand.apply_insert(cry.AT, cry.DUR)
    epilogue.apply_insert(cry.AT, cry.DUR)
    battle.shift(cry.DUR)
    # the battle is inserted after the charge: every later beat moves on by its length
    anim.apply_insert(battle.AT, battle.DUR, battle.SHOTS)
    stand.apply_insert(battle.AT, battle.DUR)
    epilogue.apply_insert(battle.AT, battle.DUR)
    battle.configure()
    # resolve: he lifts his head to the machine over him, his blade burning brighter (between the battle and the blow)
    resolve.configure()
    anim.apply_insert(resolve.AT, resolve.DUR, resolve.SHOTS)
    stand.apply_insert(resolve.AT, resolve.DUR)
    epilogue.apply_insert(resolve.AT, resolve.DUR)
    # the machine falls: between the white-out and the dawn
    fall.configure()
    anim.apply_insert(fall.AT, fall.DUR, fall.SHOTS)
    stand.apply_insert(fall.AT, fall.DUR)
    epilogue.apply_insert(fall.AT, fall.DUR)
    # the long night: he kneels among the wreckage while the stars wheel over him (between the fall and the dawn)
    night.configure()
    anim.apply_insert(night.AT, night.DUR, night.SHOTS)
    stand.apply_insert(night.AT, night.DUR)
    epilogue.apply_insert(night.AT, night.DUR)
    # the fallen: two shots of the brothers who did not rise, just before he does
    fallen.configure()
    anim.apply_insert(fallen.AT, fallen.DUR, fallen.SHOTS)
    stand.apply_insert(fallen.AT, fallen.DUR)
    epilogue.apply_insert(fallen.AT, fallen.DUR)
    # the coda, the vigil at nightfall, goes where the title was; the title moves to the very end
    # the six: at dawn they walk out of the sunrise towards him (before the day goes: the coda moves on)
    six.configure()
    anim.apply_insert(six.AT, six.DUR, six.SHOTS)
    stand.apply_insert(six.AT, six.DUR)
    epilogue.apply_insert(six.AT, six.DUR)
    # the nod: close on him as he turns his head to the six and bows it (the coda moves on again)
    nod.configure()
    anim.apply_insert(nod.AT, nod.DUR, nod.SHOTS)
    stand.apply_insert(nod.AT, nod.DUR)
    epilogue.apply_insert(nod.AT, nod.DUR)
    coda.configure()
    anim.apply_insert(coda.AT, coda.DUR, coda.SHOTS)
    stand.apply_insert(coda.AT, coda.DUR)
    epilogue.apply_insert(coda.AT, coda.DUR)
    # the seven: the newcomers step up beside him and their blades come out down the line (after the coda, before the title)
    seven.configure()
    anim.apply_insert(seven.AT, seven.DUR, seven.SHOTS)
    stand.apply_insert(seven.AT, seven.DUR)
    epilogue.apply_insert(seven.AT, seven.DUR)
    # the final image: up and back from the seven into the night, the plain full of the horde's lights (before the title)
    final.configure()
    anim.apply_insert(final.AT, final.DUR, final.SHOTS)
    stand.apply_insert(final.AT, final.DUR)
    epilogue.apply_insert(final.AT, final.DUR)
    drop.DAWN = stand.T3['dawn']
    ch = anim.Choreo(R, FX, M, cols['fx'])
    drop.ACT2_END, drop.AMBIENT_END, drop.TITLE_AFTER = 64.0, stand.T3['dawn'], False
    dr = drop.Drop(ch, M, cols['fx'], RB, RC, P, C, W)
    dr.bake(ch.n_frames)
    stand.AMBIENT_TO, stand.TITLE_HIT = epilogue.T5['end'] - 0.5, False
    stn = stand.Stand(ch, M, cols['fx'], RC, P, W, cols['squad'])
    stn.bake(ch.n_frames)
    oath.Oath(ch, stn).bake()
    ranks.Ranks(ch, stn).bake()
    resolve.Resolve(ch, stn).bake()
    cry.Cry(ch, stn).bake()
    fall.Fall(ch, M, cols['fx'], stn).bake()
    ep = epilogue.Epilogue(ch, M, cols['fx'], stn.kneel, stn.kneel_blade)
    ep.bake(ch.n_frames)
    fallen.cues(ch)
    six.cues(ch)
    cd = coda.Coda(ch, M, cols['fx'], ep)
    cd.bake(ch.n_frames)
    seven.Seven(ch, M, cols['fx']).bake()
    print('FINAL held joints', final.bake(ch, seven.F(seven.AT + seven.DUR) - 1))
    print('NOD turn', round(nod.bake(stn.kneel, ch), 3))
    bt = battle.Battle(ch, M, cols['fx'], stn)
    bt.bake()
    ch.bake()
    night.bake(cols['fx'], ch)
    relight.hatch(cols['fx'])
    relight.step(cols['fx'])
    shots.build(ch, FX, cols['cameras'], RB, RC, stn, ep, bt, cd)
    shots.build_title(M, fonts, cols['title'], ch.cue, epilogue.T5['title'])
    render_setup.setup()
    os.makedirs(os.path.join(ROOT, 'out'), exist_ok=True)
    with open(os.path.join(ROOT, 'audio', 'cues.json'), 'w') as f:
        json.dump(sorted(ch.cues, key=lambda c: c['t']), f, indent=1)
    sc.frame_set(1)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'vigil.blend'))
    print(f'BUILD OK in {time.time() - t0:.1f}s  objects={len(bpy.data.objects)}  frames={sc.frame_end}  cues={len(ch.cues)}')


main()
