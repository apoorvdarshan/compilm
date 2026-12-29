"""Give any expression from art/lib/clerk_faces the tidy hair, so that only the moving strands move.

    from tidy import tidy
    rgba = tidy(load("art/lib/clerk_faces/front_08.png"), "front")     # or "threeq"

Brows, eyes, nose and mouth come from the expression; hair, ears, neck and uniform from the strand-free drawing.
"""
from pathlib import Path

import cv2
import numpy as np

from hair import load

HERE = Path(__file__).parent
AREAS = {   # polygons around brows + eyes, and nose + mouth, in the 1536x2048 drawing
    "front": [[(480, 690), (1062, 690), (1072, 1000), (960, 1030), (590, 1030), (470, 1000)],
              [(600, 960), (940, 960), (930, 1360), (780, 1420), (640, 1360)]],
    "threeq": [[(330, 690), (560, 630), (860, 630), (850, 950), (700, 990), (420, 1000), (330, 980)],
               [(440, 900), (740, 900), (720, 1300), (590, 1330), (470, 1270)]],
}


def tidy(expr, view="front", feather=14):
    clean = load(HERE / f"{view}_clean.png")
    m = np.zeros(clean.shape[:2], np.uint8)
    for poly in AREAS[view]:
        cv2.fillPoly(m, [np.array(poly, np.int32)], 255)
    m = cv2.GaussianBlur(m, (0, 0), feather)[..., None].astype(np.float32) / 255
    # follow small shifts between the two drawings, so ink lines meet
    a, b = [cv2.cvtColor(x[..., :3], cv2.COLOR_RGB2GRAY).astype(np.float32) for x in (clean, expr)]
    (dx, dy), _ = cv2.phaseCorrelate(a[150:760, 300:1250], b[150:760, 300:1250])
    if max(abs(dx), abs(dy)) < 12:
        expr = cv2.warpAffine(expr, np.float32([[1, 0, -dx], [0, 1, -dy]]), expr.shape[1::-1], flags=cv2.INTER_CUBIC)
    out = clean.astype(np.float32)
    out[..., :3] = out[..., :3] * (1 - m) + expr[..., :3].astype(np.float32) * m
    return np.clip(out + 0.5, 0, 255).astype(np.uint8)
