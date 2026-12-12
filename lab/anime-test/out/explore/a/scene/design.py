"""The character design, as numbers.  Lengths are metres in the head's own frame:
x = her left, -y = the way she faces, z = up.  The eye line is at z = 0.0965, as in round 1 (the cameras aim
there); the lower face is shorter and the crown lower than in round 1: chin tip at z = 0.004, crown at 0.210."""

HEAD = dict(
    # the outline seen from the front: (half width, height), chin to crown.
    # Events, from the bottom: a small round chin; a shallow, slightly full run to a soft jaw corner at mouth
    # height; cheeks rising to the cheekbone (the widest point of the face, just under the eye line); a slight
    # hollow at the temple; the cranium, widest a little above the brows.
    outline=[(0.0000, 0.0040), (0.0050, 0.0049), (0.0106, 0.0072), (0.0204, 0.0112), (0.0306, 0.0163),
             (0.0404, 0.0222), (0.0488, 0.0286), (0.0550, 0.0356), (0.0594, 0.0432), (0.0628, 0.0512),
             (0.0657, 0.0600), (0.0686, 0.0692), (0.0716, 0.0784), (0.0742, 0.0874), (0.0754, 0.0960),
             (0.0756, 0.1045), (0.0762, 0.1135), (0.0778, 0.1224), (0.0793, 0.1309), (0.0790, 0.1413),
             (0.0768, 0.1532), (0.0712, 0.1664), (0.0630, 0.1797), (0.0510, 0.1920), (0.0355, 0.2019),
             (0.0178, 0.2081), (0.0000, 0.2100)],
    # the profile of the face seen from her left: (y, height), chin to crown.  A smooth plane: the nose, the
    # lips and the chin's point are forms added on top (below), so they stay near the middle of the face and
    # cannot print through to the far contour of a three-quarter view.
    front=[(-0.0840, 0.0040), (-0.0868, 0.0054), (-0.0884, 0.0088), (-0.0889, 0.0135), (-0.0887, 0.0190),
           (-0.0883, 0.0255), (-0.0879, 0.0330), (-0.0874, 0.0420), (-0.0870, 0.0520), (-0.0867, 0.0630),
           (-0.0866, 0.0740), (-0.0868, 0.0850), (-0.0873, 0.0950), (-0.0884, 0.1050), (-0.0900, 0.1150),
           (-0.0913, 0.1257), (-0.0915, 0.1361), (-0.0903, 0.1475), (-0.0860, 0.1603), (-0.0779, 0.1731),
           (-0.0650, 0.1858), (-0.0462, 0.1977), (-0.0257, 0.2053), (-0.0080, 0.2089), (0.0100, 0.2100)],
    # ... and of the back: under the jaw to the jaw angle (at mouth height, a little behind the middle of the
    # head), up behind the jaw, the base of the skull with a tuck at the nape, the back of the head.
    # (There is no neck yet: this is where it will sit.)
    back=[(-0.0840, 0.0040), (-0.0795, 0.0048), (-0.0720, 0.0066), (-0.0610, 0.0100), (-0.0480, 0.0143),
          (-0.0345, 0.0190), (-0.0215, 0.0240), (-0.0095, 0.0294), (-0.0005, 0.0356), (0.0045, 0.0435),
          (0.0075, 0.0525), (0.0112, 0.0612), (0.0190, 0.0675), (0.0320, 0.0708), (0.0460, 0.0745),
          (0.0600, 0.0812), (0.0715, 0.0915), (0.0785, 0.1040), (0.0810, 0.1180), (0.0786, 0.1419),
          (0.0715, 0.1641), (0.0602, 0.1831), (0.0455, 0.1977), (0.0284, 0.2069), (0.0100, 0.2100)],
    # the side line: (y, height) of the widest point of each slice.  Jaw line, jaw angle, cheekbone, temple,
    # the widest point of the cranium.
    side=[(-0.0840, 0.0040), (-0.0805, 0.0048), (-0.0740, 0.0066), (-0.0640, 0.0100), (-0.0515, 0.0143),
          (-0.0385, 0.0190), (-0.0258, 0.0240), (-0.0140, 0.0294), (-0.0055, 0.0356), (-0.0030, 0.0435),
          (-0.0060, 0.0525), (-0.0120, 0.0615), (-0.0180, 0.0710), (-0.0220, 0.0810), (-0.0225, 0.0900),
          (-0.0190, 0.0990), (-0.0110, 0.1080), (-0.0010, 0.1170), (0.0070, 0.1257), (0.0120, 0.1352),
          (0.0140, 0.1465), (0.0140, 0.1626), (0.0125, 0.1816), (0.0105, 0.2005), (0.0100, 0.2100)],
    # how boxy the front of each slice is (height, exponent), how much it bows (height, share), and the back
    square_front=[(0.0040, 2.0000), (0.0120, 2.3000), (0.0220, 3.0000), (0.0330, 3.7000), (0.0460, 4.2000), (0.0600, 4.6000),
                  (0.0780, 5.2000), (0.0970, 6.0000), (0.1100, 5.0000), (0.1219, 3.8000), (0.1352, 3.0000), (0.1532, 2.6000),
                  (0.1768, 2.2500), (0.2100, 2.0000)],
    bow=[(0.0040, 0.0000), (0.0150, 0.0300), (0.0300, 0.0800), (0.0460, 0.1400), (0.0650, 0.2000), (0.0970, 0.2200),
         (0.1150, 0.2000), (0.1342, 0.1200), (0.1579, 0.0400), (0.1816, 0.0000), (0.2100, 0.0000)],
    square_back=[(0.0040, 3.0000), (0.0300, 3.2000), (0.0450, 2.8000), (0.0620, 2.4000), (0.0750, 2.1500), (0.1000, 2.1000),
                 (0.2100, 2.0000)],
    # the nose: (height, how far it stands out, half width), bridge to base.  Small, the bridge a little
    # scooped, the tip round and lifted, the underside nearly level.
    nose=[(0.1020, 0.0000, 0.0060), (0.0950, 0.0008, 0.0060), (0.0862, 0.0024, 0.0061), (0.0764, 0.0046, 0.0064),
          (0.0675, 0.0068, 0.0070), (0.0605, 0.0086, 0.0080), (0.0560, 0.0094, 0.0088), (0.0535, 0.0094, 0.0092),
          (0.0517, 0.0080, 0.0094), (0.0503, 0.0045, 0.0092), (0.0491, 0.0012, 0.0086), (0.0481, 0.0000, 0.0080)],
    nose_sharp=1.6,
    # soft forms: (x, z, radius x, radius z, push outward).  x = 0: on the middle line.
    forms=[
        (0.0000, 0.0368, 0.0170, 0.0040, 0.0017),      # upper lip
        (0.0000, 0.0296, 0.0150, 0.0040, 0.0015),      # lower lip
        (0.0000, 0.0215, 0.0200, 0.0055, -0.0013),     # the dip under the lower lip
        (0.0000, 0.0120, 0.0130, 0.0085, 0.0010),      # the point of the chin
        (0.0385, 0.0975, 0.0270, 0.0180, -0.0020),     # eye socket
        (0.0190, 0.0965, 0.0120, 0.0150, -0.0026),     # ... deeper beside the bridge of the nose
        (0.0400, 0.0480, 0.0300, 0.0260, 0.0025),      # cheek
    ],
    centre=(0.0, -0.005, 0.113),                 # the middle of the skull, for the smoothed shading normals
    radii=(0.079, 0.087, 0.102),
    round_normals=0.80,
    # the ink line round the head: its weight (a share of the pen) under the jaw and over the cranium, between
    # which heights it changes, how much lighter it is where the contour faces the light and heavier where it
    # is turned from it, and the nose: weighted at the tip, gone a little way up the bridge (between the two
    # heights); in profile the nose is the silhouette and carries full weight.
    ink=dict(jaw=1.0, cranium=0.55, low=0.030, high=0.1247, lit=0.62, shade=1.25,
             nose_tip=0.80, nose_from=0.0625, nose_to=0.0705, nose_profile=0.90),
    # the line where the front of the face turns into its side, seen from the front: (height, x).  The side
    # plane's shadow is cut along it: down the temple outside the eye, in under the cheekbone, one soft corner
    # in the hollow of the cheek, back out to the jaw corner.  Seen from the front the part above the
    # cheekbone would only be a strip of tone along the contour, so it is left out until the head turns
    # (between the two heights `temple`, by up to `temple_hide`).
    plane_edge=[(0.0040, 0.0600), (0.0260, 0.0600), (0.0340, 0.0552), (0.0400, 0.0528), (0.0500, 0.0484),
                (0.0570, 0.0456), (0.0600, 0.0446), (0.0630, 0.0456), (0.0700, 0.0508), (0.0780, 0.0584),
                (0.0860, 0.0662), (0.0940, 0.0716), (0.1020, 0.0727), (0.1120, 0.0727), (0.1224, 0.0738),
                (0.1309, 0.0752), (0.1413, 0.0750), (0.1532, 0.0728), (0.1664, 0.0672), (0.1797, 0.0590),
                (0.1920, 0.0470), (0.2019, 0.0320), (0.2100, 0.0000)],
    # tone: the shadow of the side planes (a flat tone where a plane is turned from the light by more than
    # shade_at); the shadow the brow throws into the eye socket when the light is steep (head lowered): a band
    # under the brow (its top edge: apex x, apex z, curvature; how far it comes down; from which light height
    # it appears and at which it is full); the wedge beside the tip of the nose.
    tone=dict(plane=0.24, shade_at=0.33, dome_at=-0.50, side_pull=1.5, front_pull=1.6,
              dome_from=0.1986, dome_to=0.2095, back_from=0.060, back_to=0.078,
              temple=(0.084, 0.094), temple_hide=0.020,
              socket_top=(0.0020, 0.0219, 5.5), socket_drop=0.0094, socket_ends=(0.0, 0.0040, 0.0212, 0.0220),
              socket_floor=(0.0, -0.0008, 0.158), socket_light=(0.64, 0.78),
              nose_wedge=[(0.0006, 0.0625), (0.0010, 0.0507), (0.0064, 0.0516)]),
)

