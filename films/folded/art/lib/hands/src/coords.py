"""coords.py OUT.jpg NAME...: drawings with a 100 px ruler grid, and the points of anchors.json if it exists."""
import json, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
L = Path("art/lib/hands"); out, *names = sys.argv[1:]
A = json.loads((L / "anchors.json").read_text()) if (L / "anchors.json").exists() else {}
k = .62; tiles = []
f = ImageFont.load_default(15)
for n in names:
    im = Image.open(L / f"{n}.png").convert("RGBA"); bb = im.getchannel("A").getbbox()
    b = Image.new("RGBA", im.size, (205, 150, 110, 255)); b.alpha_composite(im); b = b.convert("RGB").resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    d = ImageDraw.Draw(b)
    for v in range(0, 2048, 100):
        c = (0, 70, 200) if v % 500 == 0 else (90, 140, 220)
        if v < 1152: d.line((v * k, 0, v * k, b.height), fill=c, width=1); d.text((v * k + 2, 2), str(v), fill=(0, 0, 120), font=f)
        d.line((0, v * k, b.width, v * k), fill=c, width=1); d.text((2, v * k + 1), str(v), fill=(0, 0, 120), font=f)
    for p, (x, y) in A.get(n, {}).items():
        d.ellipse((x * k - 6, y * k - 6, x * k + 6, y * k + 6), outline=(255, 0, 200), width=3); d.text((x * k + 8, y * k - 8), p, fill=(200, 0, 120), font=f, stroke_width=2, stroke_fill="white")
    d.text((90, b.height - 22), f"{n} {bb}", fill="black", font=f); tiles.append(b)
s = Image.new("RGB", (sum(t.width for t in tiles) + 6 * len(tiles), tiles[0].height), "white"); x = 0
for t in tiles: s.paste(t, (x, 0)); x += t.width + 6
s.save(out, quality=88)
