"""Measure the finished openings, since nobody can hear them here. usage: check.py SHEET.jpg REPORT.md a.wav b.wav ...

What each column answers:
  first     ms until the sound is within 12 dB of its loudest 50 ms (does the first frame already have sound?)
  0-4f      loudness of the first four frames against the loudest 400 ms (is the thumb met at once?)
  phone     loudest 400 ms after a phone speaker (nothing under 400 Hz, nothing above 11 kHz), and what was lost
  jump      largest drop in level between neighbouring 2-frame windows inside frames 4-40: the moment that surprises
  mono      level change when left and right are added (0 = nothing cancels)
  over bed  how far the opening stands above the bed alone, measured in 1-8 kHz, the ear's most sensitive octaves
"""
import sys, numpy as np
from pathlib import Path
from scipy import signal as sg
sys.path.insert(0, str(Path(__file__).parent)); import snd
SR, FR = 48000, 2000
K = [([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585]), ([1., -2., 1.], [1, -1.99004745483398, .99007225036621])]
def power(x):
    for b, a in K: x = sg.lfilter(b, a, x, axis=0)
    return (x ** 2).sum(1)
def win(p, n, h): c = np.cumsum(np.r_[0, p]); i = np.arange(0, len(p) - n + 1, h); return -.691 + 10 * np.log10((c[i + n] - c[i]) / n + 1e-12)
def phone(x): return sg.sosfilt(sg.butter(4, [400, 11000], "band", fs=SR, output="sos"), x, axis=0)
rows, items = [], []
for f in sys.argv[3:]:
    x = snd.read(f, 2); p = power(x); m = win(p, 19200, 480).max(); s = win(p, 2400, 240); first = np.argmax(s > s.max() - 12) * 5
    head = -.691 + 10 * np.log10(p[:4 * FR].mean() + 1e-12) - m; pm = win(power(phone(x)), 19200, 480).max()
    fw = win(p, 2 * FR, FR); d = np.diff(fw[4:40:1]); j = int(np.argmin(d)); mono = snd.db(np.sqrt((x.mean(1) ** 2).mean())) - snd.db(np.sqrt((x ** 2).mean()))
    fx = Path(f).with_name(Path(f).stem + "_fx.wav"); ob = ""
    if fx.exists():
        b = x - snd.read(fx, 2)[:len(x)]; q = sg.butter(4, [1000, 8000], "band", fs=SR, output="sos"); ob = f"{snd.db(np.sqrt((sg.sosfilt(q, x, axis=0) ** 2).mean())) - snd.db(np.sqrt((sg.sosfilt(q, b, axis=0) ** 2).mean())):.0f} dB"
    up = sg.resample_poly(x, 4, 1, axis=0)
    rows.append(f"| {Path(f).stem} | {len(x)} | {first} ms | {head:+.1f} dB | {m:.1f} | {snd.db(np.abs(up).max()):.1f} | {pm:.1f} ({pm - m:+.1f}) | f{4 + j}: {d[j]:.0f} dB | {mono:+.1f} dB | {ob} |")
    items.append((f"{Path(f).stem}   lines = frames 0,10,20,30,40,50", x, [k * FR / SR for k in range(0, 60, 10)]))
snd.sheet(items, sys.argv[1], cols=1, w=1200, h=230, rngdb=75)
t = "| file | samples | first | 0-4f | loudest 400 ms, LUFS | true peak, dBTP | on a phone | jump | mono | over bed |\n|---|---|---|---|---|---|---|---|---|---|\n" + "\n".join(rows)
Path(sys.argv[2]).write_text(t + "\n"); print(t)
