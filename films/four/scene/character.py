"""Puts the character together and poses her.  One call builds every mesh; `pose` moves them."""
import math
import numpy as np
import bpy
from mathutils import Matrix, Euler
from . import geo, look, design, nodes as N
from .head import Head
from .face import Face, mat_eye, mat_mouth, set_eye_pose, REST
from .hair import Hair, head_matrix
from .body import Body


class Character:
    def __init__(self, col=None, hd=None, fd=None, hair=True, body=True):
        self.col = col or geo.collection('character')
        self.hd = hd or design.HEAD
        self.fd = fd or design.FACE
        self.head = Head(self.hd)
        self.face = Face(self.head, self.fd)
        self.hair = Hair(self.head, design.HAIR) if hair else None
        self.body = Body() if body else None
        self.mats = {}
        self.hulls = []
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
        # the cheek on the side of the light is drawn with a lighter line than the cheek in shadow
        lit = np.clip((0.02 - x) / 0.05, 0.0, 1.0) * np.clip((z - 0.030) / 0.020, 0.0, 1.0)
        w = w * (1.0 - (1.0 - k.get('lit', 1.0)) * lit * (1.0 - nose))
        geo.set_weights(self.skull, 'ink', w)
        self.hull = geo.add_hull(self.skull, m['hull'], 0.0020, group='ink')
        self.hulls.append((self.hull, 1.0))
        m['mouth'] = mat_mouth()
        ink, eyes, mouth, tone = self.face.build(self.col, m['ink'], m['eye'], m['mouth'], m['tone'])
        for ob in (self.skull, ink, eyes, mouth, tone):
            ob.parent = self.root
        set_eye_pose(sc, REST, self.fd, self.face)
        still = lambda t: (0.0, 0.0, 0.0)
        if self.body:
            b = self.body
            m['neck'] = look.mat_neck('neck')
            m['top'] = look.mat_toon('top', base=0.64, form=None, cast=1.0)
            m['collar'] = look.mat_toon('collar', base=0.0, form=None, cast=1.0)
            v, f = b.neck_arrays()
            self.neck = geo.mesh_object('neck', v, f, self.col, materials=[m['neck']])
            v, f = b.torso_arrays()
            self.torso = geo.mesh_object('torso', v, f, self.col, materials=[m['top']])
            v, f = b.collar_arrays()
            self.collar = geo.mesh_object('collar', v, f, self.col, materials=[m['collar']])
            for ob, k in ((self.neck, 0.8), (self.torso, 1.0), (self.collar, 0.7)):
                self.hulls.append((geo.add_hull(ob, m['hull'], 0.0020 * k), k))
        if self.hair:
            m['hair'] = look.mat_hair('hair') if look.COLOUR else look.mat_ink('hair')
            m['hair_line'] = look.mat_flat('hair_line', 0.0)
            self.hair.build(self.col, m['hair'], m['hair_line'], still, self.body)
            self.hair.cap.parent = self.root
        return self

    def pose(self, yaw=0.0, pitch=0.0, roll=0.0, line=0.0020, head_fn=None, t=0.0,
             cam_right=(1.0, 0.0, 0.0), cam_up=(0.0, 0.0, 1.0), cam_dir=(0.0, 1.0, 0.0), rise=0.0, **face):
        """Head angles in degrees (yaw: + turns her face to her left; pitch: + lowers it), and the face.
        head_fn(time) -> (yaw, pitch, roll) lets the hair look back in time for its follow-through."""
        # she turns about the vertical, nods about her own left-right axis, tilts about her own front-back axis
        self.root.rotation_euler = Euler((math.radians(pitch), math.radians(roll), math.radians(yaw)), 'YXZ')
        # breathing lifts the whole figure a little (the shoulders more than the head)
        self.root.location = (0.0, 0.0, rise)
        if self.body:
            for ob in (self.neck, self.torso, self.collar):
                ob.location = (0.0, 0.0, rise * 1.6)
        if self.hair:
            for ob in (self.hair.ob, self.hair.curtain, self.hair.light):
                if ob is not None:
                    ob.location = (0.0, 0.0, rise)
        for mod, k in self.hulls:
            mod.thickness = line * k
        if self.body:
            v, _ = self.body.neck_arrays((yaw, pitch, roll))
            geo.set_verts(self.neck, v)
        if self.hair:
            self.hair.update(head_fn or (lambda _t: (yaw, pitch, roll)), t, self.body, face.get('pen', 1.0))
        face = dict(face, yaw=yaw)
        ms = self.face.update(face)
        set_eye_pose(bpy.context.scene, face, self.fd, self.face, head_matrix(yaw, pitch, roll),
                     cam_right, cam_up, cam_dir, rise)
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
    shadow = look.cast_shadow(g)
    dark = N.over(dark, 1.0, shadow)
    if look.COLOUR:
        col = look.ramp(dark, look.palette(g))
        front = (y < 0.0) * (1.0 - shadow)
        # a soft blush under each eye, and a little colour on the lower lip
        bx = (N.absolute(x) - 0.041) * (1.0 / 0.019)
        bz = (z - 0.0635) * (1.0 / 0.0085)
        blush = (1.0 - N.smoothstep(0.30, 1.0, N.sqrt(bx * bx + bz * bz))) * front * 0.55
        col = look.cmix(col, look.rgb('#FF9A9E'), blush)
        lx = x * (1.0 / 0.0100)
        lz = (z - 0.0222) * (1.0 / 0.0034)
        lip = (1.0 - N.smoothstep(0.55, 1.0, N.sqrt(lx * lx + lz * lz))) * front * 0.60
        col = look.cmix(col, look.rgb('#F07F8C'), lip)
        # behind her ears the skull is always under her hair: paint it as hair, so that no skin can show through
        col = look.cmix(col, look.rgb(look.PAL['hair'][-1][1]), N.smoothstep(0.030, 0.038, y) * (1.0 - g.backfacing()))
        look.emit(g, col)
        return m
    look.finish(g, dark)
    return m
