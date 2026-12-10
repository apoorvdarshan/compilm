# Try camera framings on the built film before writing them into scene/shots.py.
#   blender -b satellite.blend -P tools/try_cam.py -- "name;frame;px,py,pz;tx,ty,tz;lens" ... [--percent=30 --samples=16]
import os
import sys
import bpy
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from scene import render_setup  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
opts = dict(a[2:].split('=', 1) for a in argv if a.startswith('--'))
specs = [a for a in argv if not a.startswith('--')]
sc = bpy.context.scene
render_setup.gpu()
sc.render.resolution_percentage = int(opts.get('percent', 30))
sc.cycles.samples = int(opts.get('samples', 16))
out = os.path.join(ROOT, 'out', 'try')
os.makedirs(out, exist_ok=True)
cd = bpy.data.cameras.new('try')
cd.sensor_width = 36.0
cd.clip_start = 0.02
cd.clip_end = 30000.0
cam = bpy.data.objects.new('try', cd)
sc.collection.objects.link(cam)
for m in list(sc.timeline_markers):
    sc.timeline_markers.remove(m)
for spec in specs:
    name, frame, pos, tgt, lens = spec.split(';')
    sc.frame_set(int(frame))
    pos = Vector([float(x) for x in pos.split(',')])
    tgt = Vector([float(x) for x in tgt.split(',')])
    cam.location = pos
    cam.rotation_euler = (tgt - pos).to_track_quat('-Z', 'Y').to_euler()
    cd.lens = float(lens)
    sc.camera = cam
    sc.render.filepath = os.path.join(out, f'{name}.png')
    bpy.ops.render.render(write_still=True)
    print('TRY', name, flush=True)
