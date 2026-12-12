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
        m['skin'] = look.mat_toon('skin', base=0.0, form=0.30, form_at=0.02, cast=1.0)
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
        k = self.hd.get('ink', dict(jaw=1.0, skull=0.62, nose=0.50, bridge=0.06))
        low = np.clip((0.115 - z) / 0.075, 0.0, 1.0)
        w = k['skull'] + (k['jaw'] - k['skull']) * low * low * (3.0 - 2.0 * low)
        nose = np.exp(-((x / 0.014) ** 2)) * (y < -0.06) * (z > 0.040) * (z < 0.110)
        up = np.clip((z - 0.056) / 0.022, 0.0, 1.0)
        w = w * (1.0 - nose) + nose * (k['nose'] + (k['bridge'] - k['nose']) * up)
        geo.set_weights(self.skull, 'ink', w)
        self.hull = geo.add_hull(self.skull, m['hull'], 0.0011, group='ink')
        m['mouth'] = mat_mouth()
        ink, eyes, mouth = self.face.build(self.col, m['ink'], m['eye'], m['mouth'])
        for ob in (self.skull, ink, eyes, mouth):
            ob.parent = self.root
        set_eye_pose(sc, REST, self.fd)
        return self

    def pose(self, yaw=0.0, pitch=0.0, roll=0.0, line=0.0011, **face):
        """Head angles in degrees (yaw: + turns her face to her left; pitch: + lowers it), and the face."""
        self.root.rotation_euler = Euler((math.radians(pitch), math.radians(roll), math.radians(yaw)), 'ZXY')
        self.hull.thickness = line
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
