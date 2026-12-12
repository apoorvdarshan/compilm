"""The look: ink on paper.

Every surface is emission only.  A material works out a darkness between 0 (paper) and 1 (solid ink) for each
point, and `finish` turns that into print: darkness 0 stays paper, 1 becomes ink, and anything between becomes
a screentone, a 45 degree dot screen fixed to the frame (window coordinates), exactly like a sheet of tone
laid over the drawing.  So the picture only ever holds two values, paper and ink.

Lighting is a direction we choose (the scene property `at_light`), never a lamp:
  * form shadow: the dot product of the (smoothed) normal with that direction, thresholded;
  * cast shadow: one ray toward the light with Cycles' Raycast node.  It is deterministic, so it adds no noise.
"""
import math
import bpy
from . import nodes as N

PAPER = 0.90            # scene-linear value of the paper (about 243/255 on screen)
INK = 0.005             # scene-linear value of the ink (about 16/255 on screen)
PITCH = 5.0             # the dot screen's lattice step in pixels of the full frame, along x and along y: (5, 5) is a
                        # 45 degree screen of 7.07 px.  Whole pixels, so every dot lands on the pixel grid the same
                        # way and the tone has no beat or moire.
FINE = 4.0              # a finer screen for small areas (the inside of the eye, the mouth)
WIDTH_PX, HEIGHT_PX = 1920.0, 818.0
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


def screen(g, darkness, pitch=PITCH):
    """Screentone: 1 where there is ink.  `darkness` is the share of the paper that is inked: round black dots
    up to one half, round white dots in black above it; 0 is bare paper and 1 solid ink."""
    wx, wy, _ = g.window().xyz()
    px = wx * WIDTH_PX
    py = wy * HEIGHT_PX
    u = (px + py) * (0.5 / pitch)
    v = (py - px) * (0.5 / pitch)
    fu, fv = N.fract(u) - 0.5, N.fract(v) - 0.5
    r_black = fu * fu + fv * fv                               # squared distance to the middle of a cell
    gu, gv = N.fract(u + 0.5) - 0.5, N.fract(v + 0.5) - 0.5
    r_white = gu * gu + gv * gv                               # ... and to a corner of a cell
    if isinstance(darkness, (int, float)):
        d = float(darkness)
        if d <= 0.5:
            return r_black < (d / math.pi)
        return 1.0 - (r_white < ((1.0 - d) / math.pi))
    black_dots = r_black < (darkness * (1.0 / math.pi))
    white_dots = 1.0 - (r_white < ((1.0 - darkness) * (1.0 / math.pi)))
    return N.mix(black_dots, white_dots, darkness > 0.5)


def finish(g, darkness, alpha=None, pitch=PITCH):
    """Darkness (0 paper .. 1 ink, between = screentone) -> the material's emission."""
    if isinstance(darkness, (int, float)):
        d = float(darkness)
        if d <= 0.0 or d >= 1.0:
            g.emit(PAPER if d <= 0.0 else INK, alpha)
            return
    ink = screen(g, darkness, pitch)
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

def mat_flat(name, darkness):
    """One flat value everywhere: paper, a screentone, or solid ink."""
    m, g = N.material(name)
    finish(g, darkness)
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


def mat_toon(name, base=0.0, form=0.35, form_at=0.12, cast=1.0, cast_soft=None, normal_attr=None):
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
    finish(g, d)
    return m
