"""The character design, as numbers.  Lengths are metres in the head's own frame:
x = her left, -y = the way she faces, z = up, with z = 0 at the tip of the chin.

Her left is the side away from the key light in every shot of the clip (the light stands at the camera's upper
left), so wherever the drawing is deliberately not symmetric, +x is the shadow side."""

HEAD = dict(
    height=0.200,
    # the outline seen from the front: (half width, height), chin to crown.  On the way up from a small chin:
    # a soft jaw corner at mouth height, an almost straight run up the cheek to the cheekbone (the widest
    # point of the face, just under the eyes), a flat temple, then the skull.
    outline=[(0.0000, 0.0000), (0.0080, 0.0007), (0.0160, 0.0032), (0.0236, 0.0080), (0.0320, 0.0142),
             (0.0410, 0.0210), (0.0488, 0.0276), (0.0546, 0.0345), (0.0590, 0.0430), (0.0640, 0.0540),
             (0.0700, 0.0670), (0.0748, 0.0780), (0.0763, 0.0860), (0.0765, 0.0940), (0.0775, 0.1050),
             (0.0795, 0.1190), (0.0802, 0.1320), (0.0782, 0.1460), (0.0722, 0.1625), (0.0610, 0.1775),
             (0.0450, 0.1895), (0.0240, 0.1973), (0.0000, 0.2000)],
    # the profile seen from her left: (y, height) of the front of the head, chin to crown.  This is the broad
    # mask only: nose, lips and chin are modelled on the centre line below, so that they shape the profile
    # without notching the far cheek in three-quarter view.
    front=[(-0.0640, 0.0000), (-0.0765, 0.0016), (-0.0822, 0.0062), (-0.0848, 0.0125), (-0.0864, 0.0205),
           (-0.0876, 0.0300), (-0.0882, 0.0410), (-0.0880, 0.0540), (-0.0872, 0.0700), (-0.0850, 0.0890),
           (-0.0892, 0.1050), (-0.0902, 0.1220), (-0.0880, 0.1420), (-0.0810, 0.1600), (-0.0680, 0.1760),
           (-0.0440, 0.1900), (0.0080, 0.2000)],
    # ... and of the back: under the jaw to the jaw corner (below where the ear will be), up the back of the jaw,
    # the base of the skull, the back of the head
    back=[(-0.0640, 0.0000), (-0.0500, 0.0016), (-0.0300, 0.0068), (-0.0080, 0.0135), (0.0120, 0.0210),
          (0.0280, 0.0300), (0.0420, 0.0450), (0.0560, 0.0640), (0.0710, 0.0840), (0.0860, 0.1050),
          (0.0930, 0.1270), (0.0915, 0.1490), (0.0820, 0.1700), (0.0600, 0.1890), (0.0080, 0.2000)],
    # where along the depth the head is widest (0 = front, 1 = back), and how square the sections are
    widest=[(0.00, 0.55), (0.030, 0.62), (0.060, 0.54), (0.090, 0.50), (0.130, 0.52), (0.200, 0.52)],
    square_front=[(0.000, 2.0), (0.012, 2.2), (0.028, 2.6), (0.045, 2.9), (0.065, 3.1), (0.085, 3.2),
                  (0.100, 3.1), (0.125, 2.7), (0.160, 2.3), (0.200, 2.0)],
    square_back=[(0.00, 2.0), (0.06, 2.1), (0.200, 2.0)],
    # the nose: a small upturned wedge on a low, slightly hollow bridge.  (height, how far it stands out,
    # half width).  It only stands proud enough to draw a contour over its lowest third.
    nose=[(0.0950, 0.0000, 0.0085), (0.0890, 0.0024, 0.0080), (0.0800, 0.0030, 0.0072), (0.0700, 0.0044, 0.0068),
          (0.0620, 0.0064, 0.0070), (0.0560, 0.0092, 0.0070), (0.0515, 0.0116, 0.0070), (0.0486, 0.0124, 0.0070),
          (0.0458, 0.0112, 0.0070), (0.0432, 0.0058, 0.0066), (0.0410, 0.0000, 0.0058)],
    nose_sharp=1.35,
    # soft forms: (x, z, radius x, radius z, push outward)
    forms=[
        (0.0240, 0.0915, 0.0170, 0.0130, -0.0010),     # the eye socket, deepest toward the nose
        (0.0580, 0.0770, 0.0220, 0.0180, 0.0026),      # the cheekbone
        (0.0680, 0.1000, 0.0150, 0.0200, -0.0016),     # the temple
        (0.0000, 0.0312, 0.0150, 0.0052, 0.0021),      # upper lip
        (0.0000, 0.0252, 0.0125, 0.0048, 0.0015),      # lower lip
        (0.0000, 0.0105, 0.0150, 0.0105, 0.0022),      # the ball of the chin
    ],
    # the shading planes: beyond this line (a share of the half width, by height) the shading normal turns to
    # the side, so the form shadow is a designed shape: it comes down the side of the skull, enters the face at
    # the outer end of the brow, runs down the cheekbone and out to the jaw corner
    plane=[(0.000, 1.30), (0.020, 1.10), (0.032, 0.95), (0.045, 0.81), (0.058, 0.73), (0.072, 0.80),
           (0.085, 0.93), (0.100, 0.93), (0.115, 0.86), (0.150, 0.80), (0.200, 0.80)],
    plane_soft=0.0016,
    plane_normal=(0.90, -0.40, -0.10),
    centre=(0.0, 0.004, 0.103),          # the middle of the skull, for the smoothed shading normals
    centre_radii=(0.078, 0.092, 0.103),
    round_normals=0.80,
    # the silhouette line: share of the full width.  Heaviest under the jaw and chin, heavier on the shadow
    # side than on the lit side, light over the skull (it goes under hair).
    ink=dict(gain=1.9, jaw=1.00, jaw_lit=0.84, jaw_mid=0.92, cheek=0.80, cheek_lit=0.46, cheekbone_lit=0.30,
             cheek_mid=0.60, skull=0.38),
)

