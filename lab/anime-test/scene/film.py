"""The whole clip: builds the scene once, then sets it to any frame.

`Film.apply(frame)` (frames 0..239) asks the performance for the state of that frame and moves the meshes,
the camera and the light to it.  There are no keyframes: a frame is a pure function of its number, so frames
can be rendered in any order and always come out the same.
"""
import math
import bpy
from mathutils import Vector
from . import acting, look, geo, render_setup, room
from .character import Character

LINE = 0.0020                                  # width of the jaw line at the size of shot B, metres
PEN_FINE = {'A': 1.45, 'B': 1.0, 'C': 0.66}    # scale of the fine inner lines (designed at the size of shot B)
DETAIL = {'A': 0.0, 'B': 1.0, 'C': 2.0}        # small tone shapes and hatching only in the close shots; the extreme
                                               # close-up has more lashes still
# The key light of each shot: the direction from her toward it.  High in shot A, so that the fringe shadows her
# eyes while her head is down and lets go of them as it comes up; lower and nearer the lens in the close shots.
LIGHT = {'A': (-0.30, -0.74, 0.63), 'B': (-0.36, -0.90, 0.34), 'C': (-0.36, -0.90, 0.34)}


class Film:
    def __init__(self, root, samples=24, percent=100, take='line'):
        self.root = root
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.sc = sc = bpy.context.scene
        sc.name = 'anime_test'
        render_setup.setup(sc, samples=samples, percent=percent)
        sc.frame_start, sc.frame_end = 1, acting.FRAMES
        look.defaults(sc)
        self.act = acting.Acting(root, take)
        self.ch = Character().build()
        self.build_set()
        cam = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
        sc.collection.objects.link(cam)
        cam.data.sensor_width = 36.0
        cam.data.clip_start, cam.data.clip_end = 0.05, 60.0
        sc.camera = self.cam = cam

    def build_set(self):
        room.build(geo.collection('room'))

    def apply(self, frame):
        """Set the scene to a frame (0-based).  Returns the shot name ('black' means: nothing to render)."""
        t = frame / acting.FPS
        s = acting.shot(t)
        if s == 'black':
            return s
        tp = acting.pose_time(frame)
        c = acting.camera(t)
        yaw, pitch, roll = acting.head(tp)
        face = self.act.face(tp)
        # the outline grows with the drawing, but less than in proportion (a close-up is not drawn with a brush)
        line = LINE * (c['dist'] / 1.50) ** 0.45
        cam = self.cam
        cam.data.lens = c['lens']
        target = Vector((c['look_x'], 0.0, c['look_z']))
        cam.location = Vector((c['x'], -c['dist'], c['look_z'] + c.get('rise', 0.0)))
        quat = (target - cam.location).to_track_quat('-Z', 'Y')
        cam.rotation_euler = quat.to_euler()
        m = quat.to_matrix()
        self.ch.pose(yaw=yaw, pitch=pitch, roll=roll, line=line, pen=PEN_FINE[s], detail=DETAIL[s],
                     head_fn=acting.head, t=tp, cam_right=tuple(m.col[0]), cam_up=tuple(m.col[1]),
                     cam_dir=tuple(-m.col[2]), rise=0.0022 * acting.breath(tp), **face)
        look.set_light(self.sc, LIGHT[s])
        self.sc.frame_set(frame + 1)
        return s
