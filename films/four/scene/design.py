"""The character design, as numbers.  Lengths are metres in the head's own frame:
x = her left, -y = the way she faces, z = up, with z = 0 at the tip of the chin."""

HEAD = dict(
    height=0.2008,
    # the outline seen from the front: (half width, height), chin to crown.  Its events, bottom to top: a small
    # chin, a soft jaw corner at mouth height, a nearly straight run up to the cheekbone (the widest point of
    # the face, just under the eye line), a slight hollow at the temple, the skull.
    outline=[(0.0, 0.0), (0.0042, 0.0005), (0.0086, 0.0024), (0.0132, 0.0060), (0.0205, 0.0112),
             (0.0300, 0.0172), (0.0392, 0.0232), (0.0466, 0.0300), (0.0530, 0.0392), (0.0590, 0.0500),
             (0.0650, 0.0618),
             (0.0700, 0.0715), (0.0722, 0.0800), (0.0730, 0.0885), (0.0740, 0.0990), (0.0760, 0.1158),
             (0.0768, 0.1340), (0.0735, 0.1550), (0.0640, 0.1740), (0.0480, 0.1885), (0.0255, 0.1978),
             (0.0, 0.2008)],
    # the profile seen from her left: (y, height) of the front of the head, chin to crown (no nose yet)
    front=[(-0.0690, 0.0), (-0.0800, 0.0014), (-0.0862, 0.0055), (-0.0878, 0.0105), (-0.0868, 0.0158),
           (-0.0892, 0.0218), (-0.0900, 0.0286), (-0.0886, 0.0368), (-0.0882, 0.0554), (-0.0874, 0.0735),
           (-0.0866, 0.0898), (-0.0894, 0.1058), (-0.0890, 0.1298), (-0.0830, 0.1540), (-0.0700, 0.1740),
           (-0.0500, 0.1890), (-0.0240, 0.1980), (0.0080, 0.2008)],
    # ... and of the back: under the jaw, the base of the skull, the back of the head
    back=[(-0.0690, 0.0), (-0.0520, 0.0029), (-0.0300, 0.0091), (-0.0080, 0.0177), (0.0150, 0.0286),
          (0.0380, 0.0420), (0.0580, 0.0583), (0.0740, 0.0793), (0.0820, 0.1038), (0.0830, 0.1298),
          (0.0775, 0.1568), (0.0660, 0.1760), (0.0480, 0.1900), (0.0290, 0.1982), (0.0080, 0.2008)],
    # where along the depth the head is widest (0 = front, 1 = back), and how square the sections are
    widest=[(0.0, 0.55), (0.0382, 0.62), (0.0958, 0.60), (0.2008, 0.52)],
    square_front=[(0.0, 2.1), (0.0115, 2.3), (0.0267, 2.7), (0.0478, 3.3), (0.0707, 3.7), (0.0888, 3.6),
                  (0.1098, 3.1), (0.1408, 2.6), (0.2008, 2.0)],
    square_back=[(0.0, 2.0), (0.0573, 2.1), (0.2008, 2.0)],
    # the nose: a small sharp wedge.  (height, how far it stands out, half width)
    nose=[(0.0918, 0.0, 0.0050), (0.0802, 0.0016, 0.0056), (0.0669, 0.0048, 0.0068), (0.0570, 0.0086, 0.0082),
          (0.0528, 0.0102, 0.0088), (0.0500, 0.0106, 0.0092), (0.0478, 0.0098, 0.0094), (0.0460, 0.0072, 0.0093),
          (0.0445, 0.0038, 0.0090), (0.0431, 0.0010, 0.0084), (0.0420, 0.0, 0.0080)],
    nose_sharp=1.55,
    # soft forms: (x, z, radius x, radius z, push outward)
    socket=(0.0345, 0.0893, 0.0260, 0.0170, -0.0032),
    cheek=(0.0500, 0.0600, 0.0240, 0.0260, 0.0030),
    temple=(0.0655, 0.0895, 0.0120, 0.0130, -0.0014),
    lips=(0.0, 0.0256, 0.0120, 0.0060, 0.0),
    centre=(0.0, 0.004, 0.1038),         # the middle of the skull, for the smoothed shading normals
    round_normals=0.8,
    ink=dict(jaw=1.0, skull=0.42, nose=0.60, bridge=0.0, lit=0.55),   # relative width of the outline
    # the shadow-side plane of the cheek, a flat tone with one corner: x beyond a line that runs from the outer
    # end of the brow down to the corner and back out to the jaw.  (x, z) of brow end, corner, jaw
    cheek_plane=[(0.0640, 0.1100), (0.0530, 0.0560), (0.0560, 0.0270)],
    cheek_tone=0.20,
)

