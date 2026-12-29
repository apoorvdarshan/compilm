"""Measure and draw takes: python look.py out.png a.mp3 b.mp3 ...  Prints every sound event (start, length, level, pitch, voiced share)."""
import subprocess, sys
import numpy as np, librosa
from PIL import Image, ImageDraw
SR = 24000
def load(p):
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True)
    return np.frombuffer(r.stdout, np.float32).copy()
def events(x, floor=-52, gap=0.18, least=0.05):
    h = SR // 100
    n = len(x) // h
    e = 20 * np.log10(np.sqrt((x[:n * h].reshape(n, h) ** 2).mean(1)) + 1e-7)
    on = np.flatnonzero(e > floor)
    out = []
    for i in on:
        if out and i - out[-1][1] <= gap * 100: out[-1][1] = i
        else: out.append([i, i])
    return [(a / 100, (b + 1) / 100) for a, b in out if (b + 1 - a) / 100 >= least], e
def describe(x, a, b):
    s = x[int(a * SR):int(b * SR)]
    f0, v, _ = librosa.pyin(np.pad(s, 1024), fmin=90, fmax=700, sr=SR, frame_length=1024, hop_length=240)
    f = f0[v & ~np.isnan(f0)]
    S = np.abs(librosa.stft(s, n_fft=1024, hop_length=240)) ** 2
    c = (S.sum(1) * np.linspace(0, SR / 2, S.shape[0])).sum() / S.sum()
    rms = 20 * np.log10(np.sqrt((s ** 2).mean()) + 1e-9); pk = 20 * np.log10(abs(s).max() + 1e-9)
    p = f"f0 {f[:3].mean():.0f}->{np.median(f):.0f}->{f[-3:].mean():.0f}" if len(f) > 3 else "unvoiced"
    return f"{a:6.2f}-{b:6.2f} len {b-a:5.2f} rms {rms:6.1f} pk {pk:6.1f} voiced {np.mean(v)*100:3.0f}% {p:22s} centroid {c:5.0f}"
if __name__ == "__main__":
    rows = []
    for p in sys.argv[2:]:
        x = load(p); ev, e = events(x)
        print(f"\n{p.split('/')[-1]}  {len(x)/SR:.2f}s  floor {np.percentile(e, 5):.0f} dB")
        for a, b in ev: print("  ", describe(x, a, b))
        S = librosa.power_to_db(librosa.feature.melspectrogram(y=x, sr=SR, n_fft=1024, hop_length=240, n_mels=96, fmax=12000), ref=1.0)
        g = np.clip((S + 60) / 80, 0, 1)[::-1]
        w = max(300, int(len(x) / SR * 130))
        im = Image.fromarray((g * 255).astype(np.uint8)).resize((w, 150))
        c = Image.new("L", (1500, 172), 30); c.paste(im, (0, 20)); d = ImageDraw.Draw(c)
        d.text((4, 4), p.split("/")[-1], fill=255)
        for t in range(int(len(x) / SR) + 1): d.line([(t * 130, 166), (t * 130, 172)], fill=255)
        rows.append(c)
    out = Image.new("L", (1500, 172 * len(rows)))
    for i, r in enumerate(rows): out.paste(r, (0, i * 172))
    out.save(sys.argv[1])
