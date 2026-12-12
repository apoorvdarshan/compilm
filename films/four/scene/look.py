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
    scene['at_band'], scene['at_band_x'], scene['at_cold'], scene['at_dim'] = 0.0, 0.0, 0.0, 0.0
    scene['at_phone'] = 0.0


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
    if COLOUR:
        emit(g, ramp(darkness, palette(g)), alpha)
        return
    if isinstance(darkness, (int, float)):
        d = float(darkness)
        if d <= 0.0 or d >= 1.0:
            g.emit(PAPER if d <= 0.0 else INK, alpha)
            return
    ink = screen(g, darkness, pitch)
    g.emit(PAPER + (INK - PAPER) * ink, alpha)


def light(g):
    return g.scene_vec('at_light')


def cast_shadow(g, normal=None, lift=RAY_LIFT, length=0.60, tilt=None):      # short rays: only she shadows herself, never the walls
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
    # seen from straight in front, the shell's two halves meet edge-on up the middle of her face and show as a
    # hair-thin line: nothing is drawn there (above the nose line, which is meant to be drawn)
    x, y, z = g.object_coords().xyz()
    seam = N.both(N.absolute(x) < 0.0012, y < -0.045, z > 0.064)
    finish(g, 1.0, alpha=(1.0 - g.backfacing()) * (1.0 - seam))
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

# ---------------------------------------------------------------- colour
# The colour version of the look.  A material still works out a darkness between 0 and 1; instead of printing
# it as paper, screentone and ink, `finish` reads it off the material's own colour ramp: 0 is the surface in
# the light, 1 its deepest shadow (or the line colour), and the steps between are its flat shade tones.
COLOUR = True
PAL = {
    'default':   [(0.0, '#F2F2F2'), (1.0, '#141018')],
    'skin':      [(0.0, '#FFE8DA'), (0.20, '#F9C9BC'), (0.35, '#F2B3AC'), (1.0, '#B9708C')],
    'tone':      [(0.0, '#FFE8DA'), (0.18, '#F7BEB6'), (1.0, '#B9708C')],
    'neck':      [(0.0, '#FBD9CB'), (1.0, '#A9627F')],
    'hair':      [(0.0, '#D9CCFF'), (0.35, '#8466F2'), (0.70, '#4A2FA8'), (1.0, '#2B176B')],
    'hair_line': [(0.0, '#A48BFF'), (1.0, '#A48BFF')],
    'hull':      [(0.0, '#2A0F2E'), (1.0, '#2A0F2E')],
    'ink':       [(0.0, '#2A0F2E'), (1.0, '#2A0F2E')],
    'top':       [(0.0, '#F0527A'), (0.64, '#C2214D'), (1.0, '#6A1136')],
    'collar':    [(0.0, '#FFF3DC'), (1.0, '#CFA7B8')],
    'wall':      [(0.0, '#7AD9D2'), (0.30, '#2E9FAE'), (0.46, '#1C6F8E'), (1.0, '#0E2C4A')],
    'door_leaf': [(0.0, '#FFF3D6'), (0.30, '#F1D6A4'), (0.60, '#D9A873'), (1.0, '#7C6A52')],
    'door_wood': [(0.0, '#B56A3C'), (0.42, '#7A3F27'), (1.0, '#2C130C')],
    'room_ink':  [(0.0, '#140A2A'), (1.0, '#140A2A')],
}


