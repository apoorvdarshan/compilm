#!/usr/bin/env -S uv run --quiet --with pillow python
"""strip: rows of evenly spaced frames from frame folders or clips.  strip.py OUT.jpg [-n 9] [-w 220] SRC[:a:b] ..."""
import sys, glob, re, subprocess, tempfile, os
from PIL import Image, ImageDraw
a = sys.argv[1:]; out = a.pop(0); n, w = 9, 220
for k in ('-n', '-w'):
    if k in a: i = a.index(k); v = int(a[i + 1]); del a[i:i + 2]; n, w = (v, w) if k == '-n' else (n, v)
rows = []
for s in a:
    p = s.split(':'); src = p[0]
    if os.path.isdir(src): f = sorted(x for x in glob.glob(src + '/*') if re.search(r'\d{2,4}\.(png|jpg)$', x))
    else:
        t = tempfile.mkdtemp(); subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-vf', f'scale={w}:-2', t + '/%04d.png']); f = sorted(glob.glob(t + '/*.png'))
    lo, hi = (int(p[1]), int(p[2])) if len(p) > 2 else (0, len(f)); m = min(hi, len(f)) - lo
    r = []
    for k in range(n):
        j = lo + min(m - 1, round(k * (m - 1) / max(1, n - 1)))
        im = Image.open(f[j]).convert('RGB'); im = im.resize((w, round(im.height * w / im.width))); ImageDraw.Draw(im).text((4, 4), str(j), fill='white', stroke_width=2, stroke_fill='black'); r.append(im)
    row = Image.new('RGB', (n * w, r[0].height)); [row.paste(x, (i * w, 0)) for i, x in enumerate(r)]; rows.append(row); print(src, len(f))
o = Image.new('RGB', (n * w, sum(r.height for r in rows))); y = 0
for r in rows: o.paste(r, (0, y)); y += r.height
o.save(out, quality=90)
