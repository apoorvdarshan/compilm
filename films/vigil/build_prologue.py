# Builds the prologue (in orbit over the burning world) into prologue.blend, and audio/cues_prologue.json.
#   blender -b --factory-startup -P build_prologue.py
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

from scene import util as U, materials, render_setup, space  # noqa: E402
from scene.nodes import new as new_mat  # noqa: E402

FPS = 24
SHOTS = [('P1_void', 0.0, 5.0), ('P2_fleet', 5.0, 10.0), ('P2b_armada', 10.0, 13.5), ('P3_flank', 13.5, 17.5), ('P4_lances', 17.5, 21.5),
         ('P5_sunset', 21.5, 25.5)]
EXPOSURE = {'P1_void': 0.2, 'P2_fleet': 0.3, 'P2b_armada': 0.4, 'P3_flank': 0.0, 'P4_lances': 0.3, 'P5_sunset': 0.0}
LANCES, LANCES_DUR = 17.5, 4.0      # the fleet's lances: not part of the prologue; spliced in between the launch and the entry
SUNSET = (21.5, 25.5)               # the fleet keeps its watch as the sun goes down behind the world: between the dawn and the dusk
ARMADA = 3.5            # the wide of the whole fleet, cut in before the push into the hangar
# the fleet: the warship and these others in formation round it (offset, scale, yaw)
FLEET = [((-2200, -1500, 420), 0.8, 0.02), ((2600, -900, -320), 0.7, -0.03), ((-4200, 800, -600), 0.65, 0.01), ((3800, 1600, 700), 0.75, 0.03),
         ((-1200, -4200, 900), 0.6, -0.02), ((1500, -3600, -500), 0.7, 0.02), ((-5200, -2600, 200), 0.55, -0.01), ((5400, -2000, -200), 0.6, 0.02),
         ((600, 2600, 1200), 0.6, -0.03), ((-3100, 3400, 300), 0.5, 0.02), ((4300, 4200, -400), 0.55, -0.02), ((-600, -6400, 300), 0.5, 0.01),
         ((2900, -6100, 800), 0.55, -0.02), ((-6400, 1900, 900), 0.45, 0.03), ((6800, 600, 500), 0.5, -0.01), ((-2700, -7600, -300), 0.45, 0.02)]


def F(t):
    return int(round(t * FPS)) + 1


def make_cam(name, coll):
    cd = bpy.data.cameras.new(name)
    cd.sensor_width = 36.0
    cd.clip_start = 0.5
    cd.clip_end = 80000
    cd.dof.use_dof = False
    ob = bpy.data.objects.new(name, cd)
    U.link(ob, coll)
    return ob


def ray_planet(o, d):
    """Where a ray from o along d first meets the planet."""
    oc = o - space.PLANET_C
    bb = oc.dot(d)
    disc = bb * bb - (oc.dot(oc) - space.PLANET_R ** 2)
    return o + d * (-bb - math.sqrt(disc))


def beam_mat(name, rgb, k):
    """Light with no body: emission over transparency, hottest down the middle, scaled by the object's glow."""
    m, g = new_mat(name)
    gl = g.attr('glow').outputs['Fac']
    lw = g.node('ShaderNodeLayerWeight', Blend=0.5)
    core = g.math('POWER', g.math('SUBTRACT', 1.0, lw.outputs['Facing']), 1.5)
    em = g.node('ShaderNodeEmission', Color=rgb)
    g.link(g.math('MULTIPLY', g.math('MULTIPLY', gl, k), core), em.inputs['Strength'])
    add = g.node('ShaderNodeAddShader')
    g.link(g.node('ShaderNodeBsdfTransparent').outputs[0], add.inputs[0])
    g.link(em.outputs[0], add.inputs[1])
    g.output(add)
    return m


def shown(ob, t0, t1):
    ob.hide_render = True
    ob.keyframe_insert('hide_render', frame=1)
    ob.hide_render = False
    ob.keyframe_insert('hide_render', frame=F(t0))
    ob.hide_render = True
    ob.keyframe_insert('hide_render', frame=F(t1))


LANCE_VIEW = Vector((560, 4000, -180)).normalized()


def lance_cam(t):
    u = U.smooth(U.inv(LANCES, LANCES + LANCES_DUR, t))
    sy = space.ship_y(t)
    return Vector((-420, sy - 650, -330)).lerp(Vector((-400, sy - 560, -345)), u)