# The face, drawn in the front view.  Lengths in metres; eye shapes are given for her left eye (x > 0) with
# x measured from the middle of the eye toward the outer corner, z from the eye line.  The right eye mirrors it.
FACE = dict(
    eye_x=0.0385, eye_z=0.0900,
    # a long, heavy-lidded eye: the upper lid is a flat arc that peaks toward the nose and runs down a long
    # slope to the outer corner, which sits higher than the inner one; the lower lid is shallow
    upper_lid=[(-0.0232, -0.0046), (-0.0205, 0.0006), (-0.0152, 0.0058), (-0.0072, 0.0094), (0.0020, 0.0102),
               (0.0110, 0.0088), (0.0176, 0.0058), (0.0216, 0.0032), (0.0232, 0.0018)],
    lower_lid=[(-0.0232, -0.0046), (-0.0186, -0.0068), (-0.0104, -0.0088), (0.0000, -0.0098), (0.0104, -0.0093),
               (0.0178, -0.0068), (0.0216, -0.0026), (0.0232, 0.0018)],
    wide_up=0.0050, wide_down=0.0013,            # how far the lids open when the eyes widen
    # the iris: half the width of the eye; the lid hides its top fifth and a sliver of white shows under it
    iris_r=0.0122, iris_ax=0.96, iris_z=0.0034, pupil_r=0.0036,
    iris_wide=0.10,                              # the iris shrinks by this share when the eyes are wide
    lid_shadow=(0.0020, 0.0032),                 # depth of the lid's shadow on the white: inner corner, outer corner
    cap=0.0043,                                  # ... and on the iris, where it is solid
    # the upper lash line: one stroke with a pen's pressure.  (where along the lid, share of the full weight)
    lash=0.0042,
    lash_pressure=[(0.00, 0.00), (0.05, 0.15), (0.14, 0.25), (0.50, 0.56), (0.73, 1.00), (0.88, 0.95),
                   (1.00, 0.80)],
    lash_bite=(0.0007, 0.0012),                  # how far the lash line overlaps the eye opening: inner, outer
    lash_wing=(0.0062, 0.0010),                  # the tip of the wing, from the outer corner
    # lash clumps growing out of the outer third: (where, length, angle deg, half width at the base)
    # (where, length, angle deg, half width at the base, share of its length kept in a medium shot)
    clumps=[(0.765, 0.0030, 27.0, 0.00052, 0.0), (0.865, 0.0047, 15.0, 0.00070, 0.72), (0.960, 0.0045, 4.0, 0.00072, 0.80)],
    clump_curl=-0.42,                            # the lashes leave low and curl up
    # lower lid: its outer part only, heaviest at the corner; a dash under the iris; a few short lashes
    lower_line=(0.60, 0.955, 0.00042),
    lower_dash=(0.34, 0.50, 0.00028),
    low_lashes=[(0.70, 0.0017, -62.0), (0.805, 0.0023, -48.0), (0.895, 0.0019, -34.0)],
    under_hatch=[],                              # (where under the lid, length): fine hatching under the eye
    crease=(0.18, 0.80, 0.0020, 0.0042, 0.00030),    # from, to, gap above the lash at the inner / outer end, half width
    brow=[(-0.0208, 0.0214), (-0.0088, 0.0232), (0.0058, 0.0240), (0.0165, 0.0230), (0.0252, 0.0200)],
    brow_w=0.00105,
    socket_tone=0.20,
    far_slide=0.0060, far_squeeze=0.22,          # the eye on the far side of a turned head: nearer the nose, narrower
    side_slide=0.0180, side_squeeze=0.55,        # the near eye in profile: further back, much narrower
    lid_tone_max=0.0056,                         # the tone on the lid is never deeper than this
    socket_fill=0.0,                             # 0: tone on the lid only (lash line to crease) .. 1: up to the brow
    # the nose in the front view: a tick on the shadow side of the tip and a wedge of tone beside it
    nose_tick=[(0.0008, 0.0449), (0.0030, 0.0446), (0.0052, 0.0461)], nose_tick_w=0.00055,
    nose_wedge=[(0.0040, 0.0600), (0.0022, 0.0466), (0.0072, 0.0480)],     # top, bottom toward the tip, bottom outside
    mouth_z=0.0285, mouth_w=0.0118, mouth_line_w=0.00074,
    lip_mark=[(-0.0026, 0.0226), (0.0010, 0.0221), (0.0046, 0.0227)], lip_mark_w=0.00032,
    lip_tone=(0.0010, 0.0214, 0.0042, 0.0011),      # the sliver of tone under the lower lip: x, z, half width, half height
)
