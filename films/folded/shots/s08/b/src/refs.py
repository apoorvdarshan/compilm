"""Exact construction drawings of the three folded poses: f0 with the map on the real panels and rough occluders."""
import sys
import cv2
import numpy as np
sys.path.insert(0, "src")
import world as w

f0 = cv2.imread("work/f0.png")
mp = cv2.imread("work/map.png")
# map rows of each panel (start = near edge) and pixels per unit across
ROWS = [(2047, 1236), (1236, 722), (722, 262)]
ACROSS = [55.4, 30.0, 22.0]


def sample(i, along, x):
    a, b = ROWS[i]
    v = a + (b - a) * along / w.LEN[i]
    ax = np.abs(x)
    u = np.where(ax < 1.3, ax * 28.5, 37 + (ax - 1.3) * ACROSS[i]) * np.sign(x) + 576
    return cv2.remap(mp, u.astype(np.float32), np.repeat(v[:, None], x.shape[1], 1).astype(np.float32), cv2.INTER_AREA,
                     borderMode=cv2.BORDER_REFLECT)


def poly(pts):
    m = np.zeros((w.H, w.W), np.uint8)
    for p in pts:
        cv2.fillPoly(m, [np.int32(p)], 255)
    return m


# rough: what stands in front of the folds (good enough to show the painter, the film uses real mattes)
POLE = [(66, 1045), (92, 1045), (92, 1070), (136, 1070), (136, 1100), (92, 1100), (92, 1122), (136, 1122), (136, 1146), (92, 1160), (92, 1560),
        (64, 1560), (66, 1160), (20, 1146), (20, 1122), (66, 1122), (66, 1100), (20, 1100), (20, 1070), (66, 1070)]
TRAIN = [(484, 1320), (500, 1296), (532, 1246), (618, 1246), (656, 1296), (674, 1320), (674, 1580), (484, 1580)]
SHELTER = [(818, 1330), (950, 1235), (946, 1208), (1060, 1160), (1152, 1090), (1152, 1640), (1090, 1640), (1050, 1360), (944, 1350), (944, 1600),
           (904, 1600), (908, 1352), (830, 1348)]
LIGHT = [(214, 1224), (222, 1145), (229, 1134), (238, 1145), (246, 1224)]
QUAY = [(690, 1200), (720, 1176), (810, 1176), (840, 1164), (870, 1176), (890, 1140), (925, 1130), (960, 1150), (1010, 1128), (1050, 1112), (1100, 1130), (1152, 1100), (1152, 1310), (690, 1310)]


def build(state, keep, below):
    pid, along, x, _ = w.cast(state)
    out = f0.copy()
    for i in range(3):
        m = pid == i
        if state[i] == 0 and not any(state[:i + 1]):
            continue                        # still lying flat: keep the painting
        if m.any():
            out[m] = sample(i, along[m], x[m])
    m = poly(keep)
    m[int(below):] = 255
    out[m > 0] = f0[m > 0]
    for r in w.crease_rows(state):
        if r is not None and 0 < r < below - 1 or r == below:
            y = int(round(r))
            line = out[y - 1:y + 2].copy()
            line[m[y - 1:y + 2] == 0] = (200, 245, 255)
            if r == below:
                line[:] = (200, 245, 255)
            out[y - 1:y + 2] = line
    return out


if __name__ == "__main__":
    s1 = build((0, 0, 90), [POLE, TRAIN, SHELTER, LIGHT, QUAY], w.ROW3)
    s2 = build((0, 90, 90), [POLE, TRAIN, SHELTER], w.ROW2)
    s3 = build((90, 90, 90), [POLE, SHELTER], w.ROW1)
    # the train on the wall: cab at the lower end, long roof above it
    cab = cv2.resize(f0[1290:1576, 484:674], (232, 215), interpolation=cv2.INTER_AREA)
    roof = np.full((770, 232, 3), (165, 205, 225), np.uint8)
    for y in range(0, 770, 55):
        cv2.line(roof, (0, y), (232, y), (110, 140, 165), 3)
    for y in (90, 250, 410, 570):
        cv2.rectangle(roof, (76, y), (156, y + 60), (130, 150, 165), -1); cv2.rectangle(roof, (76, y), (156, y + 60), (50, 50, 70), 3)
    roof[:, :14] = (60, 110, 225); roof[:, -14:] = (60, 110, 225)
    t = np.vstack([roof, cab]); y1 = 1566
    s3[y1 - len(t):y1, 576 - 116:576 + 116] = t
    cv2.rectangle(s3, (460, y1 - len(t)), (692, y1), (30, 20, 30), 4)
    for n, s in enumerate((s1, s2, s3), 1):
        cv2.imwrite(f"work/ref{n}.png", s)
    cv2.imwrite(f"work/refs_{sys.argv[1]}.jpg", np.hstack([cv2.resize(i, None, fx=.45, fy=.45, interpolation=cv2.INTER_AREA) for i in (f0, s1, s2, s3)]))
    for s in [(0, 0, 0), (0, 0, 90), (0, 90, 90), (90, 90, 90)]:
        print(s, [None if r is None else round(r) for r in w.crease_rows(s)])
