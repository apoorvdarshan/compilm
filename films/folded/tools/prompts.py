#!/usr/bin/env -S uv run --quiet --script
# /// script
# requires-python = ">=3.10"
# dependencies = ["numpy", "opencv-python-headless"]
# ///
"""prompts: turn out/ledger.jsonl into PROMPTS.md, a readable record of every kept picture, clip and sound.

  tools/prompts.py              write PROMPTS.md (run it again whenever the ledger or the picks change)
  tools/prompts.py --check      write nothing; exit 1 if PROMPTS.md is out of date
  tools/prompts.py --why s08    show how it decided what was kept in the folders that match "s08"
  tools/prompts.py --full       print every kept prompt, even if the page gets longer than GitHub renders (500 KB)
  tools/prompts.py --all        also print the prompts of the tries that were not kept
  tools/prompts.py --out F      write somewhere else

What counts as kept, in this order:
  1. a delivered file (in the job's own folder, not in work/ or raw/) is byte for byte what the service returned
  2. a delivered clip or picture made in code shows that drawing: every frame is compared with the job's drawings
  3. the job's build script or cue sheet loads it, or a delivered file has the same name (cut-outs, trimmed sounds)
  4. something kept was drawn from it
Everything else is only counted. Run it BEFORE clearing work folders: once a raw drawing is gone, nothing can tell
which prompt a key.png came from.

It never prints local paths, generation ids, voice ids or keys: paths are cut to the film folder, and the finished
text is searched for all of them before it is written. If anything is found, it stops and writes nothing."""
import argparse, fnmatch, hashlib, json, os, re, subprocess, sys, time
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

try:
    import cv2
    import numpy as np
except ImportError:
    sys.exit("prompts: run it as tools/prompts.py (needs uv), or: uv run --with numpy --with opencv-python-headless python tools/prompts.py")

ROOT = Path(__file__).resolve().parent.parent
LEDGER = ROOT / "out" / "ledger.jsonl"
PICTURE, CLIP, SOUND = {".png", ".jpg", ".jpeg", ".webp"}, {".mp4", ".mov"}, {".mp3", ".wav", ".flac", ".m4a"}
MEDIA = PICTURE | CLIP | SOUND
SCRATCH = {"work", "raw", "src", "w", "draw", "veo", "test", "tests", "tmp", "look", "logs", "prompts", "examples", "__pycache__"}

# Pictures drawn before the ledger began. Paste a prompt here ("path": "prompt") and it is printed with the rest.
EARLIER = {}

MODELS = {
    "gpt-image-2.6-sunburst": "GPT Image 2.6 Sunburst",
    "veo-3.1-generate-001": "Veo 3.1",
    "veo-3.1-fast-generate-001": "Veo 3.1 Fast",
    "eleven_v4": "Eleven v4",
}
KINDS = {"image": "picture", "video": "clip", "tts": "voice line", "sfx": "sound effect", "music": "music"}
ROLES = {"start_frame": "Starts on", "end_frame": "Ends on", "images": "Drawn from", "videos": "Moves like"}


OUTSIDE = "a picture from outside the film folder"


# ---------------------------------------------------------------- the ledger

class Row:
    def __init__(self, d):
        b = d.get("body") or {}
        self.kind, self.who, self.id = d["kind"], d.get("who") or "?", d.get("id")
        self.out = rel(d["out"])
        self.path = ROOT / self.out
        self.prompt = (b.get("prompt") or b.get("text") or "").strip()
        self.model = b.get("model_id")
        self.body = b
        self.voice = d.get("voice") or voice_in(d.get("path") or "")
        self.refs = [(role, rel(p)) for role, v in (d.get("refs") or {}).items() for p in (v if isinstance(v, list) else [v])]
        try:
            self.ended = time.mktime(time.strptime(d["at"], "%Y-%m-%d %H:%M:%S"))
        except (KeyError, ValueError):
            self.ended = None
        self.why = []           # reasons it was kept, best first
        self.names = []         # delivered files that are exactly this one
        self.cut = None         # or the delivered file that was worked up from it
        self.home = home(self.out)

    def keep(self, reason, name=None):
        new = not self.why
        if reason not in self.why:
            self.why.append(reason)
        if name and name != self.out and name not in self.names:
            self.names.append(name)
        return new


def rel(p):
    """A path as the reader should see it: from the film folder, never from the disk."""
    p = str(p)
    if p.startswith(str(ROOT) + "/"):
        p = p[len(str(ROOT)) + 1:]
    elif "/films/folded/" in p:
        p = p.split("/films/folded/", 1)[1]
    elif os.path.isabs(p):
        return OUTSIDE
    return os.path.normpath(p)


def home(out):
    """The job folder a file belongs to: shots/s01/a, art/lib/hands, sound/folds, art/look, cover ..."""
    parts = Path(out).parts[:-1]
    if not parts:
        return "."
    deep = 3 if parts[0] == "shots" or parts[:2] == ("art", "lib") else 2
    if deep == 2 and parts[0] != "art" and parts[1:2] and parts[1] in SCRATCH:
        deep = 1
    return "/".join(parts[:deep])


def voice_in(path):
    m = re.search(r"/text-to-speech/([A-Za-z0-9]+)", path)
    return m.group(1) if m else None


