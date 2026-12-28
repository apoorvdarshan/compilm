"""spec.py out.png a.mp3 [b.mp3 ...]: log-frequency spectrograms, to see what cannot be heard."""
import sys, numpy as np, librosa, cv2, warnings
warnings.filterwarnings("ignore")
out, files = sys.argv[1], sys.argv[2:]
rows = []
for f in files:
    y, sr = librosa.load(f, sr=22050, mono=True)
    C = np.abs(librosa.cqt(y, sr=sr, hop_length=512, fmin=55, n_bins=180, bins_per_octave=24))
    D = librosa.amplitude_to_db(C, ref=np.max)
    im = np.clip((D + 60) / 60 * 255, 0, 255).astype(np.uint8)[::-1]
    im = cv2.resize(im, (1500, 360), interpolation=cv2.INTER_AREA)
    im = cv2.applyColorMap(im, cv2.COLORMAP_MAGMA)
    for k, nm in enumerate("A1 A2 A3 A4 A5 A6 A7 A8".split()):
        yy = 360 - int((k * 24 + 1) * 2)
        if 0 < yy < 360:
            cv2.line(im, (0, yy), (12, yy), (255, 255, 255), 1); cv2.putText(im, nm, (14, yy + 4), 0, .4, (255, 255, 255), 1)
    dur = len(y) / sr
    step = 1 if dur < 15 else 3
    for s in np.arange(0, dur, step):
        x = int(s / dur * 1500); cv2.line(im, (x, 354), (x, 360), (255, 255, 255), 1); cv2.putText(im, f"{s:g}", (x + 2, 352), 0, .35, (200, 255, 200), 1)
    cv2.putText(im, f.split("/")[-1], (1250, 20), 0, .5, (255, 255, 255), 1)
    rows.append(im)
cv2.imwrite(out, np.vstack(rows))
