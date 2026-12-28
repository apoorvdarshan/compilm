"""contact sheet: sheet.py OUT.jpg WIDTH COLS file..."""
import sys
from PIL import Image, ImageDraw
out, w, cols, fs = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4:]
h = w * 16 // 9
rows = -(-len(fs) // cols)
s = Image.new("RGB", (w * cols, h * rows))
for i, f in enumerate(fs):
    im = Image.open(f).convert("RGB").resize((w, h), Image.LANCZOS)
    ImageDraw.Draw(im).text((6, 4), f[-7:-4], fill=(255, 255, 255), stroke_width=2, stroke_fill=(0, 0, 0))
    s.paste(im, (i % cols * w, i // cols * h))
s.save(out, quality=90)
