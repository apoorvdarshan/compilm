"""Does the encoded clip keep the colours of the rendered frames, and does the sheet?"""
import cv2, numpy as np
def iris(b):
    h = cv2.cvtColor(b.astype(np.float32) / 255, cv2.COLOR_BGR2HSV)
    m = (h[..., 0] > 120) & (h[..., 0] < 220) & (h[..., 1] > .3)
    return round(float(np.median(h[..., 0][m])))
for i, f in ((1, 0), (2, 20), (3, 53)):
    a, b = cv2.imread(f'dec/{i}.png'), cv2.imread(f'r5/{f:03d}.png')
    d = a.astype(float) - b
    print(f, 'mean shift BGR', d.mean((0, 1)).round(2), 'mean abs', round(np.abs(d).mean(), 2), 'iris hue clip/render', iris(a[800:910, 290:830]), iris(b[800:910, 290:830]))
r = cv2.resize(cv2.imread('r5/000.png'), (300, 534), interpolation=cv2.INTER_AREA).astype(float)
for n in ('../pick_sheet.jpg', 'sheet_ok.jpg'):
    s = cv2.imread(n); t = s[:534, :300]
    print(n, s.shape, 'mean shift BGR', (t - r[:t.shape[0]]).mean((0, 1)).round(2), 'mean abs', round(np.abs(t - r[:t.shape[0]]).mean(), 2))
