# The nod: the six are coming out of the sunrise; close on him by the standard in the low gold light, he turns his head
# to them and bows it once. The reverse of the six, before the day goes. Inserted after the six, before the coda.
import math
import bpy
from mathutils import Euler, Vector
from . import util as U
from . import epilogue as EP

FPS = 24
DUR = 3.0
AT = None
SHOTS = []


def F(t):
    return int(round(t * FPS)) + 1


def configure():
    """After the six: the nod goes where the nightfall began (the coda and its title move on)."""
    global AT
    AT = EP.T5['title']
    SHOTS[:] = [('S29c_nod', AT, AT + DUR)]


def bake(K, ch):
    sc = bpy.context.scene
    head = K.J['head']
    sc.frame_set(F(AT))
    h0 = Euler(head.rotation_euler)
    fwd = head.matrix_world.to_3x3() @ Vector((0, -1, 0))
    six = sum((bpy.data.objects[f'rein{k}_pelvis'].matrix_world.translation for k in range(6)), Vector()) / 6
    to = six - head.matrix_world.translation
    turn = max(-0.8, min(0.8, math.atan2(fwd.x * to.y - fwd.y * to.x, fwd.x * to.x + fwd.y * to.y)))
    for f in range(F(AT), F(AT + DUR)):
        t = (f - 1) / FPS - AT
        tu = U.smoother(U.inv(0.3, 1.3, t))
        nod = math.sin(math.pi * U.inv(1.7, 2.5, t)) if 1.7 < t < 2.5 else 0.0
        head.rotation_euler = (h0.x + 0.17 * nod, h0.y, h0.z + turn * tu)
        head.keyframe_insert('rotation_euler', frame=f)
    sc.frame_set(1)
    ch.cue(AT + 0.3, 'servo_short')
    ch.cue(AT + 1.75, 'power_up_soft')
    for k in range(5):
        ch.cue(AT + 0.25 + 0.55 * k, 'footstep_far')
    ch.cue(AT, 'banner_flap', dur=DUR)
    return turn
