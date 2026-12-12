"""The character design, as numbers.  Lengths are metres in the head's own frame:
x = her left, -y = the way she faces, z = up, with z = 0 at the tip of the chin."""

HEAD = dict(
    height=0.2008,
    # the outline seen from the front: (half width, height), chin to crown.  Its events, bottom to top: a small
    # chin, a soft jaw corner at mouth height, a nearly straight run up to the cheekbone (the widest point of
    # the face, just under the eye line), a slight hollow at the temple, the skull.
    outline=[(0.0, 0.0), (0.0058, 0.0005), (0.0118, 0.0025), (0.0205, 0.0072), (0.0315, 0.0142),
             (0.0410, 0.0212), (0.0478, 0.0285), (0.0545, 0.0385), (0.0603, 0.0500), (0.0660, 0.0620),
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
    lips=(0.0, 0.0256, 0.0120, 0.0060, 0.0004),
    centre=(0.0, 0.004, 0.1038),         # the middle of the skull, for the smoothed shading normals
    round_normals=0.8,
    ink=dict(jaw=1.0, skull=0.42, nose=0.60, bridge=0.0),       # relative width of the outline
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
    lash_wing=(0.0062, 0.0020),          # how far the lash line runs past the outer corner, and how far up it flicks
    spikes=[(0.60, 0.0022, 58.0, 0.00060), (0.76, 0.0031, 40.0, 0.00075), (0.90, 0.0026, 22.0, 0.00062)],
    lower_line=(0.62, 0.965, 0.00052),   # the lower lid is drawn from .. to (along the lid), half width
    under_dash=(0.36, 0.52, 0.00027),
    lower_lashes=[(0.70, 0.0015, -64.0), (0.82, 0.0019, -50.0), (0.92, 0.0016, -34.0)],
    under_hatch=[(0.26, 0.0022, 0.0019, -112.0), (0.36, 0.0026, 0.0021, -108.0), (0.46, 0.0027, 0.0020, -104.0),
                 (0.56, 0.0025, 0.0017, -100.0)],      # (where, drop under the lid, length, angle)
    crease=(0.20, 0.74, 0.0011, 0.0034, 0.00030),      # from, to, height over the lash at each end, half width
    brow=[(-0.0195, 0.0203), (-0.0080, 0.0226), (0.0055, 0.0232), (0.0200, 0.0212)],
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
    hatch=46.0,                          # radial strokes around the iris
    mole=(-0.0440, 0.0752, 0.00062),     # a beauty mark under the outer third of her right eye: x, z, radius
)
