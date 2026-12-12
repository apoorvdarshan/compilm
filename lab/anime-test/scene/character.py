"""Puts the character together and poses her.  One call builds every mesh; `pose` moves them."""
import math
import numpy as np
import bpy
from mathutils import Matrix, Euler
from . import geo, look, design, nodes as N
from .head import Head
from .face import Face, mat_eye, set_eye_pose, REST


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
        mn = np.zeros(len(verts) * 3)
        self.skull.data.vertices.foreach_get('normal', mn)
        geo.set_normals(self.skull, self.head.shading_normals(verts, mn.reshape(-1, 3)))
        # the ink line is heavier along the jaw and finer on the nose
        x, y, z = verts[:, 0], verts[:, 1], verts[:, 2]
        nose = np.exp(-((x / 0.014) ** 2)) * (y < -0.06) * (z > 0.040) * (z < 0.110)
        bridge = np.clip((z - 0.056) / 0.022, 0.0, 1.0)            # the line fades up the bridge of the nose
        w = 1.0 - nose * (0.45 + 0.50 * bridge)
        geo.set_weights(self.skull, 'ink', w)
        self.hull = geo.add_hull(self.skull, m['hull'], 0.0011, group='ink')
        ink, eyes = self.face.build(self.col, m['ink'], m['eye'])
        for ob in (self.skull, ink, eyes):
            ob.parent = self.root
        set_eye_pose(sc, REST, self.fd)
        return self

    def pose(self, yaw=0.0, pitch=0.0, roll=0.0, line=0.0011, **face):
        """Head angles in degrees (yaw: + turns her face to her left; pitch: + lowers it), and the face."""
        self.root.rotation_euler = Euler((math.radians(pitch), math.radians(roll), math.radians(yaw)), 'ZXY')
        self.hull.thickness = line
        self.face.update(face)
        set_eye_pose(bpy.context.scene, face, self.fd)
