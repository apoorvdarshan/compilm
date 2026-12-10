# One maple, grown from a seed over a thousand years.
#
# The skeleton is generated once, in Python: every branch is a polyline, and every point on it carries the year the
# growing tip passed it. A branch's length follows L(t) = Leff (1 - exp(-(t - b0) / tau)), so the point at arc length s
# was reached in year b0 - tau ln(1 - s / Leff). How thick a point can grow comes from the pipe model (the leaves it
# carries); how thick it is in a given year comes from its age. Low branches are shed as the crown rises, and branches
# shaded inside the crown die back.
#
# A geometry-nodes tree then builds the maple for any year: each branch is cut to the length grown by then, thickened
# with age, swayed by the wind, and dressed in leaves that follow the seasons. Year, season and wind are inputs of the
# modifier, keyed per frame, so one object is the sprout, the sapling and the giant.
import math
import random
import bpy
import bmesh
from mathutils import Vector
from . import util as U
from .nodes import new as new_mat

UP = Vector((0.0, 0.0, 1.0))
LEAF_STEP = 0.05             # a pair of leaves every 5 cm of leafy shoot
ORDER_K = {0: 1.0, 1: 1.0, 2: 0.75, 3: 0.45}
THICKEN_T = {0: 320.0, 1: 150.0, 2: 40.0, 3: 8.0}


class Branch:
    def __init__(self, order, b0, L, tau, death=1e9, parent=None, at=0, kind=0, lag=0.0):
        self.order, self.b0, self.L, self.tau, self.death = order, b0, L, tau, death
        self.lag = lag                     # a slow start (years): a seedling takes its time before it shoots up
        self.parent, self.at, self.kind = parent, at, kind
        self.pts, self.births, self.R = [], [], []
        self.children = []

    @property
    def Leff(self):
        return self.L * 1.03

    def age_for(self, eff):
        """The real age at which the effective growing time reaches `eff` (t_eff = a - lag (1 - exp(-a / lag)))."""
        if self.lag <= 0:
            return eff
        a = eff + self.lag
        for _ in range(40):
            f = a - self.lag * (1 - math.exp(-a / self.lag)) - eff
            d = 1 - math.exp(-a / self.lag)
            a -= f / max(d, 1e-6)
            a = max(a, 0.0)
        return a

    def birth_at(self, s):
        return self.b0 + self.age_for(-self.tau * math.log(max(1e-6, 1.0 - s / self.Leff)))

    def permanent(self):
        return self.death > 5000


# ------------------------------------------------------------------ the crown's envelope
CROWN_C = Vector((0.0, 0.0, 12.2))
CROWN_R = Vector((9.8, 9.8, 8.2))


def to_envelope(p, d):
    """Distance from p along d to the crown's ellipsoid (0 if p is outside)."""
    q = Vector(((p.x - CROWN_C.x) / CROWN_R.x, (p.y - CROWN_C.y) / CROWN_R.y, (p.z - CROWN_C.z) / CROWN_R.z))
    e = Vector((d.x / CROWN_R.x, d.y / CROWN_R.y, d.z / CROWN_R.z))
    a, b, c = e.dot(e), 2 * q.dot(e), q.dot(q) - 1.0
    disc = b * b - 4 * a * c
    if disc < 0 or c > 0:
        return 0.0
    return (-b + math.sqrt(disc)) / (2 * a)


def trace(start, d0, L, step, rng, up_k=0.0, droop=0.0, wander=0.0, keep_up=0.0):
    n = max(2, int(math.ceil(L / step)) + 1)
    seg = L / (n - 1)
    pts = [start.copy()]
    d = d0.normalized()
    for i in range(1, n):
        f = i / (n - 1)
        w = Vector((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, 0.6))) * wander
        d = (d + UP * up_k - UP * droop * f * f + w).normalized()
        if keep_up and d.z < keep_up:
            d.z = keep_up
            d.normalize()
        p = pts[-1] + d * seg
        p.z = max(p.z, 0.12)
        pts.append(p)
    return pts


def side_dir(axis, rng, angle, side, up_bias):
    """A direction leaving `axis` at `angle` on one side, bent towards the light."""
    h = axis.cross(UP)
    if h.length < 1e-4:
        a = rng.uniform(0, 2 * math.pi)
        h = Vector((math.cos(a), math.sin(a), 0.0))
    h.normalize()
    v = h.cross(axis).normalized()
    roll = rng.uniform(-0.45, 0.45)
    perp = (h * math.cos(roll) + v * math.sin(roll)) * side
    d = axis * math.cos(angle) + perp * math.sin(angle) + UP * up_bias
    return d.normalized()


