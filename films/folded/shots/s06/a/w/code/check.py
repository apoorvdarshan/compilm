"""check.py framesdir: luma, frame-to-frame change (motion never stops, no flashes), iris hue."""
import sys, glob, cv2, numpy as np
fs = sorted(glob.glob(sys.argv[1] + '/*.png'))
prev = None
lum, dif = [], []
for i, p in enumerate(fs):
    a = cv2.resize(cv2.imread(p), (540, 960), interpolation=cv2.INTER_AREA).astype(np.float32)
    g = cv2.cvtColor(a, cv2.COLOR_BGR2GRAY)
    lum.append(g.mean())
    dif.append(0 if prev is None else np.abs(a - prev).mean())
    prev = a
    if i in (0, 11, 20, 53):
        b = cv2.imread(p)[800:910, 290:830]
        h = cv2.cvtColor(b.astype(np.float32) / 255, cv2.COLOR_BGR2HSV)
        m = (h[..., 0] > 120) & (h[..., 0] < 220) & (h[..., 1] > .3)
        print(i, 'iris hue %.0f sat %.2f val %.2f n %d' % (np.median(h[..., 0][m]), np.median(h[..., 1][m]), np.median(h[..., 2][m]), m.sum()))
print('luma min %.1f max %.1f biggest step %.2f' % (min(lum), max(lum), max(abs(np.diff(lum)))))
print('change per frame', ' '.join('%.1f' % d for d in dif))