def lance_target(t, az, el):
    """The point on the planet seen from the lance camera at (azimuth, elevation) degrees off its view."""
    v = LANCE_VIEW
    right = v.cross(Vector((0, 0, 1))).normalized()
    up = right.cross(v)
    a, e = math.radians(az), math.radians(el)
    d = (v * math.cos(e) * math.cos(a) + right * math.cos(e) * math.sin(a) + up * math.sin(e)).normalized()
    return ray_planet(lance_cam(t), d)


def lances(coll):
    """The fleet's lances strike the night side ahead of the drop, and the pods fall away below. Returns its cues."""
    a0 = LANCES
    mat = beam_mat('lance', (1.0, 0.80, 0.55), 30.0)
    podm = beam_mat('pod_burn', (1.0, 0.58, 0.25), 40.0)
    cues = [dict(t=0.0, name='space_drone', dur=LANCES_DUR), dict(t=0.1, name='pods_rain')]
    fire = [(0.45, (-60.0, 260.0), (-9.0, -15.0)), (1.05, (70.0, 420.0), (5.0, -18.0)),
            (1.6, (-10.0, 100.0), (-2.0, -12.5)), (2.25, (95.0, 560.0), (12.0, -16.0))]
    for k, (tf, (ox, oy), (az, el)) in enumerate(fire):
        t = a0 + tf
        o = Vector((ox, space.ship_y(t) + oy, -140.0))
        hit = lance_target(t, az, el)
        d = (hit - o).normalized()
        beam = U.cylinder(f'lance{k}', 7.0, (hit - o).length, loc=(o + hit) / 2, coll=coll, mat=mat, verts=16, cap=False)
        beam.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
        beam.visible_shadow = False
        for (tt, gl) in ((t - 1 / FPS, 0.0), (t, 1.0), (t + 0.3, 0.75), (t + 0.85, 0.0)):
            beam['glow'] = gl
            beam.keyframe_insert('["glow"]', frame=F(tt))
        for tt in (t, t + 0.85):                    # it moves with the ship while it fires
            beam.location = (o + hit) / 2 + Vector((0, space.ship_y(tt) - space.ship_y(t), 0))
            beam.keyframe_insert('location', frame=F(tt))
        shown(beam, t - 1 / FPS, t + 0.9)
        up = (hit - space.PLANET_C).normalized()
        flash = U.sphere(f'lance_hit{k}', 1.0, loc=hit, coll=coll, mat=mat, segs=24, rings=12)
        flash.rotation_euler = up.to_track_quat('Z', 'Y').to_euler()
        flash.visible_shadow = False
        for (tt, s, gl) in ((t, 1.0, 0.0), (t + 0.06, 70.0, 1.0), (t + 0.5, 210.0, 0.45), (t + 1.7, 320.0, 0.0)):
            flash.scale = (s, s, s * 0.5)
            flash['glow'] = gl
            flash.keyframe_insert('scale', frame=F(tt))
            flash.keyframe_insert('["glow"]', frame=F(tt))
        shown(flash, t, t + 1.75)
        lt = U.point_light(f'lance_light{k}', 0.0, (1.0, 0.62, 0.32), hit + up * 120.0, radius=60.0, coll=coll)
        for (tt, e) in ((t - 1 / FPS, 0.0), (t + 0.06, 1.2e9), (t + 0.6, 3.0e8), (t + 1.7, 0.0)):
            lt.data.energy = e
            lt.data.keyframe_insert('energy', frame=F(tt))
        cues.append(dict(t=round(tf, 3), name='lance_fire'))
        cues.append(dict(t=round(tf + 0.4, 3), name='impact_far'))
    rnd = random.Random(7)                           # the pods: burning points falling away below the ship
    for k in range(14):
        p0 = Vector((rnd.uniform(-700, 700), space.ship_y(a0) + rnd.uniform(-300, 900), rnd.uniform(-650, -250)))
        v = Vector((rnd.uniform(-0.12, 0.12), rnd.uniform(0.5, 0.7), -0.8)).normalized() * rnd.uniform(650, 950)
        pod = U.sphere(f'lance_pod{k}', 3.5, loc=p0, coll=coll, mat=podm, segs=12, rings=6)
        pod.rotation_euler = v.normalized().to_track_quat('Z', 'Y').to_euler()
        pod.scale = (1, 1, 6)
        pod['glow'] = 1.0
        pod.visible_shadow = False
        for tt in (a0, a0 + LANCES_DUR):
            pod.location = p0 + v * (tt - a0)
            pod.keyframe_insert('location', frame=F(tt))
        shown(pod, a0, a0 + LANCES_DUR + 0.1)
    return cues



def sunset_cam(t):
    u = U.smooth(U.inv(*SUNSET, t))
    return Vector((520.0, space.ship_y(t) - 2600.0, 300.0)) + Vector((-30.0, 60.0, -15.0)) * u


