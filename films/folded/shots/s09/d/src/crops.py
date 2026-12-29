"""crops.py OUT.jpg DIR f:x:y ...   500x750 crops at full size, four to a row"""
import sys
from PIL import Image
out, d, items = sys.argv[1], sys.argv[2], sys.argv[3:]
s = Image.new("RGB", (2000, 750 * -(-len(items) // 4)))
for i, it in enumerate(items):
    f, x, y = map(int, it.split(":"))
    s.paste(Image.open(f"{d}/f_{f:03d}.png").convert("RGB").crop((x, y, x + 500, y + 750)), (i % 4 * 500, i // 4 * 750))
s.save(out, quality=92)
