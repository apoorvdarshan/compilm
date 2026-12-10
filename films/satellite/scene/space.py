# Space: a black sky with faint stars, and the sun (a lamp at its true angular size, 0.53 degrees).
import math
import bpy
from mathutils import Vector
from . import util as U

STATE = {}


def sun_vec(az_deg, el_deg):
    """Direction towards the sun. az: degrees from the camera's forward (+Y), positive to the right (+X)."""
    az, el = math.radians(az_deg), math.radians(el_deg)
    return Vector((math.sin(az) * math.cos(el), math.cos(az) * math.cos(el), math.sin(el))).normalized()


def build(coll, sun, energy=4.5, stars=2.5):
    sc = bpy.context.scene
    w = bpy.data.worlds.new('space')
    sc.world = w
    w.use_nodes = True
    nt = w.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new('ShaderNodeOutputWorld')
    tc = nt.nodes.new('ShaderNodeTexCoord')
    vor = nt.nodes.new('ShaderNodeTexVoronoi')
    vor.feature = 'F1'
    vor.inputs['Scale'].default_value = 320.0
    nt.links.new(tc.outputs['Generated'], vor.inputs['Vector'])
    # point-like stars: only the cells whose random value is high get one, and brightness falls off steeply
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = (1, 1, 1, 1)
    ramp.color_ramp.elements[1].position = 0.06
    ramp.color_ramp.elements[1].color = (0, 0, 0, 1)
    nt.links.new(vor.outputs['Distance'], ramp.inputs[0])
    sep = nt.nodes.new('ShaderNodeSeparateColor')
    nt.links.new(vor.outputs['Color'], sep.inputs[0])
    mag = nt.nodes.new('ShaderNodeMath')
    mag.operation = 'POWER'
    nt.links.new(sep.outputs[0], mag.inputs[0])
    mag.inputs[1].default_value = 5.0
    mul = nt.nodes.new('ShaderNodeMath')
    mul.operation = 'MULTIPLY'
    nt.links.new(ramp.outputs['Color'], mul.inputs[0])
    nt.links.new(mag.outputs[0], mul.inputs[1])
    bg = nt.nodes.new('ShaderNodeBackground')
    nt.links.new(mul.outputs[0], bg.inputs['Strength'])
    bg.inputs['Color'].default_value = (0.9, 0.93, 1.0, 1)
    k = nt.nodes.new('ShaderNodeMath')
    k.operation = 'MULTIPLY'
    nt.links.new(mul.outputs[0], k.inputs[0])
    k.inputs[1].default_value = stars
    nt.links.new(k.outputs[0], bg.inputs['Strength'])
    # stars must not light the scene: only the camera sees them
    lp = nt.nodes.new('ShaderNodeLightPath')
    mix = nt.nodes.new('ShaderNodeMixShader')
    black = nt.nodes.new('ShaderNodeBackground')
    black.inputs['Strength'].default_value = 0.0
    nt.links.new(lp.outputs['Is Camera Ray'], mix.inputs[0])
    nt.links.new(black.outputs[0], mix.inputs[1])
    nt.links.new(bg.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs['Surface'])
    # the sun
    ld = bpy.data.lights.new('sun', 'SUN')
    ld.energy = energy
    ld.angle = math.radians(0.53)
    ld.color = (1.0, 0.98, 0.95)
    sun_ob = bpy.data.objects.new('sun', ld)
    U.link(sun_ob, coll)
    aim(sun_ob, sun)
    STATE['sun'] = sun_ob
    return sun_ob


def aim(sun_ob, sun, frame=None):
    sun_ob.rotation_euler = (-Vector(sun)).to_track_quat('-Z', 'Y').to_euler()
    if frame is not None:
        sun_ob.keyframe_insert('rotation_euler', frame=frame)
