"""Prepare everything once: aligned held paintings, mattes, clean panel textures, sprites. Saved to work/plates.npz + pngs."""
import sys
import cv2
import numpy as np

sys.path.insert(0, "src")
import world as w
import paint
import refs

rd = lambda n: cv2.imread(f"work/{n}.png")
f0, s1, s2, s3 = rd("f0"), rd("s1"), rd("s2b"), rd("s3c")
STATES = [(0, 0, 0), (0, 0, 90), (0, 90, 90), (90, 90, 90)]


def shift(img, dx, dy):
    return cv2.warpAffine(img, np.float32([[1, 0, dx], [0, 1, dy]]), (w.W, w.H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)


def key(name, dx, dy):
    """Alpha of a green-screen repaint: 1 = keep."""
    m = rd(name).astype(np.float32)
    g = m[..., 1] - np.maximum(m[..., 0], m[..., 2])
    a = 1 - np.clip((g - 45) / 95, 0, 1)
    return np.clip(shift(a, dx, dy), 0, 1)


def poly(*pts):
    return refs.poly(pts).astype(np.float32) / 255


def soft(m, r):
    return cv2.GaussianBlur(m, (0, 0), r)


def matte_set():
    A = key("matteA", 0.2, 0.8)
    A *= 1 - poly([(520, 1040), (640, 1040), (640, 1245), (520, 1245)])          # the causeway belongs to the sheet
    B = key("matteB", 0.2, 0.6)
    # fold 1: near town, train, pole, shelter, and what stands on the harbour panel in front of the crease
    x = f0.astype(np.float32)
    notsea = ((x[..., 0] - x[..., 2]) < 28).astype(np.float32)
    notsea = cv2.morphologyEx(notsea, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    quay = poly([(690, 1202), (700, 1174), (810, 1174), (868, 1164), (884, 1140), (930, 1126), (966, 1150), (1010, 1128), (1050, 1112),
                 (1100, 1122), (1152, 1090), (1152, 1202)]) * notsea
    light = poly([(214, 1214), (219, 1168), (215, 1164), (215, 1156), (222, 1154), (223, 1145), (229, 1134), (236, 1145), (236, 1154), (243, 1156),
                  (243, 1164), (239, 1168), (243, 1214)])
    m1 = np.maximum(A, soft(np.maximum(quay, light), 0.7))
    m1[1200:] = 1
    # fold 2: the near town
    m2 = A.copy()
    m2[1300:] = 1
    # fold 3: only what stands in front of the last crease
    keep = poly([(0, 1000), (140, 1000), (140, 1170), (104, 1180), (104, 1470), (150, 1520), (150, 1582), (0, 1582)],
                [(800, 1360), (800, 1310), (960, 1160), (1152, 1060), (1152, 1582), (1125, 1582), (1090, 1500), (1090, 1582), (978, 1582), (978, 1500),
                 (1042, 1500), (1042, 1370), (948, 1370), (948, 1582), (900, 1582), (900, 1370)])
    m3 = B * soft(keep, 0.8)
    m3[1580:] = 1
    return m1, m2, m3


def match(src, ref, mask):
    """Give src the colours (mean and spread per channel, in LAB) ref has where mask is 1."""
    a = cv2.cvtColor(src, cv2.COLOR_BGR2LAB).astype(np.float32)
    b = cv2.cvtColor(ref, cv2.COLOR_BGR2LAB).astype(np.float32)
    k = mask > 0.5
    for c in range(3):
        a[..., c] = (a[..., c] - a[..., c][k].mean()) / (a[..., c][k].std() + 1e-3) * b[..., c][k].std() + b[..., c][k].mean()
    return cv2.cvtColor(np.clip(a, 0, 255).astype(np.uint8), cv2.COLOR_LAB2BGR)


def map_view(state):
    pid, along, x, _ = w.cast(state)
    out = np.zeros_like(f0)
    for i in range(3):
        m = pid == i
        if m.any():
            out[m] = refs.sample(i, along[m], x[m])
    return out, pid


def clean(painting, state, occluder, panels):
    """The painting without the things in front, so that a panel can turn alone."""
    mp, pid = map_view(state)
    rows = np.isin(pid, panels).astype(np.float32)[:, None]
    occ = cv2.dilate((occluder > 0.12).astype(np.uint8), np.ones((9, 9), np.uint8)).astype(np.float32)
    free = rows * (1 - occ)
    fill = match(mp, painting, free)
    a = soft(occ, 2.0)[..., None]
    return np.clip(painting * (1 - a) + fill * a, 0, 255).astype(np.uint8)


TRAIN = [(463, 1574), (462, 1385), (466, 1362), (470, 1340), (474, 660), (478, 620), (488, 594), (506, 580), (540, 575), (618, 575), (650, 580),
         (668, 594), (678, 620), (682, 660), (686, 1340), (690, 1362), (694, 1385), (694, 1574)]


def build():
    m1, m2, m3 = matte_set()
    s1a, s2a, s3a = shift(s1, 0.35, -0.1), shift(s2, 0.6, 0.2), shift(s3, 0.7, -0.2)
    out = dict(f0=f0, s1=s1a, s2=s2a, s3=s3a, m1=m1, m2=m2, m3=m3)
    c1 = clean(s1a, STATES[1], m1 * (np.arange(w.H)[:, None] < 1200), [2])
    c2 = clean(s2a, STATES[2], m2 * (np.arange(w.H)[:, None] < 1300), [1, 2])
    train = refs.poly([TRAIN]).astype(np.float32) / 255
    c3 = clean(s3a, STATES[3], np.maximum(m3 * (np.arange(w.H)[:, None] < 1580), train), [0, 1])
    out.update(c1=c1, c2=c2, c3=c3, train=soft(train, 0.7))
    # gulls: ink outline kept, the painted glow around them dropped
    g = cv2.imread("work/gulls.png", cv2.IMREAD_UNCHANGED)
    if g.dtype != np.uint8:
        g = (g / 257).astype(np.uint8)
    a = (np.clip((g[..., 3].astype(np.float32) - 215) / 35, 0, 1) * 255).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats((a > 128).astype(np.uint8))
    big = sorted([i for i in range(1, n) if st[i, 4] > 20000], key=lambda i: (round(st[i, 1] / 700), st[i, 0]))
    gulls = []
    for i in big[:6]:
        cx, cy = st[i, 0] + st[i, 2] // 2, st[i, 1] + st[i, 3] // 2
        x0, y0 = max(0, cx - 500), max(0, cy - 420)
        one = np.dstack([g[..., :3], np.where(cv2.dilate((lab == i).astype(np.uint8), np.ones((3, 3))) > 0, a, 0)])
        crop = np.zeros((840, 1000, 4), np.uint8)
        src = one[y0:y0 + 840, x0:x0 + 1000]
        crop[:src.shape[0], :src.shape[1]] = src
        gulls.append(crop)
    out["gulls"] = np.array(gulls)
    return out


if __name__ == "__main__":
    d = build()
    np.savez("work/plates.npz", **d)
    half = lambda i: cv2.resize(i, None, fx=.4, fy=.4, interpolation=cv2.INTER_AREA)
    pink = np.float32([200, 60, 255])
    show = [np.clip(p.astype(np.float32) * m[..., None] + pink * (1 - m[..., None]), 0, 255).astype(np.uint8) for p, m in ((d["f0"], d["m1"]), (d["f0"], d["m2"]), (d["f0"], d["m3"]))]
    cv2.imwrite(f"work/z_mattes_{sys.argv[1]}.jpg", np.hstack([half(i) for i in show]))
    cv2.imwrite(f"work/z_clean_{sys.argv[1]}.jpg", np.hstack([half(d[k]) for k in ("c1", "c2", "c3")]))
    print("gulls", d["gulls"].shape)
