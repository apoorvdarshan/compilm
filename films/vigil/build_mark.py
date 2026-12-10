# Builds the mark (the brotherhood's emblem pressed into his shoulder plate) into mark.blend, and audio/cues_mark.json.
# In the forge, before the shoulders are fitted: the top slat of a pauldron lies red-hot on the anvil; the press comes
# down with the emblem's die, sparks burst, and as it lifts the ring and the bar are left burning in the plate, cooling.
# The same mark the bearer carries on the banner. Cut in before the shoulder shot.
#   blender -b --factory-startup -P build_mark.py
import os
import sys
import json
import math
import random
import time
import bpy
from mathutils import Vector

ROOT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ROOT)

from scene import util as U, materials, render_setup  # noqa: E402
from scene.materials import keyed_values  # noqa: E402
from scene.nodes import new as new_mat  # noqa: E402

FPS = 24
DURATION = 4.0
T_HIT = 1.35                 # the press strikes
T_UP = (1.8, 2.9)            # and rises off the plate
TOP = 0.022                  # the plate's upper face (the anvil's face is z = 0)
RAM_UP, RAM_R = 0.62, 0.11


def F(t):
    return int(round(t * FPS)) + 1


def hot_mat(name, base, rgb, k, rough=0.42, patchy=0.0):
    """Steel that glows with its own heat: the object's "glow" scales the emission; patchy > 0 breaks it into hot spots
    and darker scale."""
    m, g = new_mat(name)
    gl = g.attr('glow').outputs['Fac']
    b = g.bsdf(base=base, metal=0.85, rough=rough, emit=rgb)
    s = g.math('MULTIPLY', gl, k)
    if patchy:
        nz = g.noise(g.coords('Object'), scale=38.0, detail=6, rough=0.65)
        spots = g.math('POWER', g.math('MULTIPLY', nz.outputs['Fac'], 1.35, clamp=True), 2.5)
        s = g.math('MULTIPLY', s, g.math('ADD', 1.0 - patchy, g.math('MULTIPLY', spots, patchy)))
    g.link(s, b.inputs['Emission Strength'])
    g.output(b)
    return m


def emblem(name, coll, mat, z):
    """The mark: a vertical bar in a ring (the armour's emblem, at the size it is on the shoulder)."""
    ring = U.lathe(f'{name}_ring', [(0.050, -0.004), (0.058, -0.004), (0.058, 0.004), (0.050, 0.004), (0.050, -0.004)],
                   coll=coll, mat=mat, segments=48)
    bar = U.box(f'{name}_bar', (0.016, 0.050, 0.008), coll=coll, mat=mat, bevel=0.002)
    for ob in (ring, bar):
        ob.location = (0.0, 0.0, z)
    return ring, bar


def ram_z(t):
    if t < T_HIT:
        return TOP + 0.004 + (RAM_UP - TOP) * (1 - U.ease_in(U.inv(T_HIT - 0.55, T_HIT, t), 3))
    return TOP + 0.004 + (RAM_UP - TOP) * U.smooth(U.inv(*T_UP, t))


