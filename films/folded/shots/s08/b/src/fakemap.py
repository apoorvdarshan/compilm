import cv2, numpy as np
h, w = 2048, 1152
m = np.zeros((h, w, 3), np.uint8)
L = (22, 25, 22); t = sum(L); y = h
for ln, c in zip(L, ((90, 140, 170), (170, 130, 70), (190, 90, 120))):
    y2 = y - int(h * ln / t); m[y2:y] = c; y = y2
px = w / 39
for i in range(-10, 11):
    x = int(w / 2 + i * 4 * px); cv2.line(m, (x, 0), (x, h), (220, 220, 220), 1)
for j in range(0, 18):
    v = int(h - j * 4 * h / t); cv2.line(m, (0, v), (w, v), (220, 220, 220), 1)
for x in (-1.1, 1.1): cv2.line(m, (int(w / 2 + x * px), 0), (int(w / 2 + x * px), h), (30, 20, 30), 6)
cv2.imwrite("work/fakemap.png", m)