def generate(seed=7):
    rng = random.Random(seed)
    br = []
    # the trunk: a slight lean towards the open street, a gentle sway in its line
    lean = Vector((0.06, -0.035, 1.0)).normalized()
    trunk = Branch(0, 0.0, 19.5, 34.0, lag=1.6)
    trunk.pts = trace(Vector((0, 0, 0.0)), lean, trunk.L, 0.12, rng, up_k=0.015, wander=0.012)
    br.append(trunk)

    def trunk_len(t):
        return trunk.Leff * (1 - math.exp(-max(0.0, t) / trunk.tau))

    def crown_base_year(z):
        """The year the rising crown leaves a branch at height z behind (it is then shed)."""
        if z >= 4.6:
            return 1e9
        h = (z + 0.9) / 0.36
        return trunk.age_for(trunk.tau * -math.log(max(1e-6, 1.0 - h / trunk.Leff))) if h < trunk.Leff else 1e9

    # main limbs, in opposite pairs, each pair turned a quarter from the last
    z, rot = 0.32, rng.uniform(0, math.pi)
    while z < trunk.L - 0.6:
        i = min(len(trunk.pts) - 1, int(round(z / (trunk.L / (len(trunk.pts) - 1)))))
        base = trunk.pts[i]
        for side in (0, 1):
            perm = z >= 4.6
            if rng.random() < (0.36 if perm else 0.22):
                continue
            az = rot + side * math.pi + rng.uniform(-0.3, 0.3)
            el = math.radians(rng.uniform(22, 44) if perm else rng.uniform(10, 32))
            d = Vector((math.cos(az) * math.cos(el), math.sin(az) * math.cos(el), math.sin(el)))
            b0 = trunk.birth_at(z) + 0.6
            death = crown_base_year(z)
            env = to_envelope(base, d)
            if perm:
                L = max(1.6, min(11.0, 1.02 * env))
                tau = 22.0
            else:
                life = death - b0
                L = max(0.35, min(0.9 * env if env > 0 else 6, 0.28 * life + 0.4, 5.5))
                tau = max(2.5, 0.55 * life)
            limb = Branch(1, b0, L, tau, death, trunk, i)
            limb.pts = trace(base, d, L, 0.12, rng, up_k=0.006, droop=0.016 * L / 6, wander=0.045)
            trunk.children.append(limb)
            br.append(limb)
        rot += math.pi / 2 + rng.uniform(-0.25, 0.25)
        z += 0.34 if z < 2.0 else (0.5 if z < 4.6 else 0.72) * rng.uniform(0.85, 1.2)

    def sprout(parent, order, spacing, s0, angle, up_bias, length_fn, tau, step, interior_life):
        s, side = s0, rng.choice((-1, 1))
        n = len(parent.pts)
        seg = parent.L / (n - 1)
        while s < parent.L - 0.12:
            i = min(n - 1, int(round(s / seg)))
            p = parent.pts[i]
            ax = (parent.pts[min(n - 1, i + 1)] - parent.pts[max(0, i - 1)]).normalized()
            d = side_dir(ax, rng, angle + rng.uniform(-0.25, 0.25), side, up_bias)
            if rng.random() < 0.22:                      # now and then one rises from the top of the bough
                d = (ax * 0.55 + UP).normalized()
            L = length_fn(parent, s, p, d)
            if L > 0.12:
                b0 = parent.birth_at(s) + rng.uniform(0.5, 1.0)
                death = parent.death
                if parent.permanent() and s < interior_life[0] * parent.L:
                    death = min(death, b0 + interior_life[1] + rng.uniform(0, 20))
                c = Branch(order, b0, L, tau, death, parent, i)
                c.pts = trace(p, d, L, step, rng, up_k=0.012 if order == 2 else 0.03, droop=0.02 * L, wander=0.07 if order == 3 else 0.05)
                parent.children.append(c)
                br.append(c)
            side = -side
            s += spacing * rng.uniform(0.8, 1.25)

    limbs = [b for b in br if b.order == 1]
    for limb in limbs:
        def l2(parent, s, p, d):
            env = to_envelope(p, d)
            reach = 0.62 * (parent.L - s) + 0.6
            return min(5.2, reach, 0.88 * env if env > 0 else 0.0) if parent.permanent() else min(1.6, reach, 0.3 + 0.1 * (parent.death - parent.b0))
        sprout(limb, 2, 0.46, 0.5, math.radians(50), 0.12, l2, 9.0, 0.1, (0.24, 75.0))
    for b2 in [b for b in br if b.order == 2]:
        def l3(parent, s, p, d):
            env = to_envelope(p, d)
            return min(1.1, 0.38 + 0.62 * rng.random() * (1 - 0.45 * s / parent.L), max(0.3, 0.9 * env) if env > 0 else 0.35)
        sprout(b2, 3, 0.17, 0.12, math.radians(55), 0.22, l3, 2.5, 0.06, (0.18, 40.0))
    for limb in limbs:                                   # leafy twigs on the outer part of every limb too
        def l3b(parent, s, p, d):
            return 0.0 if s < 0.55 * parent.L else min(0.9, 0.35 + 0.5 * rng.random())
        sprout(limb, 3, 0.24, 0.55 * limb.L, math.radians(55), 0.22, l3b, 2.5, 0.06, (0.0, 0.0))
    # roots: buttresses that leave the foot of the trunk and run out under the ground
    for k in range(7):
        az = 2 * math.pi * k / 7 + rng.uniform(-0.3, 0.3)
        h = Vector((math.cos(az), math.sin(az), 0.0))
        L = rng.uniform(3.0, 6.0)
        root = Branch(1, 2.0 + 2.5 * k * rng.random(), L, 45.0, kind=1, parent=trunk, at=0)
        n = int(L / 0.12) + 1
        root.pts = [Vector((0, 0, 0)) + h * (0.15 + L * i / (n - 1)) + Vector((0, 0, 0.38 - 0.55 * (1 - math.exp(-(L * i / (n - 1)) / 0.9))))
                    + Vector((rng.gauss(0, 0.03), rng.gauss(0, 0.03), 0)) for i in range(n)]
        trunk.children.append(root)
        br.append(root)
    finish(br, rng)
    return br


