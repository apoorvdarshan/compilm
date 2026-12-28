"""Drift of each raw drawing against its master: feature matching outside the face, then a similarity fit."""
import cv2, numpy as np
from pathlib import Path
R = Path("raw"); T = "/private/var/folders/lz/q5g78gnn0039f4ks9758z0ym0000gn/T/opencode/"
def flat(p):
    a = cv2.imread(str(p), cv2.IMREAD_UNCHANGED).astype(np.float32); al = a[..., 3:] / 255
    return (a[..., :3] * al + np.array([170, 170, 120]) * (1 - al)).astype(np.uint8)
def fit(m, x):
    s = cv2.SIFT_create(6000); g = lambda i: cv2.cvtColor(i, cv2.COLOR_BGR2GRAY)
    k1, d1 = s.detectAndCompute(g(x), None); k2, d2 = s.detectAndCompute(g(m), None)
    mt = [a for a, b in cv2.BFMatcher().knnMatch(d1, d2, k=2) if a.distance < .7 * b.distance]
    p = np.float32([k1[a.queryIdx].pt for a in mt]); q = np.float32([k2[a.trainIdx].pt for a in mt])
    M, inl = cv2.estimateAffinePartial2D(p, q, ransacReprojThreshold=2.5, maxIters=5000)
    r = np.linalg.norm(cv2.transform(p[None], M)[0] - q, axis=1)[inl.ravel() == 1]
    return M, len(mt), int(inl.sum()), float(np.median(r))
if __name__ == "__main__":
    for s in ("front", "tq"):
        m = flat(R / f"{s}_00.png"); cells = [m]
        for p in sorted(R.glob(f"{s}_*_*.png")):
            x = flat(p); M, n, i, r = fit(m, x); sc = np.hypot(M[0, 0], M[1, 0]); rot = np.degrees(np.arctan2(M[1, 0], M[0, 0]))
            c = M @ np.array([768, 1000, 1]) - [768, 1000]
            print(f"{p.stem:18s} matches {n:5d} inliers {i:5d} scale {sc:.4f} rot {rot:+.3f} shift at face {c[0]:+.1f},{c[1]:+.1f} px  resid {r:.2f}")
            cells.append(x)
        w = 4 if s == "front" else 3
        cells = [cv2.resize(c[380:1500, 180:1360], None, fx=.42, fy=.42, interpolation=cv2.INTER_AREA) for c in cells]
        while len(cells) % w: cells.append(np.zeros_like(cells[0]))
        cv2.imwrite(T + f"lcf_raw_{s}_1.jpg", np.vstack([np.hstack(cells[k:k + w]) for k in range(0, len(cells), w)]), [1, 92])
