import sys
from PIL import Image
ims = []
for n in ("M01_open", "M01_reverse_skin"):
    im = Image.open(f"art/lib/hands/{n}.png").convert("RGBA"); b = Image.new("RGBA", im.size, (186, 112, 66, 255)); b.alpha_composite(im)
    ims.append(b.convert("RGB").crop((60, 0, 1000, 1560)))
s = Image.new("RGB", (1890, 1560))
for i, t in enumerate(ims): s.paste(t, (i * 950, 0))
s.save(sys.argv[1], quality=93)
