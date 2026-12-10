# The long night: after the machine falls, he kneels among the wreckage, blade in the ash and his visor dark, while the
# night goes over him: the stars wheel, the embers of the field burn down, and at the end the first grey light comes up in
# the east. The vigil itself. Inserted between the fall and the dawn.
#   A dome of night sky (stars on its rotating inside, a pre-dawn glow fixed in the east) is put over the scene for the
#   shot only, so it also lights it like a night sky; a cold moon stands in for the dawn's sun.
import math
import bpy
from mathutils import Vector
from . import util as U
from . import stand as SD
from . import planet as PL
from .nodes import new as new_mat

FPS = 24
DUR = 4.0
AT = None
SHOTS = []


def F(t):
    return int(round(t * FPS)) + 1


def configure():
    """After the fall: the night goes where the dawn began (the dawn and all after it move on)."""
    global AT
    AT = SD.T3['dawn']
    SHOTS[:] = [('X2_night', AT, AT + DUR)]
    SD.MACHINE_WARP.append((AT, DUR))


def sky_mat():
    m, g = new_mat('night_sky')
    co = g.coords('Object')
    d = g.node('ShaderNodeVectorMath', _operation='NORMALIZE')
    g.link(co, d.inputs[0])
    vor = g.node('ShaderNodeTexVoronoi', Scale=95.0)
    g.link(d.outputs['Vector'], vor.inputs['Vector'])
    star = g.math('LESS_THAN', vor.outputs['Distance'], 0.035)
    bright = g.node('ShaderNodeSeparateColor')
    g.link(vor.outputs['Color'], bright.inputs[0])
    stars = g.math('MULTIPLY', star, g.math('POWER', bright.outputs[0], 3.0))
    # the pre-dawn glow, fixed in the world (the dome turns under it): low on the horizon, growing with "predawn"
    geo = g.node('ShaderNodeNewGeometry')
    wd = g.node('ShaderNodeVectorMath', _operation='SUBTRACT')
    g.link(geo.outputs['Position'], wd.inputs[0])
    wd.inputs[1].default_value = (PL.P0.x, PL.P0.y, 0.0)
    wn = g.node('ShaderNodeVectorMath', _operation='NORMALIZE')
    g.link(wd.outputs['Vector'], wn.inputs[0])
    sep = g.node('ShaderNodeSeparateXYZ')
    g.link(wn.outputs['Vector'], sep.inputs[0])
    low = g.math('POWER', g.math('SUBTRACT', 1.0, g.math('ABSOLUTE', sep.outputs['Z'])), 6.0)
    dot = g.node('ShaderNodeVectorMath', _operation='DOT_PRODUCT')     # towards the south-east, where the shot looks
    g.link(wn.outputs['Vector'], dot.inputs[0])
    dot.inputs[1].default_value = (0.62, -0.78, 0.0)
    east = g.math('POWER', g.math('MAXIMUM', dot.outputs['Value'], 0.0), 2.0)
    pre = g.attr('predawn').outputs['Fac']
    glow = g.math('MULTIPLY', g.math('MULTIPLY', low, east), pre)
    base = g.mix(g.math('MULTIPLY', low, 0.6), (0.0025, 0.0035, 0.009), (0.01, 0.013, 0.025))
    col = g.mix(glow, base, (0.55, 0.30, 0.16))
    em = g.node('ShaderNodeEmission', Color=col)
    g.link(g.math('ADD', g.math('ADD', 1.0, g.math('MULTIPLY', stars, 40.0)), g.math('MULTIPLY', glow, 3.0)), em.inputs['Strength'])
    st_em = g.node('ShaderNodeEmission', Color=(0.85, 0.9, 1.0))
    g.link(g.math('MULTIPLY', stars, 6.0), st_em.inputs['Strength'])
    add = g.node('ShaderNodeAddShader')
    g.link(em.outputs[0], add.inputs[0])
    g.link(st_em.outputs[0], add.inputs[1])
    g.output(add)
    return m


def _key_vis(ob, frame, hidden):
    ob.hide_render = hidden
    ob.keyframe_insert('hide_render', frame=frame)


def bake(coll, ch):
    sc = bpy.context.scene
    a, b = F(AT), F(AT + DUR)
    # who is on the field through the night: the kneeling one and the dead, not the standing one, not the living squad
    for ob in bpy.data.objects:
        if ob.type in ('EMPTY', 'LIGHT', 'CAMERA'):
            continue
        nm = ob.name
        if nm.startswith('kneel_') or nm.startswith('fallen0_') or nm.startswith('fallen1_'):
            _key_vis(ob, a, False)
        elif nm.startswith('walker_') or (nm[:2] == 'sq' and nm[2:3].isdigit()):
            _key_vis(ob, a, True)
    # the smoke of the battle has cleared in the night: the air's haze (lit orange by the fires) is gone for the shot
    for ob in [bpy.data.objects.get('air')] + [o for o in bpy.data.objects if o.name.startswith('cloud_')]:
        if ob is not None:                    # (and so have its clouds: the stars are out)
            _key_vis(ob, a - 1, False)
            _key_vis(ob, a, True)
            _key_vis(ob, b, False)
    # the sky of the night, wheeling; the glow of the coming day at the end
    dome = U.sphere('night_dome', 700.0, loc=(PL.P0.x, PL.P0.y, 0.0), coll=coll, segs=64, rings=32)
    dome.data.materials.append(sky_mat())
    dome.visible_shadow = False
    _key_vis(dome, 1, True)
    _key_vis(dome, a, False)
    _key_vis(dome, b, True)
    for (f, r, p) in ((a, 0.0, 0.0), (F(AT + 2.2), math.radians(16), 0.05), (b, math.radians(30), 1.0)):
        dome.rotation_euler = (math.radians(20), 0.0, r)
        dome['predawn'] = p
        dome.keyframe_insert('rotation_euler', frame=f)
        dome.keyframe_insert('["predawn"]', frame=f)
    # the dawn's sun is not up yet: a cold moon instead
    sun = bpy.data.objects.get('dead_sun')
    if sun is not None:
        sc.frame_set(a - 1)
        e0 = sun.data.energy
        sc.frame_set(b)
        e1 = sun.data.energy
        for (f, e) in ((a - 1, e0), (a, 0.0), (b - 1, 0.0), (b, e1)):
            sun.data.energy = e
            sun.data.keyframe_insert('energy', frame=f)
    md = bpy.data.lights.new('night_moon', 'SUN')
    md.color, md.angle = (0.55, 0.66, 1.0), math.radians(1.5)
    moon = bpy.data.objects.new('night_moon', md)
    U.link(moon, coll)
    moon.rotation_euler = Vector((-0.4, 0.5, 0.75)).to_track_quat('Z', 'Y').to_euler()
    for (f, e) in ((a - 1, 0.0), (a, 0.12), (b - 1, 0.12), (b, 0.0)):
        md.energy = e
        md.keyframe_insert('energy', frame=f)
    sc.frame_set(1)
    c = ch.cue
    c(AT, 'dawn_wind', dur=DUR)            # (a cold wind over the silent field, the fires dying)
    c(AT, 'fire_crackle', dur=DUR)
    c(AT + 1.4, 'metal_ticks', dur=1.2)
