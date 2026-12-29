"""Cuts raw/*.png sheets into single packets. Run from films/folded:
uv run --with numpy --with opencv-python-headless --with pillow python art/lib/packets/build.py
All packets land on a 1024 x 1024 clear canvas at one scale, centred, standing on the line y = 968."""
import json
from pathlib import Path
import cv2, numpy as np

HERE = Path(__file__).parent
N, BASE = 1024, 968
PNG = [cv2.IMWRITE_PNG_COMPRESSION, 9]
NAMES = {
 "e1": ["01_missing_man", "02_old_lady", "03_office_worker", "04_green_dress"],
 "e2": ["05_postman", "06_rice_farmer", "07_cook", "08_bride"],
 "e3": ["09_fisherman", "10_singer", "11_station_master", "12_bathhouse_lady"],
 "s1": ["13_nurse", "14_carpenter", "15_painter", "16_dressmaker"],
 "s2": ["17_inn_hostess", "18_sumo_wrestler", "19_ballet_dancer", "20_band_leader"],
 "s3": ["21_mountaineer", "22_pearl_diver", "23_baseball_player", "24_beekeeper"],
 "s4": ["25_professor", "26_motorcyclist", "27_widow", "28_holiday_maker"],
 "s5": ["29_farmers_wife", "30_sailor", "31_doctor", "32_mechanic"],
 "s6": ["33_pilot", "34_fortune_teller", "35_harlequin", "36_hotel_porter"],
 "s7": ["37_grandfather", "38_swimmer", "39_kendo_fencer", "40_sleeper"],
}


def read(p):
    im = cv2.imread(str(p), cv2.IMREAD_UNCHANGED)
    assert im is not None and im.shape[2] == 4, p
    a = np.clip((im[..., 3].astype(np.float32) - 10) / 240, 0, 1)
    im[..., 3] = np.round(a * 255).astype(np.uint8)
    return im


def split(im):
    """four RGBA layers, one per grid cell, each still at full sheet size"""
    h, w = im.shape[:2]
    n, lab, st, cen = cv2.connectedComponentsWithStats((im[..., 3] > 60).astype(np.uint8), connectivity=8)
    big = sorted(range(1, n), key=lambda i: -st[i, 4])[:4]
    cell = lambda i: (cen[i][1] > h / 2) * 2 + (cen[i][0] > w / 2)
    order = sorted(big, key=cell)
    assert [int(cell(i)) for i in order] == [0, 1, 2, 3]
    # every soft edge pixel goes to the nearest packet
    dist = np.stack([cv2.distanceTransform((lab != i).astype(np.uint8), cv2.DIST_L2, 5) for i in order])
    own = dist.argmin(0)
    out = []
    for k in range(4):
        l = im.copy()
        l[(own != k) | (dist[k] > 6)] = 0            # drops specks further than 6 px from the packet
        body = (l[..., 3] > 60).astype(np.uint8)
        m, hl, hs, _ = cv2.connectedComponentsWithStats(1 - body, connectivity=4)
        for j in range(1, m):                        # pinholes inside the drawing become solid
            if hs[j, 4] < 40: l[hl == j, 3] = 255
        l[cv2.erode(body, np.ones((7, 7), np.uint8)) > 0, 3] = 255
        out.append(l)
    return out


def foot(l):
    """floor line = lowest row that is still nearly as wide as the packet; centre = middle of that cloth"""
    a = l[..., 3] > 128
    wid = a.sum(1); y = np.where(wid > .8 * wid.max())[0].max()
    xs = np.where(a[y - 60:y].sum(0) > 30)[0]
    return int(y), int(round((xs.min() + xs.max()) / 2))


def place(l, y, x):
    dy, dx = BASE - y, N // 2 - x
    out = np.zeros((N, N, 4), np.uint8)
    ys, xs = np.where(l[..., 3] > 0)
    assert ys.min() + dy >= 0 and ys.max() + dy < N and xs.min() + dx >= 0 and xs.max() + dx < N
    out[ys + dy, xs + dx] = l[ys, xs]
    return out


def tag_quad(c, seed=(745, 775), tol=34):
    """corners of the cream tag: top-left, top-right, bottom-right, bottom-left (flood fill inside its ink line)"""
    bgr = cv2.medianBlur(c[..., :3].copy(), 7); mask = np.zeros((N + 2, N + 2), np.uint8)
    cv2.floodFill(bgr, mask, seed, 0, (tol,) * 3, (tol,) * 3, 4 | (255 << 8) | cv2.FLOODFILL_MASK_ONLY | cv2.FLOODFILL_FIXED_RANGE)
    m = cv2.morphologyEx(mask[1:-1, 1:-1], cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((25, 25), np.uint8))
    cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    k = max(cs, key=cv2.contourArea); r = cv2.minAreaRect(k)
    fill = cv2.contourArea(k) / (r[1][0] * r[1][1])
    if fill < .84 and tol > 10:                      # leaked out through a gap in the ink: be stricter
        return tag_quad(c, seed, tol - 4)
    p = cv2.boxPoints(r); p = p[np.argsort(p[:, 1])]
    t, b = p[:2][np.argsort(p[:2, 0])], p[2:][np.argsort(p[2:, 0])[::-1]]
    return np.array([t[0], t[1], b[0], b[1]]), fill


