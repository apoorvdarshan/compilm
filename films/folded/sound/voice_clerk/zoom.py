"""Close look at cut candidates: zoom.py out.png file:start:end ...  Wave, fine spectrogram 0-8 kHz, pitch line, formants, envelope shape."""
import sys, numpy as np, librosa
from PIL import Image, ImageDraw
from look import load, SR
rows = []
for a in sys.argv[2:]:
    p, t0, t1 = a.rsplit(":", 2); t0, t1 = float(t0), float(t1)
    x = load(p)[int(t0 * SR):int(t1 * SR)]
    h = 120; W = 1400; H = 260
    S = 20 * np.log10(np.abs(librosa.stft(x, n_fft=512, win_length=300, hop_length=h))[:172] + 1e-5)
    im = Image.fromarray((np.clip((S + 55) / 75, 0, 1)[::-1] * 255).astype(np.uint8)).resize((W, H)).convert("RGB")
    d = ImageDraw.Draw(im); n = len(x)
    f0, v, pr = librosa.pyin(x, fmin=110, fmax=600, sr=SR, frame_length=1024, hop_length=h)
    pts = [(i * h / n * W, H - f / 1000 * H) for i, f in enumerate(f0) if v[i] and f == f]     # pitch: full height = 1 kHz
    for q in pts: d.ellipse([q[0] - 2, q[1] - 2, q[0] + 2, q[1] + 2], fill=(255, 80, 80))
    w = Image.new("RGB", (W, 70), (20, 20, 30)); dw = ImageDraw.Draw(w); m = abs(x).max()
    for i in range(W):
        s = x[i * n // W:(i + 1) * n // W + 1]; dw.line([(i, 35 - s.max() / m * 33), (i, 35 - s.min() / m * 33)], fill=(120, 200, 255))
    e = np.sqrt(np.convolve(x ** 2, np.ones(480) / 480, "same")); pk = e.argmax() / n
    c = np.cumsum(e ** 2); t10, t90 = np.searchsorted(c, c[-1] * .1) / SR, np.searchsorted(c, c[-1] * .9) / SR
    X = np.abs(np.fft.rfft(x)) ** 2; fr = np.fft.rfftfreq(n, 1 / SR); hf = 10 * np.log10(X[(fr > 4000)].sum() / X[(fr > 200) & (fr < 4000)].sum())
    # formants from the middle of the sound
    y = librosa.resample(x, orig_sr=SR, target_sr=11000); F = []
    for k in range(int(len(y) * .25), int(len(y) * .7) - 330, 110):
        s = y[k:k + 330] * np.hamming(330); s = np.append(s[0], s[1:] - .95 * s[:-1])
        try: r = np.roots(librosa.lpc(s, order=12))
        except Exception: continue
        r = r[r.imag > 0]; fq = np.angle(r) * 11000 / 2 / np.pi; bw = -11000 / np.pi * np.log(abs(r))
        z = sorted(f for f, b in zip(fq, bw) if 250 < f < 4500 and b < 500)
        if len(z) > 2: F.append(z[:3])
    F = np.median(F, 0) if F else np.zeros(3)
    fv = np.array([f for i, f in enumerate(f0) if v[i] and f == f])
    print(f"{p.split('/')[-1]:18s} {t0:6.2f}-{t1:6.2f} peak at {pk*100:3.0f}% t10 {t10:.2f} t90 {t90:.2f} HF {hf:6.1f} dB  F1-3 {F[0]:4.0f} {F[1]:4.0f} {F[2]:4.0f}  voiced {len(fv)*h/SR:.2f}s"
          + (f" pitch {np.median(fv[:5]):.0f} min {fv.min():.0f} end {np.median(fv[-5:]):.0f}" if len(fv) > 9 else ""))
    c = Image.new("RGB", (W, H + 90), (40, 40, 40)); c.paste(w, (0, 18)); c.paste(im, (0, 90)); ImageDraw.Draw(c).text((4, 3), a, fill=(255, 255, 255)); rows.append(c)
o = Image.new("RGB", (1400, 350 * len(rows)))
for i, r in enumerate(rows): o.paste(r, (0, 350 * i))
o.save(sys.argv[1])