def grazes(o, d, r):
    """Does the ray from o along d pass within r of the planet's centre?"""
    oc = space.PLANET_C - o
    return oc.dot(d) > 0 and (oc - d * oc.dot(d)).length < r


def dir_at(az, el):
    a, e = math.radians(az), math.radians(el)
    return Vector((math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)))


def limb_el(o, az, r):
    """The elevation (degrees) of the limb seen from o at azimuth az, for a sphere of radius r round the planet's centre."""
    lo, hi = -89.0, 60.0
    for _ in range(50):
        mid = (lo + hi) / 2
        if grazes(o, dir_at(az, mid), r):
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


def sunset_view():
    o = sunset_cam(SUNSET[0])
    return dir_at(-2.0, limb_el(o, -2.0, space.PLANET_R * 1.012) + 4.0)


def sunset(coll):
    """The sun goes down behind the world's limb: its disc sinks below the atmosphere's rim and the starlight
    follows it, so the warship's lit edges go dark. Returns its cues."""
    a0, a1 = SUNSET
    disc = U.sphere('sun_disc', 1.0, coll=coll, mat=beam_mat('sun_disc', (1.0, 0.86, 0.62), 90.0), segs=32, rings=16)
    star = bpy.data.objects['star']
    rot0 = star.rotation_euler.copy()
    star.keyframe_insert('rotation_euler', frame=F(a0) - 1)
    disc.visible_shadow = False
    disc['glow'] = 1.0
    shown(disc, a0, a1 + 0.1)
    for f in range(F(a0), F(a1) + 2):
        t = (f - 1) / FPS
        o = sunset_cam(t)
        u = U.ease_in(U.inv(a0 + 0.3, a1 - 0.2, t), 1.6)
        el = limb_el(o, 7.0, space.PLANET_R) + U.lerp(2.4, -1.6, u)
        d = dir_at(7.0, el)
        disc.location = o + d * 60000.0
        disc.scale = (560.0, 560.0, 560.0)
        star.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
        star.rotation_euler = star.rotation_euler.to_quaternion().to_euler('XYZ', rot0 if f == F(a0) else star.rotation_euler)
        disc.keyframe_insert('location', frame=f)
        disc.keyframe_insert('scale', frame=f)
        star.keyframe_insert('rotation_euler', frame=f)
    star.rotation_euler = rot0
    star.keyframe_insert('rotation_euler', frame=F(a1) + 3)
    return [dict(t=0.0, name='space_drone', dur=a1 - a0), dict(t=0.0, name='fleet_drone', dur=a1 - a0)]