# The face, drawn in the front view.  Lengths in metres; eye shapes are given for her left eye (x > 0) with
# x measured from the middle of the eye toward the outer corner, z from the eye line.  The right eye mirrors it.
FACE = dict(
    eye_x=0.0345,
    eye_z=0.0883,
    upper_lid=[(-0.0190, -0.0032), (-0.0157, 0.0032), (-0.0090, 0.0096), (-0.0010, 0.0118), (0.0086, 0.0106),
               (0.0152, 0.0068), (0.0190, 0.0026)],
    lower_lid=[(-0.0190, -0.0032), (-0.0133, -0.0070), (-0.0028, -0.0092), (0.0076, -0.0086), (0.0152, -0.0042),
               (0.0190, 0.0026)],
    iris_r=0.0106,
    iris_z=0.0034,
    pupil_r=0.0034,
    lash_outer=0.0034,                   # greatest thickness of the upper lash line (at three quarters of the lid)
    lash_bite=0.0008,                    # how far the lash line overlaps the eye opening
    lash_wing=(0.0056, 0.0012),          # how far the lash line runs past the outer corner, and how far it rises
    # wedges of lashes on the lash line: where, length, angle, half width at the base, and the level of detail
    # from which each is drawn (0: always; 1: in the extreme close-up only)
    spikes=[(0.60, 0.0022, 58.0, 0.00060, 0.0), (0.76, 0.0031, 40.0, 0.00075, 0.0), (0.90, 0.0026, 22.0, 0.00062, 0.0),
            (0.46, 0.0016, 68.0, 0.00050, 1.0), (0.68, 0.0027, 50.0, 0.00062, 1.0), (0.83, 0.0030, 31.0, 0.00066, 1.0),
            (0.96, 0.0021, 14.0, 0.00055, 1.0)],
    lower_line=(0.62, 0.965, 0.00052),   # the lower lid is drawn from .. to (along the lid), half width
    under_dash=(0.36, 0.52, 0.00027),
    lower_lashes=[(0.70, 0.0015, -64.0), (0.82, 0.0019, -50.0), (0.92, 0.0016, -34.0)],
    # fine strokes under the eye, close to the lid and under its inner half: (where, drop, length, angle).
    # Not the same on the two sides.
    under_hatch_L=[(0.16, 0.0010, 0.0012, -118.0), (0.23, 0.0011, 0.0017, -116.0), (0.30, 0.0012, 0.0021, -114.0),
                   (0.37, 0.0012, 0.0016, -112.0), (0.45, 0.0013, 0.0013, -110.0)],
    under_hatch_R=[(0.14, 0.0010, 0.0010, -118.0), (0.20, 0.0011, 0.0015, -117.0), (0.27, 0.0012, 0.0020, -115.0),
                   (0.33, 0.0012, 0.0022, -113.0), (0.40, 0.0013, 0.0016, -111.0), (0.48, 0.0013, 0.0011, -109.0)],
    crease=(0.20, 0.74, 0.0011, 0.0034, 0.00030),      # from, to, height over the lash at each end, half width
    brow=[(-0.0195, 0.0213), (-0.0080, 0.0230), (0.0055, 0.0231), (0.0200, 0.0208)],
    brow_w=0.00085,
    nose_mark=[(0.0002, 0.0437), (0.0024, 0.0432), (0.0046, 0.0443)],
    nose_mark_w=0.00050,
    nose_wedge=(0.0020, 0.0445, 0.0040, 0.0056),       # x, z, width, height of the tone beside the tip
    nose_tone=0.0,                       # ... which proved too small to read as tone: off
    lip_tone_k=0.0,                      # the same for the tone under the lip
    mouth_z=0.0256,
    mouth_line_w=0.00075,
    lip_mark=[(-0.0026, 0.0194), (0.0012, 0.0188), (0.0050, 0.0194)],
    lip_mark_w=0.00034,
    lip_tone=(0.0012, 0.0187, 0.0037, 0.0016),         # x, z, half width, height of the tone under the lip
    far_eye_shift=0.0060,                # in a three-quarter view the far eye is drawn nearer the nose
    far_eye_squeeze=0.14,                # ... and narrower
    hatch=80.0, hatch_cover=0.36,        # radial strokes around the iris, and the share of the ring they ink
    hood_rest=-0.12, hood_wide=0.44,     # the edge of the ink under the lid, in iris radii above its middle
    ring_gap=18.0,                       # degrees left open in the iris ring, at seven o'clock
    window=(0.19, 0.30),                 # half width and half height of the window highlight, in iris radii
    mole=(-0.0440, 0.0752, 0.00062),     # a beauty mark under the outer third of her right eye: x, z, radius
)

