#!/usr/bin/env -S uv run --quiet --script
# /// script
# requires-python = ">=3.10"
# dependencies = ["numpy", "pillow"]
# ///
"""cut: join the picked takes into the film, on the exact frames of STORY.md.

  tools/cut.py                          cut src/picks.json -> out/rough-N.mp4, .jpg (contact sheet), .json (what is in it)
  tools/cut.py --sound sound/mix_a/mix.wav
  tools/cut.py --use s03=b,s05=d        try other takes without touching src/picks.json
  tools/cut.py --plan                   only print which take, window and still each shot would use
  tools/cut.py --lossless               also write out/rough-N.mkv (lossless 10 bit H.264, about 1.5 GB) for tools/finish.py
  tools/cut.py --a-b s03                every take of s03 side by side -> out/ab-s03-N.mp4 and .jpg (add --takes a,c)

src/picks.json: {"s01": "a"} is enough. Anything can be overridden, and a shot can be mixed from several takes:
  {"s02": {"take": "b", "in": 1.25, "speed": 1.1, "step": 2},
   "s13": [{"take": "a", "len": 1.5}, {"take": "c", "in": 0.5}],      last part fills the rest of the shot
   "s04": {"file": "shots/s04/b/other.mp4", "in": 0},
   "sound": "sound/mix_a/mix.wav"}
Keys: take, file, in and len (seconds), speed (negative plays the window backwards), step (2 = on twos), matrix (bt601|bt709).

Each shot uses its take's pick.mp4 with pick.json. No such pick: a, then b, c, d, then any other take. No pick at all, or none
that decodes: a still (key.png, else a master) with a label. A window that is too short holds its last frame. Every one of
these is printed, so read the notes. Pictures go straight from the takes to the final encode: nothing is compressed twice."""
import argparse, json, math, os, re, signal, subprocess, sys, tempfile
from bisect import bisect_right
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
FPS, W, H = 24, 1080, 1920
VIDEO = (".mp4", ".mov", ".mkv", ".webm", ".m4v")
KEYS = {"take", "file", "in", "len", "speed", "step", "matrix"}
MASTERS = {"s01": "look/hook", "s02": "look/clerk", "s03": "look/hook", "s04": "look/face", "s05": "man_flat", "s06": "look/clerk",
           "s07": "man_flat", "s08": "bg_town", "s09": "bg_platform", "s10": "look/face", "s11": "clerk_sheet", "s12": "look/clerk",
           "s13": "bg_office_wide", "s14": "packet_navy", "s15": "bg_shelf_packets"}


class Bad(Exception):
    """A source that cannot be used; the caller falls back to the next one."""


def die(msg):
    sys.exit(f"cut: {msg}")


def rel(p):
    try:
        return str(Path(p).resolve().relative_to(ROOT))
    except ValueError:
        return str(p)


# ---------------------------------------------------------------- what the film should be

def story(path):
    """Shots from the table in STORY.md: [{id, start, n, text}], checked to run on without gaps."""
    shots = []
    for m in re.finditer(r"^\|\s*(s\d+)\s*\|\s*(\d+)\s*-\s*(\d+)\s*\|[^|]*\|\s*([^|]*?)\s*\|", path.read_text(), re.M):
        shots.append({"id": m[1], "start": int(m[2]), "n": int(m[3]) - int(m[2]), "text": m[4].replace("**", "")})
    if not shots:
        die(f"no shot table found in {path}")
    at = 0
    for s in shots:
        if s["start"] != at or s["n"] <= 0:
            die(f"{path.name}: {s['id']} should start at frame {at} and last at least one frame")
        at += s["n"]
    return shots


def load_picks(path, use, ids):
    picks = {}
    if path.exists():
        try:
            picks = json.loads(path.read_text() or "{}")
        except ValueError as e:
            die(f"{rel(path)} is not valid JSON: {e}")
        if not isinstance(picks, dict):
            die(f"{rel(path)} must be an object like {{\"s01\": \"a\"}}")
    elif path != ROOT / "src/picks.json":
        die(f"no such file: {path}")
    for item in filter(None, (x.strip() for u in use for x in u.split(","))):
        shot, eq, take = item.partition("=")
        if not eq or shot not in ids or not take:
            die(f"--use wants shot=take, for example s03=b (got {item!r})")
        picks[shot] = take
    for k in picks:
        if k not in ids and k != "sound" and not k.startswith("_"):
            print(f"  ! picks.json: no shot called {k!r}, ignored")
    return picks


# ---------------------------------------------------------------- finding and reading takes