def read_ledger(path):
    rows, failed, broken = [], 0, 0
    for line in path.read_text(errors="replace").splitlines():
        if not line.strip():
            continue
        try:
            d = json.loads(line)
        except ValueError:      # the last line may still be on its way to the disk
            broken += 1
            continue
        if d.get("error") or not d.get("out"):
            failed += 1
        else:
            rows.append(Row(d))
    return rows, failed, broken


# ---------------------------------------------------------------- where a delivered file came from

def settle(rows):
    """Give every row the file it wrote. A name can be used twice (the first try was deleted) and files get renamed, but the
    service stamps each file the moment it writes it, so the time in the ledger tells them apart. Rows whose file is gone
    get no path. In a copied folder the times mean nothing, and then names alone decide."""
    near = lambda r, t: r.ended is not None and abs(t - r.ended) < 2
    times = {}
    for d, dirs, names in os.walk(ROOT):
        dirs[:] = [x for x in dirs if x not in ("out", "node_modules", "__pycache__") and x[0] != "."]
        for n in names:
            if Path(n).suffix.lower() in MEDIA:
                try:
                    times[f"{rel(d)}/{n}"] = os.stat(os.path.join(d, n)).st_mtime
                except OSError:
                    pass
    there = [r for r in rows if r.out in times]
    trusted = sum(near(r, times[r.out]) for r in there) > len(there) / 2
    owner = {}
    for r in there:                 # later rows win, unless the time says otherwise
        old = owner.get(r.out)
        if not (old and trusted and near(old, times[r.out]) and not near(r, times[r.out])):
            owner[r.out] = r
    free = defaultdict(list)
    for f, t in times.items():
        if f not in owner:
            free[home(f), Path(f).suffix].append((f, t))
    for r in rows:
        if owner.get(r.out) is r:
            continue
        r.path = None
        moved = [f for f, t in free[r.home, Path(r.out).suffix] if near(r, t)] if trusted else []
        if len(moved) == 1:
            r.out, r.path = moved[0], ROOT / moved[0]
    return trusted


class Sources:
    """Finds the ledger row behind a file: the row that wrote it, or the row whose file has the same bytes."""

    def __init__(self, rows):
        self.by_out, self.by_size, self.memo = {}, defaultdict(list), {}
        for r in rows:
            if r.path:
                self.by_out[r.out] = r
                try:
                    self.by_size[r.path.stat().st_size].append(r)
                except OSError:
                    pass

    def digest(self, path):
        if path not in self.memo:
            h = hashlib.sha256()
            with path.open("rb") as f:
                while chunk := f.read(1 << 20):
                    h.update(chunk)
            self.memo[path] = h.digest()
        return self.memo[path]

    def of(self, name):
        path = ROOT / name
        try:
            twins = self.by_size.get(path.stat().st_size, [])
            if name in self.by_out:
                return self.by_out[name]
            for r in twins:
                if self.digest(r.path) == self.digest(path):
                    return r
        except OSError:
            pass
        return None


W, H = 180, 320


def soft(a):
    return cv2.GaussianBlur(a.astype(np.float32), (0, 0), 1.6)


def unit(a):
    a = a.astype(np.float32).ravel()
    a = a - a.mean()
    return a / (np.linalg.norm(a) + 1e-6)


def small(path):
    """A small grey copy of a full-frame picture, or None for cut-outs, sheets and other shapes."""
    try:
        im = cv2.imdecode(np.fromfile(path, np.uint8), cv2.IMREAD_REDUCED_GRAYSCALE_2)
    except (OSError, cv2.error):
        return None
    if im is None or abs(im.shape[1] / im.shape[0] - W / H) > 0.03:
        return None
    return soft(cv2.resize(im, (W, H), interpolation=cv2.INTER_AREA))


def frames(path, start=0.0, length=None):
    cmd = ["ffmpeg", "-v", "error", "-ss", str(start), *(["-t", str(length)] if length else []), "-i", str(path),
           "-vf", f"scale={W}:{H}:flags=area,format=gray", "-f", "rawvideo", "-"]
    try:
        raw = subprocess.run(cmd, capture_output=True, timeout=300).stdout
    except (OSError, subprocess.TimeoutExpired):
        return []
    n = len(raw) // (W * H)
    return [soft(f) for f in np.frombuffer(raw[:n * W * H], np.uint8).reshape(n, H, W)]


def onto(a, b):
    """Picture a moved, zoomed and turned so that it lies on b (as it is when they can't be matched)."""
    m = np.eye(2, 3, dtype=np.float32)
    try:
        _, m = cv2.findTransformECC(b, a, m, cv2.MOTION_AFFINE, (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 40, 1e-4), None, 5)
    except cv2.error:
        return a
    return cv2.warpAffine(a, m, (W, H), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)