# The face, drawn in the front view.  Lengths in metres; eye shapes are given for her left eye (x > 0) with
# x measured from the middle of the eye toward the outer corner, z from the eye line.  The right eye mirrors it.
#
# Who she is: quiet, tired and watchful.  The upper lid rests over the top fifth of a tall iris, so opening the
# eye fully is an event (the scare beat); the outer corner sits a little higher than the inner one; a sliver of
# white shows under the iris; the brows are thin, nearly straight, their inner ends a little raised; a mole
# under her left eye.
FACE = dict(
    eye_x=0.0385, eye_z=0.0965,
    upper_lid=[(-0.0215, -0.0042), (-0.0188, 0.0006), (-0.0145, 0.0054), (-0.0085, 0.0092), (-0.0010, 0.0110),
               (0.0065, 0.0108), (0.0130, 0.0089), (0.0180, 0.0058), (0.0215, 0.0026)],
    lower_lid=[(-0.0215, -0.0042), (-0.0170, -0.0080), (-0.0100, -0.0108), (-0.0020, -0.0118), (0.0070, -0.0115),
               (0.0140, -0.0090), (0.0190, -0.0043), (0.0215, 0.0026)],
    iris_rx=0.0108, iris_rz=0.0132, iris_x=-0.0006, iris_z=0.0024,     # an upright oval, a little toward the nose
    pupil_rx=0.0036, pupil_rz=0.0044,
    # the upper lash line: (share of the lid from the inner corner, thickness): it starts as a point well clear
    # of the inner corner, is heaviest over the outer third and runs out into a wing
    lash=[(0.13, 0.0), (0.19, 0.0007), (0.30, 0.0011), (0.50, 0.0020), (0.72, 0.0036), (0.88, 0.0034),
          (1.00, 0.0027)],
    lash_bite=0.0006,                            # how far the lash line overlaps the eye opening
    lash_wing=(0.0054, 0.0013),                  # where the wing ends, from the outer corner
    clumps=[(0.68, 0.0034, 66.0, 0.0013), (0.83, 0.0042, 44.0, 0.0014), (0.955, 0.0036, 24.0, 0.0011)],
    #        (where on the lid, length, angle in degrees, half width at the root)
    lower_line=(0.60, 0.965, 0.00048),           # the lower lid is only drawn near the outer corner
    lower_dash=(0.36, 0.49, 0.00024),            # ... and as a short accent under the iris
    lower_lashes=[(0.78, 0.0019, -64.0, 0.00055), (0.89, 0.0024, -46.0, 0.00060)],
    crease=(0.20, 0.76, 0.0010, 0.0026, 0.00030),   # from, to, gap at the inner end, widest gap, half width
    brow=[(-0.0205, 0.0211), (-0.0120, 0.0223), (-0.0020, 0.0231), (0.0070, 0.0229), (0.0160, 0.0203)],
    brow_w=0.00086,
    far_squash=0.10,                             # how much narrower the far eye is drawn in a three-quarter view
    profile_slide=0.012,                         # how far back along the head the near eye is drawn in profile
    mole=(0.0105, -0.0176, 0.00058),             # under her left eye: x, z from the eye, radius
    nose_tick=[(0.0010, 0.0502), (0.0030, 0.0504), (0.0050, 0.0515)], nose_tick_w=0.00050,
    mouth_z=0.0330, mouth_line_w=0.00090,
    lip_mark=[(-0.0018, 0.0268), (0.0012, 0.0262), (0.0042, 0.0267)], lip_mark_w=0.00042,
)