def finish(br, rng):
    """Births along every branch, and the pipe-model radius every point can grow to."""
    for b in br:
        n = len(b.pts)
        b.births = [b.birth_at(b.L * i / (n - 1)) for i in range(n)]
    # leaves carried beyond each point: a twig's own, plus everything hung on it further out (shed branches are not counted
    # by the wood that outlives them)
    for b in reversed(br):
        n = len(b.pts)
        own = [0.0] * n
        if b.order == 3:
            for i in range(n):
                s = b.L * i / (n - 1)
                own[i] = 2.0 * max(0.0, b.L - max(s, 0.25 * b.L)) / LEAF_STEP
        load = own[:]
        for c in b.children:
            if c.kind == 1:
                continue
            if b.permanent() and not c.permanent():
                continue
            for i in range(min(n, c.at + 1)):
                load[i] += c.load[0]
        b.load = load
    total = br[0].load[0]
    r_tip = 1.25 / (total + 2) ** 0.55
    for b in br:
        n = len(b.pts)
        k = ORDER_K[b.order]
        R = [r_tip * k * (l + 2) ** 0.55 for l in b.load]
        R = [sum(R[max(0, i - 3):i + 4]) / len(R[max(0, i - 3):i + 4]) for i in range(n)]   # no steps at the junctions
        if b.kind == 1:
            R0 = 0.42 * br[0].R[0] if br[0].R else 0.5
            R = [max(0.03, R0 * (1 - 0.88 * i / (n - 1)) ** 1.6) for i in range(n)]
        elif b.parent is not None and b.parent.R:
            cap = 0.92 * b.parent.R[b.at]
            R = [min(r, cap) for r in R]
        if b.order == 0:                                  # the root flare
            R = [r * (1 + 0.75 * math.exp(-(b.L * i / (n - 1)) / 0.7)) for i, r in enumerate(R)]
        b.R = R


# ------------------------------------------------------------------ into Blender
def make_curves(br, name, coll):
    cv = bpy.data.hair_curves.new(name)
    cv.add_curves([len(b.pts) for b in br])
    flat = [c for b in br for p in b.pts for c in p]
    cv.attributes['position'].data.foreach_set('vector', flat)

    def attr(nm, typ, dom, vals):
        a = cv.attributes.new(nm, typ, dom)
        a.data.foreach_set('value', vals)

    attr('birth', 'FLOAT', 'POINT', [x for b in br for x in b.births])
    attr('R', 'FLOAT', 'POINT', [x for b in br for x in b.R])
    attr('T', 'FLOAT', 'POINT', [THICKEN_T[b.order] if b.kind == 0 else 260.0 for b in br for _ in b.pts])
    attr('along', 'FLOAT', 'POINT', [b.L * i / (len(b.pts) - 1) for b in br for i in range(len(b.pts))])
    attr('b0', 'FLOAT', 'CURVE', [b.b0 for b in br])
    attr('Lmax', 'FLOAT', 'CURVE', [b.L for b in br])
    attr('Leff', 'FLOAT', 'CURVE', [b.Leff for b in br])
    attr('tau', 'FLOAT', 'CURVE', [b.tau for b in br])
    attr('lag', 'FLOAT', 'CURVE', [b.lag for b in br])
    attr('death', 'FLOAT', 'CURVE', [min(b.death, 1e6) for b in br])
    attr('order', 'INT', 'CURVE', [b.order for b in br])
    attr('kind', 'INT', 'CURVE', [b.kind for b in br])
    attr('cid', 'INT', 'CURVE', list(range(len(br))))
    ob = bpy.data.objects.new(name, cv)
    U.link(ob, coll)
    return ob