def on_screen(shown, candidates, floor):
    """Which candidates (row, frames) the shown frames are made of: [(row, how many frames, best match)].

    Key drawings of one shot differ only in an eye or a hand, so a plain comparison is decided by camera moves and dust.
    Each frame is laid exactly over its nearest candidate, and look-alikes are told apart only where they differ."""
    pool = [(r, f) for r, fs in candidates for f in fs]
    if not shown or not pool:
        return []
    U = np.stack([unit(f) for _, f in pool])
    families = {}

    def family(i):
        if i not in families:
            near = [j for j in np.flatnonzero(U @ U[i] > 0.85) if pool[j][0] is not pool[i][0] or j == i]
            best = {}       # one frame per clip is enough to tell it from the drawings
            for j in sorted(near, key=lambda j: -(U[j] @ U[i])):
                best.setdefault(id(pool[j][0]), j)
            js = [i] + [j for j in best.values() if j != i]
            stack = np.stack([pool[i][1]] + [onto(pool[j][1], pool[i][1]) for j in js[1:]])
            families[i] = (js, stack, cv2.GaussianBlur(stack.std(0), (0, 0), 1.5))
        return families[i]

    def judge(f):
        i = int((U @ unit(f)).argmax())
        g = onto(f, pool[i][1])
        s = float(unit(g) @ U[i])
        if s < floor:
            return None
        js, stack, where = family(i)
        if len(js) > 1:
            where = where * (where > np.percentile(where, 90))
            a, b = np.polyfit(g.ravel()[::7], pool[i][1].ravel()[::7], 1)     # the same grade
            err = (np.minimum(np.abs(stack - (a * g + b)), 60) * where).sum((1, 2))
            i = js[int(err.argmin())]
        return i, s

    n, top = Counter(), {}
    for i in {int((U @ unit(f)).argmax()) for f in shown}:
        family(i)
    with ThreadPoolExecutor(8) as ex:
        for hit in ex.map(judge, shown):
            if hit:
                k = id(pool[hit[0]][0])
                n[k] += 1
                top[k] = max(top.get(k, 0), hit[1])
    rows = {id(r): r for r, _ in pool}
    least = min(len(shown), 2)      # one stray frame proves nothing; a drawing on twos has at least two
    return [(rows[k], c, top[k]) for k, c in n.most_common() if c >= least]


def window(folder):
    """The part of pick.mp4 that plays in the film."""
    try:
        d = json.loads((folder / "pick.json").read_text())
        start, length = float(d.get("in", 0) or 0), float(d["len"]) * float(d.get("speed", 1) or 1)
        return max(0.0, start), length if length > 0 else None
    except (OSError, ValueError, TypeError, KeyError):
        return 0.0, None


# ---------------------------------------------------------------- what the build scripts load

FILE = re.compile(r"[\w{}$*./%:+-]+\.(?:png|jpe?g|webp|mp4|mov|mp3|wav|flac|m4a)\b", re.I)
NAME = re.compile(r"""["']([A-Za-z][\w-]+)["']""")
LOOKS_ONLY = re.compile(r"(^|[_\W])(measured?|audit|check|look|scan|spec|probe|test|try|qc|stat|info|ear|crops?|reg|partials|pulse)\d*([_\W]|$)")


def loaded_by(files, folder, outs):
    """Ledger files that a job's own code and cue sheets load: {out: script}. A line that orders a new drawing is not a use of
    it, and neither are prompt texts, logs, or scripts that only measure what is there."""
    globs, bare = {}, {}
    for f in files:
        if f.suffix not in {".py", ".sh", ".js", ".mjs", ".json", ".toml", ".tsv", ".csv"} or not f.is_file() or f.stat().st_size > 2_000_000:
            continue
        if LOOKS_ONLY.search(f.stem) or f.parent.name == "raw" or f.stem.startswith("prompt"):
            continue
        text = f.read_text(errors="replace")
        orders = re.search(r"""--who|tools/flow["']?,?\s*["']?(image|video|sfx|tts|music)\b""", text)      # its lists of names are lists of things to draw
        for line in text.splitlines():
            if "--out" in line or "--ref" in line or re.search(r'tools/flow|"ok":\s*true', line):
                continue
            for m in FILE.finditer(line):
                glob = re.sub(r"\$?\{[^}]*\}|%0?\d*[ds]|\$\w+", "*", m.group(0)).lstrip("/")
                if len(re.sub(r"[*./]", "", Path(glob).stem)) >= 2:       # "*.png" alone says nothing
                    globs.setdefault((glob, f.parent), rel(f))
            if not orders and f.suffix in (".py", ".js", ".mjs", ".json"):
                for m in NAME.finditer(line):                             # raw("bell_ding")
                    bare.setdefault(m.group(1), rel(f))
    found = {}
    mine = [o for o in outs if o.startswith(rel(folder) + "/")]
    for (glob, where), script in globs.items():
        full = {os.path.normpath(os.path.join(rel(b) if b != ROOT else "", glob)) for b in (ROOT, folder, where)}
        hits = [o for g in full for o in (fnmatch.filter(outs, g) if "*" in g or "[" in g else [g] * (g in outs))]
        if "/" not in glob:
            hits += [o for o in mine if fnmatch.fnmatchcase(o.rsplit("/", 1)[-1], glob)]
        for o in hits:
            found.setdefault(o, script)
    for o in mine:
        if Path(o).stem in bare:
            found.setdefault(o, bare[Path(o).stem])
    return found


# ---------------------------------------------------------------- deciding

def delivered(folder):
    """The files a job hands over: those in its own folder and in its named shelves, not the tries in work/, raw/ and src/."""
    if not folder.is_dir():
        return []
    where, kinds = [folder], MEDIA
    if folder.parent in (ROOT / "art" / "lib", ROOT / "sound"):
        where += [d for d in sorted(folder.iterdir()) if d.is_dir() and d.name not in SCRATCH]
        kinds = SOUND if folder.parent.name == "sound" else PICTURE | CLIP
    proof = r"$^" if folder == ROOT / "art" else r"sheet|contact|compare"      # contact sheets are proofs; clerk_sheet.png is not
    return [f for d in where for f in sorted(d.iterdir()) if f.is_file() and f.suffix.lower() in kinds and f.name[0] != "."
            and not re.search(proof, f.stem)]


