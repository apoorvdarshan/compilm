# python grid.py plate x0,y0,x1,y1 scale step out.jpg   : crop with a coordinate grid in wide-canvas pixels
import cv2, sys
n, r, s, g, o = sys.argv[1], [int(v) for v in sys.argv[2].split(',')], float(sys.argv[3]), int(sys.argv[4]), sys.argv[5]; x0, y0, x1, y1 = r
a = cv2.imread(f'art/lib/town/work/{n}.png')[y0:y1, x0:x1]; a = cv2.resize(a, None, fx=s, fy=s, interpolation=cv2.INTER_AREA if s < 1 else cv2.INTER_CUBIC)
for x in range((x0 // g + 1) * g, x1, g): cv2.line(a, (int((x - x0) * s), 0), (int((x - x0) * s), a.shape[0]), (255, 255, 255), 1); cv2.putText(a, str(x), (int((x - x0) * s) + 2, 12), 0, .42, (0, 0, 255), 1)
for y in range((y0 // g + 1) * g, y1, g): cv2.line(a, (0, int((y - y0) * s)), (a.shape[1], int((y - y0) * s)), (255, 255, 255), 1); cv2.putText(a, str(y), (2, int((y - y0) * s) - 2), 0, .42, (0, 0, 255), 1)
cv2.imwrite(o, a, [1, 92])
