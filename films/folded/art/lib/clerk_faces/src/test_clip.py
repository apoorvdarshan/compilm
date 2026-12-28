"""A timed test of the library over the office: blink, look down, look up, "eh", fright, then the three-quarter set. Also proves the registration."""
import sys, cv2, numpy as np, subprocess
from pathlib import Path
sys.path.insert(0, "."); from faces import cel, over, timeline
from build import SRC
for v in SRC:  # outside the two patches every cel must equal its master exactly
    m = cel(v, "01_neutral")
    for n in SRC[v]:
        k = (cv2.imread(f"parts/{v}_eyes_{n}.png", -1)[..., 3] == 0) & (cv2.imread(f"parts/{v}_mouth_{n}.png", -1)[..., 3] == 0); c = cel(v, n)
        d = np.abs(c.astype(int) - m).max(-1); print(f"{v}_{n:12s} max difference outside patches {d[k].max()}, alpha difference {np.abs(c[..., 3].astype(int) - m[..., 3]).max()}, face changed {(d > 12).mean() * 100:.1f} %")
bg = cv2.imread("../../bg_office.png"); h = 1920 / bg.shape[0]; bg = cv2.resize(bg, None, fx=h, fy=h, interpolation=cv2.INTER_AREA); o = max(0, (bg.shape[1] - 1080) // 2)
bg = cv2.GaussianBlur(cv2.resize(bg[:, o:o + 1080], (1080, 1920)), (0, 0), 7)
F = [("01_neutral", 14), ("03_half", 2), ("04_shut", 3), ("03_half", 2), ("02_down", 18), ("03_half", 2), ("05_notice", 14), ("06_glance", 12), ("07_eh", 10), ("08_wide", 8), ("09_fright", 10), ("13_fright_hair", 13),
     (dict(eyes="11_tear", mouth="07_eh"), 12), ("12_smile", 12)]
Q = [("01_neutral", 12), ("04_shut", 3), ("02_down", 14), ("03_tous", 14), ("05_dread", 14), ("06_fright", 15)]
p = subprocess.Popen("ffmpeg -v error -y -f rawvideo -pix_fmt bgr24 -s 1080x1920 -r 24 -i - -c:v libx264 -crf 14 -preset fast -pix_fmt yuv420p test_faces.mp4".split(), stdin=subprocess.PIPE); last = None; lum = []
for v, K in (("front", F), ("tq", Q)):
    for c in timeline(v, K):
        if last is None or c is not last[0]: last = (c, over(bg, c, .72, 540 if v == "front" else 470, 860, v)); lum.append(last[1].mean())
        p.stdin.write(last[1].tobytes())
p.stdin.close(); p.wait(); print("mean luma per drawing", np.round(lum, 1))
