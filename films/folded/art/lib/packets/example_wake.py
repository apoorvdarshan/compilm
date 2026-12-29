"""Example: a closer shelf, twelve eyes wake one after another, then hold. 72 frames, 1080 x 1920. Writes example_wake.mp4."""
import json, subprocess
from pathlib import Path
import cv2, numpy as np
cv2.setNumThreads(2)
H = Path(__file__).parent
pic = {s: cv2.imread(str(H / f"shelf_full_{s}.png")) for s in ("shut", "half", "open")}
eyes = json.loads((H / "shelf_full_eyes.json").read_text())
order = ["01_missing_man", "02_old_lady", "11_station_master", "08_bride", "05_postman", "12_bathhouse_lady", "03_office_worker",
         "09_fisherman", "10_singer", "04_green_dress", "06_rice_farmer", "07_cook"]
start = dict(zip(order, [6, 13, 19, 24, 28, 32, 35, 38, 40, 42, 44, 46]))
ff = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", "1080x1920", "-r", "24", "-i", "-",
                       "-c:v", "libx264", "-crf", "14", "-preset", "fast", "-pix_fmt", "yuv420p", str(H / "example_wake.mp4")], stdin=subprocess.PIPE)
for f in range(72):
    im = pic["shut"].copy()
    for n, (l, t, r, b) in eyes.items():
        k = f - start[n]                                                 # half for two frames, then open
        if k >= 0: im[t:b, l:r] = pic["half" if k < 2 else "open"][t:b, l:r]
    z = 1 - .04 * f / 71; w, h = 1410 * z, 1410 * z * 16 / 9             # a very slow push in on the shelf
    M = np.float32([[1080 / w, 0, -(1330 - w / 2) * 1080 / w], [0, 1080 / w, -(1400 - h / 2) * 1080 / w]])
    ff.stdin.write(cv2.warpAffine(im, M, (1080, 1920), flags=cv2.INTER_AREA if w > 1080 else cv2.INTER_CUBIC).tobytes())
ff.stdin.close(); assert ff.wait() == 0
