# quick look: python look.py out.jpg scale x0,y0,x1,y1 layer [layer ...]   ("+a,b,c" = stacked over the sky, else over magenta)
import cv2, numpy as np, sys
o, s, r = sys.argv[1], float(sys.argv[2]), [int(v) for v in sys.argv[3].split(',')]; x0, y0, x1, y1 = r; out = []
L = lambda n: cv2.imread(f'art/lib/town/wide/{n}.png', -1)[y0:y1, x0:x1].astype(np.float32)
for a in sys.argv[4:]:
    if a.startswith('@'): c = cv2.imread(a[1:])[y0:y1, x0:x1].astype(np.float32)
    else:
        c = np.full((y1 - y0, x1 - x0, 3), (200, 40, 230), np.float32)
        for n in a.lstrip('+').split(','): l = L(n); k = l[..., 3:] / 255; c = l[..., :3] * k + c * (1 - k)
    out.append(cv2.resize(np.clip(c, 0, 255).astype(np.uint8), None, fx=s, fy=s, interpolation=cv2.INTER_AREA))
cv2.imwrite(o, np.hstack(out), [1, 92])
