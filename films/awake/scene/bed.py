# The bed, and you in it: the mattress (pressed down by cache/mattress.pc2), its base and headboard, the pillows, what
# shows of you above the blanket, and the blanket itself (cache/blanket.pc2, from sim.py) with its quilting.
import json
import math
import os
import struct
import bpy
import bmesh
import numpy as np
from . import util as U
from . import story as ST

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
QUILT = 0.118            # the size of one stitched box of the quilt, metres (about)
BORDER = 0.034           # the plain band round its edge
SEAM_T = 0.005           # how thick it is where it is stitched through
PUFF = 0.0095            # and how far each box stands out from that, on either side


def read_pc2(path):
    with open(path, 'rb') as fh:
        sig, ver, n, start, rate, frames = struct.unpack('<12siiffi', fh.read(32))
        co = np.fromfile(fh, np.float32, n * 3).reshape(n, 3)
    return n, frames, co


def cached_grid(name, path, nx, ny, coll, mat=None, caps=False, uv=None):
    """A grid of nx by ny points whose positions on every frame come from a point cache."""
    n, frames, co = read_pc2(path)
    if n != nx * ny:
        raise SystemExit(f'{path}: {n} points, expected {nx} x {ny}')
    faces = [(j * nx + i, j * nx + i + 1, (j + 1) * nx + i + 1, (j + 1) * nx + i) for j in range(ny - 1) for i in range(nx - 1)]
    if caps:
        faces.append(tuple(range(nx - 1, -1, -1)))
        faces.append(tuple((ny - 1) * nx + i for i in range(nx)))
    me = bpy.data.meshes.new(name)
    me.from_pydata(co.tolist(), [], faces)
    me.update()
    for p in me.polygons:
        p.use_smooth = True
    if uv is not None:
        layer = me.uv_layers.new(name='UVMap')
        vi = np.empty(len(me.loops), np.int32)
        me.loops.foreach_get('vertex_index', vi)
        layer.data.foreach_set('uv', uv[vi].astype(np.float32).ravel())
    ob = bpy.data.objects.new(name, me)
    U.link(ob, coll)
    if mat:
        me.materials.append(mat)
    m = ob.modifiers.new('cache', 'MESH_CACHE')
    m.cache_format = 'PC2'
    m.filepath = path
    m.frame_start = 1.0
    m.frame_scale = 1.0
    m.play_mode = 'SCENE'
    m.time_mode = 'FRAME'
    m.interpolation = 'LINEAR'
    m.deform_mode = 'OVERWRITE'
    return ob


class GN:
    def __init__(self, name):
        self.ng = bpy.data.node_groups.new(name, 'GeometryNodeTree')
        self.N, self.Lk = self.ng.nodes, self.ng.links
        self.ng.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry')
        self.ng.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
        self.gi, self.go = self.node('NodeGroupInput'), self.node('NodeGroupOutput')

    def node(self, kind, **props):
        nd = self.N.new(kind)
        for k, v in props.items():
            setattr(nd, k, v)
        return nd

    def put(self, sock, v):
        if isinstance(v, bpy.types.NodeSocket):
            self.Lk.new(v, sock)
        else:
            sock.default_value = v

    def math(self, op, a, b=None, c=None, clamp=False):
        nd = self.node('ShaderNodeMath', operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b, c)):
            if v is not None:
                self.put(nd.inputs[i], v)
        return nd.outputs[0]

    def vmath(self, op, a, b=None, scale=None):
        nd = self.node('ShaderNodeVectorMath', operation=op)
        if a is not None:
            self.put(nd.inputs[0], a)
        if b is not None:
            self.put(nd.inputs[1], b)
        if scale is not None:
            self.put(nd.inputs['Scale'], scale)
        return nd.outputs['Value'] if op in ('LENGTH', 'DOT_PRODUCT', 'DISTANCE') else nd.outputs['Vector']

    def attr(self, name, dtype='FLOAT'):
        nd = self.node('GeometryNodeInputNamedAttribute', data_type=dtype)
        nd.inputs['Name'].default_value = name
        return nd.outputs['Attribute']

    def smooth(self, lo, hi, x):
        nd = self.node('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP')
        self.put(nd.inputs['Value'], x)
        self.put(nd.inputs['From Min'], lo)
        self.put(nd.inputs['From Max'], hi)
        return nd.outputs['Result']

    def combine(self, x, y, z):
        nd = self.node('ShaderNodeCombineXYZ')
        for i, v in enumerate((x, y, z)):
            self.put(nd.inputs[i], v)
        return nd.outputs[0]

    def separate(self, v):
        nd = self.node('ShaderNodeSeparateXYZ')
        self.put(nd.inputs[0], v)
        return nd.outputs

    def mix(self, fac, a, b):
        nd = self.node('ShaderNodeMix', data_type='FLOAT')
        self.put(nd.inputs[0], fac)
        self.put(nd.inputs[2], a)
        self.put(nd.inputs[3], b)
        return nd.outputs[0]


