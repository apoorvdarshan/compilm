#!/usr/bin/env -S uv run --quiet --with numpy --with opencv-python-headless python
"""finish: the one pass that makes every shot of Folded look like the same film.

  tools/cut.py --lossless                                     first: writes out/rough-3.mkv without loss, and out/rough-3.json
  tools/finish.py film out/rough-3.mkv [-o out/final.mp4]     the joined film (1062 frames, shots cut by STORY.md)
  tools/subs.py burn out/final.mp4 out/film.mp4               last: subtitles, so they stay still and clean
  tools/finish.py clip shots/s02/a/pick.mp4 [--shot s02]      one clip (uses in/len of the pick.json beside it; --whole for all)
  tools/finish.py picks [s02 s08 ...]                         before/after sheets for every pick that exists
  tools/finish.py measure out/rough-3.mp4                     print what each shot needs, render nothing

What it does, in this order, to each shot:
  1 clean    averages the drawing with itself over +-3 frames, only where nothing moves: no boiling wood, no crawling cork.
             Anything that moves, and every ink line that shifts, is left alone. Never reaches across a cut.
  2 detail   the video model over-sharpens (fine detail about twice the masters', white halos on ink). Brings it back to
             the painted level measured in the masters. Shots that are already right are not touched.
  3 colour   undoes the model's colour drift against the shot's own key.png, keeps her irises teal, then moves the shot
             gently into the family of the approved frames (art/look, clerk.png first). A shot already inside is not touched.
  4 lines    with --scale 2: Lanczos enlargement plus a line-tightening warp, so ink stays thin and sharp.
  5 glow     soft bloom on highlights only; ink stays black.
  6 print    gate weave under a pixel, paper fibre that is fixed for a shot, fine film grain on every frame.
             Weave repeats exactly over the film, so the last frame runs back into the first.

Per-shot overrides for the director, optional: src/finish.json, e.g. {"s08": {"look": 0.15, "glow": 1.4}, "s16": {"weave": 0}}
Keys: clean detail drift look teal glow grain paper weave (strengths, see DEFAULT), lift (added OKLab lightness) and green
(OKLab hue in degrees from which green counts as a drifted iris; ivy and garden sit at 96-108, so 111 spares them)."""
import argparse, json, math, os, re, subprocess, sys, time
from multiprocessing import Pool
from pathlib import Path
import cv2
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
W, H, FPS, FILM = 1080, 1920, 24, 1062
DEFAULT = dict(clean=1.0, detail=1.0, drift=0.85, look=0.6, teal=0.0, green=111, glow=1.0, grain=1.0, paper=1.0, weave=1.0, lift=0.0)
SHOT = {  # only what differs from DEFAULT
    **{s: dict(teal=1.0) for s in ("s02", "s06", "s12", "s14")},   # her eyes are in these
    "s08": dict(look=0.3), "s09": dict(look=0.4),            # open air: its own palette, only a nudge
    "s16": dict(look=0.0, drift=0.0, detail=0.0, glow=0.5, paper=0.5, weave=0.6),  # white letters on black
}
YW = np.array([.299, .587, .114], np.float32)
M1 = np.array([[.4122214708, .5363325363, .0514459929], [.2119034982, .6806995451, .1073969566], [.0883024619, .2817188376, .6299787005]])
M2 = np.array([[.2104542553, .793617785, -.0040720468], [1.9779984951, -2.428592205, .4505937099], [.0259040371, .7827717662, -.808675766]])


# ---------------------------------------------------------------- colour maths
def lin(x): return np.where(x <= .04045, x / 12.92, ((np.maximum(x, 0) + .055) / 1.055) ** 2.4)
def gam(x): x = np.maximum(x, 0); return np.where(x <= .0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - .055)
def oklab(rgb): return np.cbrt(lin(rgb) @ M1.T) @ M2.T
def unoklab(lab): return gam(((lab @ np.linalg.inv(M2).T) ** 3) @ np.linalg.inv(M1).T)
def smooth(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def blur(x, s): return cv2.GaussianBlur(x, (0, 0), s)
def luma(x): return cv2.transform(x, YW[None])


# ---------------------------------------------------------------- reading
def probe(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-count_packets", "-show_entries",
                        "stream=width,height,r_frame_rate,nb_read_packets,color_space,pix_fmt", "-of", "json", str(path)],
                       capture_output=True, text=True)
    if r.returncode or not json.loads(r.stdout or "{}").get("streams"): raise SystemExit(f"finish: {path} is missing or is not a video")
    s = json.loads(r.stdout)["streams"][0]
    a, b = map(int, s["r_frame_rate"].split("/"))
    space = s.get("color_space", "unknown")
    rgb = s["pix_fmt"].startswith(("gbr", "rgb", "bgr"))
    # Veo writes BT.601 colour without saying so (measured against the start frames). Untagged therefore means 601.
    m = None if rgb else {"bt709": "bt709", "bt2020nc": "bt2020"}.get(space, "bt601")
    return dict(w=s["width"], h=s["height"], fps=a / b, n=int(s["nb_read_packets"]), matrix=m)


