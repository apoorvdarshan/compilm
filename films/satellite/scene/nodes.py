# Node-tree helper shared by every material (from blink).
import bpy


class G:
    """Tiny helper for building node trees."""

    def __init__(self, mat):
        self.mat = mat
        self.nt = mat.node_tree
        self.n = self.nt.nodes
        self.l = self.nt.links
        for node in list(self.n):
            self.n.remove(node)
        self.out = self.n.new('ShaderNodeOutputMaterial')
        self.x = 0

    def node(self, kind, **inputs):
        nd = self.n.new(kind)
        for k, v in inputs.items():
            if k.startswith('_'):
                setattr(nd, k[1:], v)
            else:
                self.set(nd, k, v)
        return nd

    def set(self, nd, name, v):
        sock = nd.inputs[name] if isinstance(name, str) else nd.inputs[name]
        if hasattr(v, 'is_output') or isinstance(v, bpy.types.NodeSocket):
            self.l.new(v, sock)
        elif isinstance(v, bpy.types.Node):
            self.l.new(v.outputs[0], sock)
        else:
            if isinstance(v, (tuple, list)) and len(v) == 3 and sock.type == 'RGBA':
                v = (*v, 1.0)
            sock.default_value = v

    def link(self, a, b):
        self.l.new(a if isinstance(a, bpy.types.NodeSocket) else a.outputs[0], b)

    def math(self, op, a, b=None, c=None, clamp=False):
        nd = self.n.new('ShaderNodeMath')
        nd.operation = op
        nd.use_clamp = bool(clamp)
        for i, v in enumerate([a, b, c]):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                nd.inputs[i].default_value = v
            else:
                self.link(v, nd.inputs[i])
        return nd.outputs[0]

    def vmath(self, op, a, b=None):
        nd = self.n.new('ShaderNodeVectorMath')
        nd.operation = op
        for i, v in enumerate([a, b]):
            if v is None:
                continue
            if isinstance(v, (tuple, list)):
                nd.inputs[i].default_value = v
            else:
                self.link(v, nd.inputs[i])
        return nd

    def ramp(self, fac, stops):
        nd = self.n.new('ShaderNodeValToRGB')
        cr = nd.color_ramp
        cr.elements[0].position, cr.elements[0].color = stops[0][0], (*stops[0][1], 1)
        cr.elements[1].position, cr.elements[1].color = stops[-1][0], (*stops[-1][1], 1)
        for pos, col in stops[1:-1]:
            e = cr.elements.new(pos)
            e.color = (*col, 1)
        self.link(fac, nd.inputs[0])
        return nd

    def mix(self, fac, a, b, blend='MIX'):
        nd = self.n.new('ShaderNodeMix')
        nd.data_type = 'RGBA'
        nd.blend_type = blend
        for i, (sock, v) in enumerate([(nd.inputs[0], fac), (nd.inputs[6], a), (nd.inputs[7], b)]):
            if isinstance(v, (int, float)):
                sock.default_value = v if i == 0 else (v, v, v, 1.0)
            elif isinstance(v, (tuple, list)):
                sock.default_value = (*v[:3], 1.0)
            else:
                self.link(v, sock)
        return nd.outputs[2]

    def bsdf(self, **kw):
        b = self.node('ShaderNodeBsdfPrincipled')
        names = {
            'base': 'Base Color', 'metal': 'Metallic', 'rough': 'Roughness', 'ior': 'IOR', 'alpha': 'Alpha',
            'normal': 'Normal', 'sss': 'Subsurface Weight', 'sss_radius': 'Subsurface Radius', 'spec': 'Specular IOR Level',
            'aniso': 'Anisotropic', 'aniso_rot': 'Anisotropic Rotation', 'tangent': 'Tangent', 'trans': 'Transmission Weight',
            'coat': 'Coat Weight', 'coat_rough': 'Coat Roughness', 'coat_normal': 'Coat Normal', 'sheen': 'Sheen Weight',
            'emit': 'Emission Color', 'emit_k': 'Emission Strength', 'thin': 'Thin Wall',
        }
        for k, v in kw.items():
            self.set(b, names[k], v)
        return b

    def output(self, shader, displacement=None):
        self.link(shader, self.out.inputs['Surface'])
        if displacement is not None:
            self.link(displacement, self.out.inputs['Displacement'])

    def bump(self, height, strength=0.2, distance=0.001, normal=None):
        b = self.node('ShaderNodeBump')
        self.set(b, 'Strength', strength)                     # (a number, or a socket)
        b.inputs['Distance'].default_value = distance
        self.link(height, b.inputs['Height'])
        if normal is not None:
            self.link(normal, b.inputs['Normal'])
        return b.outputs['Normal']

    def noise(self, vec=None, scale=5.0, detail=4.0, rough=0.5, dims='3D'):
        nd = self.n.new('ShaderNodeTexNoise')
        nd.noise_dimensions = dims
        nd.inputs['Scale'].default_value = scale
        nd.inputs['Detail'].default_value = detail
        nd.inputs['Roughness'].default_value = rough
        if vec is not None:
            self.link(vec, nd.inputs['Vector'])
        return nd

    def coords(self, kind='Object'):
        return self.n.new('ShaderNodeTexCoord').outputs[kind]

    def attr(self, name, kind='OBJECT'):
        nd = self.n.new('ShaderNodeAttribute')
        nd.attribute_type = kind
        nd.attribute_name = name
        return nd

    def mapping(self, vec, scale=(1, 1, 1), loc=(0, 0, 0), rot=(0, 0, 0)):
        nd = self.n.new('ShaderNodeMapping')
        nd.inputs['Location'].default_value = loc
        nd.inputs['Rotation'].default_value = rot
        nd.inputs['Scale'].default_value = scale
        self.link(vec, nd.inputs['Vector'])
        return nd.outputs[0]


def new(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    return m, G(m)


SCREEN = {'width': 0.285, 'px': 2880}

