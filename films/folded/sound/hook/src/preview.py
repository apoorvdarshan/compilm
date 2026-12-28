"""five openings one after another over the same 60 frames of picture, with a number, so they can be compared by ear.
usage: preview.py CLIP.mp4 START_FRAME OUT.mp4"""
import subprocess, sys, cv2, numpy as np
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent)); import snd
clip, start, out = sys.argv[1], int(sys.argv[2]), sys.argv[3]; H = Path(__file__).resolve().parent.parent
c = cv2.VideoCapture(clip); fr = []
while len(fr) < start + 60:
    ok, f = c.read()
    if not ok: break
    fr.append(cv2.resize(f, (720, 1280), interpolation=cv2.INTER_AREA))
fr = fr[start:]; assert len(fr) == 60, len(fr)
files = sorted(f for f in H.glob("open?_*.wav") if "_fx" not in f.name); a = np.concatenate([np.r_[snd.read(f, 2), np.zeros((24000, 2))] for f in files]); snd.write(H / "work" / "preview.wav", a)
p = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", "720x1280", "-r", "24", "-i", "-", "-i", str(H / "work" / "preview.wav"), "-c:v", "libx264", "-crf", "20", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", out], stdin=subprocess.PIPE)
for k, f in enumerate(files):
    for im in fr:
        im = im.copy(); cv2.putText(im, f.stem.replace("open", "").replace("_", " "), (28, 70), 0, 1.1, (0, 0, 0), 7, cv2.LINE_AA); cv2.putText(im, f.stem.replace("open", "").replace("_", " "), (28, 70), 0, 1.1, (255, 255, 255), 2, cv2.LINE_AA); p.stdin.write(im.tobytes())
    for _ in range(12): p.stdin.write(np.zeros((1280, 720, 3), np.uint8).tobytes())
p.stdin.close(); p.wait()
