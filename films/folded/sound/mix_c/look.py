#!/usr/bin/env python3
"""See sounds instead of hearing them: a table and a contact sheet of spectrograms with the loudness line.
  uv run --with numpy --with scipy --with pillow python sound/mix_c/look.py out.png file [file...]"""
import os, sys
import numpy as np
from scipy import signal
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mix as M

out, files = sys.argv[1], sys.argv[2:]
W, H, C = 470, 190, 4
im = Image.new("RGB", (W * C, H * ((len(files) + C - 1) // C)), (16, 16, 20)); d = ImageDraw.Draw(im)
fr = np.geomspace(60, 16000, 120)[::-1]
print(f"{'file':52} {'sec':>5} {'peak':>6} {'loud':>6} {'mean':>6} {'on':>6} {'top':>6} {'end':>6} {'cent':>6} {'flat':>5} {'pitch':>6}  gusts")
for i, p in enumerate(files):
    x = M.load(p); L = M.loud_curve(x, .05); n = len(x)
    act = L > L.max() - 30
    f, t, S = signal.stft(x.mean(1), M.SR, nperseg=1024, noverlap=1024 - max(64, min(768, n // 440)))
    A = np.abs(S); P = (A ** 2).sum(1); cen = (P * f).sum() / P.sum()
    j = int(np.argmax(L)); seg = x[max(0, j - 4800):j + 4800].mean(1) * np.hanning(len(x[max(0, j - 4800):j + 4800]))
    F = np.abs(np.fft.rfft(seg, 65536)); b = slice(int(60 / 48000 * 65536), int(6000 / 48000 * 65536)); flat = np.exp(np.log(F[b] ** 2 + 1e-12).mean()) / (F[b] ** 2).mean()
    pit = (b.start + int(np.argmax(F[b]))) * 48000 / 65536
    # separate events: loudness rises over -18 of the top after a gap
    a2 = L > L.max() - 18; e = np.nonzero(np.diff(a2.astype(int)) == 1)[0] / M.SR; e2 = np.nonzero(np.diff(a2.astype(int)) == -1)[0] / M.SR
    ev = []
    for q in e:
        if not ev or q - ev[-1] > .12: ev.append(q)
    print(f"{p[-52:]:52} {n / M.SR:5.2f} {20 * np.log10(np.abs(x).max() + 1e-9):6.1f} {L.max():6.1f} {M.integrated(x):6.1f} {M.onset(x) / M.SR:6.2f} {j / M.SR:6.2f} {(np.nonzero(act)[0][-1] if act.any() else 0) / M.SR:6.2f} {cen:6.0f} {flat:5.2f} {pit:6.0f}  {' '.join(f'{q:.2f}' for q in ev[:14])}")
    G = 20 * np.log10(A[np.searchsorted(f, fr).clip(0, len(f) - 1)] + 1e-7); G = np.clip((G - G.max() + 62) / 62, 0, 1)
    sp = Image.fromarray((np.stack([G ** .8, G ** 1.5, .2 + .5 * G ** 3], 2) * 255).astype("uint8")).resize((W - 8, 120))
    ox, oy = (i % C) * W, (i // C) * H
    im.paste(sp, (ox, oy + 16)); d.text((ox + 2, oy + 2), f"{'/'.join(p.split('/')[-3:])}  {n / M.SR:.2f}s", fill=(255, 255, 255))
    v = L[np.linspace(0, n - 1, W - 8).astype(int)]
    d.line([(ox + k, oy + 186 - np.clip(q - L.max() + 45, 0, 45)) for k, q in enumerate(v)], fill=(255, 205, 90))
    for s in range(1, int(n / M.SR) + 1):
        d.line([(ox + s / (n / M.SR) * (W - 8), oy + 130), (ox + s / (n / M.SR) * (W - 8), oy + 136)], fill=(255, 255, 255))
im.save(out)
