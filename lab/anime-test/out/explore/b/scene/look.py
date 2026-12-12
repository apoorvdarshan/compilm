"""The look: ink on paper.

Every surface is emission only.  A material works out a darkness between 0 (paper) and 1 (solid ink) for each
point, and `finish` turns that into print: darkness 0 stays paper, 1 becomes ink, and anything between becomes
a screentone, a 45 degree screen of ROUND dots fixed to the frame (window coordinates), exactly like a sheet
of tone laid over the drawing.  So the picture only ever holds two values, paper and ink.

The dot lattice is snapped to whole pixels of the full frame (every dot is rasterised the same way, so a flat
tone has no beat), and the area of a dot is the darkness asked for: 0.20 really is a 20 % tone.  Tones on the
face stay under about 35 %: above that any dot screen starts to read as a checker.

Lighting is a direction we choose (the scene property `at_light`), never a lamp:
  * form shadow: the dot product of the (designed) shading normal with that direction, thresholded;
  * cast shadow: one ray toward the light with Cycles' Raycast node.  It is deterministic, so it adds no noise.
"""
import math
import bpy
from . import nodes as N

PAPER = 0.90            # scene-linear value of the paper (about 243/255 on screen)
INK = 0.005             # scene-linear value of the ink (about 16/255 on screen)
WIDTH_PX = 1920.0
ASPECT = 818.0 / 1920.0
# screens: dots across the frame width, measured along the 45 degree screen.  The lattice vectors are whole
# pixels: (5, 5) for the tone on skin and cloth, (4, 4) for the finer tone inside the eyes and the mouth.
CELLS = WIDTH_PX / (5.0 * math.sqrt(2.0))          # 7.07 px between dots
CELLS_FINE = WIDTH_PX / (4.0 * math.sqrt(2.0))     # 5.66 px between dots
RAY_LIFT = 0.0032       # cast-shadow rays start this far above the surface: clear of the ink hull and the
                        # face's own drawn features, so only real casters (hair, head, body) are found


def set_light(scene, direction):
    """direction: world-space vector pointing from the subject toward the key light."""
    x, y, z = direction
    l = math.sqrt(x * x + y * y + z * z)
    scene['at_light'] = (x / l, y / l, z / l)


def defaults(scene):
    set_light(scene, (-0.35, -0.75, 0.55))
    scene['at_tone_shift'] = 0.0          # added to every screentone (fades)


def dot_area(g, cells=CELLS):
    """For every point of the frame: the area (as a share of its lattice cell) of the round dot that would
    just reach it.  Ink goes wherever this is below the darkness wanted."""
    wx, wy, _ = g.window().xyz()
    a = wx * cells
    b = wy * (cells * ASPECT)
    k = math.sqrt(0.5)
    fu = N.fract((a + b) * k) - 0.5
    fv = N.fract((b - a) * k) - 0.5
    return (fu * fu + fv * fv) * math.pi


def screen(g, darkness, cells=CELLS):
    """Screentone: 1 where there is ink.  darkness 0 -> none, 0.2 -> round dots covering 20 %, 1 -> solid."""
    area = dot_area(g, cells)
    if isinstance(darkness, (int, float)):
        return area < float(darkness)
    return N.either(area < darkness, darkness > 0.995)


def finish(g, darkness, alpha=None, cells=CELLS):
    """Darkness (0 paper .. 1 ink, between = screentone) -> the material's emission."""
    if isinstance(darkness, (int, float)):
        d = float(darkness)
        if d <= 0.0 or d >= 1.0:
            g.emit(PAPER if d <= 0.0 else INK, alpha)
            return
    ink = screen(g, darkness, cells)
    g.emit(PAPER + (INK - PAPER) * ink, alpha)


def light(g):
    return g.scene_vec('at_light')


def cast_shadow(g, normal=None, lift=RAY_LIFT, length=3.0, tilt=None):
    """1 where something other than this object stands between the point and the light.
    tilt: optional world vector added to the light direction (a second, softer shadow edge)."""
    nrm = g.normal() if normal is None else normal
    L = light(g)
    if tilt is not None:
        L = (L + g.vec(*tilt)).normalized()
    origin = g.position() + nrm * lift
    hit, self_hit, _ = g.raycast(origin, L, length)
    return hit * (1.0 - self_hit)


# ---------------------------------------------------------------- materials

def mat_flat(name, darkness, cells=CELLS):
    """One flat value everywhere: paper, a screentone, or solid ink."""
    m, g = N.material(name)
    finish(g, darkness, cells=cells)
    return m


def mat_ink(name='ink'):
    return mat_flat(name, 1.0)


def mat_hull(name='hull'):
    """The inverted hull: a shell around a mesh, flipped, of which only the inside is drawn.
    Seen from the camera the near half of the shell is back-facing and is made transparent; the far half shows
    past the silhouette as an ink line."""
    m, g = N.material(name)
    finish(g, 1.0, alpha=1.0 - g.backfacing())
    return m


def mat_toon(name, base=0.0, form=0.35, form_at=0.12, cast=1.0, cast_soft=None, normal_attr=None, cells=CELLS):
    """A lit surface in flat tones.
    base: darkness in the light.  form: darkness of the side turned from the light (None: no form shadow).
    cast: darkness inside a cast shadow (None: receives none).  cast_soft: darkness of a band along the cast
    shadow's edge (a second ray, tilted)."""
    m, g = N.material(name)
    nrm = g.normal()
    if normal_attr:
        nrm = g.attr_vec(normal_attr).transformed('NORMAL', 'OBJECT', 'WORLD').normalized()
    d = base
    if form is not None:
        ndl = nrm.dot(light(g))
        d = N.over(d, form, ndl < form_at) if not isinstance(d, (int, float)) else (ndl < form_at) * (form - d) + d
    if cast is not None:
        if cast_soft is not None:
            d = N.over(d, cast_soft, cast_shadow(g, tilt=(0.0, 0.0, -0.22)))
        d = N.over(d, cast, cast_shadow(g))
    finish(g, d, cells=cells)
    return m
