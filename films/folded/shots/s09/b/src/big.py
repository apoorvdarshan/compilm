"""full-size single frames for a hard look: big.py 0 21 31"""
import sys
fs = [int(v) for v in sys.argv[1:]]
sys.argv = ["shot.py", "pick"]
sys.path.insert(0, "shots/s09/b/src")
import shot, cv2
for f in fs:
    cv2.imwrite(f"shots/s09/b/work/big_{f:03d}_{fs[0]}.png", shot.frame(f)); print(f, flush=True)
