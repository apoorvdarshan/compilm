# The look test the clip grew from: a ball with the toon material, an ink hull, a bar that throws a ray-cast
# shadow on it, a tapered stroke, a strand, and a screentone wall.  Proves each building block on the CPU.
#   .venv/bin/python tools/look_test.py [out.png] [percent]
import os
import sys
import time
import numpy as np
import bpy

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from scene import nodes as N, look, geo, render_setup  # noqa: E402

args = [a for a in sys.argv[1:] if not a.startswith('-') and not a.endswith('.py')]
out = args[0] if args else os.path.join(ROOT, 'out', 'look_test.png')
percent = int(args[1]) if len(args) > 1 else 100

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
render_setup.setup(sc, samples=24, percent=percent)
look.defaults(sc)
look.set_light(sc, (-0.45, -0.6, 0.66))

skin = look.mat_toon('skin', base=0.0, form=0.30, cast=1.0, cast_soft=0.30)
hull = look.mat_hull()
ink = look.mat_ink()
wall = look.mat_toon('wall', base=0.22, form=None, cast=0.5)

# a ball built from numbers
nu, nv = 128, 64
th = np.linspace(0, 2 * np.pi, nu, endpoint=False)
ph = np.linspace(0.02, np.pi - 0.02, nv)
P = np.stack([np.outer(np.sin(ph), np.cos(th)), np.outer(np.sin(ph), np.sin(th)),
              np.outer(np.cos(ph), np.ones(nu))], axis=2).reshape(-1, 3) * 0.1
ball = geo.mesh_object('ball', P + [0, 0, 0.1], geo.grid_faces(nu, nv, wrap_u=True, flip=True), materials=[skin])
w = 0.35 + 0.65 * np.clip(-(P[:, 2] / 0.1), 0, 1)                # heavier line toward the bottom
geo.set_weights(ball, 'ink', w)
geo.add_hull(ball, hull, 0.0016, group='ink', min_factor=0.0)

# a bar above and in front: its shadow falls across the ball
box = geo.mesh_object('bar', np.array([[-0.14, -0.13, 0.165], [0.14, -0.13, 0.165], [0.14, -0.105, 0.165], [-0.14, -0.105, 0.165],
                                       [-0.14, -0.13, 0.215], [0.14, -0.13, 0.215], [0.14, -0.105, 0.215], [-0.14, -0.105, 0.215]]),
                      [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]], smooth=False,
                      materials=[ink])

# a tapered stroke lying on the ball, and a loose strand in front of it
s = np.linspace(-0.6, 0.6, 60)
d = np.stack([np.sin(s) * 0.75, -np.cos(s) * 0.9, 0.25 * np.cos(s * 2.2) - 0.5], axis=1)
d /= np.linalg.norm(d, axis=1, keepdims=True)
v, f = geo.ribbon(d * 0.1 + [0, 0, 0.1], d, 0.0035 * geo.taper(60, a=0.5, b=0.5), lift=0.0004)
geo.mesh_object('stroke', v, f, materials=[ink])
z = np.linspace(0.23, 0.0, 50)
pts = np.stack([0.05 + 0.012 * np.sin(z * 30), -0.115 + 0 * z, z], axis=1)
v, f = geo.tube(pts, 0.0012 * geo.taper(50, a=0.1, b=0.6))
geo.mesh_object('strand', v, f, materials=[ink])

wl = geo.mesh_object('wall', [[-2, 0.6, -1], [2, 0.6, -1], [2, 0.6, 2], [-2, 0.6, 2]], [[0, 1, 2, 3]], smooth=False,
                     materials=[wall])
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
sc.collection.objects.link(cam)
cam.data.lens, cam.data.sensor_width, cam.data.clip_start = 100.0, 36.0, 0.05
cam.location = (0.0, -1.6, 0.1)
cam.rotation_euler = (np.pi / 2, 0, 0)
sc.camera = cam
os.makedirs(os.path.dirname(out), exist_ok=True)
sc.render.filepath = out
t = time.time()
bpy.ops.render.render(write_still=True)
print(f'LOOK TEST {time.time() - t:.2f}s  samples={sc.cycles.samples}  percent={percent}  -> {out}')
