"""Shader graphs written as Python expressions.

Every material in this test is emission only: the tone of each surface point is computed by plain maths in
the node tree (no lights, no bounces).  Writing that maths by wiring Math nodes one by one is unreadable, so
this module lets a material be written as ordinary arithmetic:

    g = Graph(material.node_tree)
    ndl = g.normal().dot(g.view_attr('at_light'))
    dark = (ndl < 0.1) * 0.5

Each operation makes one Math / Vector Math node.  Plain Python numbers stay numbers (constant folding).
Only nodes that Cycles evaluates the same way on every CPU are used.
"""
import math
import bpy


class Graph:
    def __init__(self, tree, clear=True):
        self.tree = tree
        if clear:
            tree.nodes.clear()
        self.count = 0
        self._cache = {}

    # -- plumbing
    def new(self, idname, **props):
        n = self.tree.nodes.new(idname)
        for k, v in props.items():
            setattr(n, k, v)
        self.count += 1
        n.location = ((self.count % 40) * 180, -(self.count // 40) * 220)
        return n

    def link(self, out_sock, in_sock):
        self.tree.links.new(out_sock, in_sock)

    def _once(self, key, make):
        if key not in self._cache:
            self._cache[key] = make()
        return self._cache[key]

    # -- inputs
    def geometry(self):
        return self._once('geo', lambda: self.new('ShaderNodeNewGeometry'))

    def texcoord(self):
        return self._once('tc', lambda: self.new('ShaderNodeTexCoord'))

    def position(self):
        return V(self, self.geometry().outputs['Position'])

    def normal(self):
        return V(self, self.geometry().outputs['Normal'])

    def true_normal(self):
        return V(self, self.geometry().outputs['True Normal'])

    def incoming(self):
        return V(self, self.geometry().outputs['Incoming'])

    def backfacing(self):
        return S(self, self.geometry().outputs['Backfacing'])

    def object_coords(self):
        return V(self, self.texcoord().outputs['Object'])

    def window(self):
        return V(self, self.texcoord().outputs['Window'])

    def uv(self, name=None):
        if name is None:
            return V(self, self.texcoord().outputs['UV'])
        n = self._once(('uv', name), lambda: self.new('ShaderNodeUVMap', uv_map=name))
        return V(self, n.outputs['UV'])

    def attr(self, name, kind='GEOMETRY'):
        """A named attribute.  kind: GEOMETRY (mesh attribute), OBJECT (custom property of the object),
        VIEW_LAYER (custom property of the scene)."""
        n = self._once(('attr', name, kind),
                       lambda: self.new('ShaderNodeAttribute', attribute_name=name, attribute_type=kind))
        return n

    def attr_vec(self, name, kind='GEOMETRY'):
        return V(self, self.attr(name, kind).outputs['Vector'])

    def attr_val(self, name, kind='GEOMETRY'):
        return S(self, self.attr(name, kind).outputs['Factor'])

    def scene_vec(self, name):
        return self.attr_vec(name, 'VIEW_LAYER')

    def scene_val(self, name):
        return self.attr_val(name, 'VIEW_LAYER')

    def object_vec(self, name):
        return self.attr_vec(name, 'OBJECT')

    def object_val(self, name):
        return self.attr_val(name, 'OBJECT')

    def value(self, name, default=0.0):
        """A named Value node inside this material (set later with set_value)."""
        def make():
            n = self.new('ShaderNodeValue')
            n.name = n.label = name
            n.outputs[0].default_value = default
            return n
        return S(self, self._once(('val', name), make).outputs[0])

    def vec(self, x, y, z):
        if all(isinstance(c, (int, float)) for c in (x, y, z)):
            return V(self, None, const=(float(x), float(y), float(z)))
        n = self.new('ShaderNodeCombineXYZ')
        for i, c in enumerate((x, y, z)):
            _feed(self, n.inputs[i], c)
        return V(self, n.outputs[0])

    def raycast(self, origin, direction, length=10.0, only_local=False):
        """Cycles' Raycast node: (is_hit, self_hit, distance).  One deterministic ray, so no noise."""
        n = self.new('ShaderNodeRaycast')
        n.only_local = only_local
        _feed(self, n.inputs['Position'], origin)
        _feed(self, n.inputs['Direction'], direction)
        _feed(self, n.inputs['Length'], length)
        return S(self, n.outputs['Is Hit']), S(self, n.outputs['Self Hit']), S(self, n.outputs['Hit Distance'])

    # -- outputs
    def emit(self, value, alpha=None):
        """Finish the material: emission of a grey value (0 black .. 1 white).  alpha: 1 opaque, 0 see-through."""
        out = self.new('ShaderNodeOutputMaterial')
        em = self.new('ShaderNodeEmission')
        em.inputs['Color'].default_value = (1.0, 1.0, 1.0, 1.0)
        _feed(self, em.inputs['Strength'], value)
        if alpha is None:
            self.link(em.outputs[0], out.inputs['Surface'])
            return
        tr = self.new('ShaderNodeBsdfTransparent')
        mix = self.new('ShaderNodeMixShader')
        _feed(self, mix.inputs[0], alpha)
        self.link(tr.outputs[0], mix.inputs[1])
        self.link(em.outputs[0], mix.inputs[2])
        self.link(mix.outputs[0], out.inputs['Surface'])

    def emit_rgb(self, r, g, b, alpha=None):
        """Finish the material: emission of a colour, given as three scene-linear values (numbers or S)."""
        out = self.new('ShaderNodeOutputMaterial')
        em = self.new('ShaderNodeEmission')
        em.inputs['Strength'].default_value = 1.0
        if all(isinstance(c, (int, float)) for c in (r, g, b)):
            em.inputs['Color'].default_value = (float(r), float(g), float(b), 1.0)
        else:
            cc = self.new('ShaderNodeCombineColor')
            for i, c in enumerate((r, g, b)):
                _feed(self, cc.inputs[i], c)
            self.link(cc.outputs[0], em.inputs['Color'])
        if alpha is None:
            self.link(em.outputs[0], out.inputs['Surface'])
            return
        tr = self.new('ShaderNodeBsdfTransparent')
        mix = self.new('ShaderNodeMixShader')
        _feed(self, mix.inputs[0], alpha)
        self.link(tr.outputs[0], mix.inputs[1])
        self.link(em.outputs[0], mix.inputs[2])
        self.link(mix.outputs[0], out.inputs['Surface'])


def _feed(g, in_sock, v):
    """Connect a value (number, tuple, S or V) to an input socket."""
    if isinstance(v, S):
        if v.out is None:
            in_sock.default_value = v.const
        else:
            g.link(v.out, in_sock)
    elif isinstance(v, V):
        if v.out is None:
            in_sock.default_value = v.const
        else:
            g.link(v.out, in_sock)
    elif isinstance(v, (int, float)):
        in_sock.default_value = float(v)
    else:
        in_sock.default_value = tuple(v)


def _num(v):
    return isinstance(v, (int, float))


class S:
    """A scalar in the graph."""
    __slots__ = ('g', 'out', 'const')

    def __init__(self, g, out, const=None):
        self.g, self.out, self.const = g, out, const

    def _math(self, op, *args, clamp=False):
        n = self.g.new('ShaderNodeMath', operation=op)
        n.use_clamp = clamp
        for i, a in enumerate(args):
            _feed(self.g, n.inputs[i], a)
        return S(self.g, n.outputs[0])

    def __add__(self, o):
        return self if (_num(o) and o == 0) else self._math('ADD', self, o)
    __radd__ = __add__

    def __sub__(self, o):
        return self if (_num(o) and o == 0) else self._math('SUBTRACT', self, o)

    def __rsub__(self, o):
        return self._math('SUBTRACT', o, self)

    def __mul__(self, o):
        if isinstance(o, V):
            return o * self
        return self if (_num(o) and o == 1) else self._math('MULTIPLY', self, o)
    __rmul__ = __mul__

    def __truediv__(self, o):
        return self._math('MULTIPLY', self, 1.0 / o) if _num(o) else self._math('DIVIDE', self, o)

    def __rtruediv__(self, o):
        return self._math('DIVIDE', o, self)

    def __neg__(self):
        return self._math('MULTIPLY', self, -1.0)

    def __pow__(self, o):
        return self._math('POWER', self, o)

    def __lt__(self, o):            # 1.0 where self < o
        return self._math('LESS_THAN', self, o)

    def __gt__(self, o):
        return self._math('GREATER_THAN', self, o)

    def clamp01(self):
        n = self.g.new('ShaderNodeMath', operation='ADD')
        n.use_clamp = True
        _feed(self.g, n.inputs[0], self)
        n.inputs[1].default_value = 0.0
        return S(self.g, n.outputs[0])


def _s(g, op, *args):
    n = g.new('ShaderNodeMath', operation=op)
    for i, a in enumerate(args):
        _feed(g, n.inputs[i], a)
    return S(g, n.outputs[0])


def _g(*args):
    for a in args:
        if isinstance(a, (S, V)):
            return a.g
    raise TypeError('no graph value among the arguments')


def minimum(a, b):
    return min(a, b) if (_num(a) and _num(b)) else _s(_g(a, b), 'MINIMUM', a, b)


def maximum(a, b):
    return max(a, b) if (_num(a) and _num(b)) else _s(_g(a, b), 'MAXIMUM', a, b)


def absolute(a):
    return abs(a) if _num(a) else _s(a.g, 'ABSOLUTE', a)


def sqrt(a):
    return math.sqrt(a) if _num(a) else _s(a.g, 'SQRT', a)


def sin(a):
    return math.sin(a) if _num(a) else _s(a.g, 'SINE', a)


def cos(a):
    return math.cos(a) if _num(a) else _s(a.g, 'COSINE', a)


def atan2(a, b):
    return math.atan2(a, b) if (_num(a) and _num(b)) else _s(_g(a, b), 'ARCTAN2', a, b)


def floor(a):
    return math.floor(a) if _num(a) else _s(a.g, 'FLOOR', a)


def fract(a):
    return a - math.floor(a) if _num(a) else _s(a.g, 'FRACT', a)


def sign(a):
    return math.copysign(1.0, a) if _num(a) else _s(a.g, 'SIGN', a)


def smoothstep(e0, e1, x):
    """0 below e0, 1 above e1, smooth between (e0 may be greater than e1)."""
    n = x.g.new('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP')
    _feed(x.g, n.inputs['Value'], x)
    _feed(x.g, n.inputs['From Min'], e0)
    _feed(x.g, n.inputs['From Max'], e1)
    n.inputs['To Min'].default_value = 0.0
    n.inputs['To Max'].default_value = 1.0
    return S(x.g, n.outputs['Result'])


def linstep(e0, e1, x):
    n = x.g.new('ShaderNodeMapRange', interpolation_type='LINEAR')
    n.clamp = True
    _feed(x.g, n.inputs['Value'], x)
    _feed(x.g, n.inputs['From Min'], e0)
    _feed(x.g, n.inputs['From Max'], e1)
    n.inputs['To Min'].default_value = 0.0
    n.inputs['To Max'].default_value = 1.0
    return S(x.g, n.outputs['Result'])


def mix(a, b, t):
    """a where t = 0, b where t = 1."""
    return a + (b - a) * t


def both(*a):                       # logical AND of 0/1 masks
    r = a[0]
    for x in a[1:]:
        r = r * x
    return r


def either(*a):                     # logical OR of 0/1 masks
    r = a[0]
    for x in a[1:]:
        r = maximum(r, x)
    return r


def inv(a):                         # logical NOT of a 0/1 mask
    return 1.0 - a


def over(base, layer_value, mask):
    """Paint layer_value over base where mask is 1."""
    return base + (layer_value - base) * mask


class V:
    """A vector in the graph."""
    __slots__ = ('g', 'out', 'const')

    def __init__(self, g, out, const=None):
        self.g, self.out, self.const = g, out, const

    def _vm(self, op, *args, out=0):
        n = self.g.new('ShaderNodeVectorMath', operation=op)
        for i, a in enumerate(args):
            if isinstance(a, tuple) and i == 3:
                continue
            _feed(self.g, n.inputs[i], a)
        return n

    def __add__(self, o):
        return V(self.g, self._vm('ADD', self, o).outputs[0])

    def __sub__(self, o):
        return V(self.g, self._vm('SUBTRACT', self, o).outputs[0])

    def __mul__(self, o):
        if isinstance(o, (S, int, float)):
            n = self.g.new('ShaderNodeVectorMath', operation='SCALE')
            _feed(self.g, n.inputs[0], self)
            _feed(self.g, n.inputs['Scale'], o)
            return V(self.g, n.outputs[0])
        return V(self.g, self._vm('MULTIPLY', self, o).outputs[0])
    __rmul__ = __mul__

    def dot(self, o):
        return S(self.g, self._vm('DOT_PRODUCT', self, o).outputs['Value'])

    def cross(self, o):
        return V(self.g, self._vm('CROSS_PRODUCT', self, o).outputs[0])

    def normalized(self):
        return V(self.g, self._vm('NORMALIZE', self).outputs[0])

    def length(self):
        return S(self.g, self._vm('LENGTH', self).outputs['Value'])

    def xyz(self):
        n = self.g.new('ShaderNodeSeparateXYZ')
        _feed(self.g, n.inputs[0], self)
        return S(self.g, n.outputs[0]), S(self.g, n.outputs[1]), S(self.g, n.outputs[2])

    def transformed(self, kind='NORMAL', src='OBJECT', dst='WORLD'):
        n = self.g.new('ShaderNodeVectorTransform', vector_type=kind, convert_from=src, convert_to=dst)
        _feed(self.g, n.inputs[0], self)
        return V(self.g, n.outputs[0])


def material(name):
    """A new, empty node material and its Graph."""
    m = bpy.data.materials.new(name)
    if m.node_tree is None:
        m.use_nodes = True
    g = Graph(m.node_tree)
    g.name = name
    return m, g


def set_value(mat, name, value):
    mat.node_tree.nodes[name].outputs[0].default_value = value