def maple_outline(n_teeth=3):
    """(angle, radius) keypoints round a maple leaf, angle 0 = the leaf's tip direction, radius 1 = the central lobe."""
    lobes = [(0.0, 1.0), (50.0, 0.86), (-50.0, 0.86), (104.0, 0.5), (-104.0, 0.5)]
    sinus = {(0.0, 50.0): 0.4, (50.0, 104.0): 0.36, (104.0, 168.0): 0.22}
    keys = []
    for a, r in sorted(lobes):
        keys.append((a, r, 'tip'))
    for (a0, a1), r in sinus.items():
        keys.append(((a0 + a1) / 2, r, 'sinus'))
        keys.append((-(a0 + a1) / 2, r, 'sinus'))
    keys.append((180.0, 0.12, 'notch'))
    keys.append((-180.0, 0.12, 'notch'))
    keys.sort()
    pts = []
    for (a0, r0, k0), (a1, r1, k1) in zip(keys, keys[1:]):
        for j in range(8):
            f = j / 8
            a = a0 + (a1 - a0) * f
            r = r0 + (r1 - r0) * f
            if k0 == 'tip' or k1 == 'tip':                       # small teeth along the lobe edges
                r *= 1.0 + 0.045 * math.sin(f * math.pi * 2 * n_teeth) ** 2
            pts.append((math.radians(a), r))
    return pts


def leaf_pair(coll, lowpoly=False, name='leaf_pair'):
    """Two maple leaves on their stalks, either side of a shoot running along +y; blades face +z; 1 unit across."""
    bm = bmesh.new()
    outline = maple_outline()[::5] if lowpoly else maple_outline()
    for sgn in (1, -1):
        cx = sgn * 0.62                                          # the blade's centre, out along +x (or -x)
        ctr = bm.verts.new((cx, 0.0, 0.0))
        ring = []
        for th, r in outline:
            u, v = 0.46 * r * math.cos(th), 0.46 * r * math.sin(th)    # u: out along the leaf, v: across it
            px = cx + sgn * (u + 0.1)
            py = v
            pz = -0.18 * (u + 0.2) - 0.25 * v * v + 0.06 * abs(v)          # drooping, and a little cupped
            ring.append(bm.verts.new((px, py, pz)))
        for k in range(len(ring)):
            bm.faces.new((ctr, ring[k], ring[(k + 1) % len(ring)]))
        a = bm.verts.new((0.0, -0.012, 0.0))                     # the stalk
        b = bm.verts.new((0.0, 0.012, 0.0))
        c = bm.verts.new((sgn * 0.6, 0.008, -0.02))
        d = bm.verts.new((sgn * 0.6, -0.008, -0.02))
        bm.faces.new((a, b, c, d) if sgn > 0 else (d, c, b, a))
    uv = bm.loops.layers.uv.new()
    for f in bm.faces:
        for lp in f.loops:
            lp[uv].uv = (lp.vert.co.x * 0.5 + 0.5, lp.vert.co.y * 0.5 + 0.5)
    ob = U.mesh_obj(name, bm, coll, None, smooth_shade=True)
    return ob


