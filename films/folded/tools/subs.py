#!/usr/bin/env python3
# /// script
# requires-python = ">=3.10"
# dependencies = ["numpy", "opencv-python-headless", "pillow"]
# ///
"""subs: the film's three English subtitles, drawn as clear PNGs and placed on exact frames.

  uv run tools/subs.py build                      draw sound/subs/*.png, subs.json and subs_s07.mov
  uv run tools/subs.py burn film.mp4 out.mp4      lay them over a film (.mkv = lossless, .mp4 = x264 crf 12)
  uv run tools/subs.py check film.mp4 burnt.mp4   prove which frames changed
  uv run tools/subs.py list                       print the frames

Times come from sound/voice_man/timing.json when it exists (--timing picks another file), else from the defaults below.
--voice b (c, d, ...) follows another cast in that file. Another cut of the film: --at N (film frame where s07 starts, default 336), --skip N (frames trimmed off the start of s07),
--len N (how long s07 runs, default 108), always with --to FOLDER so the main film's files stay as they are.

Frames are counted from 0; "in" is the first frame that shows the line, "out" the first one that does not.
Burn AFTER tools/finish.py, so the lettering gets no grain, weave or glow. From other Python code:
  import subs; ev = subs.load(); frame_bgr = subs.overlay(frame_bgr, n, ev)      # n = film frame
"""
import argparse, json, re, subprocess, sys
from functools import lru_cache
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "sound" / "subs"
TIMING = ROOT / "sound" / "voice_man" / "timing.json"
FPS, W, H = 24, 1080, 1920
S07, S07_LEN = 336, 108

# id, words on screen, kana it translates, default voice start and end in seconds from the first frame of s07
LINES = [
    ("please", "Please...", "たのむ", 0.35, 1.15),
    ("fold_me_back", "fold me back.", "たたんでくれ", 1.45, 2.75),
    ("itll_find_me", "It\u2019ll find me.", "みつかる", 3.35, 4.15),
]
LEAD = 1        # the words appear this many frames before the voice
TAIL = 8        # and stay this long after it
MIN = 22        # shortest time on screen
GAP = 2         # clean frames between two lines
CHAIN = 14      # a shorter pause than this is closed up to GAP, so the words do not blink
LOOK = 65       # s07 frame where his eye starts to roll to the window: the words leave, so only the eye moves
SOFT = (0.45, 0.85)  # opacity of the first frames in (and, mirrored, of the last frames out)

# Lettering. Optima Bold: calm, flared, polite. Fira Sans Medium (in this repository, open licence) on other machines.
FONTS = [("/System/Library/Fonts/Optima.ttc", 1, 106), (str(ROOT.parent / "anyway/assets/fonts/FiraSans-Medium.ttf"), 0, 98)]
IVORY, INK = (255, 245, 227), (28, 16, 44)      # warm paper and the film's own violet-black shadow
BASELINE = 1486                                 # letters sit between about y 73 % and 78 %, just under his chin
EDGE = 8.0                                      # ink line round the letters, px
SS = 4


def font():
    for path, idx, size in FONTS:
        if Path(path).exists():
            return ImageFont.truetype(path, size * SS, index=idx), path
    sys.exit("no subtitle font found")