def main():
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'
    sc = bpy.context.scene
    sc.name = 'prologue'
    sc.render.fps = FPS
    M = materials.build_library()
    space.DURATION = SUNSET[1]
    n = F(space.DURATION) - 1
    sc.frame_start, sc.frame_end = 1, n
    coll = U.collection('orbit')
    ships = U.collection('warship')
    ship = space.build(M, coll, ships)
    for k, (off, s, yaw) in enumerate(FLEET):       # the rest of the fleet: instances of the warship, moving with it
        inst = bpy.data.objects.new(f'fleet{k}', None)
        inst.instance_type = 'COLLECTION'
        inst.instance_collection = ships
        inst.location = off
        inst.scale = (s, s, s)
        inst.rotation_euler = (0, 0, yaw)
        U.link(inst, coll)
    for f in (1, n):
        t = (f - 1) / FPS
        ship.location = (0, space.ship_y(t), 0)
        ship.keyframe_insert('location', frame=f)
    fade = M['_starfade']
    for (tt, v) in ((0.0, 0.0), (0.3, 0.0), (2.8, 1.0)):
        fade.outputs[0].default_value = v
        fade.outputs[0].keyframe_insert('default_value', frame=F(tt))
    planet = bpy.data.objects['planet']
    for (tt, a) in ((0.0, 0.0), (17.5, 0.012)):
        planet.rotation_euler = (0, 0, a)
        planet.keyframe_insert('rotation_euler', frame=F(tt))
    cams = U.collection('cameras')

    def hangar(t):
        return Vector((152.0, -120.0 + space.ship_y(t), -10.0))

    def p1(t):
        u = U.smooth(U.inv(0.0, 5.0, t))
        pos = Vector((-3000, 0, 600)).lerp(Vector((-2950, 150, 560)), u)
        return pos, Vector((0, 9000, -1700)), 35

    def p2(t):
        u = U.smooth(U.inv(5.0, 10.0, t))
        pos = Vector((60, -600, -270)).lerp(Vector((50, -560, -262)), u)
        return pos + Vector((0, 0, 0)), pos + Vector((-10, 380, 640)), 18

    def p2b(t):
        # far behind and above the fleet: warships in formation over the burning world, the planet's limb ahead
        u = U.smooth(U.inv(10.0, 13.5, t))
        sy = space.ship_y(t)
        pos = Vector((-3400, -9800 + sy, 2600)).lerp(Vector((-3000, -9000 + sy, 2300)), u)
        return pos, Vector((300, 2500 + sy, -1400)), 35

    def p3(t):
        t = t - ARMADA                           # (the push into the hangar, as it was before the wide went in)
        u = U.ease_in_out(U.inv(10.0, 14.0, t))
        h = hangar(t)
        pos = h + Vector((1300, 260, 300)).lerp(Vector((150, 0, 8)), u)
        return pos, h + Vector((0, 0, 4)), U.lerp(35, 28, u)

    def p4(t):
        # under the warship's keel, looking ahead: its hull overhead, the limb below, the lances striking down between them
        u = U.smooth(U.inv(LANCES, LANCES + LANCES_DUR, t))
        sy = space.ship_y(t)
        pos = lance_cam(t)
        return pos, pos + LANCE_VIEW * 4000, 18

    def p5(t):
        pos = sunset_cam(t)
        return pos, pos + sunset_view(), 50

    fns = {'P1_void': p1, 'P2_fleet': p2, 'P2b_armada': p2b, 'P3_flank': p3, 'P4_lances': p4, 'P5_sunset': p5}
    for name, a, b in SHOTS:
        cam = make_cam(name, cams)
        for f in range(max(1, F(a) - 1), F(b) + 2):
            t = (f - 1) / FPS
            pos, tgt, lens = fns[name](t)
            cam.location = pos
            cam.rotation_euler = (tgt - pos).to_track_quat('-Z', 'Y').to_euler()
            cam.data.lens = lens
            cam.keyframe_insert('location', frame=f)
            cam.keyframe_insert('rotation_euler', frame=f)
            cam.data.keyframe_insert('lens', frame=f)
        m = sc.timeline_markers.new(name, frame=F(a) if a > 0 else 1)
        m.camera = cam
    sc.camera = bpy.data.objects['P1_void']
    # "Compilm presents", over the stars as they come up
    font = bpy.data.fonts.load(os.path.join(ROOT, 'assets', 'JetBrainsMono-Regular.woff2'))
    card = U.text('presents', 'Compilm presents', font, 0.0105, loc=(0, 0.072, -0.6), coll=cams, mat=M['title_white'], align='CENTER')
    card.parent = bpy.data.objects['P1_void']
    for (tt, g) in ((0.6, 0.0), (1.4, 1.0), (3.4, 1.0), (4.3, 0.0)):
        card['glow'] = g
        card.keyframe_insert('["glow"]', frame=F(tt))
    render_setup.setup(samples=32)
    sc.cycles.use_denoising = False      # stars and window lights are single pixels; a denoiser smears them
    sc.render.use_motion_blur = True
    vs = sc.view_settings
    for name, a, b in SHOTS:
        vs.exposure = EXPOSURE[name]
        vs.keyframe_insert('exposure', frame=F(a) if a > 0 else 1)
        vs.keyframe_insert('exposure', frame=F(b) - 1)
    # the push into the hangar ends in its light, which becomes the forge's molten pour
    for (tt, e) in ((12.6 + ARMADA, 0.0), (13.7 + ARMADA, 2.2), (13.95 + ARMADA, 3.5)):
        vs.exposure = e
        vs.keyframe_insert('exposure', frame=F(tt))
    cues = [dict(t=0.0, name='space_drone', dur=LANCES), dict(t=5.0, name='ship_engines', dur=9.0 + ARMADA), dict(t=6.4, name='ship_pass'),
            dict(t=10.0, name='fleet_drone', dur=ARMADA + 0.4), dict(t=10.2 + ARMADA, name='hangar_roar', dur=3.8), dict(t=13.85 + ARMADA, name='cut_boom')]
    with open(os.path.join(ROOT, 'audio', 'cues_prologue.json'), 'w') as f:
        json.dump(cues, f, indent=1)
    with open(os.path.join(ROOT, 'audio', 'cues_lances.json'), 'w') as f:
        json.dump(lances(coll), f, indent=1)
    with open(os.path.join(ROOT, 'audio', 'cues_sunset.json'), 'w') as f:
        json.dump(sunset(coll), f, indent=1)
    sc.frame_set(1)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'prologue.blend'))
    print(f'BUILD OK in {time.time() - t0:.1f}s  objects={len(bpy.data.objects)}  frames={sc.frame_end}')


main()
