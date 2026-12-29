"""Raw drawings -> registered cels. Every cel = its master, with only an eye patch and a mouth patch replaced.
Outside those two patches all cels of a view are pixel-identical, so nothing boils between drawings.
Run from art/lib/clerk_faces: uv run --with numpy --with opencv-python-headless python src/build.py"""
import cv2, numpy as np, json
from pathlib import Path
from measure import fit, flat, R
SRC = {"front": {"01_neutral": None, "02_down": "02_down", "03_half": "03_half", "04_shut": "04_shut", "05_notice": "05_notice", "06_glance": "06_glance_b",
                 "07_eh": "07_eh", "08_wide": "08_wide", "09_fright": "09_fright_b", "10_panic": "10_panic_b", "11_tear": "11_tear", "12_smile": "12_smile"},
       "tq": {"01_neutral": None, "02_down": "02_down", "03_tous": "03_tous", "04_shut": "04_shut", "05_dread": "05_dread", "06_fright": "06_fright"}}
EYES = {"front": [(405, 715), (1125, 715), (1125, 1050), (850, 1050), (838, 982), (708, 982), (690, 1050), (405, 1050)],
        "tq": [(275, 715), (900, 715), (900, 1000), (575, 1000), (545, 915), (470, 990), (330, 1000), (275, 960)]}
EXTRA = {"11_tear": [(850, 1000), (1010, 1000), (1010, 1370), (930, 1370), (850, 1200)], "10_panic": [(900, 1000), (1060, 1000), (1060, 1240), (900, 1240)]}
MOUTH = {"front": ((780, 1288), (135, 92)), "tq": ((570, 1226), (112, 84))}
def level(a): return np.clip((a - 6) / 244, 0, 1)
def load(p):
    x = cv2.imread(str(p), cv2.IMREAD_UNCHANGED).astype(np.float32); return x[..., :3], level(x[..., 3])
def feather(m, r=9):
    d = cv2.distanceTransform((m > 0).astype(np.uint8), cv2.DIST_L2, 5); t = np.clip(d / r, 0, 1); return t * t * (3 - 2 * t)
def poly(sh, *ps):
    m = np.zeros(sh, np.uint8)
    for p in ps: cv2.fillPoly(m, [np.int32(p)], 255)
    return m
def ell(sh, c, r): return cv2.ellipse(np.zeros(sh, np.uint8), c, r, 0, 0, 360, 255, -1)
def skin(x):  # 1 on skin, 0 on eye white, iris, ink
    b, g, r = cv2.split(cv2.GaussianBlur(x, (0, 0), 1.2)); return np.clip((r - g - 10) / 18, 0, 1) * np.clip((r - 120) / 40, 0, 1)