def words(p):
    """A file name as a set of words, so that raw/clean_look.png and look_clean.png are the same drawing."""
    return frozenset(re.split(r"[_\W]+", re.sub(r"-\d+$", "", Path(p).stem).lower()))


def decide(rows, src):
    homes = defaultdict(list)
    for r in rows:
        homes[r.home].append(r)
    folders = set(homes) | {rel(p) for p in (ROOT / "shots").glob("s*/*") if p.is_dir()}
    open_jobs = {}
    outs = {**{r.out: r for r in rows if not r.path}, **src.by_out}     # a script proves a use even after the raw file was deleted

    def use(found):
        for out, script in found.items():
            outs[out].keep(f"loaded by {script}")

    for h in sorted(folders):
        folder, mine = ROOT / h, [r for r in homes.get(h, []) if r.path]
        files = delivered(folder)
        shot = h.startswith("shots/")
        if shot:        # a shot hands over key, end, pick and title files; until there is a pick, all of it is tries
            if not any(f.name == "pick.mp4" or f.stem.startswith("title_open") for f in files):
                open_jobs[h] = len(homes.get(h, []))
                continue
            files = [f for f in files if re.match(r"(key|end|pick|title)(?![a-z])", f.stem)]
        elif not files:
            open_jobs[h] = len(homes.get(h, []))
            continue
        # 1. exact copies
        made = []
        for f in files:
            r = src.of(rel(f))
            if r:
                r.keep("delivered", rel(f))
            else:
                made.append(f)
        # 3. what the scripts load, here or in another job's folder, and cut-outs that keep the name of their drawing
        use(loaded_by(sorted(folder.rglob("*")), folder, outs))
        called = {(words(f), f.suffix.lower() in SOUND): rel(f) for f in reversed(made)}
        for r in reversed([r for r in homes.get(h, []) if not r.path] + mine):      # newest first; raw files may be deleted by now
            if f := called.pop((words(r.out), r.kind not in ("image", "video")), None):
                r.keep("same name as a delivered file")
                r.cut = f
        # 2. what a clip or picture made in code shows (outside the shots only when something is still unexplained)
        look = mine if shot else [r for r in mine if not r.why]
        shows = [f for f in made if f.suffix.lower() in PICTURE | CLIP]
        if shows and look:
            with ThreadPoolExecutor(8) as ex:
                pics = [(r, [t]) for r, t in zip(look, ex.map(lambda r: small(r.path) if r.kind == "image" else None, look)) if t is not None]
                clips = [(r, f) for r, f in zip(look, ex.map(lambda r: frames(r.path)[::3] if r.kind == "video" else None, look)) if f]
                stills = dict(zip(shows, ex.map(lambda f: small(f) if f.suffix.lower() in PICTURE and pics else None, shows)))
            for f in shows:
                if f.suffix.lower() in CLIP:
                    hits = on_screen(frames(f, *(window(folder) if f.name == "pick.mp4" else (0.0, None))), pics + clips, 0.80)
                else:
                    hits = on_screen([stills[f]] if stills[f] is not None else [], pics, 0.88)
                for r, n, s in hits:
                    r.keep(f"seen in {f.name} ({n} frame{'s' * (n > 1)}, match {s:.2f})")
    # the mixes and the edits made nothing themselves, but they say which sounds and clips are used
    for folder in [d for top in ("sound", "edits", "cover", "src") if (ROOT / top).is_dir() for d in [ROOT / top, *(ROOT / top).iterdir()] if d.is_dir()]:
        if rel(folder) not in folders:
            use(loaded_by(sorted(folder.iterdir()), folder, outs))
    # 4. what the kept ones were drawn from
    todo = [r for r in rows if r.why]
    while todo:
        r = todo.pop()
        for _, p in r.refs:
            s = src.of(p)
            if s and s is not r and s.keep(f"reference for {r.out}", p if p != s.out else None):
                todo.append(s)
    return homes, open_jobs


def named_takes(spec, shot):
    """The takes a src/picks.json entry names, in the forms tools/cut.py reads: "b", {"take": "b"}, {"file": ...} or a list."""
    if isinstance(spec, str):
        return [spec]
    if isinstance(spec, dict):
        if m := re.search(rf"shots/{shot}/([^/]+)/", str(spec.get("file") or "")):
            return [m[1]]
        return [str(spec["take"])] if spec.get("take") else []
    return [t for x in spec for t in named_takes(x, shot)] if isinstance(spec, list) else []


def chosen_takes():
    """Which takes of each shot are in the film: {shot: (takes, named in src/picks.json?)}. Where nothing playable is named: a, then b, c, d."""
    try:
        picks = json.loads((ROOT / "src" / "picks.json").read_text() or "{}")
    except (OSError, ValueError):
        picks = {}
    out = {}
    for d in sorted((ROOT / "shots").glob("s[0-9][0-9]")):
        have = [t.name for t in sorted(d.iterdir()) if t.is_dir() and t.name[:1] not in "._" and (t / "pick.mp4").exists()]
        named = [t for t in dict.fromkeys(named_takes(picks.get(d.name), d.name)) if t in have or (d / t).is_dir() and picks[d.name] != t]
        out[d.name] = (named, True) if named else (have[:1], False)
    return out


