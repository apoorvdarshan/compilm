#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.10"
# dependencies = ["numpy", "opencv-python-headless"]
# ///
"""qc: checks a film file against CONTRACT.md and the shot table in STORY.md, and prints a short verdict.

  tools/qc.py out/rough-3.mp4                      the whole film (exit code 1 if anything must be fixed)
  tools/qc.py out/rough-3.mp4 --table              plus one line of numbers per shot
  tools/qc.py out/rough-3.mp4 --sheet out/qc3.jpg  plus a picture: every shot with the safe area and where it moves,
                                                   and out/qc3-problems.jpg: the frames around each problem
  tools/qc.py out/e35.mp4 --cut s01:60,s03:40      another edit: shot names and frame counts in order (or a .json of the same)
  tools/qc.py shots/s05/a/pick.mp4 --shot s05      one clip, checked as if it were that shot
  tools/qc.py --picks [s05 s07b ...]               every window that shots/*/*/pick.json points at, one line each
  --allow s08,512   jumps meant to be there: a whole shot, or one frame      --mute  the file has no sound yet

FIX  breaks the contract.   LOOK  measured as odd, a person has to judge it.
Run it on the rough cut and again after finish.py: a single doubled frame can hide under grain.
What it cannot see: hands, faces, spelling, whether a fold is straight, whether the sound is any good."""
import argparse, json, re, struct, subprocess, sys
from pathlib import Path
import cv2
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
W, H, FPS = 1080, 1920, 24
SW, SH = 270, 480                       # working size: a quarter, which also averages film grain away
SAFE = (.10, .12, .88, .78)             # x0 y0 x1 y1 of the key action (CONTRACT.md)
LUMA = (70, 150)
LUFS, PEAK = -15.0, -1.0
FALLBACK = [("s01", 60), ("s02", 54), ("s03", 60), ("s04", 72), ("s05", 36), ("s06", 54), ("s07", 108), ("s08", 90), ("s09", 66),
            ("s10", 66), ("s11", 66), ("s12", 60), ("s13", 96), ("s14", 66), ("s15", 72), ("s16", 36)]
TITLE = "s16"                           # black background, allowed to be dark and still
cv2.setNumThreads(2); cv2.setRNGSeed(1)


def story():
    try:
        rows = re.findall(r"^\|\s*(s\d\d)\s*\|\s*(\d+)-(\d+)\s*\|", (ROOT / "STORY.md").read_text(), re.M)
        cut = [(s, int(b) - int(a)) for s, a, b in rows]
        if len(cut) > 1: return cut
    except OSError: pass
    return FALLBACK


def parse_cut(text):
    if text.endswith(".json"):
        d = json.loads(Path(text).read_text())
        if isinstance(d, dict): return [(k, int(v)) for k, v in d.items()]
        return [(r["shot"], int(r["frames"])) if isinstance(r, dict) else (r[0], int(r[1])) for r in d]
    return [(p.split(":")[0], int(p.split(":")[1])) for p in text.split(",")]


def spans(cut):
    out, at = [], 0
    for name, n in cut: out.append((name, at, at + n)); at += n
    return out


class Report:
    def __init__(self): self.items = []
    def fix(self, text, frame=None): self.items.append(("FIX", text, frame))
    def look(self, text, frame=None): self.items.append(("LOOK", text, frame))
    def of(self, kind): return [i for i in self.items if i[0] == kind]


# ---------------------------------------------------------------- the file itself

def probe(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(path)], capture_output=True, text=True)
    if r.returncode: sys.exit(f"cannot open {path}: {r.stderr.strip()}")
    return json.loads(r.stdout)


def decode(path):
    """Every frame, never dropped or doubled, as SW x SH RGB."""
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-threads", "3", "-i", str(path), "-map", "0:v:0", "-fps_mode", "passthrough",
                          "-vf", f"scale={SW}:{SH}:flags=area,format=rgb24", "-f", "rawvideo", "-"], stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    size, frames = SW * SH * 3, []
    while len(b := p.stdout.read(size)) == size: frames.append(np.frombuffer(b, np.uint8).reshape(SH, SW, 3))
    err = p.stderr.read().decode().strip(); p.wait()
    return frames, err