def seat(x, m, hard, hair=False):
    """Seat a patch of drawing x into master m: (1) near the patch border ink lines are pulled onto the master's lines with dense flow that fades
    to nothing 55 px inside, so strands never break; (2) skin tone is matched to the master at the border and diffused inwards. Works on a crop."""
    ys, xs = np.nonzero(hard); p = 90; y0, y1, x0, x1 = max(ys.min() - p, 0), min(ys.max() + p, hard.shape[0]), max(xs.min() - p, 0), min(xs.max() + p, hard.shape[1])
    X, Mm, h = x[y0:y1, x0:x1].copy(), m[y0:y1, x0:x1], (hard[y0:y1, x0:x1] > 0).astype(np.uint8)
    d = cv2.distanceTransform(h, cv2.DIST_L2, 5); g = lambda i: cv2.cvtColor(np.clip(i, 0, 255).astype(np.uint8), cv2.COLOR_BGR2GRAY)
    f = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); f.setFinestScale(0); fl = f.calc(g(Mm), g(X), None)
    fl = np.clip(cv2.GaussianBlur(cv2.medianBlur(fl, 5), (0, 0), 2), -10, 10); w = np.clip(1 - d / 55, 0, 1); w = w * w * (3 - 2 * w)
    yy, xx = np.mgrid[0:h.shape[0], 0:h.shape[1]].astype(np.float32)
    # fringe strands run down through the top border: let their sideways pull fade over 120 px there (sideways only, so raised brows stay raised)
    t = np.clip(1 - (yy - (ys.min() - y0)) / 120, 0, 1).astype(np.float32); wx = np.maximum(w, t * t * (3 - 2 * t)) if hair else w
    X = cv2.remap(X, xx + fl[..., 0] * wx, yy + fl[..., 1] * w, cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE)
    sx = skin(X); k = ((sx > .9) & (skin(Mm) > .9) & (d < 28)).astype(np.float32); diff = cv2.GaussianBlur(Mm - X, (0, 0), 1.5)
    k *= (np.abs(diff).max(-1) < 60); num = 0; den = 0
    for sg, wt in ((10, 1.), (30, .05), (90, .002)):
        num = num + wt * cv2.GaussianBlur(diff * k[..., None], (0, 0), sg); den = den + wt * cv2.GaussianBlur(k, (0, 0), sg)
    D = num / np.maximum(den, 1e-7)[..., None]; out = x.copy(); out[y0:y1, x0:x1] = np.clip(X + D * sx[..., None], 0, 255)
    return out, float(np.abs(D[h > 0]).mean())
def save(p, rgb, a): cv2.imwrite(str(p), np.dstack([np.clip(rgb, 0, 255), a * 255]).round().astype(np.uint8), [cv2.IMWRITE_PNG_COMPRESSION, 7])
def affine(p, mf):  # the fit is slow, so each one is kept in src/fit/
    f = Path("src/fit") / f"{p.stem}.json"; f.parent.mkdir(exist_ok=True)
    if not f.exists(): f.write_text(json.dumps(fit(mf, flat(p))[0].tolist()))
    return np.array(json.loads(f.read_text()))
def main(only=()):
    for d in ("cels", "parts"): Path(d).mkdir(exist_ok=True)
    log = {}
    for v, names in SRC.items():
        m, ma = load(R / f"{v}_00.png"); sh = ma.shape; mf = flat(R / f"{v}_00.png")
        for n, src in names.items():
            if only and f"{v}_{n}" not in only: continue
            if src is None: x = m.copy(); s = np.zeros(2)
            else:
                p = R / f"{v}_{src}.png"; x, _ = load(p); M = affine(p, mf); s = M @ np.array([768, 1000, 1.]) - [768, 1000]
                if np.abs(s).max() > .25: x = cv2.warpAffine(x, M, sh[::-1], flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE)
            eh = poly(sh, EYES[v], *([EXTRA[n]] if v == "front" and n in EXTRA else [])); oh = ell(sh, *MOUTH[v])
            ea, oa = feather(eh) * ma, feather(oh) * ma
            if src: xe, g1 = seat(x, m, eh, True); xo, g2 = seat(x, m, oh)
            else: xe = xo = x; g1 = g2 = 0.
            c = m * (1 - ea[..., None]) + xe * ea[..., None]; c = c * (1 - oa[..., None]) + xo * oa[..., None]
            save(f"cels/{v}_{n}.png", c, ma); save(f"parts/{v}_eyes_{n}.png", xe * (ea > 0)[..., None], ea); save(f"parts/{v}_mouth_{n}.png", xo * (oa > 0)[..., None], oa)
            log[f"{v}_{n}"] = {"moved_px": s.round(2).tolist(), "eye_tone_shift": round(g1, 2), "mouth_tone_shift": round(g2, 2)}
            print(v, n, log[f"{v}_{n}"], flush=True)
    if only and "front_13_fright_hair" not in only: return
    x, a = load(R / "front_13_fright_hair.png"); save("cels/front_13_fright_hair.png", x, a)
if __name__ == "__main__": import sys; main(sys.argv[1:])
