"""poses.py out.png: the four prepared cels (calm, half, wide shut lips, wide) side by side, to check lips, buns and colour."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cv2, numpy as np, make
P = make.poses()
cv2.imwrite(sys.argv[1], np.vstack([np.hstack([p[1000:1600] for p in P[:2]]), np.hstack([p[1000:1600] for p in P[2:]])]))
