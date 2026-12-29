import cv2, numpy as np, sys
from sheet import on, T, grid
c = [on(f"cels/front_{n}.png")[690:890, 560:1000] for n in ("06_glance", "08_wide", "09_fright", "11_tear")] + [on("cels/tq_05_dread.png")[830:1030, 270:710], on("cels/tq_06_fright.png")[700:900, 420:860]]
cv2.imwrite(T + f"lcf_zoom_{sys.argv[1]}.jpg", cv2.resize(grid(c, 2), None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC), [1, 93])
