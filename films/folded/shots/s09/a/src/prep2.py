"""prep2: (1) take the stray shadow wedges off the empty floor -> work/plate_clean.png
(2) lay the finely drawn head and shoulders on the old woman's full figure, exactly registered -> work/lady_{eyes,down,half}.png"""
import sys
from pathlib import Path
import cv2
import numpy as np

A = Path(__file__).resolve().parent.parent
G = A / "gen"


def plate():
    im = cv2.imread(str(G / "plate.png"))                        # 2160x3840 = frame x 2
    o = im.copy()
    # wedges (frame px): tip left, wide right, up to the posts; the same floor from further left goes over them
    zones = [[[678, 746], [778, 754], [778, 763], [678, 754]], [[672, 764], [783, 771], [783, 783], [672, 772]], [[612, 788], [800, 806], [800, 830], [612, 804]],
             [[612, 846], [849, 868], [849, 898], [612, 862]], [[630, 916], [893, 962], [893, 990], [630, 934]],
             [[640, 1000], [920, 1050], [920, 1086], [640, 1018]]]
    joints = [777, 795, 824, 913, 931, 1046]                       # straight joints of the slabs stay as painted
    k = (0, 0)
    grain = im[1105 * 2:1262 * 2, 480 * 2:846 * 2].astype(np.float32)
    grain -= cv2.GaussianBlur(grain, k, 14)
    occ = np.zeros(im.shape[:2], np.uint8)                         # posts and bench stay
    for q in ([[779, 700], [800, 700], [800, 780], [779, 780]], [[800, 700], [828, 700], [828, 819], [800, 819]],
              [[847, 700], [897, 700], [897, 951], [853, 951], [847, 850]], [[883, 870], [940, 870], [940, 1079], [918, 1079], [916, 1010], [883, 1012]]):
        cv2.fillPoly(occ, [np.array(q, np.int32) * 2], 255)
    for z in zones:
        z = np.array(z) * 2
        x0, y0 = z.min(0) - 60
        x1, y1 = z.max(0) + 60
        m = np.zeros(im.shape[:2], np.uint8)
        cv2.fillPoly(m, [z.astype(np.int32)], 255)
        m = cv2.dilate(m, np.ones((9, 9)))
        blocked = np.maximum(m, cv2.dilate(occ, np.ones((7, 7))))[y0:y1, x0:x1].astype(np.float32) / 255
        dst = o[y0:y1, x0:x1].astype(np.float32)
        free = 1 - blocked
        lo = cv2.GaussianBlur(dst * free[..., None], k, 22) / np.maximum(cv2.GaussianBlur(free, k, 22), 1e-3)[..., None]
        h, w = lo.shape[:2]
        g = np.tile(np.hstack([grain, grain[:, ::-1]]), (2, 1, 1))[:h, :w]
        new = np.clip(lo + g, 0, 255)
        a = cv2.GaussianBlur(m[y0:y1, x0:x1].astype(np.float32) / 255, k, 2.5)
        a *= 1 - cv2.GaussianBlur(occ[y0:y1, x0:x1].astype(np.float32) / 255, k, 1.0)
        for j in joints:
            r = np.arange(y0, y1) - j * 2
            keep = np.exp(-(r / 1.7) ** 2)[:, None]
            new = new * (1 - keep[..., None] * .55) + np.array([52, 50, 84]) * keep[..., None] * .55 if y0 < j * 2 < y1 else new
        o[y0:y1, x0:x1] = dst * (1 - a[..., None]) + new * a[..., None]
    cv2.imwrite(str(A / "work/plate_clean.png"), o)


