# The cursor (a glowing block with a light inside), the 2D cursor on the screen, the LCD ripple,
# and the person at the desk (seen only as an out-of-focus silhouette).
import math
import bpy
import bmesh
from mathutils import Vector
from . import util as U
from .materials import new as new_mat

SIZE = dict(w=0.009, d=0.0055, h=0.018)


def build(M, coll):
    C = {}
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= SIZE['w']
        v.co.y *= SIZE['d']
        v.co.z = (v.co.z + 0.5) * SIZE['h']   # pivot at the bottom centre
    cur = U.mesh_obj('cursor', bm, coll, M['cursor'], smooth_shade=True)
    bev = cur.modifiers.new('Bevel', 'BEVEL')
    bev.width = 0.0016
    bev.segments = 5
    bev.harden_normals = True
    cur.rotation_mode = 'QUATERNION'
    cur['glow'] = 1.0
    # no shadows from the cursor itself so its inner light can get out
    cur.visible_shadow = False
    C['cursor'] = cur
    lamp = U.point_light('cursor_light', 0.12, (0.80, 1.0, 0.92), (0, 0, SIZE['h'] / 2), radius=0.003, coll=coll)
    lamp.parent = cur
    C['lamp'] = lamp

    # 2D block cursor on the screen (lives in the terminal's local XY plane)
    m2, g = new_mat('term_block')
    em = g.node('ShaderNodeEmission', Color=(0.85, 1.0, 0.94))
    glow = g.attr('glow').outputs['Fac']
    g.link(g.math('MULTIPLY', glow, 1.8), em.inputs['Strength'])
    tr = g.node('ShaderNodeBsdfTransparent')
    mx = g.node('ShaderNodeMixShader')
    g.link(g.math('MINIMUM', g.math('MULTIPLY', glow, 50.0), 1.0), mx.inputs[0])
    g.link(tr.outputs[0], mx.inputs[1]); g.link(em.outputs[0], mx.inputs[2])
    g.output(mx)
    M['term_block'] = m2

    # LCD pressure ripple: rainbow rings that spread from where the cursor pushes
    m3, g = new_mat('ripple')
    gen = g.coords('Generated')
    d = g.vmath('DISTANCE', gen, (0.5, 0.5, 0.0)).outputs['Value']
    ring = g.math('MULTIPLY', g.math('SINE', g.math('MULTIPLY', d, 60.0)), g.math('SUBTRACT', 1.0, g.math('MULTIPLY', d, 2.0), clamp=True))
    col = g.ramp(g.math('FRACT', g.math('MULTIPLY', d, 6.0)), [(0.0, (1.0, 0.1, 0.4)), (0.33, (0.2, 1.0, 0.4)), (0.66, (0.2, 0.4, 1.0)), (1.0, (1.0, 0.1, 0.4))])
    em = g.node('ShaderNodeEmission')
    g.link(col, em.inputs['Color'])
    g.link(g.math('MULTIPLY', g.math('MULTIPLY', g.math('ABSOLUTE', ring), g.attr('glow').outputs['Fac']), 3.0), em.inputs['Strength'])
    tr = g.node('ShaderNodeBsdfTransparent')
    add = g.node('ShaderNodeAddShader')
    g.link(em.outputs[0], add.inputs[0]); g.link(tr.outputs[0], add.inputs[1])
    g.output(add)
    M['ripple'] = m3

    # the person: a soft dark silhouette (head, neck, shoulders), only ever seen out of focus
    mp, g = new_mat('person')
    g.output(g.bsdf(base=(0.003, 0.003, 0.0035), rough=0.8, sheen=0.25))
    person = bpy.data.objects.new('person', None)
    U.link(person, coll)
    head = U.sphere('person_head', 0.085, loc=(0, 0, 0.42), coll=coll, mat=mp, segs=32, rings=16)
    head.scale = (0.92, 1.05, 1.18)
    head.parent = person
    neck = U.cylinder('person_neck', 0.05, 0.12, loc=(0, 0.01, 0.30), coll=coll, mat=mp)
    neck.parent = person
    torso = U.sphere('person_torso', 0.24, loc=(0, 0.03, 0.05), coll=coll, mat=mp, segs=32, rings=16)
    torso.scale = (1.0, 0.45, 1.0)
    torso.parent = person
    hood = U.sphere('person_hood', 0.11, loc=(0, 0.035, 0.36), coll=coll, mat=mp, segs=24, rings=12)
    hood.scale = (1.0, 0.8, 0.7)
    hood.parent = person
    C['person'] = person
    return C


def make_block(L, M, coll):
    """The flat 2D cursor block on the screen."""
    from .laptop import CHAR_W, LINE_H
    blk = U.plane('term_cursor', CHAR_W * 0.98, LINE_H * 0.98, coll=coll, mat=M['term_block'])
    blk.parent = L['term']
    blk['glow'] = 1.0
    rip = U.plane('lcd_ripple', 0.05, 0.05, coll=coll, mat=M['ripple'])
    rip.parent = L['term']
    rip['glow'] = 0.0
    return blk, rip
