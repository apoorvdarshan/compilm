# /// script
# dependencies = ["numpy", "scipy", "soundfile", "pillow"]
# ///
"""look.py OUT.png a.mp3 b.wav ...: spectrogram (80 Hz-20 kHz, log), waveform and numbers for each file, so sound can be judged by eye."""
import subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import signal as s
SR = 48000
def load(p):
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"], capture_output=True, check=True)
    return np.frombuffer(r.stdout, np.float32).reshape(-1, 2).astype(float)
def env(m, w=.005):
    n = int(w * SR); k = len(m) // n
    return np.sqrt((m[:k * n].reshape(k, n) ** 2).mean(1) + 1e-14)
def onsets(m, w=.005, gap=.12):
    e = 20 * np.log10(env(m, w)); fl = np.percentile(e, 15); pk = e.max(); th = max(pk - 26, fl + 9); out = []; last = -9
    for i in range(1, len(e)):
        if e[i] > th and e[i] - e[max(0, i - 4):i].min() > 7 and (i - last) * w > gap: out.append(round(i * w, 3)); last = i
        elif e[i] > th: last = i if (i - last) * w < gap and out and False else last
    return out
def stats(x):
    m = x.mean(1); e = 20 * np.log10(env(m, .02)); X = np.abs(np.fft.rfft(m)) ** 2; f = np.fft.rfftfreq(len(m), 1 / SR)
    c = (X * f).sum() / X.sum(); lo = X[f < 120].sum() / X.sum()
    corr = np.corrcoef(x[:, 0], x[:, 1])[0, 1] if x.std() > 0 else 1
    return dict(sec=round(len(m) / SR, 2), peak=round(20 * np.log10(np.abs(x).max() + 1e-9), 1), top=round(e.max(), 1), floor=round(np.percentile(e, 10), 1), centroid=int(c), low=round(lo, 2), lr=round(float(corr), 2))
def pic(p, W=900, H=230):
    x = load(p); m = x.mean(1); im = Image.new("RGB", (W, H + 70), (12, 12, 16)); d = ImageDraw.Draw(im)
    f, t, S = s.stft(m, SR, nperseg=1024, noverlap=1024 - 128, boundary=None) if len(m) > 2048 else s.stft(m, SR, nperseg=256)
    L = 20 * np.log10(np.abs(S) + 1e-9); fy = np.geomspace(80, 20000, H)[::-1]; ix = np.clip(np.searchsorted(f, fy), 0, len(f) - 1)
    tx = np.linspace(0, L.shape[1] - 1, W).astype(int); st = max(1, L.shape[1] // W)
    P = np.array([L[:, i:i + st].max(1) for i in tx]).T[ix]; g = np.clip((P + 110) / 75, 0, 1)
    rgb = np.stack([np.clip(g * 2, 0, 1), np.clip(g * 2 - .7, 0, 1), np.clip(.35 + g * .6 - np.abs(g - .4), 0, 1) * (g > 0)], -1)
    im.paste(Image.fromarray((rgb * 255).astype(np.uint8)), (0, 20))
    k = len(m) / W
    pk = np.abs(m).max() + 1e-9
    for i in range(W):
        seg = m[int(i * k):int((i + 1) * k) + 1]; a, b = seg.min() / pk, seg.max() / pk
        d.line([(i, H + 45 - b * 22), (i, H + 45 - a * 22)], fill=(230, 200, 140))
    for u in range(int(len(m) / SR * 2) + 1):
        X = int(u * .5 * SR / k); d.line([(X, 20), (X, 24 if u % 2 else 32)], fill=(255, 255, 255))
    for o in onsets(m): X = int(o * SR / k); d.line([(X, H + 20), (X, H + 68)], fill=(80, 220, 255))
    q = stats(x); d.text((4, 3), p.split("/")[-1] + "  " + "  ".join(f"{a}={b}" for a, b in q.items()), fill=(255, 255, 255), font=ImageFont.load_default(13))
    print(p.split("/")[-1], q, "onsets", onsets(m)); return im
if __name__ == "__main__":
    ims = [pic(p) for p in sys.argv[2:]]; cols = 2; rows = -(-len(ims) // cols)
    sh = Image.new("RGB", (cols * 910, rows * 308), (40, 40, 48))
    for i, im in enumerate(ims): sh.paste(im, ((i % cols) * 910, (i // cols) * 308))
    sh.save(sys.argv[1])