def noise(shape, cell, seed):
    """smooth noise, about -1..1, with one bump per `cell` px"""
    rng = np.random.default_rng(seed)
    small = rng.normal(size=(shape[0] // cell + 3, shape[1] // cell + 3)).astype(np.float32)
    n = cv2.resize(small, (shape[1], shape[0]), interpolation=cv2.INTER_CUBIC)
    return n / 1.8


def draw(text, seed):
    """one full-frame RGBA overlay, straight alpha"""
    f, _ = font()
    top, hh = 1240, 400
    w, h = W * SS, hh * SS
    m = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(m)
    # centre the letters themselves: trailing full stops are light, so they count for half
    body = text.rstrip(".")
    length = (d.textlength(body, font=f) + d.textlength(text, font=f)) / 2
    d.text((w / 2 - length / 2, (BASELINE - top) * SS), text, font=f, fill=255, anchor="ls")
    m = np.array(m)
    # a pen, not a printer: corners a hair round, edges a hair uneven
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    amp = 0.75 * SS
    m = cv2.remap(m, xx + noise((h, w), 26 * SS, seed) * amp, yy + noise((h, w), 26 * SS, seed + 1) * amp, cv2.INTER_LINEAR)
    m = cv2.GaussianBlur(m, (0, 0), 1.1 * SS)
    letters = m > 122
    dist = cv2.distanceTransform((~letters).astype(np.uint8), cv2.DIST_L2, 5) / SS
    edge = EDGE + 0.7 * noise((h, w), 60 * SS, seed + 2)

    def down(a):
        return cv2.resize(a.astype(np.float32), (W, hh), interpolation=cv2.INTER_AREA)

    fill = down(letters)
    line = down(np.clip((edge - dist) * SS + 0.5, 0, 1))
    shadow = cv2.warpAffine(cv2.GaussianBlur(line, (0, 0), 3.2), np.float32([[1, 0, 3], [0, 1, 6]]), (W, hh)) * 0.6
    halo = cv2.GaussianBlur(down(dist < 12), (0, 0), 20) * 0.5     # settles busy cloth behind the words
    # ink layers share one colour, so their alphas just stack; ivory goes on top
    ink_a = 1 - (1 - halo) * (1 - shadow) * (1 - line)
    a = fill + ink_a * (1 - fill)
    a[a < 1 / 255] = 0
    rgb = (np.array(IVORY, np.float32) * fill[..., None] + np.array(INK, np.float32) * (ink_a * (1 - fill))[..., None]) / np.maximum(a, 1e-6)[..., None]
    rgb[a == 0] = INK
    full = np.zeros((H, W, 4), np.uint8)
    full[..., :3] = INK
    full[top:top + hh] = np.dstack([rgb, a * 255]).round().clip(0, 255).astype(np.uint8)
    return full


# ---------------------------------------------------------------- timing

def voice_times(path, voice=None):
    """{line id: (start, end) seconds from the start of s07}, frame of the eye roll, where they came from"""
    out = {k: (a, b) for k, _, _, a, b in LINES}
    if not path or not Path(path).exists():
        return out, LOOK, "defaults"
    data = json.loads(Path(path).read_text())
    if voice:
        data = data["picks"][voice]
    look = data.get("eye_roll", {}).get("from_frame", LOOK) if isinstance(data, dict) else LOOK
    found = {}

    def num(d, *names):
        for n in names:
            if isinstance(d.get(n), (int, float)):
                return float(d[n])

    def walk(x, hint=""):
        if isinstance(x, dict):
            text = hint + " " + " ".join(str(v) for v in x.values() if isinstance(v, str))
            a = num(x, "shot_start", "start_s", "start", "in", "t0")
            b = num(x, "shot_end", "end_s", "end", "out", "t1")
            if a is None and num(x, "start_frame") is not None:
                a, b = num(x, "start_frame") / FPS, num(x, "end_frame") / FPS
            if a is not None and b is not None:
                for k, _, kana, *_ in LINES:
                    if k not in found and re.search(kana + "|" + {"please": r"tanomu", "fold_me_back": r"tatande", "itll_find_me": r"mitsukaru"}[k], text):
                        found[k] = (a, b)
                        break
            for k, v in x.items():
                walk(v, k)
        elif isinstance(x, list):
            for v in x:
                walk(v, hint)

    walk(data)
    if len(found) != len(LINES):
        print(f"subs: {path} gives only {sorted(found)}; defaults for the rest", file=sys.stderr)
    out.update(found)
    p = Path(path).resolve()
    return out, look, (str(p.relative_to(ROOT)) if p.is_relative_to(ROOT) else p.name) + (f" voice {voice}" if voice else "")


def place(times, look=LOOK, at=S07, skip=0, length=S07_LEN):
    """voice seconds -> frames, by subtitle rules: never across the cut, never a flicker between lines"""
    ev = []
    for k, text, kana, *_ in LINES:
        a, b = times[k]
        i = max(0, round(a * FPS) - LEAD - skip)
        o = max(round(b * FPS) + TAIL - skip, i + MIN)
        ev.append({"id": k, "text": text, "voice": kana, "png": str((OUT / f"{k}.png").relative_to(ROOT)), "s07_in": i, "s07_out": o})
    look = look - skip + len(SOFT)          # the last soft frames fall on the first frames of the look
    for x, y in zip(ev, ev[1:]):
        if x["s07_in"] + 16 < look < y["s07_in"]:
            x["s07_out"] = min(x["s07_out"], look)
        elif y["s07_in"] - x["s07_out"] < CHAIN:
            x["s07_out"] = y["s07_in"] - GAP
    for x in [x for x in ev if x["s07_in"] >= length - 6]:
        print(f"subs: {x['id']} falls outside this cut of s07 and is left out", file=sys.stderr)
        ev.remove(x)
    for x in ev:
        if length - x["s07_out"] < 6:       # a line that nearly reaches the cut ends on the cut
            x["s07_out"] = length
        x["in"], x["out"] = at + x["s07_in"], at + x["s07_out"]
        x["cut_out"] = x["s07_out"] == length
        if x["s07_out"] - x["s07_in"] < 16:
            print(f"subs: {x['id']} is only {x['s07_out'] - x['s07_in']} frames long", file=sys.stderr)
    return ev


def opacity(e, n):
    if not e["in"] <= n < e["out"]:
        return 0.0
    a = n - e["in"]
    b = e["out"] - 1 - n
    v = SOFT[a] if a < len(SOFT) else 1.0
    return v if e["cut_out"] or b >= len(SOFT) else min(v, SOFT[b])


# ---------------------------------------------------------------- use

def load(at=None):
    d = json.loads((OUT / "subs.json").read_text())
    ev = d["lines"]
    if at is not None:
        for e in ev:
            e["in"], e["out"] = at + e["s07_in"], at + e["s07_out"]
    return ev


@lru_cache(None)
def png(path, w, h):
    im = cv2.imread(str(ROOT / path), cv2.IMREAD_UNCHANGED).astype(np.float32)
    im[..., :3] *= im[..., 3:] / 255        # premultiplied, so resizing leaves no fringe
    return im if im.shape[:2] == (h, w) else cv2.resize(im, (w, h), interpolation=cv2.INTER_LANCZOS4).clip(0, 255)


def overlay(frame, n, ev):
    """frame: uint8 BGR of any 9:16 size; n: film frame. Returns the same array when nothing is on screen."""
    for e in ev:
        o = opacity(e, n)
        if o:
            s = png(e["png"], frame.shape[1], frame.shape[0]) * o
            return (frame * (1 - s[..., 3:] / 255) + s[..., :3]).round().clip(0, 255).astype(np.uint8)
    return frame


def build(a):
    OUT.mkdir(parents=True, exist_ok=True)
    times, look, src = voice_times(a.timing, a.voice)
    ev = place(times, look, a.at, a.skip, a.len)
    art = {}
    for i, e in enumerate(ev):
        art[e["id"]] = draw(e["text"], 460 + 10 * i)
        Image.fromarray(art[e["id"]], "RGBA").save(ROOT / e["png"], optimize=True)
        ys, xs = np.where((art[e["id"]][..., 0] > 200) & (art[e["id"]][..., 3] > 200))
        e["letters_box"] = [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1]
    meta = {"fps": FPS, "size": [W, H], "timing_from": src, "s07_at": a.at, "s07_len": a.len,
            "frames": "from 0; in = first frame shown, out = first frame not shown; in/out are film frames, s07_in/s07_out count from the start of s07",
            "soft_in_out": list(SOFT), "soft_note": "opacity of the first frames, mirrored at the end unless cut_out", "font": Path(font()[1]).name, "lines": ev}
    (OUT / "subs.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1) + "\n")
    # the whole of s07 as one clear layer, soft edges included: lay it on the first frame of s07 and forget it
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                          "-c:v", "qtrle", "-pix_fmt", "argb", str(OUT / "subs_s07.mov")], stdin=subprocess.PIPE)
    clear = np.zeros((H, W, 4), np.uint8)
    for n in range(a.at, a.at + a.len):
        f = clear
        for e in ev:
            o = opacity(e, n)
            if o:
                f = art[e["id"]].copy()
                f[..., 3] = (f[..., 3] * o).round().astype(np.uint8)
        p.stdin.write(f.tobytes())
    p.stdin.close()
    if p.wait():
        sys.exit("ffmpeg failed on subs_s07.mov")
    note = OUT / "index.md"
    if note.exists():       # keep the table in the note true
        rows = "".join(f"| `{e['id']}.png` | {e['text']} | {e['in']}, {e['out']}{' (leaves on the cut)' if e['cut_out'] else ''} | {e['s07_in']}, {e['s07_out']} |\n" for e in ev)
        t = note.read_text()
        note.write_text(re.sub(r"(\|---\|---\|---\|---\|\n)(?:\|.*\n)+", lambda m: m[1] + rows, t, count=1))
    show(ev, src)


def show(ev, src=""):
    if src:
        print("times from", src)
    for e in ev:
        n = e["out"] - e["in"]
        print(f"{e['in']:4d}-{e['out']:4d}  (s07 {e['s07_in']:3d}-{e['s07_out']:3d}, {n / FPS:.2f} s)  {e['text']}  {e['png']}")


def probe(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-count_frames", "-show_entries", "stream=width,height,r_frame_rate,nb_read_frames",
                        "-of", "json", path], capture_output=True, text=True, check=True)
    s = json.loads(r.stdout)["streams"][0]
    return s["width"], s["height"], s["r_frame_rate"], int(s["nb_read_frames"])