# ---------------------------------------------------------------- writing it down

def md(s):
    s = re.sub(r"([\\`*_<>~\[\]|])", r"\\\1", s)
    return re.sub(r"(?m)^(\s*)([#+-]|\d+[.)])(\s)", lambda m: f"{m[1]}\\{m[2]}{m[3]}" if not m[2][0].isdigit() else f"{m[1]}{m[2][:-1]}\\{m[2][-1]}{m[3]}", s)


def squash(s):
    return re.sub(r"\s+", " ", s).strip()


class Writer:
    def __init__(self, rows, src, voices, trusted):
        self.src, self.voices, self.trusted, self.lines = src, voices, trusted, []
        try:
            self.style = squash((ROOT / "art" / "STYLE.txt").read_text())
        except OSError:
            self.style = None
        clips = [r for r in rows if r.kind == "video"]
        no = Counter(squash(r.body.get("negative_prompt") or "") for r in clips)
        self.no = next((t for t, n in no.most_common(1) if t and n > 1), None)
        first = Counter(m.group(0) for r in clips if (m := re.match(r"Hand-drawn 2D TV horror anime[^.]*\.", squash(r.prompt))))
        self.motion = next((t for t, n in first.most_common(1) if n > 1), None)
        self.ignored = [p.strip() for p in (ROOT / ".gitignore").read_text().splitlines() if p.strip() and p[0] != "#"] if (ROOT / ".gitignore").exists() else []

    def __call__(self, *lines):
        self.lines += lines

    def file(self, name, here=None):
        """A path in code style; a link when the file is one that goes into the repository."""
        short = name[len(here) + 1:] if here and name.startswith(here + "/") else name
        gone = any(fnmatch.fnmatch(name, p.rstrip("/") + ("/*" if p.endswith("/") else "")) for p in self.ignored)
        inner = re.search(r"/(work|raw|w|src|draw|veo|test)/", name)
        return f"`{short}`" if gone or inner or not (ROOT / name).exists() else f"[`{short}`]({name.replace(' ', '%20')})"

    def line(self, para, blocks=()):
        """One paragraph on one line. Texts that many prompts share are replaced by their name in capitals."""
        p = squash(para)
        for name, t in [("STYLE", self.style), ("MOTION", self.motion), *blocks]:
            if t:
                p = p.replace(t, f"\x02{name}\x03")
        return "".join(f"`{x[1:-1]}`" if x[:1] == "\x02" else md(x) for x in re.split("(\x02.*?\x03)", p))

    def text(self, prompt, blocks=()):
        out = ["> " + p for para in prompt.splitlines() if (p := self.line(para, blocks))]
        return "\n>\n".join(out) if out else "> (empty)"

    def common(self, blocks):
        if blocks:
            self("Text that several prompts here share:", "", "\n>\n".join(f"> `{name}` {md(t)}" for name, t in blocks), "")

    def how(self, r):
        b, bits = r.body, [KINDS.get(r.kind, r.kind), MODELS.get(r.model, r.model) if r.model else None]
        if r.kind == "image":
            bits += [b.get("aspect_ratio"), b.get("resolution"), "clear background" if b.get("background") == "transparent" else None]
        elif r.kind == "video":
            bits += [f"{b.get('duration_secs')} s", b.get("aspect_ratio"), b.get("resolution")]
        bits += [f"seed {b['seed']}"] if "seed" in b else []
        return ", ".join(str(x) for x in bits if x)

    def refs(self, r, here):
        by = defaultdict(list)
        for role, p in r.refs:
            by[role].append(p)
        parts = []
        for role, ps in by.items():
            shown = []
            for p in ps:
                if p == OUTSIDE:
                    shown.append(p)
                    continue
                note = ""
                try:        # a file saved again after this call may no longer be the picture the model saw
                    if self.trusted and r.ended and (ROOT / p).stat().st_mtime > r.ended + 1:
                        note = " (saved again since)"
                except OSError:
                    note = " (no longer in the folder)"
                shown.append(self.file(p, here) + note)
            parts.append(f"{ROLES.get(role, role)} " + ", ".join(shown) + ".")
        return " ".join(parts)

    def entry(self, group, here, blocks):
        """One prompt and everything kept that was made with it."""
        r = group[0]
        heads = []
        for g in group:
            first = f"`{g.out[len(here) + 1:] if g.out.startswith(here + '/') else g.out}`"
            if g.names:
                heads.append(" = ".join(self.file(n, here) for n in g.names) + f" (made as {first})")
            elif g.cut:
                heads.append(f"{self.file(g.cut, here)} (made from {first})")
            else:
                heads.append(self.file(g.out, here))
        why = [y for g in group for y in g.why]
        only = why[0][len("reference for "):] if all(y.startswith("reference for ") for y in why) and why else None
        self("**" + "**, **".join(heads) + f"** · {self.how(r)}" + (f" · only a reference for {self.file(only, here)}" if only else "") + "  ")
        if t := self.refs(r, here):
            self(t + "  ")
        no = squash(r.body.get("negative_prompt") or "")
        if r.kind == "video" and no:
            self("Told to avoid: " + ("`AVOID`" if no == self.no else md(no)) + "  ")
        self("", self.text(r.prompt, blocks), "")

    def folder(self, rows, here, brief=False):
        """All kept pictures and clips of one folder: clips first, then the drawings, in the order they were made.
        Brief: only what was delivered as it is and the clips (or else the first two drawings); the others by name."""
        rest = []
        if brief:
            main = [r for r in rows if r.names or r.kind == "video"] or rows[:2]
            rest, rows = [r for r in rows if r not in main], main
        groups = defaultdict(list)
        for r in rows:
            groups[(r.kind, r.prompt, tuple(r.refs), json.dumps({k: v for k, v in r.body.items() if k != "seed"}, sort_keys=True))].append(r)
        order = sorted(groups.values(), key=lambda g: (g[0].kind != "video", not any(x.names for x in g)))
        blocks = shared([g[0].prompt for g in order], [self.style, self.motion])
        self.common(blocks)
        for g in order:
            self.entry(g, here, blocks)
        if rest:
            self("Also kept, prompts left out to keep this page readable: " + ", ".join(self.file(r.out, here) for r in rest) + ".", "")

    def sounds(self, rows, here):
        groups = defaultdict(list)
        for r in rows:
            groups[(r.kind, r.prompt)].append(r)
        blocks = shared([p for _, p in groups], [], 120)
        self.common(blocks)
        self("| file | kind | asked for |", "|---|---|---|")
        for (kind, prompt), g in groups.items():
            names = ", ".join(self.file((r.names or [r.cut or r.out])[0], here) + self.voice(r) for r in g)
            secs = {r.body.get("duration_seconds") or (r.body.get("music_length_ms") or 0) / 1000 for r in g} - {0, None}
            length = " " + "/".join(f"{s:g}" for s in sorted(secs)) + " s" if secs else ""
            self(f"| {names} | {KINDS.get(kind, kind)}{length} | {'<br>'.join(self.line(p, blocks) for p in prompt.splitlines() if p.strip())} |")
        self("")

    def voice(self, r):
        if r.kind != "tts":
            return ""
        if r.voice:
            return f" ({self.voices.get(r.voice, 'voice not listed')})"
        words = set(re.split(r"[^a-z]+", Path(r.out).stem.lower()))
        hit = {n for n in self.voices.values() if n.split()[0].lower() in words}
        return f" ({hit.pop()})" if len(hit) == 1 else ""