def number(d, key, default, notes, ok=lambda v: True):
    v = d.get(key)
    if v is None:
        return default
    try:
        v = float(v)
        if math.isfinite(v) and ok(v):
            return v
    except (TypeError, ValueError):
        pass
    notes.append(f"{key} {d.get(key)!r} makes no sense, using {default}")
    return default


def takes(shots_dir, shot):
    """Every take folder of a shot, a first."""
    d = shots_dir / shot
    return sorted((p for p in d.iterdir() if p.is_dir()), key=lambda p: (len(p.name), p.name)) if d.is_dir() else []


def pick_file(take_dir):
    return next((f for f in (take_dir / f"pick{x}" for x in VIDEO) if f.is_file() and f.stat().st_size), None)


def pick_json(take_dir, notes):
    f = take_dir / "pick.json"
    try:
        d = json.loads(f.read_text())
        if isinstance(d, dict):
            return d
        notes.append(f"{rel(f)} is not an object, playing from the start")
    except FileNotFoundError:
        notes.append("no pick.json, playing from the start")
    except (ValueError, OSError) as e:
        notes.append(f"pick.json unreadable ({e}), playing from the start")
    return {}


_probed = {}


def probe(path):
    """(times of all shown frames in seconds from the first, width, height as displayed, colour matrix tag, pixel aspect)."""
    key = (str(path), path.stat().st_mtime_ns)
    if key in _probed:
        return _probed[key]
    try:
        r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-of", "json", "-show_entries",
                            "packet=pts_time,flags:stream=width,height,sample_aspect_ratio,color_space,pix_fmt:stream_side_data=rotation",
                            str(path)], capture_output=True, text=True, timeout=60)
        d = json.loads(r.stdout or "{}")
        s = d["streams"][0]
        ts = sorted(float(p["pts_time"]) for p in d["packets"] if "pts_time" in p and "D" not in p.get("flags", ""))
        w, h = s["width"], s["height"]
    except (subprocess.TimeoutExpired, ValueError, KeyError, IndexError):
        raise Bad(f"{rel(path)} is not a readable video (still being written?)")
    if not ts:
        raise Bad(f"{rel(path)} has no frames")
    a, _, b = (s.get("sample_aspect_ratio") or "1:1").partition(":")
    sar = int(a) / int(b) if a.isdigit() and b.isdigit() and int(a) and int(b) else 1
    w *= sar
    if any(abs(int(x.get("rotation", 0))) % 180 == 90 for x in s.get("side_data_list", [])):
        w, h = h, w
    _probed[key] = [t - ts[0] for t in ts], w, h, s.get("color_space") or "unknown", sar
    return _probed[key]


