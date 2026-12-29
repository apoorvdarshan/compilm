"""Previews made only from the exported PNGs: loops on threes, and the s06 gust. Writes preview_*.mp4 and sheets."""
import subprocess
import sys
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from hair import load, over
from tidy import tidy

H = Path(__file__).parent
A = H.parents[1]
FACES = H.parent / "clerk_faces" / "cels"


def movie(path, frames, size=(1080, 1920)):
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", "%dx%d" % size, "-r", "24",
                          "-i", "-", "-c:v", "libx264", "-crf", "16", "-preset", "fast", "-pix_fmt", "yuv420p", str(path)],
                         stdin=subprocess.PIPE)
    for f in frames:
        p.stdin.write(f.tobytes())
    p.stdin.close()
    p.wait()


def fit(im):
    return cv2.resize(im, (1080, 1920), interpolation=cv2.INTER_AREA)


def head(face, bg, name, wind, i):
    f = over(bg, load(H / name / wind / "back" / f"p{i}.png"))
    f = over(f, face)
    return over(f, load(H / name / wind / "front" / f"p{i}.png"))


def sheet(path, ims, cols=4):
    ims = [cv2.resize(i, None, fx=460 / i.shape[1], fy=460 / i.shape[1], interpolation=cv2.INTER_AREA) for i in ims]
    rows = [np.hstack(ims[i:i + cols]) for i in range(0, len(ims), cols)]
    cv2.imwrite(str(path), cv2.cvtColor(np.vstack(rows), cv2.COLOR_RGB2BGR), [cv2.IMWRITE_JPEG_QUALITY, 90])


if __name__ == "__main__":
    base = load(H / "look_clean.png")[..., :3]
    loop = [over(base, load(H / "look/breeze/all" / f"p{i}.png")) for i in range(8)]
    sheet(H / "sheet_look_breeze.jpg", [f[560:1800, 100:1020] for f in loop])
    movie(H / "preview_look_breeze.mp4", [fit(loop[(n // 3) % 8]) for n in range(72)])

    room = load(A / "bg_office_wide.png")[..., :3]
    room = cv2.GaussianBlur(cv2.resize(room, (1536, 2731))[300:2348], (0, 0), 9)
    calm, wide = [tidy(load(FACES / f"front_{n}.png"), "front") for n in ("01_neutral", "08_wide")]
    a = [head(calm, room, "front", "breath", i) for i in range(8)]
    r = [head(calm if i < 2 else wide, room, "front", "rise", i) for i in range(8)]
    l = [head(wide, room, "front", "lift", i) for i in range(8)]
    sheet(H / "sheet_front_rise.jpg", r)
    crop = lambda f: cv2.resize(f[:, 192:1344], (1080, 1920), interpolation=cv2.INTER_AREA)
    seq = [a[(n // 3) % 8] for n in range(24)] + [r[n // 2] for n in range(16)] + [l[(n // 3) % 8] for n in range(48)]
    movie(H / "preview_front_gust.mp4", [crop(f) for f in seq])
    tq = load(H / "threeq_clean.png")
    q = [head(tq, room, "threeq", "breeze", i) for i in range(8)]
    sheet(H / "sheet_threeq_breeze.jpg", q)