def shared(prompts, known, enough=200):
    """Runs of whole sentences that at least three prompts have in common, long enough to be worth a name."""
    known = [k for k in known if k]
    parts = []
    for p in dict.fromkeys(prompts):
        p = "\0".join(squash(line) for line in p.splitlines())       # a shared text never runs over a line break
        for k in known:
            p = p.replace(k, "\0")
        parts.append([s for chunk in p.split("\0") for s in re.split(r"(?<=[.!?:]) ", chunk.strip()) + [None] if s != ""])
    has, after = defaultdict(set), defaultdict(set)
    for i, ss in enumerate(parts):
        for a, b in zip(ss, ss[1:] + [None]):
            if a:
                has[a].add(i)
                after[a].add(b)
    runs, seen = [], set()
    for ss in parts:
        run = []
        for a, b in zip(ss, ss[1:] + [None]):
            if a is None or a in seen or len(has[a]) < 3:
                run = []
                continue
            run.append(a)
            seen.add(a)
            if not (b and after[a] == {b} and has[a] == has[b] and b not in seen):
                if len(t := " ".join(run)) >= enough:
                    runs.append(t)
                run = []
    return [(f"TEXT {i}", t) for i, t in enumerate(runs, 1)]


# ---------------------------------------------------------------- the page

def story():
    out = {}
    try:
        for line in (ROOT / "STORY.md").read_text().splitlines():
            m = re.match(r"\|\s*(s\d\d)\s*\|\s*([\d-]+)\s*\|\s*([\d.]+)\s*\|\s*(.*?)\s*\|\s*(.*?)\s*\|\s*$", line)
            if m:
                out[m[1]] = (m[3], f"{m[4]} {m[5]}")
    except OSError:
        pass
    return out


def voices():
    out = {}
    try:
        for m in re.finditer(r"(?m)^- (\w{20}) ([^|\n]+?)(?: [-–:] | \||$|\|)", (ROOT / "sound" / "VOICES.md").read_text()):
            out[m[1]] = m[2].strip()
    except OSError:
        pass
    return out