def main():
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'
    sc = bpy.context.scene
    sc.name = 'mark'
    n = F(DURATION) - 1
    sc.frame_start, sc.frame_end = 1, n
    sc.render.fps = FPS
    M = materials.build_library()
    materials.build_world_library(M)
    coll = U.collection('forge')
    w = bpy.data.worlds.new('dark')
    sc.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.004, 0.002, 0.001, 1)
    # the anvil, and the plate on it, red-hot
    U.box('anvil', (0.9, 0.62, 0.5), loc=(0, 0, -0.25), coll=coll, mat=M['steel_dark'], bevel=0.015)
    plate_m = hot_mat('hot_plate', (0.05, 0.05, 0.055), (1.0, 0.2, 0.025), 2.6, patchy=0.85)
    plate = U.box('plate', (0.34, 0.21, TOP), loc=(0, 0, TOP / 2), coll=coll, mat=plate_m, bevel=0.004)
    plate.rotation_euler = (0, 0, math.radians(8))
    mark_m = hot_mat('hot_mark', (0.5, 0.5, 0.5), (1.0, 0.55, 0.18), 9.0, rough=0.3)
    mark = emblem('mark', coll, mark_m, TOP - 0.0025)
    # the press: a steel ram with the die (the same mark, in relief) on its face
    ram = U.cylinder('ram', RAM_R, 0.5, loc=(0, 0, 0), coll=coll, mat=M['steel'], verts=48)
    die = emblem('die', coll, M['inlay'], 0.0)
    for ob in die:
        ob.parent = ram
        ob.location = (0, 0, -0.25 - 0.003)
    for f in range(1, n + 2):
        t = (f - 1) / FPS
        ram.location = (0, 0, ram_z(t) + 0.25)
        ram.keyframe_insert('location', frame=f)
        cool = math.exp(-max(0.0, t - T_HIT) * 0.55)
        plate['glow'] = 0.45 + 0.3 * (1.0 if t >= T_HIT else 0.0) * cool
        plate.keyframe_insert('["glow"]', frame=f)
        for ob in mark:
            ob['glow'] = (0.2 + 2.2 * cool) if t >= T_HIT else 0.0
            ob.keyframe_insert('["glow"]', frame=f)
    for ob in mark:                       # the mark is there only once it has been struck
        ob.hide_render = True
        ob.keyframe_insert('hide_render', frame=1)
        ob.hide_render = False
        ob.keyframe_insert('hide_render', frame=F(T_HIT) + 1)
    # the heat's own light, the flash of the strike, and the forge's fires far behind (out of focus)
    hot = U.point_light('plate_light', 0.0, (1.0, 0.35, 0.08), Vector((0.0, -0.05, 0.12)), radius=0.08, coll=coll)
    for f in range(1, n + 2):
        t = (f - 1) / FPS
        hot.data.energy = 3.0 + 9.0 * (1.0 if t >= T_HIT else 0.0) * math.exp(-max(0.0, t - T_HIT) * 0.7)
        hot.data.keyframe_insert('energy', frame=f)
    flash = U.point_light('strike_flash', 0.0, (1.0, 0.75, 0.45), Vector((0.0, -0.08, 0.06)), radius=0.03, coll=coll)
    for (tt, e) in ((T_HIT - 1 / FPS, 0.0), (T_HIT, 10.0), (T_HIT + 0.2, 2.0), (T_HIT + 0.5, 0.0)):
        flash.data.energy = e
        flash.data.keyframe_insert('energy', frame=F(tt))
    key = U.point_light('forge_key', 25.0, (1.0, 0.55, 0.25), Vector((-0.6, -0.5, 0.9)), radius=0.4, coll=coll)
    fires = materials.glow_mat('far_fire', (1.0, 0.40, 0.10), 30.0)
    rnd = random.Random(5)
    for k in range(9):
        b = U.sphere(f'far_fire{k}', rnd.uniform(0.03, 0.08), loc=(rnd.uniform(-2.2, 2.2), rnd.uniform(2.5, 4.5), rnd.uniform(-0.2, 1.4)),
                     coll=coll, mat=fires, segs=12, rings=6)
        b['glow'] = rnd.uniform(0.4, 1.0)
        b.visible_shadow = False
    # sparks: thrown out from under the die, falling, burning out
    sparks = materials.glow_mat('mark_spark', (1.0, 0.42, 0.08), 90.0, core=(1.0, 0.72, 0.35))
    for k in range(110):
        a = rnd.uniform(0, 2 * math.pi)
        p0 = Vector((math.cos(a) * rnd.uniform(0.07, 0.12), math.sin(a) * rnd.uniform(0.07, 0.12), TOP + 0.01))
        v = Vector((math.cos(a), math.sin(a), 0)) * rnd.uniform(1.2, 4.2) + Vector((0, 0, rnd.uniform(0.4, 2.6)))
        life = rnd.uniform(0.35, 1.0)
        tk = T_HIT + rnd.uniform(0.0, 0.06)
        s = U.cylinder(f'spark{k}', 0.0016, rnd.uniform(0.012, 0.024), loc=p0, coll=coll, mat=sparks, verts=6)
        s.visible_shadow = False
        for f in range(F(tk), F(tk + life) + 1):
            dt = (f - 1) / FPS - tk
            p = p0 + v * dt + Vector((0, 0, -4.9 * dt * dt))
            if p.z < 0.0 and abs(p.x) < 0.45 and abs(p.y) < 0.31:      # they skitter on the anvil's face
                p.z = 0.002
            s.location = p
            vel = v + Vector((0, 0, -9.8 * dt))                         # streaks along the way it flies
            s.rotation_euler = vel.to_track_quat('Z', 'Y').to_euler()
            s['glow'] = max(0.0, 1.0 - dt / life) ** 0.7
            s.keyframe_insert('location', frame=f)
            s.keyframe_insert('rotation_euler', frame=f)
            s.keyframe_insert('["glow"]', frame=f)
        s.hide_render = True
        s.keyframe_insert('hide_render', frame=1)
        s.hide_render = False
        s.keyframe_insert('hide_render', frame=F(tk))
        s.hide_render = True
        s.keyframe_insert('hide_render', frame=F(tk + life) + 1)
    # steam off the struck plate
    steam = U.sphere('steam', 1.0, loc=(0, 0, 0.1), coll=coll, segs=24, rings=12)
    steam.data.materials.append(M['smoke'])
    steam.visible_shadow = False
    for f in range(F(T_HIT), n + 2):
        t = (f - 1) / FPS - T_HIT
        r = 0.05 + 0.35 * U.ease_out(min(1.0, t / 2.2), 2)
        steam.scale = (r, r, r * 1.4)
        steam.location = (0.02 * t, 0.03 * t, TOP + 0.05 + 0.12 * t)
        steam['dens'] = 0.9 * math.exp(-t * 0.9)
        steam.keyframe_insert('scale', frame=f)
        steam.keyframe_insert('location', frame=f)
        steam.keyframe_insert('["dens"]', frame=f)
    steam.hide_render = True
    steam.keyframe_insert('hide_render', frame=1)
    steam.hide_render = False
    steam.keyframe_insert('hide_render', frame=F(T_HIT))
    for f in range(1, n + 2):
        for nd in keyed_values('flow'):
            nd.outputs[0].default_value = (f - 1) / FPS * 0.16
            nd.outputs[0].keyframe_insert('default_value', frame=f)
    # the camera: low across the anvil, pushing in on the plate as the press comes down and lifts away
    cd = bpy.data.cameras.new('M1_mark')
    cd.sensor_width = 36.0
    cd.clip_start = 0.01
    cd.dof.use_dof = True
    cam = bpy.data.objects.new('M1_mark', cd)
    U.link(cam, U.collection('cameras'))
    cam.rotation_mode = 'XYZ'
    prev = None
    for f in range(1, n + 2):
        t = (f - 1) / FPS
        u = U.smooth(U.inv(0.0, DURATION, t))
        kick = math.exp(-max(0.0, t - T_HIT) * 9.0) * (1.0 if t >= T_HIT else 0.0)
        pos = Vector((0.30, -0.50, 0.20)).lerp(Vector((0.17, -0.31, 0.15)), u) + Vector((0, 0, 0.004 * kick * math.sin(t * 120)))
        tgt = Vector((0.0, 0.0, TOP + U.lerp(0.035, 0.012, u)))
        d = tgt - pos
        e = d.to_track_quat('-Z', 'Y').to_euler('XYZ', prev) if prev is not None else d.to_track_quat('-Z', 'Y').to_euler()
        prev = e.copy()
        cam.location = pos
        cam.rotation_euler = e
        cd.lens = 40
        cd.dof.aperture_fstop = 2.8
        cd.dof.focus_distance = d.length
        cam.keyframe_insert('location', frame=f)
        cam.keyframe_insert('rotation_euler', frame=f)
        cd.dof.keyframe_insert('focus_distance', frame=f)
    sc.camera = cam
    render_setup.setup(samples=24)
    sc.render.use_motion_blur = True
    sc.view_settings.exposure = 0.0
    with open(os.path.join(ROOT, 'audio', 'cues_mark.json'), 'w') as f:
        json.dump([dict(t=0.0, name='foundry_ambience', dur=DURATION), dict(t=T_HIT - 0.45, name='servo_step'),
                   dict(t=T_HIT - 0.02, name='press_strike'), dict(t=T_HIT + 0.08, name='steam_hiss'),
                   dict(t=T_UP[0], name='servo_step'), dict(t=2.9, name='metal_ticks', dur=1.1)], f, indent=1)
    sc.frame_set(1)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'mark.blend'))
    print(f'BUILD OK in {time.time() - t0:.1f}s  objects={len(bpy.data.objects)}  frames={sc.frame_end}')


main()