def lid_states(O, sheet, y, x):
    """half and shut drawings: only the eye is taken from the redrawn sheet, every other pixel stays the open drawing"""
    lab = lambda c: cv2.cvtColor(c[..., :3].copy(), cv2.COLOR_BGR2LAB).astype(np.float32)
    gray = lambda c: cv2.cvtColor(c[..., :3].copy(), cv2.COLOR_BGR2GRAY)
    keep = (O[..., 3] > 200).astype(np.uint8) * 255; keep[180:470, 420:900] = 0
    sift = cv2.SIFT_create(5000); ka, da = sift.detectAndCompute(gray(O), keep)
    warped = {}
    for s in ("half", "shut"):
        raw = cv2.imread(str(HERE / "raw" / f"{sheet}_{s}.png"), cv2.IMREAD_UNCHANGED)[..., :3]
        V = cv2.warpAffine(raw, np.float32([[1, 0, N // 2 - x], [0, 1, BASE - y]]), (N, N), flags=cv2.INTER_NEAREST)
        kb, db = sift.detectAndCompute(gray(V), keep)
        mt = [p[0] for p in cv2.BFMatcher().knnMatch(da, db, k=2) if p[0].distance < .7 * p[1].distance]
        M, ok = cv2.estimateAffine2D(np.float32([kb[m.trainIdx].pt for m in mt]),
                                     np.float32([ka[m.queryIdx].pt for m in mt]), ransacReprojThreshold=1.5)
        assert ok.sum() > 30, (sheet, s, int(ok.sum()))
        warped[s] = cv2.warpAffine(V, M, (N, N), flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE)
    # where the eye is: what changes in both redraws, grown to everything that moves with it
    # (compared after a blur, so redrawn cloth weave and hatching cancel out and only lids, iris and lashes count)
    soften = lambda c: cv2.GaussianBlur(lab(c), (0, 0), 5)
    diff = [np.linalg.norm(soften(w) - soften(O), axis=2) for w in warped.values()]
    zone = np.zeros((N, N), bool); zone[200:470, 430:900] = True
    n, l, st, _ = cv2.connectedComponentsWithStats(((np.minimum(*diff) > 12) & zone).astype(np.uint8))
    core = l == max(range(1, n), key=lambda i: st[i, 4])
    near = cv2.dilate(core.astype(np.uint8), np.ones((61, 91), np.uint8)) > 0       # lashes and lid crease, never the cloth
    n, l, st, _ = cv2.connectedComponentsWithStats((((np.maximum(*diff) > 13) & near) | core).astype(np.uint8))
    m = np.isin(l, np.unique(l[core])).astype(np.uint8)
    disc = lambda d: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (d, d))
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, disc(41))
    ring = (cv2.dilate(m, disc(31)) - cv2.dilate(m, disc(9))) > 0
    soft = cv2.GaussianBlur(cv2.dilate(m, disc(17)).astype(np.float32), (0, 0), 3)[..., None]
    soft[soft < .004] = 0
    out = {}
    for s, w in warped.items():
        shift = np.median(O[..., :3][ring].astype(np.float32) - w[ring].astype(np.float32), axis=0)
        c = O.copy(); c[..., :3] = np.clip(np.round(O[..., :3] * (1 - soft) + (w.astype(np.float32) + shift) * soft), 0, 255)
        out[s] = c
    ys, xs = np.where(soft[..., 0] > 0)
    return out, [int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())]


def grey_iris(c, centre, r, top):
    """director's ruling 5: the missing man's irises are grey. Only colour changes, the ink stays."""
    y, x = np.mgrid[0:N, 0:N].astype(np.float32)
    m = np.clip(r - np.hypot(x - centre[0], y - centre[1]), 0, 2) / 2 * np.clip(y - top, 0, 2) / 2
    lab = cv2.cvtColor(c[..., :3].astype(np.float32) / 255, cv2.COLOR_BGR2LAB)
    new = lab.copy(); new[..., 0] = np.clip(lab[..., 0] * 1.22, 0, 100); new[..., 1] = -1.5; new[..., 2] = -6
    c = c.copy(); mix = lab * (1 - m[..., None]) + new * m[..., None]
    rgb = np.clip(np.round(cv2.cvtColor(mix, cv2.COLOR_LAB2BGR) * 255), 0, 255).astype(np.uint8)
    c[..., :3] = np.where(m[..., None] > 0, rgb, c[..., :3]); return c


IRIS = dict(open=((689, 384), 29, 377), half=((692, 392), 30, 400))      # packet 01, measured on the drawings

if __name__ == "__main__":
    info = {}
    for sheet, names in NAMES.items():
        for name, l in zip(names, split(read(HERE / "raw" / f"{sheet}.png"))):
            y, x = foot(l); c = place(l, y, x); eye = sheet[0] == "e"
            ys, xs = np.where(c[..., 3] > 128); q, f = tag_quad(c)
            rec = dict(bbox=[int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())], tag=np.round(q, 1).tolist(), eye=None)
            if eye:
                st, rec["eye"] = lid_states(c, sheet, y, x)
                if name == "01_missing_man": c, st["half"] = grey_iris(c, *IRIS["open"]), grey_iris(st["half"], *IRIS["half"])
                for s, im in st.items(): cv2.imwrite(str(HERE / f"{name}_{s}.png"), im, PNG)
            cv2.imwrite(str(HERE / (name + ("_open" if eye else "") + ".png")), c, PNG)
            info[name] = rec; print(name, rec["bbox"], "tag fill %.2f" % f, "eye", rec["eye"], flush=True)
    (HERE / "packets.json").write_text(json.dumps(dict(canvas=N, floor=BASE, packets=info), indent=1))