def quilt_layout():
    """How the stitched boxes fit the blanket exactly: (boxes across, boxes along, box width, box length)."""
    w, l = ST.BL_X1 - ST.BL_X0 - 2 * BORDER, ST.BL_LEN - 2 * BORDER
    nu, ns = int(round(w / QUILT)), int(round(l / QUILT))
    return nu, ns, w / nu, l / ns


def quilt_nodes():
    """The quilting: each stitched box of the blanket stands out like a small pillow on both of its faces, and the
    cloth has the slight unevenness of something that has been slept under."""
    G = GN('quilt')
    nu, ns, qu, qs = quilt_layout()
    uv = G.attr('UVMap', 'FLOAT_VECTOR')
    u, s, _ = G.separate(uv)
    w, l = ST.BL_X1 - ST.BL_X0, ST.BL_LEN
    ua = G.math('SUBTRACT', u, ST.BL_X0)
    edge = G.math('MINIMUM', G.math('MINIMUM', ua, G.math('SUBTRACT', w, ua)), G.math('MINIMUM', s, G.math('SUBTRACT', l, s)))
    fu = G.math('FRACT', G.math('DIVIDE', G.math('SUBTRACT', ua, BORDER), qu))
    fs = G.math('FRACT', G.math('DIVIDE', G.math('SUBTRACT', s, BORDER), qs))
    puff = G.math('POWER', G.math('MULTIPLY', G.math('SINE', G.math('MULTIPLY', fu, math.pi)), G.math('SINE', G.math('MULTIPLY', fs, math.pi))), 0.5)
    band = G.math('MULTIPLY', G.math('SINE', G.math('MULTIPLY', G.math('DIVIDE', edge, BORDER, clamp=True), math.pi)), 0.0028)
    inside = G.smooth(BORDER - 0.001, BORDER + 0.001, edge)
    h = G.mix(inside, band, G.math('MULTIPLY', puff, PUFF))
    nz = G.node('ShaderNodeTexNoise', noise_dimensions='2D')
    G.put(nz.inputs['Vector'], uv)
    nz.inputs['Scale'].default_value = 13.0
    nz.inputs['Detail'].default_value = 3.0
    nz.inputs['Roughness'].default_value = 0.55
    h = G.math('ADD', h, G.math('MULTIPLY', G.math('SUBTRACT', nz.outputs[0], 0.5), 0.0036))
    sp = G.node('GeometryNodeSetPosition')
    G.put(sp.inputs['Geometry'], G.gi.outputs['Geometry'])
    G.put(sp.inputs['Offset'], G.vmath('SCALE', G.node('GeometryNodeInputNormal').outputs['Normal'], scale=h))
    G.put(G.go.inputs['Geometry'], sp.outputs['Geometry'])
    return G.ng