def burn(a):
    if TIMING.exists() and TIMING.stat().st_mtime > (OUT / "subs.json").stat().st_mtime:
        print("subs: WARNING, the voice timing is newer than the subtitles: run build first", file=sys.stderr)
    w, h, rate, n = probe(a.film)
    if rate != "24/1":
        sys.exit(f"{a.film} runs at {rate}, not 24")
    if a.at >= n:
        sys.exit(f"s07 starts at {a.at} but the file has {n} frames (use --at)")
    size = f"scale={w}:{h}:flags=lanczos," if (w, h) != (W, H) else ""
    graph = (f"[1:v]{size}scale=out_color_matrix=bt709:out_range=tv,format=yuva420p,setpts=PTS-STARTPTS+{a.at}/{FPS}/TB[s];"
             f"[0:v]format=yuv420p[f];[f][s]overlay=0:0:eof_action=pass:format=yuv420[v]")     # 4:2:0 throughout: the picture itself stays bit for bit
    codec = ["-c:v", "ffv1", "-level", "3"] if a.out.endswith(".mkv") else ["-c:v", "libx264", "-preset", "slow", "-crf", "12", "-movflags", "+faststart"]
    subprocess.run(["ffmpeg", "-v", "error", "-y" if a.force else "-n", "-i", a.film, "-i", str(OUT / "subs_s07.mov"), "-filter_complex", graph, "-map", "[v]", "-map", "0:a?",
                    *codec, "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-c:a", "copy", "-frames:v", str(n), a.out], check=True)
    print(a.out, probe(a.out))


