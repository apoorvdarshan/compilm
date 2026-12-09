# Shared helpers: easing, seeded noise, mesh building (boxes, lofts), node wiring, keyframe baking.
import math
import random
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler, Quaternion

# ---------------------------------------------------------------- math
def clamp(x, a=0.0, b=1.0):
    return a if x < a else b if x > b else x

def lerp(a, b, t):
    return a + (b - a) * t

def inv(a, b, x):
    return clamp((x - a) / (b - a)) if b != a else (1.0 if x >= b else 0.0)

def smooth(t):
    t = clamp(t)
    return t * t * (3 - 2 * t)

def smoother(t):
    t = clamp(t)
    return t * t * t * (t * (t * 6 - 15) + 10)

def ease_in(t, p=3):
    return clamp(t) ** p

def ease_out(t, p=3):
    return 1 - (1 - clamp(t)) ** p

def ease_in_out(t):
    t = clamp(t)
    return 4 * t * t * t if t < 0.5 else 1 - (-2 * t + 2) ** 3 / 2

def ease_out_back(t, s=1.70158):
    t = clamp(t) - 1
    return t * t * ((s + 1) * t + s) + 1

def wobble(t, freq=4.0, damp=6.0):
    """Damped oscillation starting at 0, used for squash/stretch settles."""
    return 0.0 if t <= 0 else math.exp(-damp * t) * math.sin(2 * math.pi * freq * t)

def hash1(n):
    n = int(n) & 0xFFFFFFFF
    n = (n ^ 61) ^ (n >> 16)
    n = (n + (n << 3)) & 0xFFFFFFFF
    n = n ^ (n >> 4)
    n = (n * 0x27D4EB2D) & 0xFFFFFFFF
    n = n ^ (n >> 15)
    return n / 4294967296.0

def noise1(x, seed=0):
    """Smooth value noise in [-1, 1]."""
    i = math.floor(x)
    f = x - i
    a = hash1(i * 7919 + seed * 104729)
    b = hash1((i + 1) * 7919 + seed * 104729)
    u = f * f * (3 - 2 * f)
    return (a + (b - a) * u) * 2 - 1

def fbm(x, seed=0, octaves=3):
    v, amp, freq, tot = 0.0, 1.0, 1.0, 0.0
    for o in range(octaves):
        v += noise1(x * freq, seed + o * 17) * amp
        tot += amp
        amp *= 0.5
        freq *= 2.1
    return v / tot

def track(keys):
    """keys: [(t, value, ease_fn_into_this_key|None), ...]; values may be floats or tuples."""
    def f(t):
        if t <= keys[0][0]:
            return keys[0][1]
        for i in range(1, len(keys)):
            if t <= keys[i][0]:
                t0, v0 = keys[i - 1][0], keys[i - 1][1]
                t1, v1 = keys[i][0], keys[i][1]
                e = keys[i][2] if len(keys[i]) > 2 and keys[i][2] else smoother
                u = e((t - t0) / (t1 - t0))
                if isinstance(v0, (tuple, list)):
                    return tuple(a + (b - a) * u for a, b in zip(v0, v1))
                return v0 + (v1 - v0) * u
        return keys[-1][1]
    return f

def V(x, y, z):
    return Vector((x, y, z))

def look_quat(direction, up=(0, 0, 1)):
    """Quaternion that points an object's -Z axis along direction (camera convention), Y up."""
    d = Vector(direction).normalized()
    return d.to_track_quat('-Z', 'Y')

def bezier(p0, p1, p2, p3, t):
    u = 1 - t
    return p0 * (u * u * u) + p1 * (3 * u * u * t) + p2 * (3 * u * t * t) + p3 * (t * t * t)

# ---------------------------------------------------------------- scene objects
def link(obj, coll=None):
    (coll or bpy.context.scene.collection).objects.link(obj)
    return obj

def collection(name, parent=None):
    c = bpy.data.collections.new(name)
    (parent or bpy.context.scene.collection).children.link(c)
    return c

def mesh_obj(name, bm, coll=None, mat=None, smooth_shade=False):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if smooth_shade:
        for p in me.polygons:
            p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    link(ob, coll)
    if mat:
        ob.data.materials.append(mat)
    return ob

