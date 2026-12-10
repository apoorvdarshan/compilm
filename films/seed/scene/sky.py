# Sky and light: a physical sky, a sun lamp that agrees with it, and a thin haze in the air that gives depth to the
# streets and rays to the sun. Sun position, sky strength and haze density are keyed per frame by the choreography.
import math
import bpy
from mathutils import Vector
from . import util as U

STATE = {}


def sun_dir(el_deg, az_deg):
    """Unit vector towards the sun: elevation above the horizon, azimuth clockwise from north (+y)."""
    el, az = math.radians(el_deg), math.radians(az_deg)
    return Vector((math.cos(el) * math.sin(az), math.cos(el) * math.cos(az), math.sin(el)))


def build(coll, haze=0.0025):
    sc = bpy.context.scene
    w = bpy.data.worlds.new('sky')
    sc.world = w
    w.use_nodes = True
    nt = w.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new('ShaderNodeOutputWorld')
    sky = nt.nodes.new('ShaderNodeTexSky')
    sky.sky_type = 'MULTIPLE_SCATTERING'
    try:
        sky.sun_disc = False
    except Exception:
        pass
    bg = nt.nodes.new('ShaderNodeBackground')
    nt.links.new(sky.outputs[0], bg.inputs['Color'])

    bg.inputs['Strength'].default_value = 0.22
    nt.links.new(bg.outputs[0], out.inputs['Surface'])
    # the haze fills a box round the city (a volume in the world itself would swallow the sun and the sky)
    hm = bpy.data.materials.new('haze')
    hm.use_nodes = True
    hn = hm.node_tree
    for n_ in list(hn.nodes):
        hn.nodes.remove(n_)
    ho = hn.nodes.new('ShaderNodeOutputMaterial')
    vol = hn.nodes.new('ShaderNodeVolumeScatter')
    vol.inputs['Density'].default_value = haze
    vol.inputs['Anisotropy'].default_value = 0.55
    vol.inputs['Color'].default_value = (1.0, 0.88, 0.74, 1.0)
    hn.links.new(vol.outputs[0], ho.inputs['Volume'])
    box = U.box('haze', (1400.0, 1400.0, 300.0), loc=(0.0, 0.0, 145.0), coll=coll, mat=hm)
    box.visible_shadow = False
    # clouds: a vast plane high above, transparent but for the noise of the clouds, which drift with `cloud_t` (fast
    # where years fly past); bright towards the sun, greyer away from it
    cm = bpy.data.materials.new('clouds')
    cm.use_nodes = True
    cn = cm.node_tree
    for n_ in list(cn.nodes):
        cn.nodes.remove(n_)
    co = cn.nodes.new('ShaderNodeOutputMaterial')

    def val(label, v):
        nd = cn.nodes.new('ShaderNodeValue')
        nd.label = label
        nd.outputs[0].default_value = v
        return nd

    def m(op, a, b=None, clamp=False):
        nd = cn.nodes.new('ShaderNodeMath')
        nd.operation = op
        nd.use_clamp = clamp
        for i, x in enumerate((a, b)):
            if x is None:
                continue
            if isinstance(x, (int, float)):
                nd.inputs[i].default_value = x
            else:
                cn.links.new(x, nd.inputs[i])
        return nd.outputs[0]

    ct, cover, lit, glow = val('cloud_t', 0.0), val('cover', 0.45), val('cloud_lit', 1.0), val('cloud_k', 6.0)
    tc = cn.nodes.new('ShaderNodeTexCoord')
    mp = cn.nodes.new('ShaderNodeMapping')
    cn.links.new(tc.outputs['Object'], mp.inputs['Vector'])
    off = cn.nodes.new('ShaderNodeCombineXYZ')
    cn.links.new(m('MULTIPLY', ct.outputs[0], 900.0), off.inputs[0])
    cn.links.new(m('MULTIPLY', ct.outputs[0], 380.0), off.inputs[1])
    cn.links.new(off.outputs[0], mp.inputs['Location'])
    nz = cn.nodes.new('ShaderNodeTexNoise')
    nz.noise_dimensions = '4D'
    nz.inputs['Scale'].default_value = 0.00055
    nz.inputs['Detail'].default_value = 9.0
    nz.inputs['Roughness'].default_value = 0.62
    cn.links.new(mp.outputs[0], nz.inputs['Vector'])
    cn.links.new(m('MULTIPLY', ct.outputs[0], 0.12), nz.inputs['W'])
    dens = m('MULTIPLY', m('SUBTRACT', nz.outputs['Fac'], m('SUBTRACT', 0.5, m('MULTIPLY', m('SUBTRACT', cover.outputs[0], 0.5), 0.3))), 14.0, clamp=True)
    em = cn.nodes.new('ShaderNodeEmission')
    em.inputs['Color'].default_value = (1.0, 0.96, 0.9, 1.0)
    cn.links.new(m('MULTIPLY', m('MULTIPLY', glow.outputs[0], lit.outputs[0]), m('ADD', 0.55, m('MULTIPLY', nz.outputs['Fac'], 0.9))), em.inputs['Strength'])
    tr = cn.nodes.new('ShaderNodeBsdfTransparent')
    mx = cn.nodes.new('ShaderNodeMixShader')
    cn.links.new(dens, mx.inputs[0])
    cn.links.new(tr.outputs[0], mx.inputs[1])
    cn.links.new(em.outputs[0], mx.inputs[2])
    cn.links.new(mx.outputs[0], co.inputs['Surface'])
    cloud = U.plane('clouds', 40000.0, 40000.0, loc=(0.0, 0.0, 1400.0), coll=coll, mat=cm)
    cloud.visible_shadow = False
    cloud.visible_diffuse = False
    STATE['clouds'] = {'cloud_t': ct, 'cover': cover, 'cloud_lit': lit, 'cloud_k': glow}
    sd = bpy.data.lights.new('sun', 'SUN')
    sd.energy, sd.angle, sd.color = 4.5, math.radians(0.9), (1.0, 0.83, 0.62)
    sun = bpy.data.objects.new('sun', sd)
    U.link(sun, coll)
    STATE.update(sky=sky, bg=bg, vol=vol, sun=sun)
    set_sun(16, 245)
    return STATE