def rgb(c):
    """'#RRGGBB' (as seen on screen) -> scene-linear (r, g, b)."""
    c = c.lstrip('#')
    v = [int(c[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]
    return tuple((x / 12.92) if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in v)


def cmix(a, b, t):
    """Colour a where t = 0, colour b where t = 1 (colours are triples of numbers or S)."""
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def palette(g):
    return PAL.get(getattr(g, 'name', '').split('.')[0], PAL['default'])


def ramp(darkness, stops):
    """Darkness 0..1 -> (r, g, b) along a list of (darkness, '#RRGGBB') stops."""
    pts = [(float(d), rgb(c)) for d, c in stops]
    if isinstance(darkness, (int, float)):
        d = min(max(float(darkness), pts[0][0]), pts[-1][0])
        for (d0, c0), (d1, c1) in zip(pts, pts[1:]):
            if d <= d1:
                k = 0.0 if d1 <= d0 else (d - d0) / (d1 - d0)
                return tuple(a + (b - a) * k for a, b in zip(c0, c1))
        return pts[-1][1]
    col = list(pts[0][1])
    for (d0, c0), (d1, c1) in zip(pts, pts[1:]):
        if d1 <= d0 or c0 == c1:
            continue
        k = N.linstep(d0, d1, darkness)
        col = [a + (y - x) * k for a, x, y in zip(col, c0, c1)]
    return tuple(col)


def mat_hair(name='hair'):
    """Hair: its deep colour, with a broken ring of light across the fringe (the shine anime hair is drawn with):
    each lock carries its own fleck, a little higher or lower than its neighbour's."""
    m, g = N.material(name)
    x, y, z = g.position().xyz()
    lock = N.floor(x * 250.0)
    h1 = N.fract(N.sin(lock * 12.9898) * 43758.5453)
    h2 = N.fract(N.sin(lock * 78.233) * 12345.678)
    off = N.absolute(z - (0.1565 + (h1 - 0.5) * 0.013))
    tri = 1.0 - N.absolute(N.fract(x * 250.0) - 0.5) * 2.0           # 0 at a lock's edges .. 1 in its middle
    half = (0.0028 + 0.0042 * h2) * (0.25 + 0.75 * tri)
    front = y < 0.03
    # the long hair and the back of her head: some locks a little lighter than the rest, and a few thin
    # strands lighter still, so that the mass is hair and not a shape
    wide = N.fract(N.sin(N.floor(x * 95.0) * 91.7) * 24571.37)
    thin = N.fract(N.sin(N.floor(x * 330.0) * 47.3) * 15731.91)
    mass = N.either(z < 0.085, y > 0.03)
    d = N.over(1.0, 0.87, N.both(wide > 0.60, mass))
    d = N.over(d, 0.76, N.both(thin > 0.80, mass, z < 0.130))
    d = N.over(d, 0.70, N.both(off < half + 0.0028, front))
    d = N.over(d, 0.35, N.both(off < half, front))
    # the same ring of light, lower and duller, round the back of her head (what the mirror sees)
    offb = N.absolute(z - (0.139 + (h1 - 0.5) * 0.016))
    back = y > 0.045
    d = N.over(d, 0.64, N.both(offb < half * 1.25 + 0.0030, back))
    d = N.over(d, 0.46, N.both(offb < half * 0.8, back))
    finish(g, d)
    return m


# ---------------------------------------------------------------- the film "four": light of the moment, extra surfaces
# A lift at night: steel under one cold lamp, pale green where the light falls and deep blue where it does not.
PAL.update({
    'lift_wall':  [(0.0, '#D6E6D8'), (0.28, '#9FBDAE'), (0.52, '#648A84'), (0.76, '#33535B'), (1.0, '#0F1C29')],
    'lift_side':  [(0.0, '#C4D8CC'), (0.30, '#8AA89C'), (0.55, '#56797A'), (0.80, '#2B4750'), (1.0, '#0D1824')],
    'lift_rail':  [(0.0, '#E8F0EE'), (1.0, '#7C8C96')],
    'lift_ink':   [(0.0, '#0E1A22'), (1.0, '#0E1A22')],
    'lift_edge':  [(0.0, '#E4F2EA'), (1.0, '#E4F2EA')],
    'panel':      [(0.0, '#1B1420'), (1.0, '#0C0810')],
    'seg_off':    [(0.0, '#2B1016'), (1.0, '#2B1016')],
    'ldoor':      [(0.0, '#CFE0E2'), (0.28, '#98B6BC'), (0.52, '#5F8490'), (0.76, '#2F4F5E'), (1.0, '#0E1B2A')],
    'ldoor_wall': [(0.0, '#D6E6D8'), (0.28, '#9FBDAE'), (0.52, '#648A84'), (0.76, '#33535B'), (1.0, '#0F1C29')],
    'ldoor_gap':  [(0.0, '#0B1B33'), (1.0, '#02040A')],
})
COLD_MUL, COLD_ADD = (0.50, 0.74, 1.08), (0.010, 0.035, 0.110)
PHONE_AT, PHONE_COL = (0.0, -0.25, -0.215), '#A6D8FF'      # where she holds her phone (below the frame), and its light
UNLIT = ('hull', 'ink', 'hair_line', 'lift_ink', 'room_ink', 'top')   # drawn lines take no light; nor does her dark top


def emit(g, col, alpha=None, grade=True):
    """The last step of every surface: the light of the moment, then emission.
    The cold light that falls through the open doors is a band across the lift (scene values at_band_x, at_band,
    at_cold); the lift's lamp failing is at_dim (0 normal .. 1 dark)."""
    if grade:
        x, _, _ = g.position().xyz()
        w = g.scene_val('at_band')
        off = N.absolute(x - g.scene_val('at_band_x'))
        inside = (1.0 - N.smoothstep(w * 0.88, w * 1.12 + 0.0001, off)) * g.scene_val('at_cold')
        col = tuple(c + (c * k + a - c) * inside for c, k, a in zip(col, COLD_MUL, COLD_ADD))
        if getattr(g, 'name', '').split('.')[0] not in UNLIT:
            # her phone lights what is near it and faces it: her chin and mouth, less of her eyes, none of her brow
            to = g.vec(*PHONE_AT) - g.position()
            ph = N.smoothstep(0.40, 0.24, to.length()) * N.smoothstep(0.05, 0.45, g.normal().dot(to.normalized()))
            ph = ph * g.scene_val('at_phone') * 0.66
            col = tuple(c + (c * 0.62 + p * 0.50 - c) * ph for c, p in zip(col, rgb(PHONE_COL)))
        keep = 1.0 - g.scene_val('at_dim') * (1.0 - inside * 0.9)      # what the lamp loses, the light from outside keeps
        col = tuple(c * keep for c in col)
    g.emit_rgb(col[0], col[1], col[2], alpha)


def mat_glow(name, colour):
    """Something that gives its own light (the floor display): not touched by the light of the moment."""
    m, g = N.material(name)
    r, gg, b = rgb(colour)
    g.emit_rgb(r, gg, b)
    return m


def mat_holdout(name='holdout'):
    """A hole in the picture (the mirror's glass): rendered transparent, to be filled with another pass."""
    m, g = N.material(name)
    out = g.new('ShaderNodeOutputMaterial')
    g.link(g.new('ShaderNodeHoldout').outputs[0], out.inputs['Surface'])
    return m


def mat_grad(name, bottom, top, z0, z1):
    """A wall tone that changes with height."""
    m, g = N.material(name)
    _, _, z = g.position().xyz()
    finish(g, bottom + (top - bottom) * N.linstep(z0, z1, z))
    return m


def mat_steel(name, base=0.45, fall=0.30, side=0.20, streak=0.045, bands=0.07, along='x', top=0.75, span=1.5):
    """Brushed steel under the lift's one lamp: darker down the wall and out toward its edges, fine upright
    brushing, and soft upright bands where the panel throws the lamp back."""
    m, g = N.material(name)
    _, _, z = g.position().xyz()
    px, py, _ = g.position().xyz()
    ox, oy, _ = g.object_coords().xyz()                     # the brushing belongs to the panel (a door leaf slides)
    u, wu = (ox, px) if along == 'x' else (oy, py)
    fine = N.fract(N.sin(N.floor(u * 900.0) * 12.9898) * 43758.5453) - 0.5
    coarse = N.fract(N.sin(N.floor(u * 210.0) * 78.233) * 12345.678) - 0.5
    d = base + fine * streak + coarse * (streak * 1.3)
    d = d + N.sin(u * 11.0 + 0.8) * N.sin(u * 4.3 + 2.1) * bands
    d = d + N.linstep(top, top - span, z) * fall
    if side:
        d = d + wu * wu * (side / (0.95 * 0.95))
    finish(g, d.clamp01())
    return m


def mat_glass(name='glass', strength=1.0, haze=0.03):
    """The face of the mirror: clear, except for slanting bands of the lamp's light lying on the glass."""
    m, g = N.material(name)
    x, _, z = g.position().xyz()
    u = x + z * 0.62

    def band(c, w):
        return 1.0 - N.smoothstep(0.0, w, N.absolute(u - c))
    a = (band(-0.34, 0.085) * 0.13 + band(-0.20, 0.022) * 0.09 + band(0.22, 0.060) * 0.11 + band(0.335, 0.016) * 0.06) * strength + haze
    a = a * (1.0 - g.scene_val('at_dim'))
    r, gg, b = rgb('#DDF2F0')
    g.emit_rgb(r, gg, b, a)
    return m


def mat_neck(name='neck'):
    """The neck: skin in front; behind, where the long hair always lies on it, the colour of the hair (so that
    nothing pale can show through the hair when she bows her head)."""
    m, g = N.material(name)
    d = N.over(0.0, 1.0, cast_shadow(g))
    col = ramp(d, palette(g))
    _, ny, _ = g.normal().xyz()                       # whatever of it faces backward
    col = cmix(col, rgb(PAL['hair'][-1][1]), N.smoothstep(0.04, 0.20, ny))
    emit(g, col)
    return m
