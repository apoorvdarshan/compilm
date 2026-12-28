"""zoom.py name f0 f1 [f0 f1 ...]: closer spectrograms with frame numbers"""
import sys, numpy as np, soundfile as sf, cv2
from pathlib import Path
from scipy import signal
H = Path(__file__).resolve().parent; name = sys.argv[1]; x, sr = sf.read(H / f"{name}.wav"); x = x.mean(1); rows = []
for a, b in zip(map(int, sys.argv[2::2]), map(int, sys.argv[3::2])):
    s = x[max(0, a * 2000 - 4096): b * 2000 + 4096]; F, T, S = signal.stft(s, sr, nperseg=8192, noverlap=8192 - 256, boundary=None)
    f = np.geomspace(35, 6000, 440); im = np.stack([np.interp(f, F, np.abs(S[:, i])) for i in range(S.shape[1])], 1)
    im = cv2.applyColorMap((np.clip((20 * np.log10(im + 1e-9) + 90) / 65, 0, 1)[::-1] * 255).astype(np.uint8), cv2.COLORMAP_INFERNO); im = cv2.resize(im, (1900, 440))
    for nm, fz in (("A1", 55), ("A2", 110), ("A3", 220), ("A4", 440), ("B4", 494), ("C5", 523), ("D5", 587), ("E5", 659), ("F5", 698), ("G#4", 415), ("A5", 880), ("E6", 1318)):
        y = 440 - int(np.searchsorted(f, fz)); cv2.line(im, (0, y), (8, y), (255, 255, 255), 1); cv2.putText(im, nm, (10 + 26 * (nm in ("B4", "D5", "F5", "G#4")), y + 4), 0, .35, (255, 255, 255), 1)
    st = 6 if b - a < 130 else 12
    for q in range(a - a % st + st, b, st): X = int((q - a) / (b - a) * 1900); cv2.line(im, (X, 430), (X, 440), (200, 255, 200), 1); cv2.putText(im, str(q), (X - 8, 426), 0, .32, (200, 255, 200), 1)
    rows.append(im)
cv2.imwrite(str(H / "look" / f"{name}_zoom.png"), np.vstack(rows))