# ------------------------------------------------------------------ materials
def materials(M):
    # bark: young shoots smooth and red-green, older bark grey-brown and furrowed along the branch, moss on the old wood
    m, g = new_mat('bark')
    age = g.attr('age', 'GEOMETRY').outputs['Fac']
    am = g.attr('around_m', 'GEOMETRY').outputs['Fac']
    al = g.attr('along', 'GEOMETRY').outputs['Fac']
    co = g.node('ShaderNodeCombineXYZ')
    g.link(g.math('MULTIPLY', am, 3.2), co.inputs['X'])
    g.link(g.math('MULTIPLY', al, 0.55), co.inputs['Y'])
    furrow = g.node('ShaderNodeTexVoronoi', Scale=1.0, _feature='DISTANCE_TO_EDGE')
    g.link(co.outputs[0], furrow.inputs['Vector'])
    fine = g.noise(co.outputs[0], scale=7.0, detail=6, rough=0.62)
    old = g.math('MULTIPLY', g.math('SUBTRACT', 1.0, g.math('EXPONENT', g.math('MULTIPLY', age, -0.12))), 1.0, clamp=True)
    ridge = g.math('POWER', g.math('MULTIPLY', furrow.outputs['Distance'], 3.0, clamp=True), 0.6)
    young_col = (0.11, 0.05, 0.025)
    bark_col = g.mix(fine.outputs['Fac'], (0.035, 0.031, 0.027), (0.085, 0.078, 0.068))
    bark_col = g.mix(ridge, (0.012, 0.01, 0.009), bark_col)
    col = g.mix(old, young_col, bark_col)
    b = g.bsdf(base=col, rough=0.86, spec=0.25)
    h = g.math('ADD', g.math('MULTIPLY', ridge, old), g.math('MULTIPLY', fine.outputs['Fac'], 0.25))
    g.link(g.bump(h, strength=0.55, distance=0.02), b.inputs['Normal'])
    g.output(b)
    M['bark'] = m
    # leaves: fresh in spring, deep green in summer, then gold, orange and red; backlit they glow
    m, g = new_mat('leaf')
    au = g.attr('autumn', 'INSTANCER').outputs['Fac']
    fr = g.attr('fresh', 'INSTANCER').outputs['Fac']
    hu = g.attr('hue', 'INSTANCER').outputs['Fac']
    nz = g.noise(g.coords('UV'), scale=6.0, detail=3)
    summer = g.mix(fr, (0.035, 0.085, 0.014), (0.12, 0.22, 0.03))
    fall = g.mix(hu, (0.62, 0.30, 0.012), (0.5, 0.045, 0.012))
    fall = g.mix(g.math('MULTIPLY', nz.outputs['Fac'], 0.6), fall, (0.7, 0.42, 0.02))
    col = g.mix(au, summer, fall)
    b = g.bsdf(base=col, rough=0.5, spec=0.35)
    tr = g.node('ShaderNodeBsdfTranslucent')
    g.link(g.mix(au, (0.16, 0.30, 0.02), (0.75, 0.3, 0.02)), tr.inputs['Color'])
    mixs = g.node('ShaderNodeMixShader', Fac=0.32)
    g.link(b.outputs[0], mixs.inputs[1])
    g.link(tr.outputs[0], mixs.inputs[2])
    g.output(mixs)
    m.use_backface_culling = False
    M['leaf'] = m


# ------------------------------------------------------------------ the geometry nodes that grow it
class GN:
    def __init__(self, name):
        self.ng = bpy.data.node_groups.new(name, 'GeometryNodeTree')
        self.N, self.Lk = self.ng.nodes, self.ng.links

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

    def math(self, op, a, b=None, c=None):
        nd = self.node('ShaderNodeMath', operation=op)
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

    def cmp(self, op, a, b):
        nd = self.node('FunctionNodeCompare', data_type='FLOAT', operation=op)
        self.put(nd.inputs[0], a)
        self.put(nd.inputs[1], b)
        return nd.outputs['Result']

    def boolean(self, op, a, b=None):
        nd = self.node('FunctionNodeBooleanMath', operation=op)
        self.put(nd.inputs[0], a)
        if b is not None:
            self.put(nd.inputs[1], b)
        return nd.outputs[0]

    def rand(self, lo, hi, id_=None, seed=0):
        nd = self.node('FunctionNodeRandomValue', data_type='FLOAT')
        ins = {s.identifier: s for s in nd.inputs}
        outs = {s.identifier: s for s in nd.outputs}
        self.put(ins.get('Min_001', ins.get('Min')), lo)          # (5.x: one typed set of sockets; 4.x: _001 for float)
        self.put(ins.get('Max_001', ins.get('Max')), hi)
        if id_ is not None:
            self.put(ins['ID'], id_)
        self.put(ins['Seed'], seed)
        return outs.get('Value_001', outs.get('Value'))

    def combine(self, x, y, z):
        nd = self.node('ShaderNodeCombineXYZ')
        for i, v in enumerate((x, y, z)):
            self.put(nd.inputs[i], v)
        return nd.outputs[0]

    def separate(self, v):
        nd = self.node('ShaderNodeSeparateXYZ')
        self.put(nd.inputs[0], v)
        return nd.outputs

    def store(self, geo, name, value, dtype='FLOAT', domain='POINT'):
        nd = self.node('GeometryNodeStoreNamedAttribute', data_type=dtype, domain=domain)
        self.put(nd.inputs['Geometry'], geo)
        nd.inputs['Name'].default_value = name
        self.put(nd.inputs['Value'], value)
        return nd.outputs['Geometry']