def check_file(path, info, n, want, err, rep):
    v = next((s for s in info["streams"] if s["codec_type"] == "video"), None)
    if not v: sys.exit("no picture in this file")
    if (v["width"], v["height"]) != (W, H): rep.fix(f"size is {v['width']}x{v['height']}, must be {W}x{H}")
    if v.get("sample_aspect_ratio", "1:1") not in ("1:1", "0:1", "N/A"): rep.fix(f"pixels are not square ({v['sample_aspect_ratio']})")
    if any("rotation" in d for d in v.get("side_data_list", [])): rep.fix("the file carries a rotation flag")
    if err: rep.fix(f"the file does not decode cleanly: {err.splitlines()[0][:140]}")
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "packet=pts_time", "-of", "csv=p=0", str(path)],
                       capture_output=True, text=True).stdout
    pts = np.sort([float(x) for x in re.findall(r"^[\d.]+", r, re.M)])
    if len(pts) > 2:
        gap = np.diff(pts); bad = np.flatnonzero(np.abs(gap - 1 / FPS) > .004)
        if abs(np.median(gap) - 1 / FPS) > 2e-4: rep.fix(f"plays at {1 / np.median(gap):.3f} fps, must be {FPS}")
        elif len(bad): rep.fix(f"uneven frame times at {len(bad)} places, first after frame {bad[0]}", int(bad[0]))
        if pts[0] > .02: rep.fix(f"the picture starts {pts[0]:.3f} s late")
    if n != want: rep.fix(f"{n} frames, must be {want} ({n - want:+d})")
    if v.get("pix_fmt") != "yuv420p": rep.look(f"pixel format {v.get('pix_fmt')}: phones and YouTube want yuv420p")
    tags = {k: v.get("color_" + k) or "unknown" for k in ("space", "primaries", "transfer")}
    if off := [f"{k} {t}" for k, t in tags.items() if t != "bt709"]: rep.look(f"colour tags: {', '.join(off)}; must be bt709 or apps guess the colours")
    if path.suffix in (".mp4", ".mov"):
        with open(path, "rb") as f:
            order = []
            while len(h := f.read(8)) == 8:
                size, kind = struct.unpack(">I4s", h); order.append(kind); skip = size - 8
                if size == 1: skip = struct.unpack(">Q", f.read(8))[0] - 16
                if size == 0 or skip < 0: break
                f.seek(skip, 1)
        if b"moov" in order and b"mdat" in order and order.index(b"moov") > order.index(b"mdat"): rep.look("index at the end of the file: add -movflags +faststart")
    return v


# ---------------------------------------------------------------- measuring the picture

LIN = np.where(np.arange(256) <= 10, np.arange(256) / 255 / 12.92, ((np.arange(256) / 255 + .055) / 1.055) ** 2.4).astype(np.float32)
DIS = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_FAST)
GX, GY = np.meshgrid(np.arange(SW, dtype=np.float32), np.arange(SH, dtype=np.float32))
BX, BY = SW // 10, SH // 10             # blocks of 10 px here, 40 px in the film


def blocks(a): return cv2.resize(a, (BX, BY), interpolation=cv2.INTER_AREA)