def lady():
    body = cv2.imread(str(G / "lady.png"), cv2.IMREAD_UNCHANGED)  # 1152x2048
    K = 2.0
    B = cv2.resize(body, None, fx=K, fy=K, interpolation=cv2.INTER_CUBIC)
    ref = cv2.imread(str(G / "lady_head_eyes.png"), cv2.IMREAD_UNCHANGED)
    x0, y0, n = 275 * K, 0, 600 * K
    grey = lambda im: cv2.cvtColor((im[..., :3] * (im[..., 3:] / 255.0) + 255 * (1 - im[..., 3:] / 255.0)).astype(np.uint8), cv2.COLOR_BGR2GRAY)
    # register the big head on the body: features, then a similarity-ish affine
    s0 = n / ref.shape[1]
    small = cv2.resize(ref, None, fx=s0, fy=s0, interpolation=cv2.INTER_AREA)
    reg = B[int(y0):int(y0 + n), int(x0):int(x0 + n)]
    sift = cv2.SIFT_create(6000)
    ka, da = sift.detectAndCompute(grey(small), None)
    kb, db = sift.detectAndCompute(grey(reg), None)
    ms = [a for a, b in cv2.BFMatcher().knnMatch(da, db, k=2) if a.distance < .75 * b.distance]
    pa, pb = np.float32([ka[m.queryIdx].pt for m in ms]), np.float32([kb[m.trainIdx].pt for m in ms])
    M, inl = cv2.estimateAffine2D(pa, pb, ransacReprojThreshold=5)
    print("head on body:", len(ms), int(inl.sum()), M.round(3).tolist())
    M3 = np.vstack([M, [0, 0, 1]])
    T = np.array([[1, 0, x0], [0, 1, y0], [0, 0, 1]]) @ M3 @ np.diag([s0, s0, 1])
    for e in ("eyes", "down", "half"):
        p = G / f"lady_head_{e}.png"
        if not p.exists():
            continue
        h = cv2.imread(str(p), cv2.IMREAD_UNCHANGED)
        if e != "eyes":                                           # hold every line but the eyes: the eye drawing is fitted to the wide-eyed one
            ga, gb = grey(h), grey(ref)
            ka, da = sift.detectAndCompute(ga, None); kb, db = sift.detectAndCompute(gb, None)
            ms = [a for a, b in cv2.BFMatcher().knnMatch(da, db, k=2) if a.distance < .7 * b.distance]
            pa, pb = np.float32([ka[m.queryIdx].pt for m in ms]), np.float32([kb[m.trainIdx].pt for m in ms])
            q, inl = cv2.estimateAffine2D(pa, pb, ransacReprojThreshold=4)
            print(e, "on eyes:", len(ms), int(inl.sum()), q.round(4).tolist())
            h = cv2.warpAffine(h, q, (ref.shape[1], ref.shape[0]), flags=cv2.INTER_CUBIC)
            m = np.zeros(ref.shape[:2], np.float32)
            k = ref.shape[1] / 1080
            for cx in (450, 610):
                cv2.ellipse(m, (int(cx * k), int(368 * k)), (int(68 * k), int(50 * k)), 0, 0, 360, 1, -1)
            m = cv2.GaussianBlur(m, (0, 0), 9 * k)[..., None]
            # match the skin tone round the eyes before blending
            ring = (m[..., 0] > .02) & (m[..., 0] < .5)
            h[..., :3] = np.clip(h[..., :3].astype(np.float32) + (np.median(ref[ring][:, :3], 0) - np.median(h[ring][:, :3], 0)), 0, 255)
            h = (ref * (1 - m) + h * m).astype(np.uint8)
        hp = h.astype(np.float32); hp[..., :3] *= hp[..., 3:] / 255
        w = cv2.warpPerspective(hp, T, (B.shape[1], B.shape[0]), flags=cv2.INTER_AREA)
        bp = B.astype(np.float32); bp[..., :3] *= bp[..., 3:] / 255
        # head replaces the body's own head; they melt together across the chest
        yy = np.arange(B.shape[0], dtype=np.float32)[:, None, None] / K
        t = np.clip((yy - 420) / 120, 0, 1); t = t * t * (3 - 2 * t)
        o = w * (1 - t) + bp * t
        al = np.maximum(o[..., 3:], 1e-3)
        o[..., :3] = np.clip(o[..., :3] / al * 255, 0, 255)
        o = o.astype(np.uint8)
        a = o[..., 3] > 60
        ys, xs = np.where(a.any(1))[0], np.where(a.any(0))[0]
        cxm = B.shape[1] // 2; hw = max(cxm - xs[0], xs[-1] - cxm) + 20
        o = o[max(ys[0] - 4, 0):ys[-1] + 1, cxm - hw:cxm + hw]
        cv2.imwrite(str(A / f"work/lady_{e}.png"), o); print(e, o.shape)


if __name__ == "__main__":
    if "plate" in sys.argv or len(sys.argv) < 2:
        plate()
    if "lady" in sys.argv or len(sys.argv) < 2:
        lady()