def read(path, info, i0, n, matrix=None):
    """n frames from frame i0 as float32 RGB 0-1, scaled and centre-cropped to 1080x1920."""
    m = matrix or info["matrix"]
    vf = []
    if (info["w"], info["h"]) != (W, H):
        s = max(W / info["w"], H / info["h"])
        size = f"w={max(W, round(info['w'] * s))}:h={max(H, round(info['h'] * s))}:"
    else:
        size = ""
    vf.append(f"scale={size}" + (f"in_color_matrix={m}:in_range=tv:" if m else "") + "out_range=pc:flags=lanczos+accurate_rnd+full_chroma_int+full_chroma_inp")
    vf += ["format=rgb48le", f"crop={W}:{H}"]
    cmd = ["ffmpeg", "-v", "error", "-nostdin", "-threads", "2"]
    if i0 > 0: cmd += ["-ss", f"{(i0 - .5) / info['fps']:.6f}"]
    cmd += ["-i", str(path), "-vf", ",".join(vf), "-frames:v", str(n), "-f", "rawvideo", "-"]
    p = subprocess.run(cmd, capture_output=True)
    if p.returncode: raise SystemExit(f"finish: cannot read {path} (moved or deleted meanwhile?): {p.stderr.decode(errors='replace').strip()[-300:]}")
    f = np.frombuffer(p.stdout, "<u2").reshape(-1, H, W, 3)
    if len(f) < n: raise SystemExit(f"finish: {path} gave {len(f)} of {n} frames from frame {i0}")
    return f.astype(np.float32) / 65535


def still(path):
    k = cv2.imread(str(path), cv2.IMREAD_COLOR)
    s = max(W / k.shape[1], H / k.shape[0])
    k = cv2.resize(k, (max(W, round(k.shape[1] * s)), max(H, round(k.shape[0] * s))), interpolation=cv2.INTER_LANCZOS4 if s > .5 else cv2.INTER_AREA)
    y, x = (k.shape[0] - H) // 2, (k.shape[1] - W) // 2
    return k[y:y + H, x:x + W, ::-1].astype(np.float32) / 255


# ---------------------------------------------------------------- which frames are which shot
def story():
    """[(shot, first, end)] from the table in STORY.md."""
    t = re.findall(r"^\|\s*(s\d\d)\s*\|\s*(\d+)-(\d+)\s*\|", (ROOT / "STORY.md").read_text(), re.M)
    return [(s, int(a), int(b)) for s, a, b in t]


def parts(film, cuts):
    """[(shot, first, frames, source file or None)]: what tools/cut.py says it joined, so a mixed shot is treated part by part."""
    side = film.with_suffix(".json")
    known = json.loads(side.read_text()).get("shots", {}) if side.exists() else {}
    if not known: print(f"finish: no {side.name} beside the film, so key frames are not used and shots mixed from two takes count as one")
    out = []
    for s, i, e in cuts:
        ps = known.get(s, {}).get("parts") or [{"frames": e - i, "file": None}]
        if sum(p["frames"] for p in ps) != e - i: ps = [{"frames": e - i, "file": None}]
        for p in ps:
            out.append((s, i, p["frames"], ROOT / p["file"] if p.get("file") else None)); i += p["frames"]
    return out


def knobs(shot):
    k = {**DEFAULT, **SHOT.get(shot, {})}
    f = ROOT / "src/finish.json"
    if f.exists(): k.update(json.loads(f.read_text() or "{}").get(shot, {}))
    return k


# ---------------------------------------------------------------- what a shot needs
def bands(y):
    a = blur(y, .8); b = blur(a, 1.4); c = blur(b, 3)
    return y - a, a - b, b - c