def page(rows, failed, homes, open_jobs, src, trusted, a, short=0):
    w = Writer(rows, src, voices(), trusted)
    kept = [r for r in rows if r.why]
    takes, tale = chosen_takes(), story()
    n = Counter(r.kind for r in kept)
    total = Counter(r.kind for r in rows)
    see = lambda r: r.kind in ("image", "video")
    of = lambda h, f=see: [r for r in homes.get(h, []) if r.why and f(r)]

    w("# The prompts of Folded", "",
      "Every picture, clip and sound that was kept for [the film](README.md), with the words it was made from and the pictures it was shown. "
      "`tools/prompts.py` writes this page from the film's ledger, so nothing here is retyped.", "",
      "| | made | kept |", "|---|---:|---:|")
    for k, label in (("image", "Pictures"), ("video", "Clips"), ("tts", "Voice takes"), ("sfx", "Sound effects"), ("music", "Music")):
        if total[k]:
            w(f"| {label} | {total[k]} | {n[k]} |")
    w("", f"Another {failed} calls came back with an error and made nothing." if failed else "", "")
    w("**How to read it.** A file name in bold is the thing that was kept. *Made as* means that the file is an exact copy of that try, *made from* that it was cut out, trimmed or touched up. "
      "Paths start at this folder, and those in `work/` or `raw/` are working files that may not be in the repository. "
      "Shots put together in code are often made of several drawings; each one is listed. "
      "Kept means one of four things: it was delivered as it is, it can be seen in the delivered clip, the job's own script loads it, or something kept was drawn from it.", "")
    used = {r.model for r in kept if r.model}
    if used:
        w("Models: " + ", ".join(f"{MODELS.get(m, m)}" + (f" (`{m}`)" if m in MODELS else "") for m in sorted(used)) + ("; sound effects by ElevenLabs" if n["sfx"] else "") + ".", "")
    w("## Words that repeat", "", "These are long and come back in most prompts, so further down only their names appear.", "")
    if w.style:
        w(f"> `STYLE` {md(w.style)}", "")
    if w.motion:
        w(f"> `MOTION` {md(w.motion)}", "")
    if w.no:
        w(f"> `AVOID` (what the video model was told not to do) {md(w.no)}", "")

    w("## The references", "", "Drawn first and shown to the model again and again, so the clerk, the man, the office and the light stay the same.", "")
    shelves = ["art", *sorted({h for h in homes if h.startswith("art/") and not h.startswith("art/lib/")} | {"art/look"})]
    masters = [r for h in shelves for r in of(h)]
    unknown = [rel(f) for h in shelves for f in delivered(ROOT / h) if not src.of(rel(f))]
    for name in unknown:
        if name in EARLIER:
            w(f"**{w.file(name)}** · picture, drawn before the ledger began  ", "", w.text(EARLIER[name]), "")
    if lost := [x for x in unknown if x not in EARLIER]:
        w("The first of them were drawn before the ledger began, so their prompts are not recorded here: " + ", ".join(w.file(x) for x in lost) + ".", "")
    w.folder(masters, "art")

    w("## The film, shot by shot", "")
    rivals = []
    for s in sorted(set(tale) | set(takes)):
        names, certain = takes.get(s, ([], False))
        secs, what = tale.get(s, ("?", ""))
        w(f"### {s} · {secs} s", "", what, "")
        if not names:
            w("Not finished yet.", "")
        for t in names:
            h = f"shots/{s}/{t}"
            w(f"Take `{t}`:", "")
            if got := of(h):
                w.folder(got, h)
            else:
                w("Nothing in this take came straight from a prompt in the ledger: it is built in code from the references above.", "")
        rivals += [h for h in sorted(homes) if h.startswith(f"shots/{s}/") and h.split("/")[2] not in names]

    def shelf(title, lead, folders, brief=False):
        folders = [h for h in folders if of(h)]
        if not folders:
            return
        w(f"## {title}", "", lead, "")
        for h in folders:
            got = of(h)
            w("<details>", f"<summary><b>{h}</b>, {len(got)} kept</summary>", "")
            w.folder(got, h, brief)
            w("</details>", "")

    shelf("The other takes", "Most shots were made two to four times by different agents. These takes were finished, or something kept was drawn from them, but another one is in the film.",
          rivals + sorted(h for h in homes if h.startswith("shots/") and not re.match(r"shots/s\d\d/", h)), short >= 1)
    shelf("Shared drawings", "Faces, hands, eyes, packets and paper that any shot could use.", sorted(h for h in homes if h.startswith("art/lib/")), short >= 2)
    shelf("Cover and the rest", "Pictures and clips made around the film.", [h for h in sorted(homes) if not h.startswith(("shots/", "art", "sound/"))])

    loud = [(h, of(h, lambda r: not see(r))) for h in sorted(homes)]
    if any(g for _, g in loud):
        w("## Sound", "", "Raw recordings as they came from the service; the scripts beside them trim, layer and place them. "
          "Voice names are read from the file names when the ledger does not have them.", "")
        for h, g in loud:
            if g:
                w("<details>", f"<summary><b>{h}</b>, {len(g)} kept</summary>", "")
                w.sounds(g, h)
                w("</details>", "")

    w("## The count, folder by folder", "", "The rest are tries that no delivered file uses. " + ("Their prompts follow." if a.all else "They are only counted here."), "",
      "| folder | made | kept |", "|---|---:|---:|")
    for h in sorted(homes):
        k = sum(bool(r.why) for r in homes[h])
        w(f"| `{h}` | {len(homes[h])} | {k}{' (not delivered yet)' if h in open_jobs and h != 'shots/test' else ''} |")
    w("")
    if a.all:
        for h in sorted(homes):
            left = [r for r in homes[h] if not r.why]
            if left:
                w("<details>", f"<summary><b>{h}</b>, {len(left)} not kept</summary>", "")
                if vis := [r for r in left if see(r)]:
                    w.folder(vis, h)
                if aud := [r for r in left if not see(r)]:
                    w.sounds(aud, h)
                w("</details>", "")
    return re.sub(r"\n{3,}", "\n\n", "\n".join(w.lines)).strip() + "\n"


# ---------------------------------------------------------------- nothing private leaves

