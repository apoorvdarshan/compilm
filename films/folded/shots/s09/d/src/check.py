"""check.py DIR : mean luma per frame, biggest jumps, flash count (area-weighted luma swings), identical neighbours"""
import sys, glob
import cv2, numpy as np
cv2.setNumThreads(2)
fs = sorted(glob.glob(sys.argv[1] + "/*.png"))
L, D, prev = [], [], None
for f in fs:
    g = cv2.cvtColor(cv2.resize(cv2.imread(f), (270, 480), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY).astype(np.float32)
    L.append(g.mean())
    if prev is not None:
        D.append((np.abs(g - prev).mean(), (np.abs(g - prev) > 25).mean()))
    prev = g
L = np.array(L)
print("frames", len(fs), "luma min/mean/max", L.min().round(1), L.mean().round(1), L.max().round(1))
print("largest luma step between frames", np.abs(np.diff(L)).max().round(2))
print("smallest change between neighbours", round(min(d[0] for d in D), 3), "at", int(np.argmin([d[0] for d in D])) + 1)
print("share of frame changing >25 levels, top 6:", sorted([(round(d[1], 3), i + 1) for i, d in enumerate(D)], reverse=True)[:6])
