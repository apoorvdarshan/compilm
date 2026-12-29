"""rest frame against bg_town.png, layer sheet, and numbers from the test clip"""
import cv2, numpy as np, sys, os
cv2.setNumThreads(2); B = 'art/lib/town/'; sys.path.insert(0, B); import town
T = town.Town(); a = T.compose(t=0); o = cv2.imread('art/bg_town.png')
cv2.imwrite(B + 'work/c_rest.jpg', np.hstack([a, o]), [1, 92])
d = np.abs(cv2.GaussianBlur(a, (0, 0), 6).astype(int) - cv2.GaussianBlur(o, (0, 0), 6)).mean(2)
print('blurred difference to bg_town: mean %.1f  p95 %.1f of 255; luma rest %.0f master %.0f' % (d.mean(), np.percentile(d, 95), cv2.cvtColor(a, 6).mean(), cv2.cvtColor(o, 6).mean()))
# sheet: every layer on a grey-violet card, then the stack, then the wide stack
w = 288; h = 512; cells = []
for n in town.STACK + ['REST', 'WIDE']:
    if n == 'REST': c = a
    elif n == 'WIDE': c = town.Town('wide').compose(skip=['12_window'])
    else: c = np.full((2048, 1152, 3), (150, 110, 125), np.float32); c = np.clip(town.over(c, T.get(n)), 0, 255).astype(np.uint8)
    c = cv2.resize(c, (w, h), interpolation=cv2.INTER_AREA); bar = np.full((26, w, 3), 28, np.uint8)
    cv2.putText(bar, {'REST': 'all at rest', 'WIDE': 'wide/, no window'}.get(n, n), (6, 18), 0, .5, (235, 235, 235), 1, cv2.LINE_AA); cells.append(np.vstack([bar, c]))
cv2.imwrite(B + 'sheet.jpg', np.vstack([np.hstack(cells[:7]), np.hstack(cells[7:14])]), [1, 90])