def box(name, size, loc=(0, 0, 0), coll=None, mat=None, bevel=0.0, segments=3, rot=(0, 0, 0)):
    """Axis-aligned box of size (x, y, z) centred at loc, with an optional bevel modifier."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= size[0]
        v.co.y *= size[1]
        v.co.z *= size[2]
    ob = mesh_obj(name, bm, coll, mat, smooth_shade=bevel > 0)
    ob.location = loc
    ob.rotation_euler = rot
    if bevel > 0:
        m = ob.modifiers.new("Bevel", 'BEVEL')
        m.width = bevel
        m.segments = segments
        m.limit_method = 'ANGLE'
        m.harden_normals = True
    return ob

def cylinder(name, r, depth, loc=(0, 0, 0), coll=None, mat=None, verts=48, rot=(0, 0, 0), bevel=0.0, cap=True):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=cap, cap_tris=False, segments=verts, radius1=r, radius2=r, depth=depth)
    ob = mesh_obj(name, bm, coll, mat, smooth_shade=True)
    ob.location = loc
    ob.rotation_euler = rot
    if bevel > 0:
        m = ob.modifiers.new("Bevel", 'BEVEL')
        m.width = bevel
        m.segments = 3
        m.limit_method = 'ANGLE'
        m.harden_normals = True
    return ob

def sphere(name, r, loc=(0, 0, 0), coll=None, mat=None, segs=24, rings=12):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=r)
    ob = mesh_obj(name, bm, coll, mat, smooth_shade=True)
    ob.location = loc
    return ob

def lathe(name, profile, coll=None, mat=None, segments=64, loc=(0, 0, 0)):
    """Revolve a (r, z) profile around the Z axis (closed rings, open ends)."""
    bm = bmesh.new()
    rings = []
    for (r, z) in profile:
        ring = []
        for i in range(segments):
            a = 2 * math.pi * i / segments
            ring.append(bm.verts.new((r * math.cos(a), r * math.sin(a), z)))
        rings.append(ring)
    for k in range(len(rings) - 1):
        for i in range(segments):
            j = (i + 1) % segments
            bm.faces.new((rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]))
    bm.normal_update()
    ob = mesh_obj(name, bm, coll, mat, smooth_shade=True)
    ob.location = loc
    return ob

def plane(name, w, h, loc=(0, 0, 0), rot=(0, 0, 0), coll=None, mat=None, subdiv=0):
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=max(1, subdiv), y_segments=max(1, subdiv), size=0.5)
    for v in bm.verts:
        v.co.x *= w
        v.co.y *= h
    # UVs
    uv = bm.loops.layers.uv.new()
    for f in bm.faces:
        for l in f.loops:
            l[uv].uv = (l.vert.co.x / w + 0.5, l.vert.co.y / h + 0.5)
    ob = mesh_obj(name, bm, coll, mat)
    ob.location = loc
    ob.rotation_euler = rot
    return ob

def curve_tube(name, points, radius, coll=None, mat=None, res=12):
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = radius
    cu.bevel_resolution = 4
    cu.resolution_u = res
    sp = cu.splines.new('BEZIER')
    sp.bezier_points.add(len(points) - 1)
    for bp, p in zip(sp.bezier_points, points):
        bp.co = p
        bp.handle_left_type = bp.handle_right_type = 'AUTO'
    ob = bpy.data.objects.new(name, cu)
    link(ob, coll)
    if mat:
        ob.data.materials.append(mat)
    return ob

def text(name, body, font, size, loc=(0, 0, 0), rot=(0, 0, 0), coll=None, mat=None, align='LEFT', parent=None):
    cu = bpy.data.curves.new(name, 'FONT')
    cu.body = body
    cu.font = font
    cu.size = size
    cu.align_x = align
    cu.align_y = 'BOTTOM_BASELINE'
    ob = bpy.data.objects.new(name, cu)
    link(ob, coll)
    if mat:
        ob.data.materials.append(mat)
    if parent:
        ob.parent = parent
    ob.location = loc
    ob.rotation_euler = rot
    return ob

def area_light(name, size, energy, color, loc, rot, coll=None, shape='RECTANGLE', size_y=None, spread=None):
    ld = bpy.data.lights.new(name, 'AREA')
    ld.shape = shape
    ld.size = size
    if size_y is not None:
        ld.size_y = size_y
    ld.energy = energy
    ld.color = color
    if spread is not None:
        ld.spread = spread
    ob = bpy.data.objects.new(name, ld)
    link(ob, coll)
    ob.location = loc
    ob.rotation_euler = rot
    return ob

def point_light(name, energy, color, loc, radius=0.01, coll=None):
    ld = bpy.data.lights.new(name, 'POINT')
    ld.energy = energy
    ld.color = color
    ld.shadow_soft_size = radius
    ob = bpy.data.objects.new(name, ld)
    link(ob, coll)
    ob.location = loc
    return ob

def spot_light(name, energy, color, loc, rot, angle=1.0, blend=0.5, radius=0.05, coll=None):
    ld = bpy.data.lights.new(name, 'SPOT')
    ld.energy = energy
    ld.color = color
    ld.spot_size = angle
    ld.spot_blend = blend
    ld.shadow_soft_size = radius
    ob = bpy.data.objects.new(name, ld)
    link(ob, coll)
    ob.location = loc
    ob.rotation_euler = rot
    return ob

# ---------------------------------------------------------------- keyframes
def key(obj, path, frame, value=None, index=-1):
    if value is not None:
        if path.startswith('['):
            obj[path[2:-2]] = value
        else:
            setattr(obj, path, value)
    obj.keyframe_insert(data_path=path, frame=frame, index=index)

def key_socket(socket, frame, value):
    socket.default_value = value
    socket.keyframe_insert("default_value", frame=frame)


# ---------------------------------------------------------------- armour shapes (lofts of polygons)
def bevel(ob, width, segments=2, angle=None):
    m = ob.modifiers.new('Bevel', 'BEVEL')
    m.width = width
    m.segments = segments
    m.limit_method = 'ANGLE'
    if angle is not None:
        m.angle_limit = angle
    m.harden_normals = True
    m.miter_outer = 'MITER_ARC'
    for p in ob.data.polygons:
        p.use_smooth = True
    return m


def rect(w, d, cx=0.0, cy=0.0):
    """Rectangle in XY, width w (x) and depth d (y), counter-clockwise from front-left."""
    return [(cx - w / 2, cy - d / 2), (cx + w / 2, cy - d / 2), (cx + w / 2, cy + d / 2), (cx - w / 2, cy + d / 2)]


def octo(w, d, c=0.25, cx=0.0, cy=0.0, front=0.0, back=0.0):
    """Rectangle with chamfered corners, always 10 points (so any two can be lofted together).
    c = chamfer as a fraction of the shorter side; front/back push the middle of the front (-y) or
    back (+y) edge out, for keeled plates."""
    k = c * min(w, d)
    x0, x1, y0, y1 = cx - w / 2, cx + w / 2, cy - d / 2, cy + d / 2
    return [(x0 + k, y0), (cx, y0 - front), (x1 - k, y0), (x1, y0 + k), (x1, y1 - k),
            (x1 - k, y1), (cx, y1 + back), (x0 + k, y1), (x0, y1 - k), (x0, y0 + k)]


def loft(name, rings, coll=None, mat=None, cap=(True, True), axis='Z'):
    """Skin a list of rings [(height, [(x, y), ...]), ...] (same point count) into a closed solid along axis."""
    bm = bmesh.new()
    vs = []
    for h, pts in rings:
        row = []
        for (x, y) in pts:
            co = (x, y, h) if axis == 'Z' else (x, h, y) if axis == 'Y' else (h, x, y)
            row.append(bm.verts.new(co))
        vs.append(row)
    n = len(vs[0])
    for k in range(len(vs) - 1):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((vs[k][i], vs[k][j], vs[k + 1][j], vs[k + 1][i]))
    if cap[0]:
        bm.faces.new(list(reversed(vs[0])))
    if cap[1]:
        bm.faces.new(vs[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return mesh_obj(name, bm, coll, mat)


def frustum(name, w0, d0, w1, d1, h, coll=None, mat=None, c0=0.0, c1=0.0, shift=(0.0, 0.0), z0=0.0):
    """Tapered block from a (w0 x d0) base at z0 to a (w1 x d1) top at z0 + h; c = corner chamfer."""
    b = octo(w0, d0, c0) if c0 else rect(w0, d0)
    t = octo(w1, d1, c1, shift[0], shift[1]) if c1 or c0 else rect(w1, d1, shift[0], shift[1])
    if len(b) != len(t):
        b = octo(w0, d0, max(c0, 1e-4))
        t = octo(w1, d1, max(c1, 1e-4), shift[0], shift[1])
    return loft(name, [(z0, b), (z0 + h, t)], coll, mat)


def parent_keep(child, parent):
    """Parent without moving the child in world space (parent's current matrix)."""
    child.parent = parent
    child.matrix_parent_inverse = parent.matrix_world.inverted()