def rms(x): return float(np.sqrt((x * x).mean())) + 1e-6
def energy(rgb): return np.array([rms(b) for b in bands(luma(rgb))]) * 255


def detail_gains(e, key_e=None):
    """How much of each fine band to keep. Masters: band2/band3 is 0.86-1.04, band1/band3 about 1.3. Veo: 1.3-1.45 and 1.65-1.85."""
    if e[2] < 1.0: return np.ones(3)                          # nearly empty picture (title, black)
    crunch = e[1] / e[2]
    if key_e is not None: g3 = np.clip(key_e[2] / e[2], .75, 1.0)
    else: g3 = 1 - .15 * smooth(crunch, 1.08, 1.3)
    want = np.array([1.22, 1.0])
    if key_e is not None: want = np.clip(key_e[:2] / key_e[2], [.9, .85], [1.45, 1.08])
    g = np.array([want[0] * e[2] * g3 / e[0], want[1] * e[2] * g3 / e[1], g3])
    if crunch < 1.1: g = np.maximum(g, 1)                     # drawn or coded shot, already right
    return np.clip(g, .5, 1.08)


def stats(frames):
    """Look of a shot, measured on softened quarter-size frames so ink and texture do not count."""
    o = np.concatenate([oklab(cv2.resize(blur(f, 3), (W // 4, H // 4), interpolation=cv2.INTER_AREA).reshape(-1, 3)) for f in frames])
    L, C = o[:, 0], np.hypot(o[:, 1], o[:, 2])
    p = np.percentile(L, [4, 50, 96])
    lo, hi = np.percentile(L, [30, 75])
    return dict(L=p, C=np.percentile(C, [50, 90]).mean(), sh=o[L < lo, 1:].mean(0), hi=o[L > hi, 1:].mean(0))


def family():
    """The range the approved frames span, widened a little. clerk.png is the centre, its neighbours say how far is still home."""
    c = stats([still(ROOT / "art/look/clerk.png")])
    rest = [stats([still(f)]) for f in sorted((ROOT / "art/look").glob("*.png")) if f.name != "clerk.png"]
    slack = dict(L=np.array([.02, .035, .03]), C=.006, sh=.008, hi=.010)
    span = {k: (np.min([x[k] for x in [c, *rest]], 0) - slack[k], np.max([x[k] for x in [c, *rest]], 0) + slack[k]) for k in c}
    span["L"][1][:] += [.02, .10, .10]; span["C"] = (span["C"][0], span["C"][1] + .04)      # bright and saturated is what we want: only dull is pulled
    return span


def outside(v, span): return np.clip(v, *span) - v                # how far to go to be back in the family; 0 when inside


def drift_fit(frame, key):
    """3x4 matrix taking the model's colours back to its own start frame, or None if the pictures do not match."""
    a, b = [cv2.resize(blur(x, 6), (W // 8, H // 8), interpolation=cv2.INTER_AREA).reshape(-1, 3).astype(np.float64) for x in (frame, key)]
    if np.corrcoef(a @ YW, b @ YW)[0, 1] < .97: return None
    A = np.c_[a, np.ones(len(a))]
    ident = np.eye(4)[:, :3]
    w = np.ones(len(a))
    for _ in range(4):                                         # robust: pixels that really changed do not vote
        Aw = A * w[:, None]
        reg = .02 * len(a) * np.diag([1, 1, 1, .3])
        X = np.linalg.solve(Aw.T @ A + reg, Aw.T @ b + reg @ ident)
        r = np.linalg.norm(A @ X - b, axis=1)
        w = 1 / (1 + (r / (np.median(r) * 2 + 1e-4)) ** 2)
    return X


def make_lut(k, X, st, ref, n=33):
    """Colour change of one shot as an n^3 table of differences."""
    g = np.linspace(0, 1, n)
    rgb = np.stack(np.meshgrid(g, g, g, indexing="ij"), -1).reshape(-1, 3)     # [r, g, b]
    x = rgb
    if X is not None: x = rgb + np.clip((np.c_[rgb, np.ones(len(rgb))] @ X - rgb) * k["drift"], -.06, .06)
    o = oklab(np.clip(x, 0, 1))
    L, a, b = o.T.copy()
    if k["teal"]:                                              # her irises: the model slides them from teal (188) to green (148)
        C, h = np.hypot(a, b), np.degrees(np.arctan2(b, a)) % 360
        w = min(k["teal"], 1) * smooth(h, k["green"], k["green"] + 14) * (h < 190) * smooth(C, .02, .045)
        h2 = np.radians(h + w * (190 - h) * .9)
        a, b = C * np.cos(h2), C * np.sin(h2)
    s = k["look"]
    if s and st is not None:
        d = np.clip(outside(st["L"], ref["L"]) * s, -.045, .045)
        L = L + np.interp(L, [0, *st["L"], 1], [0, *d, 0])
        gain = np.clip(1 + outside(st["C"], ref["C"]) / max(st["C"], .01) * s, .95, 1.22)
        a, b = a * gain, b * gain
        body = smooth(L, .17, .34) * (1 - smooth(L, .88, 1))   # ink and white take no tint
        for part, w in (("sh", 1 - smooth(L, *st["L"][:2])), ("hi", smooth(L, *st["L"][1:]))):
            t = np.clip(outside(st[part], ref[part]) * s, -.012, .012)
            a, b = a + t[0] * w * body, b + t[1] * w * body
    L = L + k["lift"] * smooth(L, 0, .3)
    out = np.clip(unoklab(np.stack([L, a, b], 1)), 0, 1)
    return (out - rgb).reshape(n, n, n, 3).astype(np.float32)


def apply_lut(img, lut):
    """Trilinear, by two bilinear lookups into an atlas (green, blue) with one tile per red step."""
    n = lut.shape[0]
    atlas = lut.reshape(n * n, n, 3)
    r = np.clip(img[..., 0], 0, 1) * (n - 1)
    r0 = np.minimum(r.astype(np.int32), n - 2); f = (r - r0)[..., None]
    gx = np.clip(img[..., 1], 0, 1) * (n - 1); bx = np.clip(img[..., 2], 0, 1) * (n - 1)
    y0 = (r0 * n).astype(np.float32) + gx
    lo = cv2.remap(atlas, bx, y0, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    hi = cv2.remap(atlas, bx, y0 + n, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    return img + lo * (1 - f) + hi * f


def plan_shot(shot, path, info, i0, n, offset, ref, matrix=None, source=None):
    """Measure one shot once; every frame of it then gets the same treatment, so nothing pumps."""
    k = knobs(shot)
    at = sorted({round(i0 + (n - 1) * t) for t in (0, .2, .4, .6, .8, 1)})
    frames = [read(path, info, i, 1, matrix)[0] for i in at]
    source = source or path                                    # the take this came from: its first frame should be its key.png
    key = first = None
    if source.suffix != ".png" and source.exists() and (source.parent / "key.png").exists():
        first, key = read(source, probe(source), 0, 1)[0], still(source.parent / "key.png")
        if np.corrcoef(blur(first @ YW, 6)[::8, ::8].ravel(), blur(key @ YW, 6)[::8, ::8].ravel())[0, 1] < .97: key = first = None
    e = np.median([energy(f) for f in frames], 0)
    g = detail_gains(e, None)
    if key is not None:
        g = detail_gains(energy(first), energy(key))
        g = np.clip(g * np.clip(energy(first) / e * (e[2] / energy(first)[2]), .85, 1.0), .5, 1.08)   # the crunch grows as a clip runs
    g = 1 + (g - 1) * k["detail"]
    X = drift_fit(soften(first, g), key) if key is not None and k["drift"] else None
    soft = [soften(f, g) for f in frames]
    if X is not None: soft = [np.clip(f + (f @ X[:3] + X[3] - f) * k["drift"], 0, 1).astype(np.float32) for f in soft]
    st = stats(soft) if shot != "s16" else None
    return dict(shot=shot, path=str(path), info=info, matrix=matrix, i0=i0, n=n, offset=offset, k=k, gains=g.tolist(),
                lut=make_lut(k, X, st, ref), energy=e.tolist(), key=key is not None, drift=X is not None,
                luma=[float((f @ YW).mean() * 255) for f in (frames[0], frames[-1])])


# ---------------------------------------------------------------- the passes
def soften(img, g):
    if np.allclose(g, 1, atol=.01): return img
    a = blur(img, .8); b = blur(a, 1.4); c = blur(b, 3)
    return c + g[2] * (b - c) + g[1] * (a - b) + g[0] * (img - a)


def clean(win, y, t, amount):
    """win: consecutive frames of one shot, y: their luma 0-255, t: index of the one to clean."""
    me = win[t]
    if amount <= 0 or len(win) == 1: return me
    acc, tot = me.copy(), np.ones((H, W), np.float32)
    for j in range(len(win)):
        if j == t: continue
        d = cv2.absdiff(y[j], y[t])
        if d.max() < .02: continue                             # the same drawing held: nothing to learn from it
        near = cv2.blur(d, (9, 9))
        if near.min() > 3.6: continue
        w = np.clip((3.6 - near) * (1 / 2.2), 0, 1) * np.clip((14 - d) * .125, 0, 1) * np.float32(amount)
        cv2.accumulateProduct(win[j], cv2.merge([w, w, w]), acc); tot += w
    return acc / cv2.merge([tot, tot, tot])


def glow(img, s, scale):
    if s <= 0: return img
    h, w = img.shape[:2]
    q = cv2.resize(img, (W // 4, H // 4), interpolation=cv2.INTER_AREA)
    y = luma(q)
    q = q * smooth(y, .66, .97)[..., None].astype(np.float32)
    b = blur(q, 3.5) * .55 + blur(q, 14) * .45
    b *= np.array([1.0, .84, .58], np.float32) * (.20 * s)
    b = cv2.resize(b, (w, h), interpolation=cv2.INTER_CUBIC)
    keep = smooth(luma(img), .04, .30)[..., None].astype(np.float32)      # ink stays ink
    b = np.clip(b, 0, 1) * (.25 + .75 * keep)
    return 1 - (1 - np.clip(img, 0, 1)) * (1 - b)


def weave_at(f, s):
    """Offset in 1080-wide pixels at film frame f. Whole numbers of cycles over the film: it loops."""
    u = 2 * math.pi * f / FILM
    x = .26 * math.sin(23 * u + .4) + .17 * math.sin(61 * u + 2.1) + .08 * math.sin(211 * u + 1.0)
    y = .34 * math.sin(17 * u + 1.3) + .20 * math.sin(47 * u + .2) + .11 * math.sin(173 * u + 2.6)
    return x * s, y * s


def place(img, f, s, scale):
    """Enlarge and weave in one resampling, then tighten the ink when enlarging."""
    dx, dy = weave_at(f, s)
    if scale == 1 and abs(dx) + abs(dy) < .01: return img
    w, h = round(W * scale), round(H * scale)
    M = np.array([[scale, 0, (scale - 1) / 2 + dx * scale], [0, scale, (scale - 1) / 2 + dy * scale]])
    big = cv2.warpAffine(img, M, (w, h), flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REFLECT_101)
    if scale <= 1: return big
    y = blur(luma(big), .7)
    gx, gy = cv2.Sobel(y, cv2.CV_32F, 1, 0, scale=.25), cv2.Sobel(y, cv2.CV_32F, 0, 1, scale=.25)
    e = blur(np.minimum(np.hypot(gx, gy), .22), 1.3)
    sx, sy = cv2.Sobel(e, cv2.CV_32F, 1, 0, scale=.25), cv2.Sobel(e, cv2.CV_32F, 0, 1, scale=.25)
    lim = .55 * scale / 2
    ys, xs = np.mgrid[0:h, 0:w].astype(np.float32)
    mx = xs - np.clip(sx * 22 * scale, -lim, lim); my = ys - np.clip(sy * 22 * scale, -lim, lim)
    return cv2.remap(big, mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT_101)


_tiles = {}
def grain_tiles(scale):
    if scale not in _tiles:
        r = np.random.default_rng(45)
        h, w = round((H + 256) * scale), round((W + 256) * scale)
        out = []
        for i in range(3):
            a = blur(r.standard_normal((h, w)).astype(np.float32), .62 * scale)
            out.append(a / a.std())
        fibre = r.standard_normal((h, w)).astype(np.float32)
        f1 = cv2.GaussianBlur(fibre, (0, 0), 2.6 * scale, sigmaY=.7 * scale); f2 = blur(fibre[::-1], .9 * scale)
        f = .5 * f1 / f1.std() + f2 / f2.std()
        _tiles[scale] = (out, f / f.std())
    return _tiles[scale]


def cut(tile, r, h, w):
    y, x = r.integers(0, tile.shape[0] - h), r.integers(0, tile.shape[1] - w)
    t = tile[y:y + h, x:x + w]
    if r.integers(2): t = t[:, ::-1]
    if r.integers(2): t = t[::-1]
    return t


def film_print(img, f, shot, k, scale):
    h, w = img.shape[:2]
    tiles, fibre = grain_tiles(scale)
    y = luma(img)[..., None]
    r = np.random.default_rng([45, f])
    y = np.clip(y, 0, 1)
    amp = (.22 + .78 * np.sqrt(4 * y * (1 - y))) * (2.0 / 255) * k["grain"]          # most in the midtones, little in black and white
    img = img + cut(tiles[f % 3], r, h, w)[..., None] * amp
    c = cut(tiles[(f + 1) % 3], r, h, w)[..., None] * amp * .35
    img = img + c * np.array([1, -.25, -.9], np.float32)
    if k["paper"]:
        rs = np.random.default_rng([451, int(shot[1:]) if shot else 0])
        img = img * (1 + np.clip(cut(fibre, rs, h, w), -2.5, 2.5)[..., None] * .006 * k["paper"])
    return img


def to_yuv(rgb, f):
    """BT.709 studio range 4:2:0, dithered once, at the very end."""
    rgb = np.clip(rgb, 0, 1)
    y = cv2.transform(rgb, np.array([[.2126, .7152, .0722]], np.float32))
    cb, cr = (rgb[..., 2] - y) / 1.8556, (rgb[..., 0] - y) / 1.5748
    k = np.array([[.25, .5, .25]], np.float32)
    cb, cr = [cv2.filter2D(c, -1, k, borderType=cv2.BORDER_REPLICATE) for c in (cb, cr)]
    cb, cr = [(c[0::2, ::2] + c[1::2, ::2]) * .5 for c in (cb, cr)]
    r = np.random.default_rng([99, f])
    def q(p, s, o):
        d = r.random(p.shape, np.float32) + r.random(p.shape, np.float32) - 1
        return np.clip(np.rint(p * s + o + d * .5), 16, 240 if o == 128 else 235).astype(np.uint8)
    return q(y, 219, 16).tobytes() + q(cb, 224, 128).tobytes() + q(cr, 224, 128).tobytes()


def one_frame(win, y, t, p, f, scale):
    k = p["k"]
    x = clean(win, y, t, k["clean"])
    x = soften(x, p["gains"])
    x = np.clip(apply_lut(np.clip(x, 0, 1), p["lut"]), 0, 1).astype(np.float32)
    x = place(x, f, k["weave"], scale)
    x = glow(x, k["glow"], scale)
    return film_print(x, f, p["shot"], k, scale)


def chunk(job):
    cv2.setNumThreads(2)
    p, a, b, scale, R = job                                    # frames a..b of the shot
    lo, hi = max(0, a - R), min(p["n"], b + R)
    src = read(Path(p["path"]), p["info"], p["i0"] + lo, hi - lo, p["matrix"])
    y, out = [luma(f) * 255 for f in src], []
    for i in range(a, b):
        s, e = max(0, i - R - lo), min(hi - lo, i + R + 1 - lo)
        out.append(to_yuv(one_frame(src[s:e], y[s:e], i - lo - s, p, p["offset"] + i, scale), p["offset"] + i))
    return b"".join(out)


def sound_codec(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "a:0", "-show_entries", "stream=codec_name", "-of", "csv=p=0", str(path)], capture_output=True, text=True)
    return r.stdout.strip() or "none"


def render(plans, dst, a):
    dst = Path(dst); dst.parent.mkdir(parents=True, exist_ok=True)
    tmp = dst.with_suffix(".part.mp4")
    w, h = round(W * a.scale), round(H * a.scale)
    tag = ["-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"]
    cmd = ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "yuv420p", "-s", f"{w}x{h}", "-r", str(FPS), *tag, "-i", "-"]
    if a.audio: cmd += ["-i", str(a.audio), "-map", "0:v", "-map", "1:a?", *(["-c:a", "copy"] if sound_codec(a.audio) in ("aac", "none") else ["-c:a", "aac", "-b:a", "320k"])]
    cmd += ["-vf", "setparams=range=tv:colorspace=bt709:color_primaries=bt709:color_trc=bt709", "-c:v", "libx264", "-preset", a.preset,
            "-crf", str(a.crf), "-pix_fmt", "yuv420p", "-x264-params", "aq-mode=3:deblock=-1,-1:keyint=48", *tag, "-t", f"{sum(p['n'] for p in plans) / FPS:.6f}", "-movflags", "+faststart", str(tmp)]
    enc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    jobs = [(p, i, min(p["n"], i + 12), a.scale, 3) for p in plans for i in range(0, p["n"], 12)]
    total, done, t0 = sum(p["n"] for p in plans), 0, time.time()
    try:
        with Pool(a.jobs) as pool:
            for j, data in zip(jobs, pool.imap(chunk, jobs)):
                enc.stdin.write(data); done += j[2] - j[1]
                if sys.stderr.isatty() or done == total: print(f"\r  {done}/{total} frames, {done / (time.time() - t0):.1f} per second", end="", file=sys.stderr)
        enc.stdin.close(); print(file=sys.stderr)
        if enc.wait(): raise SystemExit("finish: the encoder failed")
        os.replace(tmp, dst)                                   # never leave a half film under the real name
    finally:
        if enc.poll() is None: enc.kill()
        tmp.unlink(missing_ok=True)


# ---------------------------------------------------------------- looking at it
def label(img, text):
    cv2.rectangle(img, (0, 0), (18 + 13 * len(text), 34), (20, 14, 24), -1)
    cv2.putText(img, text, (9, 24), cv2.FONT_HERSHEY_SIMPLEX, .65, (235, 240, 250), 1, cv2.LINE_AA)
    return img


def eight(x): return (np.clip(x, 0, 1) * 255 + .5).astype(np.uint8)[..., ::-1].copy()


def busiest(y):
    """Centre of a 270x270 window with plenty of ink: worth looking at close."""
    e = cv2.blur(np.abs(cv2.Laplacian(blur(y, 1), cv2.CV_32F)), (271, 271))
    m = np.zeros_like(e); m[260:1500, 150:W - 150] = 1
    _, _, _, (x, yy) = cv2.minMaxLoc(e * m)
    return x, yy


def sheet(plans, dst):
    """One row per shot: before | after, whole; then the same detail before | after at 200 %."""
    dst = Path(dst); dst.parent.mkdir(parents=True, exist_ok=True)
    rows = []
    for p in plans:
        t = p["n"] // 2
        lo, hi = max(0, t - 3), min(p["n"], t + 4)
        win = read(Path(p["path"]), p["info"], p["i0"] + lo, hi - lo, p["matrix"])
        raw, fin = win[t - lo], one_frame(win, [luma(f) * 255 for f in win], t - lo, p, p["offset"] + t, 1)
        cx, cy = busiest(luma(raw))
        full = [cv2.resize(eight(x), (540, 960), interpolation=cv2.INTER_AREA) for x in (raw, fin)]
        zoom = [cv2.resize(eight(x)[cy - 120:cy + 120, cx - 135:cx + 135], (540, 480), interpolation=cv2.INTER_NEAREST) for x in (raw, fin)]
        g = p["gains"]
        label(full[0], f"{p['shot'] or 'clip'} before"); label(full[1], "after"); label(zoom[0], "before 200%")
        label(zoom[1], f"after  detail {g[0]:.2f} {g[1]:.2f} {g[2]:.2f}")
        rows.append(np.hstack([full[0], full[1], np.vstack(zoom)]))
    for i in range(0, len(rows), 3):
        name = dst if len(rows) <= 3 else dst.with_name(f"{dst.stem}-{i // 3 + 1}{dst.suffix}")
        cv2.imwrite(str(name), np.vstack(rows[i:i + 3]), [cv2.IMWRITE_JPEG_QUALITY, 90]); print("sheet", name)


def report(plans):
    print("shot  from  frames  key  drift  luma first/last   fine detail b1/b3 b2/b3 (masters 1.3 1.0)   detail kept")
    for p in plans:
        e = p["energy"]
        print(f"{p['shot'] or '-':4}  {p['offset']:4}  {p['n']:5}   {'yes' if p['key'] else ' - '}  {'yes' if p['drift'] else ' - '}   {p['luma'][0]:5.0f} {p['luma'][1]:5.0f}"
              f"          {e[0] / e[2]:.2f} {e[1] / e[2]:.2f}                       " + " ".join(f"{g:.2f}" for g in p["gains"]))
        if not 70 <= p["luma"][0] <= 150 and p["shot"] != "s16": print(f"      {p['shot']}: mean luma outside the contract's 70-150")


def next_name(stem):
    n = 1
    while (ROOT / f"out/{stem}-{n}.mp4").exists(): n += 1
    return ROOT / f"out/{stem}-{n}.mp4"


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("mode", choices=["film", "clip", "picks", "measure"]); ap.add_argument("what", nargs="*")
    ap.add_argument("-o", "--out"); ap.add_argument("--shot", default=""); ap.add_argument("--whole", action="store_true")
    ap.add_argument("--scale", type=float, default=1, choices=[1, 1.5, 2], help="1.5 = 1620x2880, 2 = 2160x3840")
    ap.add_argument("--matrix", choices=["bt601", "bt709"], help="force the colour matrix of the input")
    ap.add_argument("--audio", help="sound file to lay under the picture; default: the sound of the input film")
    ap.add_argument("--jobs", type=int, default=4); ap.add_argument("--crf", type=float, default=14); ap.add_argument("--preset", default="slow")
    ap.add_argument("--no-sheet", action="store_true"); ap.add_argument("--sheet-only", action="store_true", help="before/after pictures, no film: quick"); ap.add_argument("--only", help="film: just these shots, e.g. s01,s02")
    a = ap.parse_args()
    ref = family()
    plans = []
    if a.mode in ("film", "measure"):
        if len(a.what) != 1: ap.error("name one film file")
        path = Path(a.what[0]).resolve(); info = probe(path)
        cuts = story()
        if abs(info["fps"] - FPS) > .01: raise SystemExit(f"finish: {path.name} runs at {info['fps']} fps, not {FPS}")
        if info["n"] != cuts[-1][2]: raise SystemExit(f"finish: {path.name} has {info['n']} frames, STORY.md says {cuts[-1][2]}. Use 'clip' for anything else.")
        if a.only: cuts = [c for c in cuts if c[0] in a.only.split(",")]
        plans = [plan_shot(s, path, info, i, n, i, ref, a.matrix, src) for s, i, n, src in parts(path, cuts)]
        a.audio = a.audio or (path if not a.only else None)
        out = Path(a.out).resolve() if a.out else next_name("finished")
    elif a.mode == "clip":
        if len(a.what) != 1: ap.error("name one clip")
        path = Path(a.what[0]).resolve(); info = probe(path)
        shot = a.shot or next((x for x in path.parts if re.fullmatch(r"s\d\d", x)), "")
        i0, n = 0, info["n"]
        pj = path.parent / "pick.json"
        if path.name == "pick.mp4" and pj.exists() and not a.whole:
            j = json.loads(pj.read_text()); i0 = round(j.get("in", 0) * info["fps"]); n = min(info["n"] - i0, round(j["len"] * info["fps"] * j.get("speed", 1)))
        plans = [plan_shot(shot, path, info, i0, n, dict((s, i) for s, i, _ in story()).get(shot, 0), ref, a.matrix)]
        out = Path(a.out).resolve() if a.out else ROOT / f"out/finish/{'-'.join(path.with_suffix('').parts[-3:])}.mp4"
    else:
        for s, i, e in story():
            if a.what and s not in a.what: continue
            for path in sorted((ROOT / "shots" / s).glob("*/pick.mp4")):
                try:
                    info = probe(path); pj = path.parent / "pick.json"
                    j = json.loads(pj.read_text()) if pj.exists() else {}
                    i0 = min(round(j.get("in", 0) * info["fps"]), max(0, info["n"] - 2)); n = min(info["n"] - i0, e - i)
                    plans.append(plan_shot(s, path, info, i0, n, i, ref, a.matrix)); plans[-1]["take"] = path.parent.name
                except (subprocess.CalledProcessError, ValueError, KeyError, SystemExit) as x: print(f"{s}/{path.parent.name}: skipped, {x}")
        out = None
    if not plans: raise SystemExit("finish: nothing to work on yet")
    report(plans)
    if a.mode == "measure": return
    if out and not a.sheet_only: render(plans, out, a); print("film" if a.mode == "film" else "clip", out)
    if not a.no_sheet:
        if a.mode == "picks":
            for p in plans: sheet([p], ROOT / f"out/finish/{p['shot']}-{p['take']}-{int(time.time())}.jpg")
        else: sheet(plans, out.with_name(out.stem + "-before-after.jpg"))


if __name__ == "__main__":
    main()
