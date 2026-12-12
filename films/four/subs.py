# four: the English subtitles and the end title, drawn as text by Blender on clear film (one PNG each).
#
#   Blender -b --factory-startup -P subs.py [-- --font=/path/to/font.ttf]        -> out/subs/<line>.png, title.png
#
# The film's picture has no text in it; encode.sh lays these over the frames at the times in scene/story.py.
# The font is not part of the repository: by default macOS's Arial Bold.
import os
import sys
import bpy

ROOT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ROOT)
from scene import story, look, render_setup, nodes as N  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
args = dict(a.lstrip('-').split('=', 1) for a in argv if '=' in a)
FONT = args.get('font', '/System/Library/Fonts/Supplemental/Arial Bold.ttf')
W, H = render_setup.WIDTH, render_setup.HEIGHT
UNIT = 1.0 / 1000.0                                  # one pixel, in scene units (the camera sees 1.92 units across)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
render_setup.setup(sc, samples=32)
sc.render.film_transparent = True
sc.render.image_settings.color_mode = 'RGBA'
cam = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
cam.data.type = 'ORTHO'
cam.data.ortho_scale = W * UNIT
cam.location = (0.0, -5.0, 0.0)
cam.rotation_euler = (1.5707963267948966, 0.0, 0.0)
sc.collection.objects.link(cam)
sc.camera = cam
font = bpy.data.fonts.load(FONT)
mats = {}


def mat(colour):
    if colour not in mats:
        mats[colour] = look.mat_glow('text_' + colour.strip('#'), colour)
    return mats[colour]


def text(body, size_px, x_px, z_px, colour='#FFFFFF', align='CENTER', outline_px=0.0, y=0.0):
    cu = bpy.data.curves.new('t', 'FONT')
    cu.body, cu.font, cu.size = body, font, size_px * UNIT
    cu.align_x, cu.align_y = align, 'BOTTOM_BASELINE'
    cu.offset = outline_px * UNIT
    cu.materials.append(mat(colour))
    ob = bpy.data.objects.new('t', cu)
    ob.location = (x_px * UNIT, y, z_px * UNIT)
    ob.rotation_euler = (1.5707963267948966, 0.0, 0.0)
    sc.collection.objects.link(ob)
    return ob


def shot(name, parts):
    obs = []
    for p in parts:
        if p.get('outline'):
            obs.append(text(p['body'], p['size'], p['x'], p['z'], '#0B0810', p.get('align', 'CENTER'), p['outline'], y=0.01))
        obs.append(text(p['body'], p['size'], p['x'], p['z'], p.get('colour', '#FFFFFF'), p.get('align', 'CENTER')))
    out = os.path.join(ROOT, 'out', 'subs', name + '.png')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    sc.render.filepath = out
    bpy.ops.render.render(write_still=True)
    for ob in obs:
        bpy.data.objects.remove(ob, do_unlink=True)
    print('TEXT', name, flush=True)


for name, start, who, english in story.LINES:
    shot(name, [dict(body=english, size=50, x=0, z=-H / 2 + 62, outline=4.5)])
shot('title', [dict(body='four', size=104, x=-W / 2 + 190, z=-10, align='LEFT'),
               dict(body='made entirely in code by Claude Fable 5.2', size=27, x=-W / 2 + 194, z=-66, colour='#A3A3A3', align='LEFT'),
               dict(body='directed by Apoorv Darshan   ·   voices and sound: ElevenLabs', size=21, x=-W / 2 + 194, z=-104, colour='#6E6E6E', align='LEFT')])
