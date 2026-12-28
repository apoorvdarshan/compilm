import sys, time; sys.path.insert(0, "art/lib/hands")
from hands import *
bg = np.zeros((H, W, 3), np.uint8); bg[:] = (52, 88, 170)
t0 = time.time(); tiles = []
for a in [dict(a1=45), dict(a1=88, a2=40), dict(a1=88, a2=84), dict(a1=88, a2=84, thumb=168), dict(a0=40), dict(a1=179, thumb=179), dict(a1=88, a2=84, thumb=168, back="plain")]:
    g = grip(floor=60, **a); im = over(over(over(bg, g["under"]), g["over_shadow"]), g["over"]); tiles.append(cv2.resize(im, (432, 768), interpolation=cv2.INTER_AREA))
print(time.time() - t0)
cv2.imwrite(sys.argv[1], np.hstack(tiles))
