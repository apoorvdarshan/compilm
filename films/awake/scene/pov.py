# Your eyes: one camera where they are, that never leaves the pillow. It looks where story.gaze says, rises and falls
# with your breath, and shakes with the bed. The eyelids are real, just in front of the lens, and far out of focus.
import math
import bpy
import bmesh
from mathutils import Vector, Quaternion
from . import util as U
from . import story as ST

LENS = 16.0              # a wide eye: 97 degrees across
FSTOP = 2.0              # an 8 mm pupil, wide open in the dark
SENSOR = 36.0
LID_D = 0.020            # the lids, this far in front of the lens
ASPECT = 1920.0 / 818.0
HW = LID_D * (SENSOR / 2) / LENS         # half the width of the picture where the lids are
HH = HW / ASPECT


def orient(t):
    """Which way you are looking, as a rotation; and how far away you are focused."""
    yaw, pitch, foc = ST.gaze(t)
    roll, nod = ST.tilt(t)
    y, p = math.radians(yaw), math.radians(pitch - nod)
    d = Vector((math.sin(y) * math.cos(p), math.cos(y) * math.cos(p), math.sin(p)))
    return d.to_track_quat('-Z', 'Y') @ Quaternion((0.0, 0.0, 1.0), math.radians(-roll)), foc


def lid_y(c):
    """Where the edges of the upper and the lower lid are for a closure c (0 open, 1 shut), metres above the axis."""
    up = U.lerp(HH + 0.0062, -0.0052, c)
    lo = U.lerp(-HH - 0.0066, -0.0030, U.clamp(c) ** 1.6)
    return up, lo


def lid_mesh(name, upper, coll, mat):
    bm = bmesh.new()
    n, w = 48, 0.075
    edge, far = [], []
    for i in range(n + 1):
        x = -w + 2 * w * i / n
        k = (x / HW) ** 2
        y = (-0.0030 if upper else 0.0018) * k
        edge.append(bm.verts.new((x, y, 0.0)))
        far.append(bm.verts.new((x, 0.09 if upper else -0.09, 0.0)))
    for i in range(n):
        vs = (edge[i], edge[i + 1], far[i + 1], far[i])
        bm.faces.new(vs if upper else vs[::-1])
    bm.normal_update()
    return U.mesh_obj(name, bm, coll, mat)


def build(coll, lid_mat):
    cd = bpy.data.cameras.new('eye')
    cd.sensor_width = SENSOR
    cd.lens = LENS
    cd.clip_start = 0.004
    cd.clip_end = 200.0
    cd.dof.use_dof = True
    cd.dof.aperture_fstop = FSTOP
    cd.dof.aperture_blades = 0
    cam = bpy.data.objects.new('eye', cd)
    U.link(cam, coll)
    cam.rotation_mode = 'XYZ'
    lids = []
    for upper in (True, False):
        ob = lid_mesh('lid_upper' if upper else 'lid_lower', upper, coll, lid_mat)
        ob.parent = cam
        ob.location = (0.0, 0.0, -LID_D)
        ob.visible_shadow = False
        ob.visible_diffuse = False
        ob.visible_glossy = False
        ob['glow'] = 1.0
        lids.append(ob)
    return cam, lids


def pose(cam, lids, t, frame=None, prev=None):
    q, foc = orient(t)
    e = q.to_euler('XYZ', prev) if prev is not None else q.to_euler('XYZ')
    cam.location = ST.eye(t)
    cam.rotation_euler = e
    cam.data.dof.focus_distance = max(0.12, foc)
    up, lo = lid_y(ST.lid(t))
    lids[0].location = (0.0, up, -LID_D)
    lids[1].location = (0.0, lo, -LID_D)
    for ob in lids:
        ob['glow'] = ST.lid_glow(t)
        if frame is not None:
            ob.keyframe_insert('["glow"]', frame=frame)
    if frame is not None:
        cam.keyframe_insert('location', frame=frame)
        cam.keyframe_insert('rotation_euler', frame=frame)
        cam.data.dof.keyframe_insert('focus_distance', frame=frame)
        lids[0].keyframe_insert('location', frame=frame, index=1)
        lids[1].keyframe_insert('location', frame=frame, index=1)
    return e.copy()


def key(cam, lids, f0, f1):
    prev = None
    for f in range(f0, f1 + 1):
        prev = pose(cam, lids, (f - 1) / ST.FPS, frame=f, prev=prev)