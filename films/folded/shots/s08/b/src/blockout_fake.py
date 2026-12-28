"""Grey-box pictures of the four held poses: the map on the exact panels, with boxes for train and houses."""
import sys
import cv2
import numpy as np
import world as w

MAP = cv2.imread("work/fakemap.png")
MW = 39.0                      # world width of the map
PX = MAP.shape[1] / MW


def tex(img, along, x, base):
    """Sample the map strip: base = distance of the panel start from the map's bottom edge."""
    u = x * PX + img.shape[1] / 2
    v = img.shape[0] - 1 - (base + along)[:, None] * (img.shape[0] / (w.L1 + w.L2 + w.L3)) * np.ones_like(x)
    return cv2.remap(img, u.astype(np.float32), v.astype(np.float32), cv2.INTER_AREA, borderMode=cv2.BORDER_REFLECT)


def box_faces(state, panel, s0, s1, x0, x1, height, cols):
    """A box standing on a panel (its up is the panel's painted side)."""
    pts, dirs = w.joints(state)
    (z0, y0), (dz, dy) = pts[panel], dirs[panel]
    n = (-dy, dz)              # normal of the painted side: ground -> up, wall -> towards us
    P = lambda s, x, hh: np.array([x, y0 + s * dy + hh * n[1], z0 + s * dz + hh * n[0]])
    c = {(i, j, k): P((s0, s1)[i], (x0, x1)[j], (0, height)[k]) for i in (0, 1) for j in (0, 1) for k in (0, 1)}
    f = [("side", [c[0, 0, 0], c[1, 0, 0], c[1, 0, 1], c[0, 0, 1]]), ("side", [c[0, 1, 0], c[1, 1, 0], c[1, 1, 1], c[0, 1, 1]]),
         ("end", [c[0, 0, 0], c[0, 1, 0], c[0, 1, 1], c[0, 0, 1]]), ("end", [c[1, 0, 0], c[1, 1, 0], c[1, 1, 1], c[1, 0, 1]]),
         ("top", [c[0, 0, 1], c[0, 1, 1], c[1, 1, 1], c[1, 0, 1]])]
    return [(np.mean([p @ p for p in q]), cols[k], q) for k, q in f]


def render(state, sky, boxes):
    pid, along, x, depth = w.cast(state)
    img = sky.copy()
    ys = w.rays()[1]
    # static ground in front of C1 and beyond the sheet
    g = ys < 0
    z = np.where(g, -w.CAM_H / np.minimum(ys, -1e-6), 0)
    for r in range(w.H):
        if pid[r] < 0 and g[r]:
            img[r] = (120, 150, 190) if z[r] < w.C1 else (150, 110, 120)
    base = [0, w.L1, w.L1 + w.L2]
    for i in range(3):
        m = pid == i
        if m.any():
            t = tex(MAP, along[m], x[m], base[i])
            img[m] = np.clip(t.astype(np.float32) * (1.0, 0.92, 0.86)[i], 0, 255).astype(np.uint8)
    faces = []
    for b in boxes:
        faces += box_faces(state, *b)
    for _, col, q in sorted(faces, key=lambda f: -f[0]):
        if min(p[2] for p in q) < 0.5:
            continue
        pp = np.array([[w.CX + w.F * p[0] / p[2], w.CY - w.F * p[1] / p[2]] for p in q])
        cv2.fillConvexPoly(img, np.int32(pp * 16), col, cv2.LINE_AA, 4)
        cv2.polylines(img, [np.int32(pp * 16)], True, (30, 20, 30), 2, cv2.LINE_AA, 4)
    # static track in front of C1
    for xx in (-1.1, 1.1):
        a, b = (w.CX + w.F * xx / 8, w.CY + w.F * w.CAM_H / 8), (w.CX + w.F * xx / w.C1, w.CY + w.F * w.CAM_H / w.C1)
        cv2.line(img, tuple(np.int32(a)), tuple(np.int32(b)), (40, 30, 40), 6, cv2.LINE_AA)
    for r in w.crease_rows(state):
        if r is not None and 0 <= r < w.H:
            cv2.line(img, (0, int(r)), (w.W, int(r)), (200, 250, 255), 3, cv2.LINE_AA)
    return img


TRAIN = {"side": (60, 110, 230), "end": (120, 190, 240), "top": (170, 205, 225)}
boxes = [(0, 1.5, 9.0, -1.9, 1.9, 4.2, TRAIN), (0, 9.4, 17.0, -1.9, 1.9, 4.2, TRAIN)]

if __name__ == "__main__":
    town = cv2.imread("../../../art/bg_town.png")
    s = cv2.resize(town[0:825, 25:1097], (int(1072 * 1.5), int(825 * 1.49)))
    sky = np.zeros((w.H, w.W, 3), np.uint8)
    hy = int(w.CY)
    s = cv2.resize(town[0:825, 25:1097], (w.W, hy))
    sky[:hy] = s
    out = []
    for n, st in enumerate([(0, 0, 0), (0, 0, 90), (0, 90, 90), (90, 90, 90)]):
        im = render(st, sky, boxes)
        cv2.imwrite(f"work/block{sys.argv[1]}_{n}.png", im)
        out.append(cv2.resize(im, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA))
    cv2.imwrite(f"work/block{sys.argv[1]}_sheet.jpg", np.hstack(out))
