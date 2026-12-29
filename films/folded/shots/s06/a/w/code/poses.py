"""poses.py out.png: the four prepared cels (calm, half, wide shut lips, wide) side by side, to check lips, buns and colour."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cv2, numpy as np, make
P = make.poses()
cv2.imwrite(sys.argv[1], np.hstack([p[:1700] for p in (P[0], P[1], P[3])]))