def blanket(coll, mat, name='blanket', levels=2, quilt=True):
    with open(os.path.join(ROOT, 'cache', name + '.json')) as fh:
        info = json.load(fh)
    nx, ny = info['nx'], info['ny']
    uu = np.linspace(ST.BL_X0, ST.BL_X1, nx)
    ss = np.linspace(0.0, ST.BL_LEN, ny)
    uv = np.stack([np.repeat(uu[None, :], ny, 0).ravel(), np.repeat(ss[:, None], nx, 1).ravel()], 1)
    ob = cached_grid('blanket', os.path.join(ROOT, 'cache', name + '.pc2'), nx, ny, coll, mat, uv=uv)
    if levels:
        m = ob.modifiers.new('subdivide', 'SUBSURF')
        m.levels = m.render_levels = levels
        m.boundary_smooth = 'PRESERVE_CORNERS'
        m.uv_smooth = 'PRESERVE_BOUNDARIES'
    m = ob.modifiers.new('thickness', 'SOLIDIFY')
    m.thickness = SEAM_T if quilt else 2 * ST.TH
    m.offset = 0.0
    m.use_rim = True
    m.use_even_offset = False
    if quilt:
        m = ob.modifiers.new('quilt', 'NODES')
        m.node_group = quilt_nodes()
    return ob


def mattress(coll, mat, levels=1):
    with open(os.path.join(ROOT, 'cache', 'mattress.json')) as fh:
        info = json.load(fh)
    ob = cached_grid('mattress', os.path.join(ROOT, 'cache', 'mattress.pc2'), info['nx'], info['ny'], coll, mat, caps=True)
    if levels:
        m = ob.modifiers.new('subdivide', 'SUBSURF')
        m.levels = m.render_levels = levels
        m.boundary_smooth = 'PRESERVE_CORNERS'
    return ob


