"""Clean layout for the first frame: flat zones, no grid, no crease lines."""
import cv2, numpy as np, sys
sys.path.insert(0, "src")
m = cv2.imread("work/fakemap.png"); h, wd = m.shape[:2]
import blockout_fake as b, world as w
L = (22, 25, 22); t = 69; y = h
for ln, c in zip(L, ((90, 140, 150), (150, 120, 70), (150, 95, 110))):
    y2 = y - int(h * ln / t); m[y2:y] = c; y = y2
px = wd / 39
cv2.rectangle(m, (int(wd/2 - 2.2*px), 0), (int(wd/2 + 2.2*px), h), (150, 165, 185), -1)
for x in (-1.1, 1.1): cv2.line(m, (int(wd/2 + x*px), 0), (int(wd/2 + x*px), h), (40, 30, 40), 8)
b.MAP = m
w.crease_rows_real = w.crease_rows; w.crease_rows = lambda s: []
town = cv2.imread("../../../art/bg_town.png")
sky = np.zeros((w.H, w.W, 3), np.uint8); hy = int(w.CY)
sky[:hy] = cv2.resize(town[0:825, 25:1097], (w.W, hy))
cv2.imwrite("work/layout0.png", b.render((0, 0, 0), sky, b.boxes))