def window(times, n, t_in, speed, step):
    """Source frame for each of n film frames, and how many film frames run past the end of the clip."""
    first = min(range(len(times)), key=lambda i: abs(times[i] - t_in))   # "in" is rounded in pick.json: snap to its frame
    end = times[-1] + (times[-1] / (len(times) - 1) if len(times) > 1 else 1 / FPS)
    idx, over = [], 0
    for k in range(n):
        t = times[first] + (k // step) * step * abs(speed) / FPS
        idx.append(bisect_right(times, t + 0.002) - 1)
        over += t > end - 0.002
    return (idx[::-1] if speed < 0 else idx), over


def clip_source(path, d, n, notes, want=None):
    """A checked, frame-exact description of n film frames out of one video file."""
    times, w, h, matrix, sar = probe(path)
    t_in = number(d, "in", 0.0, notes, lambda v: v >= 0)
    speed = number(d, "speed", 1.0, notes, lambda v: 0.05 <= abs(v) <= 20)
    step = int(number(d, "step", 1, notes, lambda v: v in (1, 2, 3, 4, 6, 8)))
    if t_in > times[-1] + 1 / FPS:
        notes.append(f"in {t_in:g} s is after the end of the clip ({times[-1]:.2f} s), playing from the start")
        t_in = 0.0
    if want is not None and abs(want * FPS - n) > 0.75:
        notes.append(f"pick.json len {want:g} s, the film needs {n / FPS:g} s")
    idx, over = window(times, n, t_in, speed, step)
    if over:
        notes.append(f"clip ends {over} frame{'s' * (over > 1)} early, " + ("first" if speed < 0 else "last") + " picture held")
    if abs(w / h / (W / H) - 1) > 0.02:
        notes.append(f"{w:.0f}x{h} is not 9:16, sides or top cropped")
    if min(w / W, h / H) < 0.99:
        notes.append(f"only {w:.0f}x{h}, scaled up")
    # Veo clips and ffmpeg's own PNG -> mp4 renders carry no colour tag and are BT.601 (measured against their start frames).
    # Players would read them as BT.709 at this size, so they are converted here and the film is tagged.
    m = d.get("matrix") or {"bt709": "bt709", "gbr": "auto", "bt2020nc": "bt2020"}.get(matrix, "bt601")
    if m not in ("auto", "bt601", "bt709", "bt2020"):
        notes.append(f"matrix {m!r} unknown, using bt601")
        m = "bt601"
    return {"file": path, "idx": idx, "n": n, "in": round(times[idx[-1] if speed < 0 else idx[0]], 4), "speed": speed, "step": step,
            "matrix": m, "sar": sar}


def still_source(shots_dir, shot, order, n):
    """No take plays: the best picture there is, with a label nobody can mistake for a finished shot."""
    def opens(p):
        try:
            with Image.open(p) as im:
                im.convert("RGB").resize((8, 8))
            return True
        except Exception:
            return False
    found = next((p for t in order for p in (t / "key.png", t / "pick.png") if p.is_file() and opens(p)), None)
    what = f"take {found.parent.name}, first frame" if found else "no drawing yet"
    if not found and shot["id"] in MASTERS:
        m = ROOT / "art" / (MASTERS[shot["id"]] + ".png")
        if m.is_file() and opens(m):
            found, what = m, "master picture"
    return {"still": found, "n": n, "shot": shot, "what": what}


def plan_part(spec, shot, n, shots_dir, notes):
    """Sources to try for one part of a shot, best first; the last one is always a still, which cannot fail."""
    if isinstance(spec, str):
        spec = {"take": spec}
    if not isinstance(spec, dict):
        notes.append(f"pick {spec!r} makes no sense, using a")
        spec = {}
    for k in set(spec) - KEYS:
        notes.append(f"picks.json: unknown key {k!r} ignored")
    over = {k: v for k, v in spec.items() if k in KEYS - {"take", "file", "len"}}
    out, all_takes = [], takes(shots_dir, shot["id"])
    want = str(spec.get("take") or "a")
    if spec.get("file"):
        f = Path(spec["file"])
        f = f if f.is_absolute() else ROOT / f
        try:
            if not f.is_file():
                raise Bad(f"{spec['file']} does not exist")
            out.append({**clip_source(f, over, n, mine := []), "take": f.parent.name, "notes": mine})
        except Bad as e:
            notes.append(str(e))
    if spec.get("len") and n == shot["n"] and number(spec, "len", 0, notes) * FPS != n:
        notes.append(f"len in picks.json is only for mixes, the shot stays {n / FPS:g} s")
    order = sorted(all_takes, key=lambda p: (p.name != want, p.name != "a"))
    if want not in [t.name for t in all_takes] and spec.get("take"):
        notes.append(f"there is no take {want}")
    for t in order:
        f, mine = pick_file(t), []
        if not f:
            if t.name == want and spec.get("take"):
                notes.append(f"take {want} has no pick yet")
            continue
        try:
            d = pick_json(t, mine)
            asked = number(d, "len", None, mine, lambda v: v > 0)
            # overrides from picks.json belong to the take they were written for, not to a stand-in
            d = {**d, **over} if t.name == want else d
            out.append({**clip_source(f, d, n, mine, asked if n == shot["n"] else None), "take": t.name, "notes": mine})
        except Bad as e:
            notes.append(str(e))
    return out + [{**still_source(shots_dir, shot, order, n), "take": "still", "notes": []}]


def plan(shots, picks, shots_dir):
    for s in shots:
        s["notes"], s["parts"] = [], []
        spec = picks.get(s["id"]) or {}                      # {} is take a, without a complaint when it is not there yet
        specs = spec if isinstance(spec, list) else [spec]
        left = s["n"]
        for i, p in enumerate(specs):
            if left <= 0:
                s["notes"].append(f"parts after {i} do not fit in {s['n']} frames, dropped")
                break
            n = left
            if i < len(specs) - 1:
                sec = number(p, "len", None, s["notes"], lambda v: v > 0) if isinstance(p, dict) else None
                n = min(left, max(1, round(sec * FPS))) if sec else max(1, left // (len(specs) - i))
            s["parts"].append(plan_part(p, s, n, shots_dir, s["notes"]))
            left -= n
    return shots


# ---------------------------------------------------------------- pictures

def font(size, bold=False):
    for p, i in (("/System/Library/Fonts/HelveticaNeue.ttc", 1 if bold else 0), ("/System/Library/Fonts/Helvetica.ttc", 1 if bold else 0),
                 ("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 0)):
        try:
            return ImageFont.truetype(p, size, index=i)
        except OSError:
            pass
    return ImageFont.load_default(size)


def wrap(draw, text, f, width):
    lines, line = [], ""
    for word in text.split():
        if line and draw.textlength(f"{line} {word}", font=f) > width:
            lines.append(line)
            line = word
        else:
            line = f"{line} {word}".strip()
    return lines + [line] if line else lines


def cover_fit(im, w, h):
    k = max(w / im.width, h / im.height)
    im = im.resize((max(w, round(im.width * k)), max(h, round(im.height * k))), Image.LANCZOS)
    x, y = (im.width - w) // 2, (im.height - h) // 2
    return im.crop((x, y, x + w, y + h))


def draw_still(src):
    shot = src["shot"]
    base = Image.new("RGB", (W, H), (0, 0, 0) if shot["id"] == "s16" else (196, 138, 74))
    if src["still"]:
        im = Image.open(src["still"]).convert("RGBA")
        base.paste(cover_fit(Image.alpha_composite(Image.new("RGBA", im.size, (0, 0, 0, 255)), im).convert("RGB"), W, H))
    d = ImageDraw.Draw(base, "RGBA")
    small, big = font(38), font(76, True)
    lines = wrap(d, shot["text"], small, W - 160)[:5]
    top = 240
    d.rectangle((0, top, W, top + 230 + 50 * len(lines)), fill=(0, 0, 0, 190))
    d.text((80, top + 34), f"{shot['id']}  NO PICK YET", font=big, fill=(255, 214, 120))
    d.text((80, top + 134), f"{src['n'] / FPS:g} s, {src['n']} frames, {src['what']}", font=small, fill=(255, 255, 255))
    for i, line in enumerate(lines):
        d.text((80, top + 194 + 50 * i), line, font=small, fill=(215, 215, 215))
    return base


class Reader:
    """Exactly src["n"] raw frames of one source. Raises Bad before the first frame if the file does not decode."""

    def __init__(self, src, w, h, pix):
        self.src, self.notes = src, []
        self.size = w * h * 3    # rgb24: 3 samples of 1 byte; yuv420p10le: 1.5 samples of 2 bytes
        fit = (f"scale={w}:{h}:force_original_aspect_ratio=increase:flags=lanczos+accurate_rnd+full_chroma_int:"
               f"in_color_matrix={{m}}" + ("" if pix == "rgb24" else ":out_color_matrix=bt709:out_range=tv") + f",crop={w}:{h},setsar=1")
        self.err = tempfile.TemporaryFile()
        if "idx" in src:
            lo, hi = min(src["idx"]), max(src["idx"])
            square = "scale=iw*sar:ih,setsar=1," if src["sar"] != 1 else ""
            cmd = ["ffmpeg", "-nostdin", "-v", "error", "-i", str(src["file"]), "-map", "0:v:0", "-vf",
                   f"select=between(n\\,{lo}\\,{hi}),{square}" + fit.format(m=src["matrix"]), "-fps_mode", "passthrough"]
            self.order = [i - lo for i in src["idx"]]
        else:
            self.tmp = tempfile.NamedTemporaryFile(suffix=".png")
            draw_still(src).save(self.tmp.name)
            cmd = ["ffmpeg", "-nostdin", "-v", "error", "-i", self.tmp.name, "-frames:v", "1", "-vf", fit.format(m="auto")]
            self.order = [0] * src["n"]
        self.p = subprocess.Popen(cmd + ["-f", "rawvideo", "-pix_fmt", pix, "-"], stdout=subprocess.PIPE, stderr=self.err)
        self.first = self.p.stdout.read(self.size)
        if len(self.first) < self.size:
            self.close()
            raise Bad(f"{rel(src.get('file') or 'still')} does not decode: {self.why()}")

    def why(self):
        self.err.seek(0)
        return (self.err.read().decode(errors="replace").strip().splitlines() or ["no frames"])[-1][:160]

    def close(self):
        self.p.stdout.close()
        self.p.kill()
        self.p.wait()

    def __iter__(self):
        backwards = self.order[0] > self.order[-1]
        kept, at, cur, short = {0: self.first}, 0, self.first, False
        try:
            if backwards:                                     # a window is at most a few seconds: keep it in memory
                for at in range(1, max(self.order) + 1):
                    if len(f := self.p.stdout.read(self.size)) < self.size:
                        short = True
                        break
                    kept[at] = f
                for i in self.order:
                    yield kept.get(i) or kept[max(kept)]
            else:
                for i in self.order:
                    while at < i and not short:
                        f = self.p.stdout.read(self.size)
                        if len(f) < self.size:
                            short = True
                        else:
                            at, cur = at + 1, f
                    yield cur
            if short:
                self.notes.append(f"{rel(self.src['file'])} breaks off while decoding, last good picture held: {self.why()}")
        finally:
            self.close()


def open_part(sources, w, h, pix, notes):
    """First source of a part that really decodes."""
    for src in sources:
        try:
            return Reader(src, w, h, pix)
        except Bad as e:
            notes.append(str(e))
    raise AssertionError("a still always opens")


# ---------------------------------------------------------------- writing the film

def claim(stem, exts):
    """The next free number, safe when several agents cut at once. Work happens in hidden part files."""
    out = ROOT / "out"
    out.mkdir(exist_ok=True)
    used = [int(m[1]) for f in out.iterdir() if (m := re.match(rf"\.?{re.escape(stem)}-(\d+)\.", f.name))]
    n = max(used, default=0) + 1
    while True:
        lock = out / f".{stem}-{n}.lock"
        try:
            os.close(os.open(lock, os.O_CREAT | os.O_EXCL))
            if not any((out / f"{stem}-{n}{e}").exists() for e in exts):
                return lock, {e: (out / f".{stem}-{n}.part{e}", out / f"{stem}-{n}{e}") for e in exts}
            lock.unlink()
        except FileExistsError:
            pass
        n += 1


def encoder(size, pix, frames, sound, at, crf, mp4, mkv=None):
    """An ffmpeg that takes raw frames on stdin and writes the finished file(s)."""
    w, h = size
    tag = "setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv"
    conv = f"[0:v]scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,{tag}[v]" if pix == "rgb24" else (
        f"[0:v]{tag},split[x][l];[x]format=yuv420p[v]" if mkv else f"[0:v]{tag},format=yuv420p[v]")
    cmd = ["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", pix, "-s", f"{w}x{h}", "-r", str(FPS), "-i", "-"]
    if sound:
        ch = probe_sound(sound)
        # one channel goes to both sides at full level; ffmpeg would turn it down 3 dB
        pan = "pan=stereo|c0=c0|c1=c0," if ch == 1 else ""
        cmd += ["-i", str(sound)]
        conv += (f";[1:a:0]{pan}aresample=48000,aformat=channel_layouts=stereo,atrim=start={at / FPS:.6f},asetpts=PTS-STARTPTS,"
                 f"apad,atrim=end_sample={frames * 48000 // FPS}" + (",asplit[a][b]" if mkv else "[a]"))
    cmd += ["-filter_complex", conv, "-map", "[v]"] + (["-map", "[a]", "-c:a", "aac", "-b:a", "320k"] if sound else [])
    cmd += ["-c:v", "libx264", "-preset", "medium", "-crf", str(crf), "-profile:v", "high", "-g", "48", "-frames:v", str(frames),
            "-movflags", "+faststart", str(mp4)]
    if mkv:
        cmd += ["-map", "[l]"] + (["-map", "[b]", "-c:a", "pcm_s24le"] if sound else [])
        cmd += ["-c:v", "libx264", "-preset", "ultrafast", "-qp", "0", "-pix_fmt", "yuv420p10le", "-g", "24", "-frames:v", str(frames), str(mkv)]
    err = tempfile.TemporaryFile()
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=err)
    p.log = err
    return p


def finish_encoder(p):
    try:
        p.stdin.close()
    except BrokenPipeError:
        pass
    code = p.wait()
    p.log.seek(0)
    log = p.log.read().decode(errors="replace").strip()
    if code:
        die(f"the encoder failed: {log[-800:] or code}")


def push(p, data):
    try:
        p.stdin.write(data)
    except BrokenPipeError:
        finish_encoder(p)
        die("the encoder stopped early")


def probe_sound(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "a:0", "-show_entries", "stream=channels:format=duration", "-of", "json",
                        str(path)], capture_output=True, text=True)
    try:
        d = json.loads(r.stdout)
        probe_sound.seconds = float(d["format"].get("duration", 0))
        return d["streams"][0]["channels"]
    except (ValueError, KeyError, IndexError):
        die(f"{rel(path)} has no sound that can be read")


def find_sound(arg, picks):
    if arg:
        p = Path(arg) if Path(arg).exists() else ROOT / arg
        return p if p.is_file() else die(f"no such sound file: {arg}")
    if picks.get("sound"):
        p = ROOT / str(picks["sound"])
        if p.is_file():
            return p
        print(f"  ! picks.json sound {picks['sound']} does not exist, cutting silent")
    mixes = sorted(rel(p) for p in (ROOT / "sound").glob("mix_*/*.wav"))
    print("  no sound" + (f"; there is {', '.join(mixes[:6])}" if mixes else ""))


def grab(path, frames, w, h):
    """Named frames of a finished file as pictures: the sheet shows what was really written."""
    want = sorted(set(frames))
    sel = "+".join(f"eq(n\\,{i})" for i in want)
    r = subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", str(path), "-map", "0:v:0", "-vf",
                        f"select={sel},scale={w}:{h}:flags=lanczos", "-fps_mode", "passthrough", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
                       capture_output=True)
    size = w * h * 3
    return {f: Image.frombytes("RGB", (w, h), r.stdout[i * size:(i + 1) * size]) for i, f in enumerate(want) if len(r.stdout) >= (i + 1) * size}


def label(shot):
    return "+".join(dict.fromkeys(shot["took"]))


def rough_sheet(film, shots, out):
    """Four shots to a row; first, middle and last frame of each, so both sides of every cut can be judged."""
    tw, th, gap, cap = 150, 267, 14, 30
    at = {s["id"]: (s["start"], s["start"] + s["n"] // 2, s["start"] + s["n"] - 1) for s in shots}
    pics = grab(film, [f for v in at.values() for f in v], tw, th)
    cell, rows = 3 * tw + 4, math.ceil(len(shots) / 4)
    im = Image.new("RGB", (4 * cell + 5 * gap, rows * (th + cap + gap) + gap), (24, 24, 26))
    d, f = ImageDraw.Draw(im), font(19, True)
    for i, s in enumerate(shots):
        x, y = gap + (i % 4) * (cell + gap), gap + (i // 4) * (th + cap + gap)
        still = "still" in s["took"]
        d.text((x, y + 4), f"{s['id']} {label(s)}   {s['start']}-{s['start'] + s['n']}   {s['n'] / FPS:g} s" + ("  !" if s["notes"] else ""),
               font=f, fill=(255, 150, 110) if still else (255, 214, 120) if s["notes"] else (235, 235, 235))
        for k, fr in enumerate(at[s["id"]]):
            if fr in pics:
                im.paste(pics[fr], (x + k * (tw + 2), y + cap))
    im.save(out, quality=90)


def verify(path, frames, size, sound):
    r = subprocess.run(["ffprobe", "-v", "error", "-count_packets", "-show_entries",
                        "stream=codec_type,width,height,r_frame_rate,nb_read_packets,duration", "-of", "json", str(path)], capture_output=True, text=True)
    st = json.loads(r.stdout)["streams"]
    v = next(s for s in st if s["codec_type"] == "video")
    bad = []
    if int(v["nb_read_packets"]) != frames:
        bad.append(f"{v['nb_read_packets']} frames instead of {frames}")
    if (v["width"], v["height"]) != size:
        bad.append(f"{v['width']}x{v['height']}")
    if v["r_frame_rate"] != f"{FPS}/1":
        bad.append(f"{v['r_frame_rate']} fps")
    if bool(sound) != any(s["codec_type"] == "audio" for s in st):
        bad.append("sound missing")
    return bad


def describe(shot):
    rows = []
    for sources in shot["parts"]:
        s = sources[0]
        rows.append(f"{s['take']:<5} {rel(s['file'])}  in {s['in']:g}  x{s['speed']:g}  step {s['step']}  {s['n']} fr" if "idx" in s
                    else f"still {rel(s['still']) if s['still'] else 'plain card'}  {s['n']} fr")
    return rows


def show_plan(shots):
    for s in shots:
        for i, row in enumerate(describe(s)):
            print(f"{s['id'] if not i else '   '}  {row}")
        for n in dict.fromkeys(s["notes"] + [x for p in s["parts"] for x in p[0]["notes"]]):
            print(f"       ! {n}")


def rough(a, shots, picks):
    sound = find_sound(a.sound, picks)
    total = sum(s["n"] for s in shots)
    exts = [".mp4", ".jpg", ".json"] + ([".mkv"] if a.lossless else [])
    lock, files = claim("rough", exts)
    enc = None
    try:
        enc = encoder((W, H), "yuv420p10le", total, sound, 0, a.crf, files[".mp4"][0], files[".mkv"][0] if a.lossless else None)
        for s in shots:
            s["took"], s["used"] = [], []
            for sources in s["parts"]:
                r = open_part(sources, W, H, "yuv420p10le", s["notes"])
                for frame in r:
                    push(enc, frame)
                src = r.src
                s["notes"] += src["notes"] + r.notes
                s["took"].append(src["take"])
                s["used"].append({"take": src["take"], "frames": src["n"], "file": rel(src["file"]), "in": src["in"], "speed": src["speed"],
                                  "step": src["step"], "source_frames": [min(src["idx"]), max(src["idx"])]} if "idx" in src else
                                 {"take": "still", "frames": src["n"], "file": rel(src["still"]) if src["still"] else None})
            s["notes"] = list(dict.fromkeys(s["notes"]))
        finish_encoder(enc)
        bad = verify(files[".mp4"][0], total, (W, H), sound)
        rough_sheet(files[".mp4"][0], shots, files[".jpg"][0])
        files[".json"][0].write_text(json.dumps({
            "frames": total, "fps": FPS, "sound": rel(sound) if sound else None,
            "shots": {s["id"]: {"start": s["start"], "frames": s["n"], "parts": s["used"], "notes": s["notes"]} for s in shots}},
            indent=1, ensure_ascii=False))
        for part, final in files.values():
            part.rename(final)
    finally:
        if enc and enc.poll() is None:
            enc.kill()
            enc.wait()
        for part, _ in files.values():
            part.unlink(missing_ok=True)
        lock.unlink(missing_ok=True)
    for s in shots:
        for n in s["notes"]:
            print(f"  ! {s['id']} {label(s)}: {n}")
    if sound and abs(probe_sound.seconds - total / FPS) > 1 / FPS:
        print(f"  ! sound is {probe_sound.seconds:.2f} s, the film is {total / FPS:g} s: " +
              ("cut off" if probe_sound.seconds > total / FPS else "silence added at the end"))
    missing = [s["id"] for s in shots if "still" in s["took"]]
    print(f"{' '.join(s['id'] + label(s) for s in shots)}")
    print(f"{len(shots) - len(missing)} of {len(shots)} shots have a pick" + (f"; stills: {' '.join(missing)}" if missing else ""))
    for e in exts:
        print(rel(files[e][1]))
    print(f"{total} frames, {total / FPS:g} s, {W}x{H}, {FPS} fps, checked" if not bad else f"WRONG: {', '.join(bad)}")
    return 1 if bad else 0


def ab(a, shots, picks, shots_dir):
    s = next((x for x in shots if x["id"] == a.a_b), None) or die(f"no shot called {a.a_b!r} in STORY.md")
    names = [t.strip() for t in a.takes.split(",") if t.strip()] if a.takes else [t.name for t in takes(shots_dir, s["id"])]
    rows = []
    for name in names:
        d, notes = shots_dir / s["id"] / name, []
        f = pick_file(d) if d.is_dir() else None
        if not f:
            print(f"  {s['id']} {name}: no pick yet")
            continue
        try:
            j = pick_json(d, notes)
            src = {**clip_source(f, j, s["n"], notes, number(j, "len", None, notes, lambda v: v > 0)), "take": name}
            rows.append({"take": name, "src": src, "json": j, "notes": notes})
        except Bad as e:
            print(f"  ! {s['id']} {name}: {e}")
    pw, ph, bar = (720, 1280, 64) if len(rows) < 4 else (540, 960, 56)
    good = []
    for r in rows:
        try:
            r["read"] = Reader(r["src"], pw, ph, "rgb24")
            good.append(r)
        except Bad as e:
            print(f"  ! {s['id']} {r['take']}: {e}")
    if not good:
        die(f"{s['id']} has no pick that plays, nothing to compare")
    sound = find_sound(a.sound, picks) if a.sound else None
    size = (pw * len(good), ph + bar)
    head = Image.new("RGB", (size[0], bar), (24, 24, 26))
    d = ImageDraw.Draw(head)
    for i, r in enumerate(good):
        d.text((i * pw + 20, 14), f"{s['id']} {r['take']}   in {r['src']['in']:g}  x{r['src']['speed']:g}  step {r['src']['step']}",
               font=font(bar // 2, True), fill=(255, 214, 120))
        d.line((i * pw, 0, i * pw, bar), fill=(90, 90, 90), width=2)
    head = head.tobytes()
    thumbs_at = sorted({round(k * (s["n"] - 1) / 7) for k in range(8)})
    tw, th = 150, 267
    lock, files = claim(f"ab-{s['id']}", [".mp4", ".jpg"])
    enc = None
    try:
        enc = encoder(size, "rgb24", s["n"] * a.loops, sound, s["start"], a.crf, files[".mp4"][0])
        for loop in range(a.loops):
            readers = [Reader(r["src"], pw, ph, "rgb24") for r in good] if loop else [r["read"] for r in good]
            for k, group in enumerate(zip(*readers, strict=True)):
                pics = [np.frombuffer(g, np.uint8).reshape(ph, pw, 3) for g in group]
                if k in thumbs_at and not loop:
                    for r, p in zip(good, pics):
                        r.setdefault("thumbs", []).append(Image.fromarray(p).resize((tw, th), Image.LANCZOS))
                push(enc, head + np.hstack(pics).tobytes())
        finish_encoder(enc)
        bad = verify(files[".mp4"][0], s["n"] * a.loops, size, sound)
        width, cap = len(thumbs_at) * (tw + 4) + 24, 92
        im = Image.new("RGB", (width, len(good) * (th + cap) + 12), (24, 24, 26))
        d = ImageDraw.Draw(im)
        for i, r in enumerate(good):
            y = 10 + i * (th + cap)
            r["notes"] += r["read"].notes
            d.text((12, y), f"{s['id']} {r['take']}   in {r['src']['in']:g} s  speed {r['src']['speed']:g}  step {r['src']['step']}   film frames "
                   + " ".join(str(s["start"] + t) for t in thumbs_at), font=font(20, True), fill=(255, 214, 120))
            for j, (key, colour) in enumerate((("why", (225, 225, 225)), ("weak", (255, 150, 110)))):
                text = f"{key}: {r['json'].get(key) or '-'}" + (f"   [{'; '.join(r['notes'])}]" if key == "weak" and r["notes"] else "")
                line = wrap(d, text, font(17), width - 60)
                d.text((12, y + 27 + 23 * j), line[0] + (" ..." if len(line) > 1 else ""), font=font(17), fill=colour)
            for j, t in enumerate(r["thumbs"]):
                im.paste(t, (12 + j * (tw + 4), y + 76))
        im.save(files[".jpg"][0], quality=90)
        for part, final in files.values():
            part.rename(final)
    finally:
        if enc and enc.poll() is None:
            enc.kill()
            enc.wait()
        for part, _ in files.values():
            part.unlink(missing_ok=True)
        lock.unlink(missing_ok=True)
    for r in good:
        print(f"{s['id']} {r['take']}  why: {r['json'].get('why') or '-'}\n        weak: {r['json'].get('weak') or '-'}")
        for n in r["notes"]:
            print(f"  ! {n}")
    for _, final in files.values():
        print(rel(final))
    print(f"{len(good)} takes, {s['n']} frames" + (f", played {a.loops} times" if a.loops > 1 else "") if not bad else f"WRONG: {', '.join(bad)}")
    return 1 if bad else 0


def stop(*_):
    signal.signal(signal.SIGTERM, signal.SIG_IGN)            # once is enough: let the clean-up finish
    die("stopped")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--sound", help="sound file; without it, \"sound\" in picks.json, else silent")
    ap.add_argument("--use", action="append", default=[], metavar="s03=b,...", help="takes to use instead of picks.json")
    ap.add_argument("--plan", action="store_true", help="print the plan and stop")
    ap.add_argument("--lossless", action="store_true", help="also write a lossless .mkv")
    ap.add_argument("--a-b", metavar="SHOT", help="compare the takes of one shot")
    ap.add_argument("--takes", metavar="a,c", help="with --a-b: only these takes")
    ap.add_argument("--loops", type=int, default=2, help="with --a-b: times it plays (2)")
    ap.add_argument("--crf", type=int, default=14, help="x264 quality of the mp4 (14; lower is better)")
    ap.add_argument("--picks", default=str(ROOT / "src/picks.json"), help="another picks file")
    ap.add_argument("--shots", default=str(ROOT / "shots"), help="another shots folder")
    ap.add_argument("--story", default=str(ROOT / "STORY.md"), help="another shot table")
    a = ap.parse_args()
    signal.signal(signal.SIGTERM, stop)
    a.loops = max(1, a.loops)
    shots, shots_dir = story(Path(a.story)), Path(a.shots).resolve()
    picks = load_picks(Path(a.picks).resolve(), a.use, {s["id"] for s in shots})
    if a.a_b:
        return ab(a, shots, picks, shots_dir)
    plan(shots, picks, shots_dir)
    if a.plan:
        show_plan(shots)
        return 0
    return rough(a, shots, picks)


if __name__ == "__main__":
    sys.exit(main())
