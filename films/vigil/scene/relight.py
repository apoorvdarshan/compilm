# Re-lighting of shots that read too dark, keyed so it lights only that shot (every other frame is reused as it was).
#   The hatch (S15): as the door flies, the burning plain's light floods into the pod and onto him standing in the doorway,
#   and the red inside burns brighter at his back.
import math
import bpy
from mathutils import Vector
from . import util as U
from . import drop as DR

FPS = 24


def F(t):
    return int(round(t * FPS)) + 1


def _only_between(data, a, b, keys):
    """Energy keys inside [a, b] (seconds), and off on the frames either side of the shot."""
    data.energy = 0.0
    data.keyframe_insert('energy', frame=F(a) - 1)
    for tt, e in keys:
        data.energy = e
        data.keyframe_insert('energy', frame=F(tt))
    data.energy = 0.0
    data.keyframe_insert('energy', frame=F(b))


def hatch(coll):
    a, b, th = DR.T2['hatch_shot'], DR.T2['step_shot'], DR.T2['hatch']
    door = Vector((5000.0, -0.6, 1.4))
    ld = bpy.data.lights.new('hatch_key', 'AREA')
    ld.shape, ld.size, ld.size_y = 'RECTANGLE', 2.2, 1.2
    ld.color = (1.0, 0.5, 0.2)
    key = bpy.data.objects.new('hatch_key', ld)
    U.link(key, coll)
    key.location = Vector((5000.9, -3.6, 0.55))
    key.rotation_euler = (door - key.location).to_track_quat('-Z', 'Y').to_euler()
    _only_between(ld, a, b, ((th, 0.0), (th + 0.12, 900.0), (th + 0.5, 650.0), (b - 1 / FPS, 600.0)))
    red = U.point_light('hatch_red', 0.0, (1.0, 0.06, 0.02), Vector((5000.0, 0.45, 1.9)), radius=0.3, coll=coll)
    _only_between(red.data, a, b, ((a, 120.0), (th, 160.0), (b - 1 / FPS, 160.0)))
    # light linking: these light him and nothing else (not the smoke pouring out, not the door, not the pod)
    lit = bpy.data.collections.new('hatch_lit')
    for ob in bpy.data.objects:
        if ob.name.startswith('walker_') and ob.type == 'MESH':
            lit.objects.link(ob)
    for ob in (key, red):
        ob.light_linking.receiver_collection = lit
        ob.light_linking.blocker_collection = lit      # and only he casts shadows from them: the smoke does not swallow it
    # the smoke pouring out of the door is thinner in this shot, so he shows through it (as it was from the next shot on)
    smoke = bpy.data.objects['hatch_smoke']
    for fr in range(F(th), F(b) + 2):
        t = (fr - 1) / FPS - th
        smoke['dens'] = 1.4 * math.exp(-t * 0.38) * (0.4 if fr <= F(b) - 1 else 1.0)
        smoke.keyframe_insert('["dens"]', frame=fr)