# The hair.  Fringe clumps are given in the front view: (x of the root, x of the tip, height of the tip, half width,
# layer).  Heights are in the head's frame: the brows are at about 0.110, the top of the lashes at 0.103.
HAIR = dict(
    cap=0.0105,                          # thickness of the hair over the skull
    hairline_front=0.150, hairline_ear=0.046, hairline_nape=0.040, cap_drop=0.030,
    fringe_root=0.186, fringe_bend=0.0035, fringe_hover=0.0075, fringe_stiff=0.130,
    fringe=[(-0.040, -0.066, 0.090, 0.0105, 2), (-0.036, -0.058, 0.101, 0.0100, 0), (-0.031, -0.047, 0.108, 0.0105, 1),
            (-0.025, -0.034, 0.113, 0.0100, 0), (-0.018, -0.022, 0.118, 0.0095, 2), (-0.011, -0.011, 0.116, 0.0095, 1),
            (-0.004, -0.001, 0.101, 0.0100, 3), (0.003, 0.010, 0.117, 0.0095, 0), (0.010, 0.021, 0.119, 0.0095, 2),
            (0.017, 0.033, 0.114, 0.0100, 1), (0.024, 0.045, 0.109, 0.0105, 0), (0.031, 0.056, 0.111, 0.0100, 2),
            (0.036, 0.064, 0.100, 0.0100, 1), (0.040, 0.068, 0.089, 0.0105, 3)],
    # side locks: (angle from the front, height of the root, x and y where it hangs, height of its tip, half width)
    side_locks=[(62.0, 0.100, 0.0725, -0.034, -0.170, 0.0170), (78.0, 0.092, 0.0830, -0.008, -0.130, 0.0150),
                (49.0, 0.118, 0.0690, -0.050, 0.012, 0.0085)],
    # the long hair: (angle from the front, height of the tip, half width)
    back=[(104.0, -0.300, 0.026), (130.0, -0.345, 0.030), (160.0, -0.320, 0.032),
          (-162.0, -0.350, 0.032), (-132.0, -0.315, 0.030), (-106.0, -0.335, 0.026)],
    # loose strands on the fringe: front-view points (x, z, extra lift), radius, sway
    strands=[([(0.002, 0.190, 0.0), (0.005, 0.160, 0.004), (0.001, 0.128, 0.008), (0.004, 0.106, 0.009)],
              0.00055, 0.0012)],
    # loose strands hanging free: points in the head's frame, radius, sway.  The first is the one that moves in
    # the stillness of the first shot: it hangs clear of the side lock on her right
    loose=[([(-0.066, -0.052, 0.128), (-0.080, -0.060, 0.092), (-0.089, -0.058, 0.045), (-0.092, -0.054, -0.010),
             (-0.090, -0.052, -0.060), (-0.086, -0.052, -0.105)], 0.00095, 0.0070),
           ([(0.070, -0.046, 0.120), (0.083, -0.050, 0.085), (0.088, -0.046, 0.045), (0.087, -0.044, 0.010)],
            0.00070, 0.0030)],
    # white pen strokes on the black: (clump, how far off its middle, from, to along its length), and their half width
    hair_lines=[('fringe1', -0.45, 0.18, 0.72), ('fringe2', 0.30, 0.25, 0.80), ('fringe3', -0.50, 0.15, 0.62),
                ('fringe4', 0.40, 0.22, 0.66), ('fringe6', -0.35, 0.20, 0.84), ('fringe6', 0.45, 0.30, 0.70),
                ('fringe8', -0.40, 0.18, 0.64), ('fringe9', 0.35, 0.24, 0.74), ('fringe10', -0.50, 0.16, 0.70),
                ('fringe11', 0.30, 0.26, 0.82), ('fringe12', -0.40, 0.20, 0.66),
                ('lockL0', -0.50, 0.30, 0.78), ('lockL0', 0.35, 0.42, 0.90), ('lockR0', 0.50, 0.28, 0.74),
                ('lockR0', -0.30, 0.45, 0.92), ('lockL1', 0.20, 0.35, 0.80), ('lockR1', -0.25, 0.32, 0.76)],
    hair_line_w=0.00034,
    # the mass of the long hair: a sheet round the back from this angle to that, in this many columns, down to here
    curtain=(80.0, 280.0, 37), curtain_end=-0.340,
)
