# /// script
# dependencies = ["numpy", "scipy", "soundfile", "pillow"]
# ///
"""sheet.py [stem.wav] [out.png]: the stem over film frames, one row per shot, every cue marked where its sync point lands."""
import json, sys
sys.path.insert(0, "sound/foley_1")
from lib import *
import soundfile as sf
from PIL import Image, ImageDraw, ImageFont
src = sys.argv[1] if len(sys.argv) > 1 else "sound/foley_1/stem.wav"; out = sys.argv[2] if len(sys.argv) > 2 else "sound/foley_1/sheet.png"
x, _ = sf.read(src); m = x.mean(1); C = json.load(open("sound/foley_1/cues.json"))["cues"]
S = [("s01", 0, 60), ("s02", 60, 114), ("s03", 114, 174), ("s04", 174, 246), ("s05", 246, 282), ("s06", 282, 336), ("s07", 336, 444)]
PX, H, F = 16, 170, ImageFont.load_default(13); im = Image.new("RGB", (108 * PX + 60, len(S) * (H + 90)), (14, 14, 18)); d = ImageDraw.Draw(im)
for r, (n, a, b) in enumerate(S):
    y0 = r * (H + 90) + 50; seg = m[max(0, a * PF - 512):b * PF + 512]; f, t, Z = s.stft(seg, SR, nperseg=1024, noverlap=1024 - 125, boundary=None)
    L = 20 * np.log10(np.abs(Z) + 1e-9); fy = np.geomspace(90, 18000, H)[::-1]; w = (b - a) * PX; ix = np.clip(np.searchsorted(f, fy), 0, len(f) - 1)
    c = np.linspace(0, L.shape[1], w + 1).astype(int); P = np.array([L[:, c[i]:max(c[i] + 1, c[i + 1])].max(1) for i in range(w)]).T[ix]; g = np.clip((P + 112) / 72, 0, 1)
    im.paste(Image.fromarray((np.stack([np.clip(g * 2, 0, 1), np.clip(g * 2 - .8, 0, 1), np.clip(.3 + g * .6 - np.abs(g - .4), 0, 1) * (g > 0)], -1) * 255).astype(np.uint8)), (50, y0))
    d.text((6, y0), n, fill="white", font=F)
    for q in range(a, b + 1, 6): d.text((50 + (q - a) * PX, y0 + H + 2), str(q), fill=(150, 150, 160), font=ImageFont.load_default(10)); d.line([(50 + (q - a) * PX, y0 + H - 5), (50 + (q - a) * PX, y0 + H)], fill="white")
    for i, k in enumerate(sorted([k for k in C if k["shot"] == n], key=lambda k: k["frame"])):
        X = 50 + (k["frame"] - a) * PX; Y = y0 - 46 + (i % 3) * 15; d.line([(X, Y + 12), (X, y0 + H)], fill=(90, 220, 255)); d.text((X + 2, Y), k["file"][5:-4], fill=(90, 220, 255), font=F)
im.save(out)