def novelty(a, b):
    """Share of the picture that the frame before cannot explain, even after following every movement: 0 same, about 1 a new picture."""
    flow = DIS.calc(b, a, None)
    w = cv2.remap(a, GX + flow[..., 0], GY + flow[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
    c, k = b.astype(np.float32), (17, 17)
    mw, mc = cv2.blur(w, k), cv2.blur(c, k)
    vw, vc = cv2.blur(w * w, k) - mw * mw, cv2.blur(c * c, k) - mc * mc
    ncc = (cv2.blur(w * c, k) - mw * mc) / np.sqrt(np.maximum(vw, 4) * np.maximum(vc, 4))
    drawn = np.maximum(vw, vc) > 30
    return float((ncc[drawn] < .5).mean()) if drawn.mean() > .02 else float(np.abs(mw - mc).mean() > 12)


def camera(a, b):
    """Movement of the whole frame between two pictures as a 2x3 matrix (shift, turn, zoom), or None."""
    p = cv2.goodFeaturesToTrack(a, 300, .01, 9)
    if p is None or len(p) < 12: return None
    q, ok, _ = cv2.calcOpticalFlowPyrLK(a, b, p, None, winSize=(21, 21), maxLevel=3)
    ok = ok.ravel() == 1
    if ok.sum() < 12: return None
    m, inl = cv2.estimateAffinePartial2D(p[ok], q[ok], ransacReprojThreshold=.35)
    return m if m is not None and inl.mean() > .45 else None


def shift_of(m):
    """How far a camera matrix moves the picture, in film pixels (mean over the four corners and the middle)."""
    if m is None: return 0.0
    pts = np.array([[0, 0, 1], [SW, 0, 1], [0, SH, 1], [SW, SH, 1], [SW / 2, SH / 2, 1]], float)
    return float(np.linalg.norm(pts @ m.T - pts[:, :2], axis=1).mean() * W / SW)


class Film:
    """All per-frame and per-pair numbers. Pair i is the step from frame i-1 to frame i; pair 0 is empty."""
    def __init__(self, rgb):
        self.rgb, n = rgb, len(rgb)
        self.n = n
        self.gray = [cv2.cvtColor(f, cv2.COLOR_RGB2GRAY) for f in rgb]
        soft = [cv2.GaussianBlur(g, (5, 5), 1.1) for g in self.gray]
        self.luma = np.array([float(g.mean()) for g in self.gray])      # .299 .587 .114, as in finish.py, PIL and OpenCV
        self.p99 = np.array([np.percentile(g, 99.5) for g in self.gray]); self.std = np.array([g.std() for g in self.gray])
        self.sat = np.array([float((f.max(2).astype(int) - f.min(2)).mean()) for f in rgb])
        diff = np.zeros((n, BY, BX), np.float32)
        edge = np.zeros((n, BY, BX), np.float32)                        # what a quarter of a film pixel of gate weave does to the ink lines
        for i in range(1, n):
            diff[i] = blocks(cv2.absdiff(soft[i], soft[i - 1]).astype(np.float32)); g = soft[i].astype(np.float32)
            edge[i] = .07 * blocks(cv2.magnitude(cv2.Sobel(g, cv2.CV_32F, 1, 0, scale=.125), cv2.Sobel(g, cv2.CV_32F, 0, 1, scale=.125)))
        quiet = np.percentile(diff[1:].reshape(n - 1, -1), 25, axis=1) if n > 1 else np.zeros(1)
        self.noise = float(min(np.percentile(quiet, 10), 2.5))          # grain and compression that is always there
        self.thr = .9 + 2.2 * self.noise
        self.moved = np.array([int((d > self.thr + e).sum()) for d, e in zip(diff, edge)])  # how many 40 px blocks changed
        self.cam, self.shift, self.nov, self.local = [None] * n, np.zeros(n), np.zeros(n), np.zeros((n, BY, BX), np.float32)
        for i in range(1, n):
            if not self.moved[i]: continue
            m = self.cam[i] = camera(self.gray[i - 1], self.gray[i]); self.shift[i] = shift_of(m)
            if self.moved[i] > .12 * BX * BY: self.nov[i] = novelty(self.gray[i - 1], self.gray[i])
            d = diff[i]
            if self.shift[i] > .25:
                w = cv2.warpAffine(soft[i - 1], m, (SW, SH), borderMode=cv2.BORDER_REPLICATE)
                d = np.minimum(d, blocks(cv2.absdiff(soft[i], w).astype(np.float32)))
            self.local[i] = np.maximum(d - self.thr - edge[i], 0)
        self.diff, self.soft, self.edge = diff.mean((1, 2)), soft, edge
        self.alive = np.array([bool(l.any()) for l in self.local]) | (self.shift > .8)

    def creeps(self, s, e):
        """Does the picture change at all between the frames s and e, slower than one pair can show? Grain and gate weave do not count."""
        k = max(1, min(4, (e - s) // 3)); a, b = (np.mean(self.soft[i:i + k], 0).astype(np.float32) for i in (s, e - k))
        m = camera(a.astype(np.uint8), b.astype(np.uint8))
        if shift_of(m) > 2: return True
        d = cv2.absdiff(a, b)
        if m is not None: d = np.minimum(d, cv2.absdiff(b, cv2.warpAffine(a, m, (SW, SH), borderMode=cv2.BORDER_REPLICATE)))
        return bool((blocks(d) > .9 + .8 * self.noise + 2 * self.edge[s]).sum() > 1)


def flashes(rgb):
    """General and red flashes as in WCAG 2 / ITU-R BT.1702: opposing changes of 10 % relative luminance (darker side under 0.8) together (within
    3 frames) over a quarter of any 10 degree field of a phone. Returns flashes in the second that ends at each frame, for both kinds."""
    gw, gh = 54, 96; bw, bh = 41, 31
    lum, red = [], []
    for f in rgb:
        l = cv2.resize(LIN[f], (gw, gh), interpolation=cv2.INTER_AREA); s = l.sum(2)
        lum.append(l @ np.array([.2126, .7152, .0722], np.float32))
        red.append(np.where(l[..., 0] >= .8 * np.maximum(s, 1e-4), np.maximum(l[..., 0] - l[..., 1] - l[..., 2], 0) * 320, 0))
    def count(series, step, dark):
        n, shape = len(series), (gh, gw); hi, lo, way = series[0].copy(), series[0].copy(), np.zeros(shape, np.int8)
        side, last = np.zeros(shape, np.int8), {k: np.full(shape, -9) for k in (1, -1)}      # side: which way each field went last
        turns = np.zeros((n, *shape), np.uint8)
        for i in range(1, n):
            y = series[i]; hi, lo = np.maximum(hi, y), np.minimum(lo, y)
            down = (hi - y >= step) & (y < dark) & (way != -1); up = (y - lo >= step) & (lo < dark) & (way != 1) & ~down
            last[1][up] = i; last[-1][down] = i; way[up] = 1; way[down] = -1; hi[up] = y[up]; lo[down] = y[down]
            area = cv2.blur((i - last[1] < 3).astype(np.float32) - (i - last[-1] < 3), (bw, bh), borderType=cv2.BORDER_ISOLATED)
            for k in (1, -1):
                together = area * k >= .25            # brighter minus darker: a drawing that moves does both at once and is no flash
                new = together & (side != k); turns[i][new] = 1; side[new] = k
        run = np.cumsum(turns.astype(np.int16), 0)
        most = np.array([int((run[i] - (run[i - FPS] if i >= FPS else 0)).max()) for i in range(n)])
        return np.where(most == 7, 4, most // 2)          # a flash is there and back
    return count(lum, .1, .8), count(red, 20, 1e9)


# ---------------------------------------------------------------- judging the picture

def runs(mask):
    """(start, end) of every stretch of True."""
    e = np.flatnonzero(np.diff(np.concatenate([[0], np.asarray(mask, int), [0]])))
    return list(zip(e[::2].tolist(), e[1::2].tolist()))


def secs(a, b=None): return f"{a / FPS:.2f} s" if b is None else f"{a / FPS:.2f}-{b / FPS:.2f} s"


CUT = .55                               # novelty of a new picture


def zone(x, y):
    if y > SAFE[3]: return "under the app's title and caption"
    if y < SAFE[1]: return "under the app's top bar"
    if x > SAFE[2]: return "under the app's buttons" if y > .40 else "at the right edge"
    if x < SAFE[0]: return "at the left edge"
    return None


def check_picture(film, plan, rep, allow=()):
    """plan: [(shot, start, end)]. Returns one dict of numbers per shot."""
    n, rows, allow = film.n, [], set(allow)
    nov = film.nov
    # cuts: each one has to fall on its frame
    cuts, stills, missing = set(), [], []
    for (prev, _, _), (name, at, _) in zip(plan, plan[1:]):
        if at >= n: break
        if nov[at] >= CUT or film.diff[at] > 25: cuts.add(at); continue
        near = [i for i in range(max(1, at - 14), min(n, at + 15)) if nov[i] >= CUT and i not in cuts]
        if near:
            i = min(near, key=lambda i: abs(i - at)); cuts.add(i)
            rep.fix(f"the cut {prev} to {name} is at frame {i}, must be {at} ({i - at:+d})", i)
        elif film.moved[at] == 0: rep.fix(f"no cut from {prev} to {name} at frame {at}: the picture just goes on", at)
        else: rep.look(f"{prev} to {name} at frame {at} does not read as a cut (fine if it is a match cut)", at)
    flash, redflash = film.flash
    for name, a, b in plan:
        b = min(b, n)
        if a >= b: missing.append(name); continue
        title, idx = name.startswith(TITLE), np.arange(a, b)
        row = dict(shot=name, start=a, end=b, luma=float(film.luma[a:b].mean()), lo=float(film.luma[a:b].min()), hi=float(film.luma[a:b].max()),
                   sat=float(film.sat[a:b].mean()))
        rows.append(row)
        # black and blank
        black = (film.luma[a:b] < 10) & (film.p99[a:b] < 34); blank = (film.std[a:b] < 3) & ~black
        if title:
            if black.all(): rep.fix(f"{name}: the title never appears", a)
        else:
            for s, e in runs(black): rep.fix(f"{name}: black for {e - s} frame{'s' * (e - s > 1)} at {a + s}", a + s)
        for s, e in runs(blank): rep.fix(f"{name}: one flat colour for {e - s} frame{'s' * (e - s > 1)} at {a + s}", a + s)
        # light
        if not title and not black.all():
            m = row["luma"]
            miss = max(LUMA[0] - m, m - LUMA[1])
            if miss > 0: (rep.fix if miss > 3 else rep.look)(f"{name}: mean luma {m:.1f}, must be {LUMA[0]}-{LUMA[1]} ({'too dark' if m < LUMA[0] else 'too bright'})", (a + b) // 2)
            else:
                out = ((film.luma[a:b] < LUMA[0] - 4) | (film.luma[a:b] > LUMA[1] + 4)) & ~black
                if out.sum() > 5:
                    s, e = max(runs(out), key=lambda r: r[1] - r[0])
                    rep.look(f"{name}: luma leaves {LUMA[0]}-{LUMA[1]} at {a + s}-{a + e} (reaches {film.luma[a + s:a + e].min():.0f}-{film.luma[a + s:a + e].max():.0f})", a + (s + e) // 2)
        # movement: pairs inside the shot only
        inside = np.array([i for i in idx if i > a and i not in cuts], int)
        still = np.zeros(b - a, bool); still[inside - a] = ~film.alive[inside]
        drawn = [i for i in inside if film.alive[i]]
        row["drawings"] = len(drawn) + 1
        if not drawn:
            if title: rep.look(f"{name}: a still picture for all {b - a} frames", a)
            elif film.creeps(a, b): rep.look(f"{name}: moves so little that it reads as a still picture", a)
            else: stills.append((name, a))
        elif not title:
            for s, e in runs(still):
                s, length = max(s, 1), e - max(s, 1); what = f"{length} frames at {a + s} ({secs(a + s, a + e)})"
                if length < 5 or length < 10 and s > 1: continue
                slow = film.creeps(a + s - 1, a + e)
                if s == 1 and not slow: (rep.fix if name.startswith("s01") and length >= 8 else rep.look)(f"{name}: nothing moves until frame {a + e}, {length + 1} frames in", a)
                elif length >= 16 and not slow: rep.fix(f"{name}: frozen for {what}", a + s)
                elif length >= 10: rep.look(f"{name}: {'barely moves' if slow else 'held dead still'} for {what}", a + s)
        if drawn:
            # a doubled frame in the middle of smooth movement
            if still.sum() < .25 * (b - a):
                base = min(film.noise, .5); own = np.maximum(film.diff[a:b] - base, 0)
                stutter = [a + s for s, e in runs(still) if e - s == 1 and 2 < s < b - a - 3 and film.moved[a + s] == 0 and min(film.moved[a + s - 1], film.moved[a + s + 1]) > 40
                           and own[s] < .1 * min(own[s - 2:s].min(), own[s + 1:s + 3].min())]
                if stutter: rep.look(f"{name}: doubled frame in smooth movement at {', '.join(map(str, stutter[:5]))}", stutter[0])
        # brightness that flutters up and down
        d = np.diff(film.luma[a:b]); big = d[np.abs(d) > .7]
        turns = int((np.sign(big[1:]) != np.sign(big[:-1])).sum()) if len(big) > 1 else 0
        flutter = turns >= 6 and turns > .125 * (b - a)
        if flutter: rep.look(f"{name}: brightness flutters ({turns} turns in {(b - a) / FPS:.1f} s)", a)
        # jumps: judged between drawings, so holds on twos and threes do not count as calm
        ok_shot = name in allow or name[:3] in allow
        dark = {a + i + k for i in np.flatnonzero(black | blank) for k in (0, 1)}
        seq = np.array([i for i in drawn if i not in dark], int); found, wrong = set(), []
        for k, i in enumerate(seq):
            if ok_shot or i in allow or i in found: continue
            near = np.concatenate([seq[max(0, k - 4):k], seq[k + 1:k + 5]]); near = near[~np.isin(near, list(found))]
            typical = lambda v: float(np.median(np.abs(v[near]))) if len(near) else 0.0
            step = film.luma[i] - film.luma[i - 1]
            if not title and abs(step) > 3 and nov[i] < .2 and abs(step) > 4 * typical(np.diff(film.luma, prepend=film.luma[0])) + 1.5:
                if not flutter: rep.look(f"{name}: brightness steps by {step:+.0f} at {i}", i)
                found.add(i); continue
            if film.diff[i] < 2.2 * typical(film.diff) + .8: continue
            # a foreign frame: it comes, and within three frames the old picture is back
            if nov[i] > .3 or film.diff[i] > 9:
                there = float(cv2.absdiff(film.gray[i], film.gray[i - 1]).mean())
                back = next((j for j in range(i + 1, min(i + 4, b)) if film.moved[j] and float(cv2.absdiff(film.gray[j], film.gray[i - 1]).mean()) < .4 * there), None)
                if back: wrong.append((i, back - 1)); found |= set(range(i, back + 1)); continue
            if nov[i] >= CUT: rep.fix(f"{name}: the whole picture jumps at frame {i} ({secs(i)}), and there is no cut there", i); found.add(i); continue
            beside = max([film.shift[j] for j in (i - 2, i - 1, i + 1, i + 2) if a < j < b], default=0)
            if film.shift[i] > 2.5 and film.shift[i] > 4 * beside and nov[i] < .25: rep.look(f"{name}: the whole frame slips {film.shift[i]:.0f} px at {i}", i); found.add(i); continue
            if nov[i] > .3: rep.look(f"{name}: {100 * nov[i]:.0f} % of the picture changes at once at {i}", i); found.add(i)
        if wrong:
            at = ", ".join(f"{i}" if i == j else f"{i}-{j}" for i, j in wrong[:4]) + (f" and {len(wrong) - 4} more" if len(wrong) > 4 else "")
            rep.fix(f"{name}: a wrong picture flashes up at {at}, then the old one is back", wrong[0][0])
        # where it moves
        heat = film.local[inside].sum(0) if len(inside) else np.zeros((BY, BX), np.float32)
        row["heat"] = heat; total = float(heat.sum())
        if total > 0:
            xs, ys = (np.arange(BX) + .5) / BX, (np.arange(BY) + .5) / BY
            safe = np.outer((ys >= SAFE[1]) & (ys <= SAFE[3]), (xs >= SAFE[0]) & (xs <= SAFE[2]))
            row["outside"] = 1 - float(heat[safe].sum()) / total
            blob = cv2.GaussianBlur(heat, (0, 0), 1.6, borderType=cv2.BORDER_CONSTANT); py, px = np.unravel_index(int(blob.argmax()), blob.shape)
            row["action"] = (float(xs[px]), float(ys[py])); where = zone(*row["action"])
            if where and not title and row["outside"] > .6:
                text = f"{name}: the strongest movement is at x {100 * xs[px]:.0f} %, y {100 * ys[py]:.0f} %, {where}; {100 * row['outside']:.0f} % of it is outside the safe area"
                (rep.fix if row["outside"] > .8 else rep.look)(text, a + int(film.local[a:b, py, px].argmax()))
        # flashes
        row["flash"] = int(max(flash[a:b].max(), redflash[a:b].max()))
        # bars
        if not title and (b - a) > 2:
            pile = np.median(np.stack([film.gray[i] for i in np.linspace(a, b - 1, 7).astype(int)]), 0)
            for side, line in (("top", pile[0]), ("bottom", pile[-1]), ("left", pile[:, 0]), ("right", pile[:, -1])):
                if line.max() < 16 and line.std() < 3: rep.fix(f"{name}: black bar at the {side}", a)
    if missing: rep.fix(f"the film ends before {', '.join(missing)}")
    if stills: rep.fix(f"still picture, nothing moves at all: {', '.join(n for n, _ in stills)}", stills[0][1])
    for kind, series in (("", flash), ("red ", redflash)):
        for s, e in runs(series > 3):
            rep.fix(f"{series[s:e].max()} {kind}flashes within one second around {secs(max(0, s - FPS), e)} (at most 3)", max(0, s - 6))
    return rows


# ---------------------------------------------------------------- sound

def check_sound(path, info, seconds, plan, rows, rep, mute):
    s = next((s for s in info["streams"] if s["codec_type"] == "audio"), None)
    if not s:
        if not mute: rep.fix("there is no sound in this file (--mute if that is meant)")
        return None
    if s["sample_rate"] != "48000" or s["channels"] != 2: rep.fix(f"sound is {s['sample_rate']} Hz, {s['channels']} channel(s), must be 48000 Hz stereo")
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-map", "0:a:0", "-ac", "2", "-ar", "48000", "-f", "f32le", "-"], capture_output=True)
    x = np.frombuffer(r.stdout, np.float32).reshape(-1, 2); out = {}
    if not len(x) or np.abs(x).max() < 1e-5: rep.fix("the sound track is empty (pure silence)"); return None
    off = len(x) / 48000 - seconds
    if abs(off) > .25: rep.fix(f"sound is {len(x) / 48000:.2f} s long, the picture {seconds:.2f} s")
    elif abs(off) > 1.05 / FPS: rep.look(f"sound is {1000 * off:+.0f} ms longer than the picture" if off > 0 else f"sound ends {-1000 * off:.0f} ms before the picture")
    log = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-map", "0:a:0", "-af", "ebur128=peak=true:framelog=info", "-f", "null", "-"],
                         capture_output=True, text=True).stderr
    end = log[log.rfind("Summary:"):]
    num = lambda k: float(m.group(1)) if (m := re.search(k + r"\s*(-?[\d.]+|-inf)", end)) else float("nan")
    out.update(lufs=num(r"\bI:"), lra=num(r"\bLRA:"), peak=num(r"Peak:"))
    if not abs(out["lufs"] - LUFS) <= 1: (rep.fix if not abs(out["lufs"] - LUFS) <= 2 else rep.look)(f"loudness {out['lufs']:.1f} LUFS, target {LUFS:.0f} (change by {LUFS - out['lufs']:+.1f} dB)")
    if out["peak"] > PEAK + .1: (rep.fix if out["peak"] > -.1 else rep.look)(f"true peak {out['peak']:.1f} dB, limit {PEAK:.0f}")
    m = np.array([(float(t), float(v)) for t, v in re.findall(r"t:\s*([\d.]+).*?M:\s*(-?[\d.]+)", log[:log.rfind("Summary:")])])
    for row in rows:
        inside = m[(m[:, 0] > row["start"] / FPS + .3) & (m[:, 0] <= row["end"] / FPS + .05), 1] if len(m) else []
        if len(inside): row["loud"] = float(np.max(inside))
    # clipping, dead air, one ear only, cancelling on a phone's single speaker
    clip = [r for r in runs(np.abs(x).max(1) >= .999) if r[1] - r[0] >= 3]
    if clip: rep.fix(f"sound clips at {len(clip)} places, first at {clip[0][0] / 48000:.2f} s", int(clip[0][0] / 2000))
    hop = 480; env = np.abs(x[:len(x) // hop * hop]).reshape(-1, hop, 2).max((1, 2))
    for a, b in runs(env < 10 ** (-72 / 20)):
        if b - a >= 100: rep.look(f"no sound at all for {(b - a) / 100:.1f} s at {a / 100:.2f} s (even a silence needs some air)", int(a * .24))
    p = lambda v: 10 * np.log10(float((v ** 2).mean()) + 1e-12)
    left, right, mono = p(x[:, 0]), p(x[:, 1]), p(x.mean(1))
    if abs(left - right) > 3: rep.look(f"sound leans {'left' if left > right else 'right'} by {abs(left - right):.1f} dB")
    lost = 10 * np.log10((10 ** (left / 10) + 10 ** (right / 10)) / 2) - mono
    if lost > 4.5: rep.look(f"loses {lost:.1f} dB on a one-speaker phone (left and right cancel)")
    if (env[:3].max() if len(env) > 3 else 0) > .35: rep.look("sound starts at full level on the first frame: check for a click")
    return out


# ---------------------------------------------------------------- pictures of the verdict

def cell(film, i, w=162, heat=None):
    h = w * 16 // 9; im = cv2.resize(cv2.cvtColor(film.rgb[i], cv2.COLOR_RGB2BGR), (w, h), interpolation=cv2.INTER_AREA)
    if heat is not None and heat.max() > 0:
        k = cv2.resize(np.sqrt(heat / heat.max()), (w, h), interpolation=cv2.INTER_LINEAR)[..., None]
        im = (im * (.45 - .1 * k) + np.array([80, 60, 255]) * k * .75).clip(0, 255).astype(np.uint8)
    cv2.rectangle(im, (int(SAFE[0] * w), int(SAFE[1] * h)), (int(SAFE[2] * w), int(SAFE[3] * h)), (255, 255, 255), 1)
    return im


def label(im, text, y=16, color=(255, 255, 255)):
    cv2.putText(im, text, (5, y), cv2.FONT_HERSHEY_SIMPLEX, .42, (0, 0, 0), 3, cv2.LINE_AA); cv2.putText(im, text, (5, y), cv2.FONT_HERSHEY_SIMPLEX, .42, color, 1, cv2.LINE_AA)
    return im


def sheets(film, rows, rep, path):
    lines = []
    for r in rows:
        at = np.linspace(r["start"], r["end"] - 1, 4).astype(int)
        cells = [label(cell(film, i), f"{r['shot']}  {i}" if k == 0 else str(i)) for k, i in enumerate(at)] + [label(cell(film, at[2], heat=r["heat"]), "movement")]
        lines.append(np.hstack([np.pad(c, ((2, 2), (2, 2), (0, 0))) for c in cells]))
    half = (len(lines) + 1) // 2; lines += [np.zeros_like(lines[0])] * (2 * half - len(lines))
    path.parent.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(path), np.hstack([np.vstack(lines[:half]), np.zeros((half * lines[0].shape[0], 14, 3), np.uint8), np.vstack(lines[half:])]), [cv2.IMWRITE_JPEG_QUALITY, 88])
    made = [path]; seen = {}
    for kind, text, f in rep.items:
        if f is not None: seen.setdefault(min(f, film.n - 1), []).append(f"{kind} {text}")
    strips = []
    for f, texts in sorted(seen.items())[:24]:
        at = [min(max(f + d, 0), film.n - 1) for d in (-2, -1, 0, 1, 2, 3)]
        strip = np.hstack([np.pad(label(cell(film, i), str(i), color=(90, 220, 255) if i == f else (255, 255, 255)), ((2, 2), (2, 2), (0, 0))) for i in at])
        head = np.zeros((18 * len(texts) + 6, strip.shape[1], 3), np.uint8)
        for k, t in enumerate(texts): label(head, t[:140], 16 + 18 * k)
        strips.append(np.vstack([head, strip]))
    if strips:
        h = max(s.shape[0] for s in strips); strips = [np.pad(s, ((0, h - s.shape[0]), (0, 10), (0, 0))) for s in strips]
        while len(strips) % 2: strips.append(np.zeros_like(strips[0]))
        made.append(path.with_name(path.stem + "-problems.jpg"))
        cv2.imwrite(str(made[-1]), np.vstack([np.hstack(strips[i:i + 2]) for i in range(0, len(strips), 2)]), [cv2.IMWRITE_JPEG_QUALITY, 86])
    return made


def table(rows):
    print("  shot   frames      luma (low-high)  colour  drawings  outside  flashes  loudest")
    for r in rows:
        print(f"  {r['shot']:<5} {r['start']:>4}-{r['end']:<4}   {r['luma']:4.0f} ({r['lo']:.0f}-{r['hi']:.0f})".ljust(35) + f"{r['sat']:4.0f}   {r.get('drawings', 1):>4}/{r['end'] - r['start']:<4}"
              f"  {100 * max(0, r.get('outside', 0)):4.0f} %   {r.get('flash', 0):>4}" + (f"    {r['loud']:6.1f}" if "loud" in r else ""))


# ---------------------------------------------------------------- the two ways to run it

def measure(rgb):
    film = Film(rgb); film.flash = flashes(rgb); return film


def picks(names, allow):
    length, bad, seen = dict(story()), 0, 0
    for j in sorted((ROOT / "shots").glob("s[0-9][0-9]/*/pick.json")):
        shot, take = j.parent.parent.name, j.parent.name
        if names and not {shot, shot + take} & set(names): continue
        rep, seen = Report(), seen + 1
        try:
            d = json.loads(j.read_text()); clip = j.with_name(d.get("file", "pick.mp4"))
            if not clip.exists(): raise ValueError("pick.mp4 is missing")
            info = probe(clip); v = next(s for s in info["streams"] if s["codec_type"] == "video")
            if v["width"] * 16 != v["height"] * 9: rep.look(f"clip is {v['width']}x{v['height']}, not 9:16")
            elif v["width"] < W: rep.look(f"clip is only {v['width']}x{v['height']}")
            rgb, err = decode(clip); want = length[shot]; num, den = map(int, v["avg_frame_rate"].split("/")); fps = num / den
            if err: rep.fix(f"does not decode cleanly: {err.splitlines()[0][:100]}")
            if abs(fps - FPS) > .01: rep.look(f"clip runs at {fps:.2f} fps")
            if abs(d.get("len", want / FPS) * FPS - want) > .75: rep.fix(f"len is {d['len']} s, STORY.md says {want / FPS:g} s")
            step, speed = max(1, int(d.get("step", 1))), float(d.get("speed", 1)); first = round(float(d.get("in", 0)) * fps)
            src = [int(first + (k // step * step * abs(speed) / FPS + .002) * fps) for k in range(want)][::-1 if speed < 0 else 1]
            if max(src) >= len(rgb): rep.fix(f"the window runs {max(src) + 1 - len(rgb)} frames past the end of the clip")
            film = measure([rgb[min(i, len(rgb) - 1)] for i in src]); rows = check_picture(film, [(shot + take, 0, want)], rep, allow)
            r = rows[0]; facts = f"luma {r['luma']:.0f}, colour {r['sat']:.0f}, {r.get('drawings', 1)}/{want} drawings"
        except Exception as e: rep.fix(f"cannot check: {e}"); facts = ""
        fix = rep.of("FIX"); bad += bool(fix)
        print(f"{shot + take:<5} {'FIX ' if fix else 'LOOK' if rep.items else 'ok  '}  {facts}")
        for kind, text, _ in rep.items: print(f"        {kind:<4}  {text.removeprefix(shot + take + ': ')}")
    if not seen: print("no pick.json there yet")
    return bad or not seen


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("film", nargs="?", type=Path); ap.add_argument("--cut"); ap.add_argument("--shot"); ap.add_argument("--picks", nargs="*")
    ap.add_argument("--allow", default=""); ap.add_argument("--mute", action="store_true"); ap.add_argument("--table", action="store_true")
    ap.add_argument("--sheet", type=Path); ap.add_argument("--json", type=Path)
    a = ap.parse_args(); allow = {int(x) if x.isdigit() else x for x in a.allow.split(",") if x}
    if a.picks is not None: sys.exit(1 if picks(a.picks, allow) else 0)
    if not a.film: ap.error("which film?")
    info = probe(a.film); rgb, err = decode(a.film)
    if not rgb: sys.exit(f"no frame of {a.film} can be read: {err[:200]}")
    cut = [(a.shot, len(rgb))] if a.shot else parse_cut(a.cut) if a.cut else story()
    plan, want, rep = spans(cut), sum(n for _, n in cut), Report()
    check_file(a.film, info, len(rgb), want, err, rep)
    film = measure(rgb); rows = check_picture(film, plan, rep, allow)
    sound = check_sound(a.film, info, len(rgb) / FPS, plan, rows, rep, a.mute or bool(a.shot))
    fix, look = rep.of("FIX"), rep.of("LOOK")
    print(f"{'NOT READY' if fix else 'READY' if not look else 'READY, IF YOU AGREE'}  {a.film.name}: {len(fix)} to fix, {len(look)} to look at")
    print(f"  {len(rgb)} frames, {len(rgb) / FPS:.2f} s, luma {film.luma[:plan[-1][1] if plan[-1][0] == TITLE else None].mean():.0f}, most flashes in a second {max(f.max() for f in film.flash)}"
          + (f", {sound['lufs']:.1f} LUFS, peak {sound['peak']:.1f} dB" if sound else ", no sound"))
    for kind, text, _ in fix + look: print(f"  {kind:<4}  {text}")
    if a.table: table(rows)
    if a.sheet: print("  pictures:", ", ".join(map(str, sheets(film, rows, rep, a.sheet))))
    if a.json:
        for r in rows: r.pop("heat", None)
        a.json.write_text(json.dumps({"film": a.film.name, "ready": not fix, "issues": [dict(kind=k, text=t, frame=f) for k, t, f in rep.items], "shots": rows, "sound": sound}, indent=1))
    sys.exit(1 if fix else 0)


if __name__ == "__main__": main()
