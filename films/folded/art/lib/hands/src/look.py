"""look.py OUT.jpg a.png [b.png...]: drawings side by side over a mid tone and over a checker, to judge cut-outs."""
import sys
from PIL import Image, ImageDraw
out, *fs = sys.argv[1:]
H = 1100
tiles = []
for f in fs:
    im = Image.open(f).convert("RGBA")
    w = round(im.width * H / im.height)
    im = im.resize((w, H), Image.LANCZOS)
    bg = Image.new("RGBA", im.size, (176, 104, 62, 255))
    d = ImageDraw.Draw(bg)
    for y in range(0, H, 40):
        for x in range(0, w, 40):
            if (x // 40 + y // 40) % 2: d.rectangle((x, y, x + 39, y + 39), fill=(96, 150, 150, 255))
    bg.alpha_composite(im); tiles.append(bg.convert("RGB"))
W = sum(t.width for t in tiles) + 12 * (len(tiles) - 1)
s = Image.new("RGB", (W, H), "white"); x = 0
for t in tiles: s.paste(t, (x, 0)); x += t.width + 12
s.save(out, quality=92)
