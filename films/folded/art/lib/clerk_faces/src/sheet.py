import cv2, numpy as np, sys
T = "/private/var/folders/lz/q5g78gnn0039f4ks9758z0ym0000gn/T/opencode/"
def on(p, bg=(170, 170, 120)):
    x = cv2.imread(str(p), cv2.IMREAD_UNCHANGED).astype(np.float32); a = x[..., 3:] / 255; return (x[..., :3] * a + np.array(bg, np.float32) * (1 - a)).astype(np.uint8)
def grid(ims, w): return np.vstack([np.hstack(ims[k:k + w]) for k in range(0, len(ims), w)])
if __name__ == "__main__":
    from build import SRC
    tag = sys.argv[1]
    for v, w in (("front", 3), ("tq", 3)):
        c = [on(f"cels/{v}_{n}.png") for n in SRC[v]]
        y0, y1, x0, x1 = (700, 1500, 380, 1160) if v == "front" else (680, 1440, 240, 960)
        c = [cv2.resize(i[y0:y1, x0:x1], None, fx=.8, fy=.8, interpolation=cv2.INTER_AREA) for i in c]
        for k in range(0, len(c), 6): cv2.imwrite(T + f"lcf_cel_{v}{k // 6}_{tag}.jpg", grid(c[k:k + 6], w), [1, 93])