def set_sun(el_deg, az_deg, frame=None, energy=None, color=None, sky_strength=None, haze=None):
    sky, sun = STATE['sky'], STATE['sun']
    d = sun_dir(el_deg, az_deg)
    sky.sun_elevation = math.radians(max(el_deg, -4))
    sky.sun_rotation = math.radians(az_deg)
    sun.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    if energy is not None:
        sun.data.energy = energy
    if color is not None:
        sun.data.color = color
    if sky_strength is not None:
        STATE['bg'].inputs['Strength'].default_value = sky_strength
    if haze is not None:
        STATE['vol'].inputs['Density'].default_value = haze
    if frame is not None:
        sky.keyframe_insert('sun_elevation', frame=frame)
        sky.keyframe_insert('sun_rotation', frame=frame)
        sun.keyframe_insert('rotation_euler', frame=frame)
        sun.data.keyframe_insert('energy', frame=frame)
        sun.data.keyframe_insert('color', frame=frame)
        STATE['bg'].inputs['Strength'].keyframe_insert('default_value', frame=frame)
        STATE['vol'].inputs['Density'].keyframe_insert('default_value', frame=frame)


def set_clouds(frame, cloud_t, cover, lit=1.0, k=None):
    cl = STATE['clouds']
    vals = [('cloud_t', cloud_t), ('cover', cover), ('cloud_lit', lit)]
    if k is not None:
        vals.append(('cloud_k', k))
    for k_, v_ in vals:
        cl[k_].outputs[0].default_value = v_
        cl[k_].outputs[0].keyframe_insert('default_value', frame=frame)
