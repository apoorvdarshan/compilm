#!/usr/bin/env python3
"""Contact sheet of rendered stills, labelled with frame, time and shot.
    python3 tools/sheet.py out/stills out/stills_sheet.jpg [cols]
"""
import os
import sys
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SHOTS = [('S1_night', 0.0), ('S2_satellite', 8.0), ('S3_dish', 16.0), ('S4_first', 22.0), ('S5_spread', 30.0), ('S6_last', 40.0),
         ('S7_alone', 47.0), ('S8_search', 58.0), ('S9_sunset', 64.0), ('S10_light', 74.0), ('S11_title', 80.0)]

src, dst = sys.argv[1], sys.argv[2]
cols = int(sys.argv[3]) if len(sys.argv) > 3 else 2
files = sorted(f for f in os.listdir(src) if f.endswith('.png'))
ims = [Image.open(os.path.join(src, f)).convert('RGB') for f in files]
w, h = ims[0].size
rows = (len(ims) + cols - 1) // cols
sheet = Image.new('RGB', (cols * w, rows * h), (40, 40, 40))
d = ImageDraw.Draw(sheet)
for i, (f, im) in enumerate(zip(files, ims)):
    x, y = (i % cols) * w, (i // cols) * h
    sheet.paste(im, (x, y))
    if f[1:6].isdigit():
        fr = int(f[1:6])
        t = (fr - 1) / 24.0
        shot = [n for n, a in SHOTS if a <= t][-1]
        label = f'{fr}  {t:.1f}s  {shot}'
    else:
        label = f[:-4]
    d.text((x + 6, y + 4), label, fill=(255, 255, 0))
sheet.save(dst, quality=90)
print(dst, sheet.size)