def grow_nodes(M, leaf_obj, leaf_step=LEAF_STEP, realize=False):
    G = GN('grow_tree')
    ng = G.ng
    for nm, typ in (('Geometry', 'NodeSocketGeometry'), ('Year', 'NodeSocketFloat'), ('Season', 'NodeSocketFloat'),
                    ('Wind', 'NodeSocketFloat'), ('Leaf Size', 'NodeSocketFloat')):
        ng.interface.new_socket(nm, in_out='INPUT', socket_type=typ)
    ng.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    gi, go = G.node('NodeGroupInput'), G.node('NodeGroupOutput')
    year, season, wind, leaf_size = gi.outputs['Year'], gi.outputs['Season'], gi.outputs['Wind'], gi.outputs['Leaf Size']
    geo = G.node('GeometryNodeCurveSplineType', spline_type='POLY')
    G.put(geo.inputs['Curve'], gi.outputs['Geometry'])
    geo = geo.outputs['Curve']
    # the branches that exist this year
    b0, death = G.attr('b0'), G.attr('death')
    gone = G.boolean('OR', G.cmp('LESS_THAN', year, G.math('ADD', b0, 0.02)), G.cmp('GREATER_EQUAL', year, death))
    dl = G.node('GeometryNodeDeleteGeometry', domain='CURVE')
    G.put(dl.inputs['Geometry'], geo)
    G.put(dl.inputs['Selection'], gone)
    geo = dl.outputs['Geometry']
    # each cut to the length it has grown
    bage = G.math('MAXIMUM', G.math('SUBTRACT', year, b0), 0.0)
    lag = G.attr('lag')
    teff = G.math('SUBTRACT', bage, G.math('MULTIPLY', lag, G.math('SUBTRACT', 1.0, G.math(
        'EXPONENT', G.math('DIVIDE', G.math('MULTIPLY', bage, -1.0), G.math('MAXIMUM', lag, 0.0001))))))
    grown = G.math('MINIMUM', G.attr('Lmax'), G.math('MULTIPLY', G.attr('Leff'), G.math('SUBTRACT', 1.0, G.math(
        'EXPONENT', G.math('DIVIDE', G.math('MULTIPLY', teff, -1.0), G.attr('tau'))))))
    tr = G.node('GeometryNodeTrimCurve', mode='LENGTH')
    G.put(tr.inputs['Curve'], geo)
    G.put(tr.inputs[4], 0.0)
    G.put(tr.inputs[5], grown)
    geo = tr.outputs['Curve']
    # the wind: whole boughs lean and sway, more the higher and thinner they are
    t = G.node('GeometryNodeInputSceneTime').outputs['Seconds']
    pos = G.node('GeometryNodeInputPosition').outputs['Position']
    px, py, pz = G.separate(pos)
    hz = G.math('POWER', G.math('DIVIDE', G.math('MAXIMUM', pz, 0.0), 18.0), 1.7)
    sway = G.math('ADD', G.math('SINE', G.math('ADD', G.math('MULTIPLY', t, 1.3), G.math('MULTIPLY', px, 0.25))),
                  G.math('MULTIPLY', G.math('SINE', G.math('ADD', G.math('MULTIPLY', t, 3.1), G.math('MULTIPLY', py, 0.7))), 0.35))
    gust = G.math('ADD', 0.6, G.math('MULTIPLY', sway, 0.4))
    off = G.combine(G.math('MULTIPLY', G.math('MULTIPLY', hz, wind), gust),
                    G.math('MULTIPLY', G.math('MULTIPLY', hz, wind), G.math('MULTIPLY', sway, 0.25)), 0.0)
    sp = G.node('GeometryNodeSetPosition')
    G.put(sp.inputs['Geometry'], geo)
    G.put(sp.inputs['Offset'], off)
    geo = sp.outputs['Geometry']
    sr = G.node('GeometryNodeSetCurveRadius')
    G.put(sr.inputs['Curve'], geo)
    G.put(sr.inputs['Radius'], 1.0)
    geo = sr.outputs['Curve']
    # wood: thickness from the pipe model and the age of each point
    birth = G.attr('birth')
    age = G.math('MAXIMUM', G.math('SUBTRACT', year, birth), 0.0)
    radius = G.math('MAXIMUM', 0.0006, G.math('MULTIPLY', G.attr('R'), G.math('SUBTRACT', 1.0, G.math(
        'EXPONENT', G.math('DIVIDE', G.math('MULTIPLY', age, -1.0), G.attr('T'))))))
    geo = G.store(geo, 'age', age)
    order = G.attr('order', 'INT')
    woods = []
    for lo, hi, res in ((-0.5, 1.5, 18), (1.5, 2.5, 7), (2.5, 3.5, 4)):
        sel = G.boolean('AND', G.cmp('GREATER_THAN', order, lo), G.cmp('LESS_THAN', order, hi))
        sg = G.node('GeometryNodeSeparateGeometry', domain='CURVE')
        G.put(sg.inputs['Geometry'], geo)
        G.put(sg.inputs['Selection'], sel)
        circ = G.node('GeometryNodeCurvePrimitiveCircle', mode='RADIUS')
        G.put(circ.inputs['Resolution'], res)
        G.put(circ.inputs['Radius'], 1.0)
        prof = G.store(circ.outputs['Curve'], 'around', G.node('GeometryNodeSplineParameter').outputs['Factor'])
        cm = G.node('GeometryNodeCurveToMesh')
        G.put(cm.inputs['Curve'], sg.outputs['Selection'])
        G.put(cm.inputs['Profile Curve'], prof)
        G.put(cm.inputs['Scale'], radius)
        woods.append(cm.outputs['Mesh'])
    jw = G.node('GeometryNodeJoinGeometry')
    for w in reversed(woods):
        G.put(jw.inputs[0], w)
    wood = G.store(jw.outputs[0], 'around_m', G.math('MULTIPLY', G.attr('around'), G.math('MULTIPLY', G.attr('R'), 2 * math.pi)))
    ss = G.node('GeometryNodeSetShadeSmooth')
    G.put(ss.inputs['Geometry'], wood)
    wm = G.node('GeometryNodeSetMaterial')
    G.put(wm.inputs['Geometry'], ss.outputs[0])
    wm.inputs['Material'].default_value = M['bark']
    wood = wm.outputs['Geometry']
    # leaves: on the twigs, and on any shoot young enough; a pair every LEAF_STEP
    leafy = G.store(geo, 'fac', G.node('GeometryNodeSplineParameter').outputs['Factor'])
    leafy = G.store(leafy, 'ordp', G.attr('order', 'INT'))
    leafy = G.store(leafy, 'cidp', G.attr('cid', 'INT'))
    leafy = G.store(leafy, 'kindp', G.attr('kind', 'INT'))
    nr = G.node('GeometryNodeSeparateGeometry', domain='CURVE')
    G.put(nr.inputs['Geometry'], leafy)
    G.put(nr.inputs['Selection'], G.cmp('LESS_THAN', G.attr('kindp'), 0.5))
    cp = G.node('GeometryNodeCurveToPoints', mode='LENGTH')
    G.put(cp.inputs['Curve'], nr.outputs['Selection'])
    G.put(cp.inputs['Length'], leaf_step)
    pts = cp.outputs['Points']
    lid = G.math('ADD', G.math('MULTIPLY', G.attr('cidp'), 1000.0), G.math('ROUND', G.math('DIVIDE', G.attr('along'), leaf_step)))
    lage = G.math('SUBTRACT', year, G.attr('birth'))
    twig = G.boolean('AND', G.cmp('GREATER_THAN', G.attr('ordp'), 2.5), G.cmp('GREATER_THAN', G.attr('fac'), 0.18))
    young = G.cmp('LESS_THAN', lage, 1.6)
    S = G.math('FRACT', season)
    j = G.rand(-0.03, 0.03, lid, 3)
    unfurl = G.smooth(G.math('ADD', 0.25, j), G.math('ADD', 0.37, j), S)
    td = G.math('ADD', 0.80, G.rand(0.0, 0.075, lid, 5))
    falls = G.math('SUBTRACT', 1.0, G.smooth(td, G.math('ADD', td, 0.012), S))
    mature = G.smooth(0.0, 0.08, lage)               # a leaf opens within weeks of its shoot
    size = G.math('MULTIPLY', G.math('MULTIPLY', G.math('MULTIPLY', unfurl, falls), mature),
                  G.math('MULTIPLY', G.math('MULTIPLY', leaf_size, G.rand(0.75, 1.25, lid, 7)), G.math('ADD', G.math('ADD', 0.6, G.math('MULTIPLY', 0.4, G.smooth(0.0, 5.0, year))), G.math('MULTIPLY', 0.3, G.smooth(30.0, 120.0, year)))))
    show = G.boolean('AND', G.boolean('OR', twig, young), G.cmp('GREATER_THAN', size, 0.004))
    # facing the light: along the shoot, blades turned up and out
    tan = cp.outputs['Tangent']
    ppx, ppy, ppz = G.separate(G.node('GeometryNodeInputPosition').outputs['Position'])
    outward = G.vmath('NORMALIZE', G.combine(ppx, ppy, 0.0))
    jit = G.combine(G.rand(-0.35, 0.35, lid, 11), G.rand(-0.35, 0.35, lid, 13), 0.0)
    upish = G.vmath('NORMALIZE', G.vmath('ADD', G.vmath('ADD', (0.0, 0.0, 1.0), G.vmath('SCALE', outward, scale=0.55)), jit))
    a1 = G.node('FunctionNodeAlignRotationToVector', axis='Y')
    G.put(a1.inputs['Vector'], tan)
    a2 = G.node('FunctionNodeAlignRotationToVector', axis='Z', pivot_axis='Y')
    G.put(a2.inputs['Rotation'], a1.outputs[0])
    G.put(a2.inputs['Vector'], upish)
    outer = G.math('DIVIDE', G.vmath('LENGTH', G.combine(ppx, ppy, 0.0)), 9.0)
    autumn = G.smooth(0.665, 0.79, G.math('ADD', G.math('ADD', S, G.rand(-0.03, 0.03, lid, 17)), G.math('MULTIPLY', outer, 0.03)))
    pts = G.store(pts, 'autumn', autumn)
    pts = G.store(pts, 'fresh', G.math('SUBTRACT', 1.0, G.smooth(0.33, 0.48, S)))
    pts = G.store(pts, 'hue', G.rand(0.0, 1.0, lid, 19))
    lo = G.node('GeometryNodeObjectInfo')
    lo.inputs['Object'].default_value = leaf_obj
    lo.inputs['As Instance'].default_value = True
    io = G.node('GeometryNodeInstanceOnPoints')
    G.put(io.inputs['Points'], pts)
    G.put(io.inputs['Selection'], show)
    G.put(io.inputs['Instance'], lo.outputs['Geometry'])
    G.put(io.inputs['Rotation'], a2.outputs[0])
    G.put(io.inputs['Scale'], size)
    lm = G.node('GeometryNodeSetMaterial')
    G.put(lm.inputs['Geometry'], io.outputs['Instances'])
    lm.inputs['Material'].default_value = M['leaf']
    jn = G.node('GeometryNodeJoinGeometry')
    G.put(jn.inputs[0], lm.outputs['Geometry'])
    G.put(jn.inputs[0], wood)
    res = jn.outputs[0]
    if realize:                       # one plain mesh: cheap to scatter a thousand times as a forest
        rz = G.node('GeometryNodeRealizeInstances')
        G.put(rz.inputs['Geometry'], res)
        res = rz.outputs['Geometry']
    G.put(go.inputs[0], res)
    return ng


