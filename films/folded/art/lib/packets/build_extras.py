"""Tag handwriting, shelf plate with its pigeonholes, ivy mask, and the sheets. Run after build.py, from films/folded:
uv run --with numpy --with opencv-python-headless --with pillow python art/lib/packets/build_extras.py"""
import json, sys
from pathlib import Path
import cv2, numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).parent; sys.path.insert(0, str(HERE))

# ---- the handwriting of art/packet_navy.png, flattened to the tag's own rectangle (650 x 1000) with clear paper
im = cv2.imread("art/packet_navy.png")[..., :3]
o, z = np.array([600, 1090]), 3.0                                  # corners measured on a 3x crop of the tag
line = lambda a, b: np.cross([*a, 1], [*b, 1])
def meet(p, q): v = np.cross(p, q); return v[:2] / v[2] / z + o
L, R = line((85, 365), (375, 1120)), line((625, 235), (915, 920))
U, D = line((190, 180), (410, 110)), line((420, 1130), (890, 965))
quad = np.float32([meet(L, U), meet(R, U), meet(R, D), meet(L, D)])
W, H = 650, 1000
flat = cv2.warpPerspective(im, cv2.getPerspectiveTransform(quad, np.float32([[0, 0], [W, 0], [W, H], [0, H]])), (W, H), flags=cv2.INTER_CUBIC)
g = cv2.cvtColor(flat, cv2.COLOR_BGR2GRAY).astype(np.float32)
paper = cv2.GaussianBlur(cv2.morphologyEx(g, cv2.MORPH_CLOSE, np.ones((45, 45))), (0, 0), 12)
a = np.clip((paper - g) / paper * 1.45 - .28, 0, 1)
n, l, st, cen = cv2.connectedComponentsWithStats((a > .25).astype(np.uint8), connectivity=8)
ok = [i for i in range(1, n) if st[i, 4] > 150 and .30 * H < cen[i][1] < .84 * H and .10 * W < cen[i][0] < .93 * W
      and a[l == i].max() > .8 and st[i, 0] > 25 and st[i, 0] + st[i, 2] < W - 25]
keep = cv2.dilate(np.isin(l, ok).astype(np.uint8), np.ones((7, 7), np.uint8))
a = a * keep
ink = np.dstack([np.full((H, W), 38), np.full((H, W), 22), np.full((H, W), 26), a * 255]).astype(np.uint8)     # BGR near-black violet
cv2.imwrite(str(HERE / "tag_text.png"), ink, [cv2.IMWRITE_PNG_COMPRESSION, 9])

# ---- the empty shelf: same frame as art/bg_shelf_packets.png; inside of every pigeonhole: left, top, right, floor
plate = cv2.imread(str(HERE / "raw" / "shelf_empty.png"))[..., :3]
cv2.imwrite(str(HERE / "shelf_empty.png"), plate, [cv2.IMWRITE_PNG_COMPRESSION, 9])
C = [(398, 101, 504, 225), (508, 101, 614, 225), (626, 101, 735, 225), (745, 101, 866, 225), (876, 101, 1003, 225),
     (312, 241, 438, 407), (451, 241, 560, 381), (570, 241, 704, 381), (713, 241, 857, 381), (867, 241, 1005, 381),
     (312, 421, 438, 562), (451, 395, 560, 512), (570, 395, 662, 512), (672, 395, 857, 512), (867, 395, 1005, 512),
     (312, 576, 438, 687), (451, 526, 560, 647), (570, 526, 767, 647), (777, 526, 856, 612), (866, 526, 1005, 612),
     (312, 701, 438, 813), (451, 661, 587, 785), (597, 661, 691, 774), (701, 661, 767, 734), (777, 625, 887, 734), (896, 625, 1005, 734),
     (312, 826, 438, 935), (451, 798, 587, 896), (597, 786, 691, 896), (701, 748, 797, 847), (801, 748, 897, 847), (906, 748, 1005, 847),
     (312, 949, 438, 1036), (451, 910, 560, 1027), (570, 910, 691, 1027), (701, 859, 804, 943), (814, 859, 955, 1003),
     (965, 859, 1007, 943), (965, 955, 1007, 1002),
     (312, 1049, 438, 1143), (451, 1041, 560, 1143), (570, 1041, 691, 1143), (701, 955, 804, 1047), (701, 1060, 804, 1143),
     (814, 1016, 910, 1143), (920, 1016, 1005, 1143),
     (312, 1158, 421, 1272), (431, 1158, 518, 1272), (528, 1158, 626, 1272), (636, 1158, 737, 1272), (746, 1158, 807, 1272),
     (816, 1158, 927, 1272), (936, 1158, 1005, 1272)]
(HERE / "shelf_cells.json").write_text(json.dumps(C))

# ---- ivy in front of the first pigeonholes: 1 = ivy
hsv = cv2.cvtColor(plate, cv2.COLOR_BGR2HSV)
m = ((hsv[..., 0] > 23) & (hsv[..., 0] < 42) & (hsv[..., 1] > 110) & (hsv[..., 2] > 75)).astype(np.uint8)
m[360:] = 0; m[:, 660:] = 0; m[:, :255] = 0
m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
n, l, st, _ = cv2.connectedComponentsWithStats(cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8)))
m = np.isin(l, [i for i in range(1, n) if st[i, 4] > 120]).astype(np.uint8)
m = cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
cv2.imwrite(str(HERE / "shelf_ivy_mask.png"), (cv2.GaussianBlur(m.astype(np.float32), (0, 0), .8) * 255).astype(np.uint8))

# ---- sheets
import packets as P
font = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", 20)
def cell(k, state, size, text=False):
    im = P.load(k, state, text); bg = np.float32([.27, .58, .57])
    r = im[..., :3] * im[..., 3:] + bg * (1 - im[..., 3:])
    return cv2.resize(r, (size, size), interpolation=cv2.INTER_AREA)
def sheet(cells, cols, labels, path, size):
    rows = [np.hstack(cells[i:i + cols]) for i in range(0, len(cells), cols)]
    pic = Image.fromarray((np.vstack(rows) * 255).astype(np.uint8)); d = ImageDraw.Draw(pic)
    for i, t in enumerate(labels): d.text((i % cols * size + 10, i // cols * size + 6), t, font=font, fill=(255, 255, 255))
    pic.save(HERE / path, quality=90)
sheet([cell(n, "open", 300) for n in P.NAMES], 8, [n.replace("_", " ") for n in P.NAMES], "sheet.jpg", 300)
sheet([cell(n, s, 300) for n in P.EYES for s in ("open", "half", "shut")], 6,
      [n.replace("_", " ") + " " + s for n in P.EYES for s in ("open", "half", "shut")], "eyes_sheet.jpg", 300)
