# Step 1 of the brief: prove the pipeline on this machine by rendering one grey sphere
# with Cycles on the CPU.  Works both as a Python module install and inside Blender:
#   .venv/bin/python tools/sphere_test.py
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P tools/sphere_test.py
import os
import sys
import time
import bpy

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out = os.path.join(ROOT, 'preview', 'pipeline_sphere.png')

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.device = 'CPU'
sc.cycles.samples = 32
sc.cycles.use_denoising = False
sc.render.resolution_x, sc.render.resolution_y = 1920, 818
sc.render.image_settings.file_format = 'PNG'
sc.view_settings.view_transform = 'Standard'

bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, radius=1.0)
ball = bpy.context.object
bpy.ops.object.shade_smooth()
mat = bpy.data.materials.new('grey')
mat.use_nodes = True          # still required in 5.3 (deprecated for 6.0)
bsdf = mat.node_tree.nodes['Principled BSDF']
bsdf.inputs['Base Color'].default_value = (0.5, 0.5, 0.5, 1.0)
bsdf.inputs['Roughness'].default_value = 0.6
ball.data.materials.append(mat)

bpy.ops.object.light_add(type='SUN', rotation=(0.9, 0.0, 0.7))
bpy.context.object.data.energy = 3.0
world = bpy.data.worlds.new('w')
world.use_nodes = True
world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.16, 0.16, 0.16, 1.0)
sc.world = world

bpy.ops.object.camera_add(location=(0.0, -8.0, 0.0), rotation=(1.5707963, 0.0, 0.0))
cam = bpy.context.object
cam.data.lens = 50.0
sc.camera = cam

sc.render.filepath = out
t = time.time()
bpy.ops.render.render(write_still=True)
dt = time.time() - t
print(f'SPHERE OK  blender={bpy.app.version_string}  python={sys.version.split()[0]}  '
      f'device={sc.cycles.device}  samples={sc.cycles.samples}  {sc.render.resolution_x}x{sc.render.resolution_y}  '
      f'{dt:.1f}s  -> {out}')
