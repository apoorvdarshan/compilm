"""Puts the character together and poses her.  One call builds every mesh; `pose` moves them."""
import math
import numpy as np
import bpy
from mathutils import Matrix, Euler
from . import geo, look, design, nodes as N
from .head import Head
from .face import Face, mat_eye, mat_mouth, set_eye_pose, REST


class Character:
    def __init__(self, col=None, hd=None, fd=None):
        self.col = col or geo.collection('character')
        self.hd = hd or design.HEAD
        self.fd = fd or design.FACE
        self.head = Head(self.hd)
        self.face = Face(self.head, self.fd)
        self.mats = {}
        self.root = None           # everything that turns with the head hangs from this empty

    def build(self):
        sc = bpy.context.scene
        m = self.mats
        m['skin'] = mat_skin(self.hd)
        m['tone'] = look.mat_toon('tone', base=0.18, form=None, cast=1.0)
        m['hull'] = look.mat_hull()
        m['ink'] = look.mat_ink()
        m['eye'] = mat_eye(self.fd)
        self.root = bpy.data.objects.new('head_root', None)
        self.col.objects.link(self.root)
        verts, faces, _ = self.head.mesh()
        self.skull = geo.mesh_object('head', verts, faces, self.col, materials=[m['skin']])
        self._verts = np.asarray(verts, dtype=float)
        self._jaw = 0.0
        mn = np.zeros(len(verts) * 3)
        self.skull.data.vertices.foreach_get('normal', mn)
        geo.set_normals(self.skull, self.head.shading_normals(verts, mn.reshape(-1, 3)))
        # the ink line: heaviest along the jaw and chin, lighter over the skull, fine on the nose and fading
        # up its bridge (design: INK_WEIGHTS)
        x, y, z = verts[:, 0], verts[:, 1], verts[:, 2]
        k = self.hd.get('ink', dict(jaw=1.0, skull=0.42, nose=0.60, bridge=0.0))
        low = np.clip((0.110 - z) / 0.075, 0.0, 1.0)
        w = k['skull'] + (k['jaw'] - k['skull']) * low * low * (3.0 - 2.0 * low)
        nose = np.exp(-((x / 0.014) ** 2)) * (y < -0.06) * (z > 0.036) * (z < 0.100)
        up = np.clip((z - 0.062) / 0.006, 0.0, 1.0)             # the nose line stops; it does not fade
        w = w * (1.0 - nose) + nose * (k['nose'] + (k['bridge'] - k['nose']) * up)
        geo.set_weights(self.skull, 'ink', w)
        self.hull = geo.add_hull(self.skull, m['hull'], 0.0020, group='ink')
        m['mouth'] = mat_mouth()
        ink, eyes, mouth, tone = self.face.build(self.col, m['ink'], m['eye'], m['mouth'], m['tone'])
        for ob in (self.skull, ink, eyes, mouth, tone):
            ob.parent = self.root
        set_eye_pose(sc, REST, self.fd)
        return self

    def pose(self, yaw=0.0, pitch=0.0, roll=0.0, line=0.0020, **face):
        """Head angles in degrees (yaw: + turns her face to her left; pitch: + lowers it), and the face."""
        self.root.rotation_euler = Euler((math.radians(pitch), math.radians(roll), math.radians(yaw)), 'ZXY')
        self.hull.thickness = line
        face = dict(face, yaw=yaw)
        ms = self.face.update(face)
        set_eye_pose(bpy.context.scene, face, self.fd)
        # the chin follows the mouth down a little
        jaw = face.get('jaw')
        if jaw is None:
            jaw = 0.55 * ms['open'] * (1.0 - ms['up'])
        if abs(jaw - self._jaw) > 1e-7:
            self._jaw = jaw
            v = self._verts.copy()
            zm = self.fd['mouth_z']
            k = np.clip((zm - 0.005 - v[:, 2]) / 0.016, 0.0, 1.0)
            k = k * k * (3.0 - 2.0 * k)
            back = np.clip((0.005 - v[:, 1]) / 0.05, 0.0, 1.0)          # the back of the jaw hardly moves
            v[:, 2] -= jaw * k * back
            geo.set_verts(self.skull, v)


def mat_skin(hd, name='skin'):
    """Skin: bare paper; a flat tone on the shadow-side plane of the cheek, cut with one corner; solid black
    where the hair (or anything else) throws its shadow."""
    m, g = N.material(name)
    x, y, z = g.object_coords().xyz()
    (x0, z0), (x1, z1), (x2, z2) = hd['cheek_plane']
    upper = x1 + (z - z1) * ((x0 - x1) / (z0 - z1))
    lower = x1 + (z1 - z) * ((x2 - x1) / (z1 - z2))
    plane = x > N.maximum(upper, lower)
    dark = plane * hd.get('cheek_tone', 0.2)
    dark = N.over(dark, 1.0, look.cast_shadow(g))
    look.finish(g, dark)
    return m
