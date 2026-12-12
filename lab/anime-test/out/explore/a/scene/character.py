"""Puts the character together and poses her.  One call builds every mesh; `pose` moves them.

The ink outline of the head is an inverted hull, but not a modifier: its vertices are worked out here on
every pose (skin + normal * width), so the width of the line is a free function of the place on the head, of
the light and of the view:
  * heaviest under the chin and along the jaw, lighter up the cheek, fine over the cranium (it goes under hair);
  * heavier where the contour is turned away from the light, lighter where it faces it;
  * the nose line is short and weighted at the tip in a three-quarter view, and carries full weight in profile,
    where it is the silhouette.
"""
import math
import numpy as np
import bpy
from mathutils import Euler
from . import geo, look, design, nodes as N
from .head import Head, pchip
from .face import Face, mat_eye, mat_mouth, mat_skin, set_eye_pose, REST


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

    def build(self):
        sc = bpy.context.scene
        m = self.mats
        m['skin'] = mat_skin(self.fd, self.hd)
        m['hull'] = look.mat_hull()
        m['ink'] = look.mat_ink()
        m['eye'] = mat_eye(self.fd)
        m['mouth'] = mat_mouth()
        self.root = bpy.data.objects.new('head_root', None)
        self.col.objects.link(self.root)
        verts, faces, (nrows, ncols) = self.head.mesh()
        verts = np.asarray(verts, dtype=float)
        n = len(verts)
        self._n, self._shape = n, (nrows, ncols)
        self._verts = verts
        self._jaw = 0.0
        # one object holds the skin and, as a second copy of the same points with the faces turned inside
        # out, its ink hull (one object, so the skin's shadow rays never mistake the hull for a caster)
        hull_faces = [[i + n for i in f[::-1]] for f in faces]
        self.skull = geo.mesh_object('head', np.concatenate([verts, verts]), faces + hull_faces, self.col,
                                     materials=[m['skin'], m['hull']])
        me = self.skull.data
        idx = np.zeros(len(me.polygons), dtype=np.int32)
        idx[len(faces):] = 1
        me.polygons.foreach_set('material_index', idx)
        nrm = self._normals(verts)
        geo.set_normals(self.skull, np.concatenate([self.head.shading_normals(verts, nrm), -nrm]))
        self._design_weights(verts)
        plane = me.attributes.new(name='plane', type='FLOAT', domain='POINT')
        plane.data.foreach_set('value', np.concatenate([self._plane, np.zeros(n)]).astype(np.float32))
        ink, eyes, mouth = self.face.build(self.col, m['ink'], m['eye'], m['mouth'])
        for ob in (self.skull, ink, eyes, mouth):
            ob.parent = self.root
        set_eye_pose(sc, REST, self.fd)
        self.pose()
        return self

    # ---------------------------------------------------------------- the head's own numbers
    def _normals(self, verts):
        """Outward normals of the skin, from the grid it was lofted on."""
        nrows, ncols = self._shape
        g = verts[:nrows * ncols].reshape(nrows, ncols, 3)
        du = np.roll(g, -1, axis=1) - np.roll(g, 1, axis=1)
        up = np.concatenate([g[1:], np.repeat(verts[-1][None, None, :], ncols, axis=1)])
        dn = np.concatenate([np.repeat(verts[-2][None, None, :], ncols, axis=1), g[:-1]])
        nrm = np.cross(du, up - dn).reshape(-1, 3)
        nrm /= np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-12)
        return np.concatenate([nrm, [[0.0, 0.0, -1.0], [0.0, 0.0, 1.0]]])

    def _design_weights(self, verts):
        """What does not change from pose to pose: the weight of the line over the head, where the nose is,
        and which side of the planes of the face each point lies on (for the tone)."""
        h, k = self.head, self.hd['ink']
        x, y, z = verts[:, 0], verts[:, 1], verts[:, 2]
        self._w = k['cranium'] + (k['jaw'] - k['cranium']) * (1.0 - _smooth(k['low'], k['high'], z))
        nrows, ncols = self._shape
        grid = h.grid
        share = np.concatenate([grid['share'].ravel(), [0.0, 0.0]])
        front = np.concatenate([np.repeat(grid['front'][None, :], nrows, axis=0).ravel(), [True, True]])
        nose = h.nose(x, z) * h._fade(share) * front
        self._nose = _smooth(0.0002, 0.0016, nose)                 # 1 on the nose, 0 off it
        self._nose_up = _smooth(k['nose_from'], k['nose_to'], z)   # 0 at the tip, 1 up the bridge
        # the planes of the face: > 0 outside the line where the front of the face turns into its side
        edge = pchip(self.hd['plane_edge'])
        self._plane = np.where(front, np.abs(x) - edge(z), 1.0)
        self._plane[~front & (z < 0.045)] = -1.0                   # under the jaw: never shaded (it is hidden)

    # ---------------------------------------------------------------- posing
    def pose(self, yaw=0.0, pitch=0.0, roll=0.0, line=0.0011, **face):
        """Head angles in degrees (yaw: + turns her face to her left; pitch: + lowers it), and the face."""
        sc = bpy.context.scene
        rot = Euler((math.radians(pitch), math.radians(roll), math.radians(yaw)), 'ZXY')
        self.root.rotation_euler = rot
        to_head = np.array(rot.to_matrix()).T                      # world direction -> head frame
        view = to_head @ np.array([0.0, -1.0, 0.0])                # toward the camera
        light = np.array(sc.get('at_light', (-0.35, -0.75, 0.55)), dtype=float)
        light = to_head @ (light / np.linalg.norm(light))
        self.face.set_view(view)
        ms = self.face.update(face)
        set_eye_pose(sc, face, self.fd)
        turn = self.face.turn
        # the side plane that is turned away from the camera is not shaded (it would only be a sliver of tone
        # along the far contour), and the features of the far side are drawn a little nearer the nose
        hide = 0.06 * float(_smooth(5.0, 26.0, abs(turn)))
        temple = self.hd['tone']['temple_hide'] * (1.0 - float(_smooth(6.0, 26.0, abs(turn))))
        sc['at_plane'] = (hide if turn > 0 else 0.0, hide if turn < 0 else 0.0, temple)  # her right, her left
        sc['at_squash'] = (self.face.far, self.face.squash, self.face.slide)
        a, b = self.hd['tone']['socket_light']
        sc['at_socket'] = float(_smooth(a, b, light[2]))               # how steep the light is on the face
        # the chin follows the mouth down a little
        jaw = face.get('jaw')
        if jaw is None:
            jaw = 0.55 * ms['open'] * (1.0 - ms['up'])
        v = self._verts
        if abs(jaw) > 1e-9:
            v = v.copy()
            zm = self.fd['mouth_z']
            k = np.clip((zm - 0.005 - v[:, 2]) / 0.016, 0.0, 1.0)
            k = k * k * (3.0 - 2.0 * k)
            back = np.clip((0.005 - v[:, 1]) / 0.05, 0.0, 1.0)          # the back of the jaw hardly moves
            v[:, 2] -= jaw * k * back
        # the ink hull
        nrm = self._normals(v)
        ki = self.hd['ink']
        prof = float(_smooth(52.0, 80.0, abs(turn)))                    # 1 in profile
        nose_w = (ki['nose_tip'] * (1.0 - self._nose_up)) * (1.0 - prof) + ki['nose_profile'] * prof
        w = self._w * (1.0 - self._nose) + nose_w * self._nose
        lit = nrm @ light
        w = w * (ki['shade'] + (ki['lit'] - ki['shade']) * _smooth(-0.35, 0.45, lit))
        hull = v + nrm * (line * w)[:, None]
        geo.set_verts(self.skull, np.concatenate([v, hull]))