def superquad(name, c, r, p, coll, mat, nu=96, nv=48, shrink=0.0):
    """The shape sim.py uses for a pillow: round in section, squarer in plan (|x|^p + |y|^p)^(2/p) + z^2 = 1."""
    bm = bmesh.new()
    rings = []
    for j in range(nv + 1):
        ph = -math.pi / 2 + math.pi * j / nv
        cz, sz = math.cos(ph), math.sin(ph)
        ring = []
        for i in range(nu):
            a = 2 * math.pi * i / nu
            ca, sa = math.cos(a), math.sin(a)
            k = (abs(ca) ** p + abs(sa) ** p) ** (-1.0 / p)
            ring.append(bm.verts.new((c[0] + (r[0] - shrink) * ca * k * cz, c[1] + (r[1] - shrink) * sa * k * cz, c[2] + (r[2] - shrink) * sz)))
        rings.append(ring)
    for j in range(nv):
        for i in range(nu):
            i2 = (i + 1) % nu
            bm.faces.new((rings[j][i], rings[j][i2], rings[j + 1][i2], rings[j + 1][i]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bm.normal_update()
    return U.mesh_obj(name, bm, coll, mat, smooth_shade=True)


def ellipsoid(name, c, r, coll, mat, segs=32, rings=16):
    ob = U.sphere(name, 1.0, loc=c, coll=coll, mat=mat, segs=segs, rings=rings)
    ob.scale = r
    return ob


def capsule(name, a, b, rad, coll, mat):
    a, b = U.Vector(a), U.Vector(b)
    d = b - a
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=12, radius=rad)
    for v in bm.verts:
        if v.co.z > 1e-6:
            v.co.z += d.length
    ob = U.mesh_obj(name, bm, coll, mat, smooth_shade=True)
    ob.location = a
    ob.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    return ob


def colliders_at(t, coll, mat, moving=False):
    """For looking at the simulation: everything the blanket is lying on at time t, as shapes (moving: only what
    climbs onto the bed and what gets into it)."""
    out = []
    for i, c in enumerate(ST.colliders(t)):
        if moving and i < ST.N_STILL:
            continue
        if c[0] == 'c':
            if c[3] > 1e-4:
                out.append(capsule(f'col_{i}', c[1], c[2], c[3], coll, mat))
        elif c[2][2] > 1e-4:
            if c[0] == 'p':
                out.append(superquad(f'col_{i}', c[1], c[2], ST.PILLOW_P, coll, mat, nu=48, nv=24))
            else:
                out.append(ellipsoid(f'col_{i}', c[1], c[2], coll, mat))
    return out


def build(coll, M, cache='blanket', levels=2):
    """The whole bed. Returns what build.py animates: your chest (it breathes), and the dark under the blanket."""
    mat = mattress(coll, M['sheet'])
    x0, x1, y0, y1 = ST.BED
    U.box('bed_base', (x1 - x0 - 0.03, y1 - y0 - 0.03, 0.22), loc=(0.5 * (x0 + x1), 0.5 * (y0 + y1), 0.19), coll=coll, mat=M['headboard'], bevel=0.01)
    for sx in (x0 + 0.07, x1 - 0.07):
        for sy in (y0 + 0.07, y1 - 0.07):
            U.cylinder('bed_leg', 0.025, 0.08, loc=(sx, sy, 0.04), coll=coll, mat=M['wood_dark'], verts=12)
    U.box('headboard', (x1 - x0 + 0.10, 0.07, 1.05), loc=(0.5 * (x0 + x1), y0 - 0.045, 0.725), coll=coll, mat=M['headboard'], bevel=0.02)
    tex = bpy.data.textures.new('pillow_creases', 'CLOUDS')
    tex.noise_scale = 0.16
    tex.noise_depth = 2
    for i, p in enumerate(ST.colliders(0.0)[ST.N_STILL - 2:ST.N_STILL]):
        ob = superquad(f'pillow_{i}', (0, 0, 0), p[2], ST.PILLOW_P, coll, M['pillow'], nu=128, nv=64, shrink=0.003)
        ob.location = p[1]
        d = ob.modifiers.new('creases', 'DISPLACE')
        d.texture = tex
        d.strength = 0.007
        d.mid_level = 0.6
    # you: what shows above the top of the blanket is in a T-shirt
    sh = ST._BODY[0]
    shoulders = ellipsoid('you_shoulders', (ST.BX + sh[1][0], sh[1][1], sh[1][2]), tuple(r - 0.004 for r in sh[2]), coll, M['tshirt'], segs=64, rings=32)
    chest = ellipsoid('you_chest', (0, 0, 0), (1, 1, 1), coll, M['tshirt'], segs=64, rings=32)
    bl = blanket(coll, M['quilt'], name=cache, levels=levels)
    void = ellipsoid('void', (0, 0, 0), (1, 1, 1), coll, M['void'], segs=32, rings=16)
    void.visible_shadow = False
    for ob in (bl, mat):                  # the camera's own movement still blurs them; re-making 300,000 faces of quilt
        ob.cycles.use_motion_blur = False  # three times a frame to blur its own would double the render for a few frames' gain
    return dict(mattress=mat, blanket=bl, chest=chest, void=void, shoulders=shoulders)


def pose(parts, t, frame=None):
    """Your chest as it is at time t, and the dark that goes with what is under the blanket."""
    c, r = ST.chest(t)
    ch = parts['chest']
    ch.location = c
    ch.scale = tuple(max(0.001, v - 0.004) for v in r)
    cr = ST.crawler(t)[0] if t >= ST.T_UNDER else ((0, 0, -5.0), (0.0, 0.0, 0.0))
    v = parts['void']
    h = cr[1][2]
    v.location = (cr[0][0], cr[0][1] + 0.02, ST.BED_TOP + 0.45 * h)
    v.scale = (max(0.001, 0.80 * cr[1][0]), max(0.001, 0.80 * cr[1][1]), max(0.001, 0.42 * h))
    if frame is not None:
        for ob in (ch, v):
            ob.keyframe_insert('location', frame=frame)
            ob.keyframe_insert('scale', frame=frame)