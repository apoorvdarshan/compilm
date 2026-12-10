# The final image: from behind the seven on the rim, the camera rises up and back into the night until they are seven
# small lights on the edge of the crater, and beyond them the plain is full of the red lights of the horde. Then the
# title. Inserted after the seven.
import bpy
from . import epilogue as EP

FPS = 24
DUR = 5.0
AT = None
SHOTS = []


def F(t):
    return int(round(t * FPS)) + 1


def configure():
    """After the seven: the last image goes where the title began (the title moves on)."""
    global AT
    AT = EP.T5['title']
    SHOTS[:] = [('S36_final', AT, AT + DUR)]


def bake(ch, hold_from):
    """The six stand where the seven left them (the epilogue's own walk keys would put them back), blades out."""
    sc = bpy.context.scene
    sc.frame_set(hold_from)
    joints = [o for o in bpy.data.objects if o.type == 'EMPTY' and o.name[:4] == 'rein' and o.name[4:5].isdigit()]
    held = {o.name: (o.location.copy(), o.rotation_euler.copy()) for o in joints}
    for f in range(F(AT), F(AT + DUR) + 1):
        for o in joints:
            o.location, o.rotation_euler = held[o.name]
            o.keyframe_insert('location', frame=f)
            o.keyframe_insert('rotation_euler', frame=f)
    sc.frame_set(1)
    c = ch.cue
    c(AT, 'dusk_wind', dur=DUR)
    c(AT, 'horde_distant', dur=DUR)
    c(AT, 'blade_hum', dur=DUR)
    return len(joints)
