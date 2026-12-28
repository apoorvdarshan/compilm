"""look.py OUT.png files... : wave, spectrogram and numbers for a set of sounds, on one time scale per row (seconds in --t)."""
import argparse
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, str(Path(__file__).parent))
from mix import SR, db, kweight, blocks, load, onset, loudest  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument("out"), ap.add_argument("files", nargs="+")
ap.add_argument("--t", type=float, default=2.0), ap.add_argument("--cols", type=int, default=3), ap.add_argument("--from", dest="a", type=float, default=0)
a = ap.parse_args()
W, H, S = 620, 230, 150
rows = -(-len(a.files) // a.cols)
im = Image.new("RGB", (W * a.cols, H * rows), (250, 246, 236))
d = ImageDraw.Draw(im)
font = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", 13)
w = W - 12
for i, f in enumerate(a.files):
    x0, y0 = (i % a.cols) * W + 6, (i // a.cols) * H + 4
    x = load(f)
    full = len(x) / SR
    x = x[int(a.a * SR):int((a.a + a.t) * SR)]
    x = np.concatenate([x, np.zeros((max(0, int(a.t * SR) - len(x)), 2))])
    n, hop = 1024, len(x) // w
    m = np.concatenate([np.zeros(n // 2), x.mean(1), np.zeros(n)])
    e = np.geomspace(50, 18000, S + 1) / SR * n
    img = np.zeros((S, w))
    for c in range(w):
        s = np.abs(np.fft.rfft(m[c * hop:c * hop + n] * np.hanning(n))) / n * 4
        cs = np.concatenate([[0], np.cumsum(s ** 2)])
        lo, hi = np.floor(e[:-1]).astype(int), np.maximum(np.ceil(e[1:]).astype(int), np.floor(e[:-1]).astype(int) + 1)
        img[::-1, c][:] = np.sqrt((cs[np.minimum(hi, len(s))] - cs[lo]) / (hi - lo))
    v = np.clip((db(img) + 100) / 75, 0, 1)[..., None]
    im.paste(Image.fromarray(((1 - v) * np.array([250, 246, 236]) + v * np.array([140, 20, 20])).astype(np.uint8)), (x0, y0 + 18))
    for c in range(w):
        p = np.abs(x[c * hop:(c + 1) * hop]).max()
        d.line([(x0 + c, y0 + 18 + S + 28 - p * 26), (x0 + c, y0 + 18 + S + 28 + p * 26)], fill=(30, 50, 80))
    k = kweight(x)
    ph = np.fft.rfft(x.mean(1))
    fr = np.fft.rfftfreq(len(x), 1 / SR)
    cen = (np.abs(ph) ** 2 * fr).sum() / (np.abs(ph) ** 2).sum()
    d.text((x0, y0), f"{'/'.join(Path(f).parts[-2:])}  {full:.2f}s pk {db(np.abs(x).max()):.0f} L100 {loudest(x):.0f} on {onset(x) / SR:.3f} pk@ {np.abs(x).max(1).argmax() / SR:.3f} cen {cen:.0f}", fill=(20, 20, 30), font=font)
im.save(a.out)
