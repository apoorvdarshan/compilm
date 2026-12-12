"""Meshes from numbers: every shape in the test is a numpy array of points turned into a Blender mesh."""
import numpy as np
import bpy


def collection(name):
    c = bpy.data.collections.get(name)
    if c is None:
        c = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(c)
    return c


def grid_faces(nu, nv, wrap_u=False, wrap_v=False, flip=False):
    """Quads of a grid of nu x nv points stored row by row (index = v * nu + u)."""
    us = nu if wrap_u else nu - 1
    vs = nv if wrap_v else nv - 1
    u, v = np.meshgrid(np.arange(us), np.arange(vs))
    u = u.ravel()
    v = v.ravel()
    u1 = (u + 1) % nu
    v1 = (v + 1) % nv
    f = np.stack([v * nu + u, v * nu + u1, v1 * nu + u1, v1 * nu + u], axis=1)
    return f[:, ::-1] if flip else f


def mesh_object(name, verts, faces, col=None, smooth=True, materials=()):
    me = bpy.data.meshes.new(name)
    verts = np.asarray(verts, dtype=np.float64)
    faces = faces.tolist() if isinstance(faces, np.ndarray) else [list(map(int, f)) for f in faces]
    me.from_pydata(verts.tolist(), [], faces)
    me.update()
    if smooth:
        me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), dtype=bool))
    for m in materials:
        me.materials.append(m)
    ob = bpy.data.objects.new(name, me)
    (col or bpy.context.scene.collection).objects.link(ob)
    return ob


def set_verts(ob, verts):
    me = ob.data
    me.vertices.foreach_set('co', np.asarray(verts, dtype=np.float32).ravel())
    me.update()


def set_normals(ob, normals):
    """Custom shading normals, one per vertex (object space)."""
    n = np.asarray(normals, dtype=np.float64)
    n = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    ob.data.normals_split_custom_set_from_vertices(n.tolist())


def set_weights(ob, group, weights):
    """A vertex group from an array of weights (used to vary the ink line's width)."""
    vg = ob.vertex_groups.get(group) or ob.vertex_groups.new(name=group)
    w = np.asarray(weights, dtype=float)
    for val in np.unique(np.round(w, 3)):
        idx = np.nonzero(np.abs(w - val) < 0.0005)[0]
        if len(idx):
            vg.add(idx.tolist(), float(val), 'REPLACE')
    return vg


def add_hull(ob, hull_mat, thickness, group=None, min_factor=0.0):
    """Ink outline: a Solidify shell pushed outward with flipped normals (see look.mat_hull).
    The shell's width follows a vertex group, so the line can be heavy on the silhouette and fine inside."""
    if hull_mat.name not in [m.name for m in ob.data.materials]:
        ob.data.materials.append(hull_mat)
    idx = [m.name for m in ob.data.materials].index(hull_mat.name)
    mod = ob.modifiers.new('ink_hull', 'SOLIDIFY')
    mod.thickness = thickness
    mod.offset = 1.0
    mod.use_rim = False
    mod.use_flip_normals = True
    mod.use_even_offset = False
    mod.use_quality_normals = True
    mod.material_offset = idx
    if group:
        mod.vertex_group = group
        mod.thickness_vertex_group = min_factor
    return mod


def frames(points):
    """Unit tangents along a polyline."""
    p = np.asarray(points, dtype=float)
    t = np.gradient(p, axis=0)
    return t / np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-12)


def ribbon(points, normals, half_widths, lift=0.0):
    """A flat stroke lying on a surface: the polyline `points` widened by `half_widths` across the surface
    (perpendicular to both the stroke and the surface normal), lifted by `lift` along the normal.
    Returns verts (2n x 3) and quad faces."""
    p = np.asarray(points, dtype=float)
    nrm = np.asarray(normals, dtype=float)
    nrm = nrm / np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-12)
    t = frames(p)
    side = np.cross(t, nrm)
    side /= np.maximum(np.linalg.norm(side, axis=1, keepdims=True), 1e-12)
    w = np.asarray(half_widths, dtype=float)[:, None]
    base = p + nrm * lift
    verts = np.concatenate([base - side * w, base + side * w])
    n = len(p)
    i = np.arange(n - 1)
    faces = np.stack([i, i + 1, i + 1 + n, i + n], axis=1)
    return verts, faces


def tube(points, radii, sides=8, flatten=None, up=None):
    """A round (or flattened) tapered tube along a polyline.  Returns verts and quads; ends are left open
    (taper the radius to nearly zero to close them)."""
    p = np.asarray(points, dtype=float)
    r = np.asarray(radii, dtype=float)
    t = frames(p)
    ref = np.array([0.0, 0.0, 1.0]) if up is None else np.asarray(up, dtype=float)
    a = np.cross(t, ref)
    bad = np.linalg.norm(a, axis=1) < 1e-6
    a[bad] = np.cross(t[bad], np.array([1.0, 0.0, 0.0]))
    a /= np.linalg.norm(a, axis=1, keepdims=True)
    b = np.cross(t, a)
    ang = np.linspace(0.0, 2.0 * np.pi, sides, endpoint=False)
    ca, sa = np.cos(ang), np.sin(ang)
    fl = 1.0 if flatten is None else flatten
    verts = (p[:, None, :] + a[:, None, :] * (ca[None, :, None] * r[:, None, None])
             + b[:, None, :] * (sa[None, :, None] * r[:, None, None] * fl)).reshape(-1, 3)
    faces = grid_faces(sides, len(p), wrap_u=True)
    return verts, faces


def taper(n, start=0.0, end=0.0, power=1.0, a=0.25, b=0.25):
    """A width profile over n points: 1 in the middle, easing to `start` and `end` over the fractions a and b."""
    s = np.linspace(0.0, 1.0, n)
    w = np.ones(n)
    if a > 0:
        k = np.clip(s / a, 0.0, 1.0)
        w *= start + (1.0 - start) * np.sin(k * np.pi / 2.0) ** power
    if b > 0:
        k = np.clip((1.0 - s) / b, 0.0, 1.0)
        w *= end + (1.0 - end) * np.sin(k * np.pi / 2.0) ** power
    return w


def spline(ctrl, n, closed=False):
    """A smooth curve through control points (Catmull-Rom, centripetal-free uniform), sampled at n points."""
    c = np.asarray(ctrl, dtype=float)
    if closed:
        c = np.concatenate([c[-1:], c, c[:2]])
    else:
        c = np.concatenate([2 * c[:1] - c[1:2], c, 2 * c[-1:] - c[-2:-1]])
    segs = len(c) - 3
    s = np.linspace(0.0, segs, n, endpoint=not closed)
    i = np.minimum(s.astype(int), segs - 1)
    t = (s - i)[:, None]
    p0, p1, p2, p3 = c[i], c[i + 1], c[i + 2], c[i + 3]
    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t
                  + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t)


def resample(points, n):
    """Resample a polyline to n points evenly spaced by arc length."""
    p = np.asarray(points, dtype=float)
    d = np.concatenate([[0.0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    s = np.linspace(0.0, d[-1], n)
    return np.stack([np.interp(s, d, p[:, k]) for k in range(p.shape[1])], axis=1)
