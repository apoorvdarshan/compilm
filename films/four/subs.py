# four: the English subtitles and the end title, drawn as text by Blender on clear film (one PNG each).
#
#   Blender -b --factory-startup -P subs.py [-- --font=/path/to/font.ttf --title-font=/path/to/font.ttf]
#   -> out/subs/<line>.png, title.png
#
# The film's picture has no text in it; encode.sh lays these over the frames at the times in scene/story.py.
# The fonts are not part of the repository: by default macOS's Trebuchet MS Bold (subtitles) and Futura (title).
import os
import sys
import bpy

ROOT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ROOT)
from scene import story, look, render_setup  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
args = dict(a.lstrip('-').split('=', 1) for a in argv if '=' in a)
SUPP = '/System/Library/Fonts/Supplemental/'
W, H = render_setup.WIDTH, render_setup.HEIGHT
UNIT = 1.0 / 1000.0                                  # one pixel, in scene units (the camera sees 1.92 units across)


def load(*paths):
    for p in paths:
        if p and os.path.exists(p):
            try:
                return bpy.data.fonts.load(p)
            except RuntimeError:
                pass
    raise SystemExit('no font found: ' + ', '.join(str(p) for p in paths))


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
SUB = load(args.get('font'), SUPP + 'Trebuchet MS Bold.ttf', SUPP + 'Arial Bold.ttf')
TITLE = load(args.get('title-font'), SUPP + 'Futura.ttc', SUPP + 'Arial Bold.ttf')
SMALL = load(args.get('font'), SUPP + 'Trebuchet MS.ttf', SUPP + 'Arial.ttf')
mats = {}


def mat(colour):
    if colour not in mats:
        mats[colour] = look.mat_glow('text_' + colour.strip('#'), colour)
    return mats[colour]


def text(body, font, size_px, x_px, z_px, colour='#FFFFFF', align='CENTER', outline_px=0.0, y=0.0, track=1.0):
    cu = bpy.data.curves.new('t', 'FONT')
    cu.body, cu.font, cu.size = body, font, size_px * UNIT
    cu.align_x, cu.align_y = align, 'BOTTOM_BASELINE'
    cu.space_character = track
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
        kw = dict(align=p.get('align', 'CENTER'), track=p.get('track', 1.0))
        if p.get('outline'):
            obs.append(text(p['body'], p['font'], p['size'], p['x'], p['z'], '#07050B', outline_px=p['outline'], y=0.01, **kw))
        obs.append(text(p['body'], p['font'], p['size'], p['x'], p['z'], p.get('colour', '#FFFFFF'), **kw))
    out = os.path.join(ROOT, 'out', 'subs', name + '.png')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    sc.render.filepath = out
    bpy.ops.render.render(write_still=True)
    for ob in obs:
        bpy.data.objects.remove(ob, do_unlink=True)
    print('TEXT', name, flush=True)


for name, start, who, english in story.LINES:
    shot(name, [dict(body=english, font=SUB, size=52, x=0, z=-H / 2 + 58, outline=2.9)])
LEFT = -W / 2 + 210
shot('title', [dict(body='four', font=TITLE, size=150, x=LEFT - 6, z=-2, align='LEFT', track=1.06),
               dict(body='made entirely in code by Claude Fable 5.2', font=SMALL, size=31, x=LEFT, z=-70, colour='#B9B9B9', align='LEFT'),
               dict(body='directed by Apoorv Darshan   ·   voices and sound: ElevenLabs', font=SMALL, size=24, x=LEFT, z=-112,
                    colour='#7C7C7C', align='LEFT')])