def build(M, coll, seed=7, name='maple', leaf_step=LEAF_STEP, lowpoly=False, realize=False, leaf_coll=None):
    if 'bark' not in M:
        materials(M)
    br = generate(seed)
    ob = make_curves(br, name, coll)
    leaf = leaf_pair(leaf_coll or coll, lowpoly, name=f'{name}_leaves')
    leaf.hide_render = True
    leaf.hide_viewport = True
    leaf.data.materials.append(M['leaf'])
    mod = ob.modifiers.new('grow', 'NODES')
    mod.node_group = grow_nodes(M, leaf, leaf_step, realize)
    ids = {s.name: s.identifier for s in mod.node_group.interface.items_tree if s.item_type == 'SOCKET' and s.in_out == 'INPUT'}
    ob['_ids'] = ids
    set_inputs(ob, year=10.0, season=0.55, wind=0.0, leaf_size=0.14)
    print('TREE', name, 'branches', len(br), 'points', sum(len(b.pts) for b in br),
          'by order', {o: sum(1 for b in br if b.order == o and b.kind == 0) for o in range(4)}, 'trunk R', round(br[0].R[0], 3))
    return ob


def set_inputs(ob, frame=None, year=None, season=None, wind=None, leaf_size=None):
    mod = ob.modifiers['grow']
    ids = ob['_ids']
    for nm, v in (('Year', year), ('Season', season), ('Wind', wind), ('Leaf Size', leaf_size)):
        if v is None:
            continue
        getattr(mod.properties.inputs, ids[nm]).value = float(v)      # (Blender 5.x keeps modifier inputs here)
        if frame is not None:
            ob.keyframe_insert(f'modifiers["grow"].properties.inputs.{ids[nm]}.value', frame=frame)