def frames(path):
    w, h, _, _ = probe(path)
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-i", path, "-f", "rawvideo", "-pix_fmt", "gray", "-"], stdout=subprocess.PIPE)
    while True:
        b = p.stdout.read(w * h)
        if len(b) < w * h:
            return
        yield np.frombuffer(b, np.uint8).reshape(h, w).astype(np.int16)


def check(a):
    """which frames carry lettering, measured on the two files"""
    ev = load(a.at)
    want = {n for e in ev for n in range(e["in"], e["out"])}
    got, total = set(), 0
    for n, (x, y) in enumerate(zip(frames(a.film), frames(a.out))):
        total += 1
        if (np.abs(x - y)[int(x.shape[0] * .68):int(x.shape[0] * .82)] > 24).mean() > 0.002:
            got.add(n)
    print(f"{total} frames compared; lettering on {len(got)}, expected {len(want)}")
    if got != want:
        sys.exit(f"WRONG frames: missing {sorted(want - got)}, extra {sorted(got - want)}")
    print("exact")


if __name__ == "__main__":
    q = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    q.add_argument("cmd", choices=["build", "burn", "check", "list"])
    q.add_argument("film", nargs="?")
    q.add_argument("out", nargs="?")
    q.add_argument("--timing", default=str(TIMING))
    q.add_argument("--voice", help="another cast in timing.json: b, c, d ...")
    q.add_argument("--at", type=int, default=S07)
    q.add_argument("--to", help="folder for another cut's subtitles, inside films/folded (use it for build, burn and check)")
    q.add_argument("--skip", type=int, default=0)
    q.add_argument("--len", type=int, default=S07_LEN)
    q.add_argument("--force", action="store_true", help="overwrite the output of burn")
    a = q.parse_args()
    if a.to:
        OUT = (ROOT / a.to).resolve()
    elif a.cmd == "build" and (a.at, a.skip, a.len) != (S07, 0, S07_LEN):
        q.error("--at, --skip and --len are for another cut: add --to FOLDER, or the main film's subtitles are lost")
    if a.cmd in ("burn", "check") and not (a.film and a.out):
        q.error(f"{a.cmd} needs two files")
    {"build": build, "burn": burn, "check": check, "list": lambda a: show(load(a.at))}[a.cmd](a)