def secrets(rows):
    """Everything in the ledger and the voice list that names an account's own things."""
    return {x for r in rows for x in (r.id, r.voice) if x} | set(voices())


def clean(text, rows):
    """Cut paths typed into a prompt by hand to the film folder, and take ids out of file names."""
    text = text.replace(str(ROOT) + "/", "")
    for x in secrets(rows):
        text = text.replace(x, "…")
    return re.sub(r"(?<![\w.:/])(?:~|/(?:Users|private|var|tmp|home|Volumes|opt|Library))/[^\s`)\]|<>\"']+", "(a local file)", text)


def leaks(text, rows):
    """Every private thing left in the finished page: (what kind, the words around it)."""
    text = re.sub(r"\\([\\`*_<>~\[\]|])", r"\1", text)       # sk\_ is still sk_
    pats = [(r"/(?:Users|private|var/folders|home|Volumes)/", "a local path"),
            (rf"(?i)(?<![a-z0-9]){re.escape(Path.home().name)}(?![a-z0-9])", "the account name"),
            (r"(?<![A-Za-z0-9])sk_[A-Za-z0-9]{8,}", "a key"), (r"[\w.+-]+@[\w-]+\.\w{2,}", "an e-mail address"),
            (r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-", "an id"), (r"(?<![A-Za-z0-9])[0-9a-f]{32,}(?![A-Za-z0-9])", "an id"),
            (r"(?<![A-Za-z0-9])(?=[A-Za-z]*\d)(?=[A-Z0-9]*[a-z])(?=[a-z0-9]*[A-Z])[A-Za-z0-9]{20,}(?![A-Za-z0-9])", "an id")]
    out = [("an id from the ledger", "") for x in secrets(rows) if x in text]
    for p, what in pats:
        out += [(what, f"{text[max(0, m.start() - 60):m.start()]}[HERE]{text[m.end():m.end() + 30]}".replace("\n", " ")) for m in re.finditer(p, text)]
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", default=str(ROOT / "PROMPTS.md")); ap.add_argument("--ledger", default=str(LEDGER))
    ap.add_argument("--all", action="store_true"); ap.add_argument("--full", action="store_true"); ap.add_argument("--limit", type=int, default=500); ap.add_argument("--check", action="store_true"); ap.add_argument("--why", metavar="PART")
    a = ap.parse_args()
    if not Path(a.ledger).exists():
        sys.exit(f"prompts: no ledger at {a.ledger}")
    rows, failed, broken = read_ledger(Path(a.ledger))
    trusted = settle(rows)
    for r in rows:
        r.prompt = clean(r.prompt, rows) if re.search(r"[/~]|\w{16}", r.prompt) else r.prompt
    src = Sources(rows)
    homes, open_jobs = decide(rows, src)
    if a.why:
        for r in rows:
            if a.why in r.out:
                print(f"{'KEPT' if r.why else '  - '} {r.out}" + (f"  = {', '.join(r.names)}" if r.names else ""))
                for y in r.why:
                    print(f"       {y}")
        return
    for short in range(1 if a.full or a.all else 3):
        text = clean(page(rows, failed, homes, open_jobs, src, trusted, a, short), rows)
        if len(text.encode()) <= a.limit * 1000:
            break
    if bad := leaks(text, rows):
        for what, around in bad[:20]:
            print(f"prompts: {what}: {around}", file=sys.stderr)
        sys.exit("prompts: stopped, nothing was written")
    out = Path(a.out)
    if a.check:
        same = out.exists() and out.read_text() == text
        print("PROMPTS.md is up to date" if same else "PROMPTS.md is out of date: run tools/prompts.py")
        sys.exit(0 if same else 1)
    out.write_text(text)
    kept = Counter(r.kind for r in rows if r.why)
    print(f"{out.name}: {len(text.encode()) / 1000:.0f} KB from {len(rows)} calls; kept " + ", ".join(f"{v} {KINDS.get(k, k)}{'s' * (v != 1 and k != 'music')}" for k, v in kept.items())
          + (f"; {failed} failed calls" if failed else "") + (f"; {broken} unreadable line(s) skipped" if broken else ""))
    if short:
        print(f"  to stay under {a.limit} KB (GitHub shows longer pages as plain text), "
              + ("the takes that are not in the film" if short == 1 else "the other takes and the shared drawings") + " list some drawings by name only; --full prints every prompt")
    if len(text.encode()) > a.limit * 1000:
        print(f"  note: over {a.limit} KB, GitHub will show it as plain text")
    if gone := Counter(r.home for r in rows if not r.path):
        print(f"  {sum(gone.values())} calls whose files are gone or were replaced: " + ", ".join(f"{h} {n}" for h, n in gone.most_common(8)) + (" ..." if len(gone) > 8 else ""))
    if loose := [s for s, (t, certain) in chosen_takes().items() if t and not certain]:
        print(f"  src/picks.json names no finished take for {' '.join(loose)}: used a, or else the first finished one")
    if left := [h for h in open_jobs if h.startswith("shots/s")]:
        print(f"  no pick yet in {len(left)} take(s): {' '.join(h[6:] for h in sorted(left))}")
    for h in sorted(set(homes) - set(open_jobs)):
        if not any(r.why for r in homes[h]):
            print(f"  {h} is delivered, but none of its {len(homes[h])} calls could be tied to what it delivers: look with --why {h}")


if __name__ == "__main__":
    main()
