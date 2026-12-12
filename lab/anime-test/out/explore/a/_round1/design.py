"""The character design, as numbers.  Lengths are metres in the head's own frame:
x = her left, -y = the way she faces, z = up, with z = 0 at the tip of the chin."""

HEAD = dict(
    height=0.215,
    # the outline seen from the front: (half width, height), chin to crown
    outline=[(0.0000, 0.0000), (0.0105, 0.0008), (0.0200, 0.0040), (0.0300, 0.0110), (0.0395, 0.0205),
             (0.0480, 0.0320), (0.0560, 0.0460), (0.0620, 0.0620), (0.0665, 0.0800), (0.0700, 0.1000),
             (0.0745, 0.1260), (0.0755, 0.1480), (0.0720, 0.1700), (0.0620, 0.1890), (0.0470, 0.2030),
             (0.0250, 0.2120), (0.0000, 0.2150)],
    # the profile seen from her left: (y, height) of the front of the head, chin to crown (no nose yet)
    front=[(-0.0700, 0.0000), (-0.0830, 0.0018), (-0.0895, 0.0075), (-0.0905, 0.0140), (-0.0892, 0.0200),
           (-0.0915, 0.0262), (-0.0920, 0.0335), (-0.0903, 0.0420), (-0.0890, 0.0600), (-0.0878, 0.0800),
           (-0.0872, 0.0980), (-0.0898, 0.1150), (-0.0918, 0.1400), (-0.0890, 0.1680), (-0.0760, 0.1920),
           (-0.0480, 0.2080), (-0.0050, 0.2150)],
    # ... and of the back: under the jaw, the base of the skull, the back of the head
    back=[(-0.0700, 0.0000), (-0.0520, 0.0030), (-0.0300, 0.0095), (-0.0080, 0.0185), (0.0150, 0.0300),
          (0.0400, 0.0440), (0.0640, 0.0620), (0.0830, 0.0850), (0.0935, 0.1120), (0.0960, 0.1400),
          (0.0900, 0.1690), (0.0730, 0.1940), (0.0430, 0.2100), (-0.0050, 0.2150)],
    # where along the depth the head is widest (0 = front, 1 = back), and how square the sections are
    widest=[(0.00, 0.55), (0.04, 0.62), (0.10, 0.60), (0.215, 0.52)],
    square_front=[(0.00, 2.1), (0.018, 2.4), (0.034, 3.0), (0.058, 3.7), (0.080, 3.6), (0.097, 3.4),
                  (0.118, 3.0), (0.150, 2.6), (0.215, 2.0)],
    square_back=[(0.00, 2.0), (0.06, 2.1), (0.215, 2.0)],
    # the nose: a small sharp wedge.  (height, how far it stands out, half width)
    nose=[(0.1000, 0.0000, 0.0040), (0.0860, 0.0030, 0.0042), (0.0700, 0.0080, 0.0050), (0.0580, 0.0125, 0.0062),
          (0.0520, 0.0142, 0.0068), (0.0485, 0.0118, 0.0072), (0.0452, 0.0040, 0.0068), (0.0430, 0.0000, 0.0058)],
    nose_sharp=1.35,
    # soft forms: (x, z, radius x, radius z, push outward)
    socket=(0.0355, 0.0975, 0.0260, 0.0170, -0.0026),
    cheek=(0.0460, 0.0600, 0.0260, 0.0250, 0.0030),
    temple=(0.0640, 0.1010, 0.0150, 0.0200, -0.0030),
    lips=(0.0000, 0.0305, 0.0170, 0.0090, 0.0012),
    centre=(0.0, 0.004, 0.112),          # the middle of the skull, for the smoothed shading normals
    round_normals=0.80,
)

# The face, drawn in the front view.  Lengths in metres; eye shapes are given for her left eye (x > 0) with
# x measured from the middle of the eye toward the outer corner, z from the eye line.  The right eye mirrors it.
FACE = dict(
    eye_x=0.0355, eye_z=0.0965,
    upper_lid=[(-0.0200, -0.0034), (-0.0160, 0.0040), (-0.0078, 0.0112), (0.0030, 0.0128), (0.0124, 0.0104),
               (0.0180, 0.0050), (0.0200, 0.0010)],
    lower_lid=[(-0.0200, -0.0034), (-0.0138, -0.0075), (-0.0024, -0.0100), (0.0090, -0.0094), (0.0165, -0.0056),
               (0.0200, 0.0008)],
    iris_r=0.0114, iris_z=0.0022, pupil_r=0.0040,
    lash_inner=0.0006, lash_outer=0.0034,        # thickness of the upper lash line, inner corner and outer third
    lash_bite=0.0007,                            # how far the lash line overlaps the eye opening
    lash_wing=(0.0048, -0.0004),                 # how far the lash line runs past the outer corner
    spikes=[(0.78, 0.0032, 40.0), (0.89, 0.0036, 28.0), (0.985, 0.0030, 10.0)],   # (where, length, angle deg)
    lower_line=(0.48, 1.00, 0.00042),
    crease=(0.10, 0.82, 0.0030, 0.00032),        # from, to, height above the lid, half width
    brow=[(-0.0215, 0.0192), (-0.0090, 0.0214), (0.0070, 0.0216), (0.0225, 0.0180)],
    brow_w=0.0014,
    nose_mark=[(-0.0030, 0.0472), (0.0000, 0.0461), (0.0030, 0.0472)], nose_mark_w=0.00058,
    mouth_z=0.0310, mouth_w=0.0138, mouth_line_w=0.00080,
    lip_mark=[(-0.0040, 0.0247), (0.0000, 0.0241), (0.0040, 0.0247)], lip_mark_w=0.00036,
)
