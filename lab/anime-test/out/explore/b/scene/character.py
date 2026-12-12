"""Puts the character together and poses her.  One call builds every mesh; `pose` moves them."""
import math
import numpy as np
import bpy
from mathutils import Matrix, Euler
from . import geo, look, design, nodes as N
from .head import Head
from .face import Face, mat_eye, mat_mouth, set_eye_pose, REST


def _smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


class Character:
    def __init__(self, col=None, hd=None, fd=None):
        self.col = col or geo.collection('character')
        self.hd = hd or design.HEAD
        self.fd = fd or design.FACE
        self.head = Head(self.hd)
        self.face = Face(self.head, self.fd)
        self.mats = {}
        self.root = None           # everything that turns with the head hangs from this empty

    def ink_weights(self, verts):
        """The weight of the silhouette line at every point of the head, 0..1 of the full width.
        Heaviest under the jaw and the chin; heavier down the shadow side of the face than down the lit side,
        where it thins at the cheekbone; light over the skull, which goes under hair."""
        k = self.hd['ink']
        x, y, z = verts[:, 0], verts[:, 1], verts[:, 2]
        face = _smooth(0.128, 0.098, z)                          # 0 on the skull .. 1 on the face
        jaw = _smooth(0.052, 0.026, z)                           # .. 1 along the jaw and the chin

        def by_height(cheek, jaw_w):
            w = k['skull'] + (cheek - k['skull']) * face
            return w + (jaw_w - w) * jaw
        lit_cheek = k['cheek_lit'] - (k['cheek_lit'] - k['cheekbone_lit']) * np.exp(-((z - 0.082) / 0.024) ** 2)
        mid = by_height(k['cheek_mid'], k['jaw_mid'])
        side = np.where(x > 0.0, by_height(k['cheek'], k['jaw']), by_height(lit_cheek, k['jaw_lit']))
        # The line may only change weight out on the cheeks, where the face is turning away.  Across the
        # front of the face it is constant: a shell that thickened away from the centre line there would
        # show as a second line beside the profile.
        w = mid + (side - mid) * _smooth(0.035, 0.066, np.abs(x))
        return np.clip(w, 0.0, 1.0)

    def build(self):
        sc = bpy.context.scene
        m = self.mats
        m['skin'] = look.mat_toon('skin', base=0.0, form=0.20, form_at=0.02, cast=1.0)
        m['tone'] = look.mat_toon('tone', base=self.fd['socket_tone'], form=None, cast=1.0, cells=look.CELLS_FINE)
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
        geo.set_normals(self.skull, self.head.shading_normals(self._verts, mn.reshape(-1, 3)))
        geo.set_weights(self.skull, 'ink', self.ink_weights(self._verts))
        self.hull = geo.add_hull(self.skull, m['hull'], 0.0011 * self.hd['ink']['gain'], group='ink')
        m['mouth'] = mat_mouth()
        ink, eyes, mouth = self.face.build(self.col, m['ink'], m['eye'], m['mouth'], m['tone'])
        for ob in (self.skull, ink, eyes, mouth, self.face.tone):
            ob.parent = self.root
        set_eye_pose(sc, REST, self.fd)
        return self

    def pose(self, yaw=0.0, pitch=0.0, roll=0.0, line=0.0011, **face):
        """Head angles in degrees (yaw: + turns her face to her left; pitch: + lowers it), and the face.
        line: the nominal width of the silhouette line; the jaw carries about twice that, the skull less."""
        self.root.rotation_euler = Euler((math.radians(pitch), math.radians(roll), math.radians(yaw)), 'ZXY')
        self.hull.thickness = line * self.hd['ink']['gain']
        face = dict(face, yaw=float(yaw), pitch=float(pitch))       # some of the drawing depends on the view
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
