"""mix_b: bold, sparse, long silences, two loud moments only.

  uv run --with numpy --with pillow python sound/mix_b/mix.py                 the mix, its sheet and its report
  ... mix.py --stems                                                          plus one wav per bus
  ... mix.py --placeholders                                                   ignore landed files (tests the mixer)
  ... mix.py --cues sound/mix_b/cues.toml --out sound/mix_b/mix_b.wav         defaults

Everything is written in film frames (24 fps = exactly 2000 samples). The cue sheet is cues.toml; see its header.
Output: 48 kHz stereo 24-bit, exactly 1062 frames = 44.25 s, true peak under -1 dBFS.
"""
import argparse
import glob
import hashlib
import json
import subprocess
import sys
import tomllib
import wave
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))
import synth  # noqa: E402

SR, SPF = 48000, 2000
EPS = 1e-12


def db(x):
    return 20 * np.log10(np.maximum(x, EPS))


def lin(d):
    return 10 ** (np.asarray(d, float) / 20)


# ---------- time ----------------------------------------------------------------------------------------------------
class Clock:
    """Turns "s04.unfold1", "s04+14", "s04.unfold1-3" or a plain number into a film frame."""

    def __init__(self, sheet, picks):
        self.starts, self.events, self.takes = sheet["shots"], {}, {}
        for shot, ev in sheet.get("events", {}).items():
            base = {k: v for k, v in ev.items() if not isinstance(v, dict)}
            take = picks.get(shot)
            if isinstance(take, dict):
                take = take.get("take") or take.get("pick")
            if not take:  # same order as the cutter: a, then any take that has a pick
                have = sorted(p.parent.name for p in ROOT.glob(f"shots/{shot}/*/pick.mp4"))
                take = "a" if "a" in have or not have else have[0]
            self.takes[shot] = take
            base.update(ev.get(take, {}) if isinstance(ev.get(take), dict) else {})
            self.events[shot] = base

    def missing(self, v):
        """An event with a negative frame does not happen in this take."""
        shot, _, ev = str(v).replace("+", "-").split("-")[0].partition(".")
        return bool(ev) and self.events[shot][ev] < 0

    def __call__(self, v):
        if isinstance(v, (int, float)):
            return float(v)
        s, off = v.strip(), 0.0
        for sign in "+-":
            if sign in s:
                s, o = s.split(sign, 1)
                off = float(sign + o)
        shot, _, ev = s.partition(".")
        return self.starts[shot] + (self.events[shot][ev] if ev else 0) + off


# ---------- reading and shaping -------------------------------------------------------------------------------------
_cache = {}


def load(path):
    if path not in _cache:
        raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"],
                             capture_output=True, check=True).stdout
        _cache[path] = np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float64)
    return _cache[path].copy()


def kweight(x):
    """BS.1770 K-weighting by FFT (magnitude of the two standard biquads)."""
    n = 1 << int(np.ceil(np.log2(len(x) + 4096)))
    z = np.exp(-2j * np.pi * np.fft.rfftfreq(n))
    h1 = (1.53512485958697 - 2.69169618940638 * z + 1.19839281085285 * z ** 2) / \
         (1 - 1.69065929318241 * z + 0.73248077421585 * z ** 2)
    h2 = (1 - 2 * z + z ** 2) / (1 - 1.99004745483398 * z + 0.99007225036621 * z ** 2)
    return np.fft.irfft(np.fft.rfft(x, n, axis=0) * (h1 * h2)[:, None], n, axis=0)[:len(x)]


def blocks(k, win, hop):
    """Loudness (LKFS) of K-weighted audio in blocks."""
    c = np.concatenate([[0], np.cumsum((k ** 2).sum(1))])
    s = np.arange(0, max(1, len(k) - win + 1), hop)
    return -0.691 + 10 * np.log10((c[np.minimum(s + win, len(k))] - c[s]) / win + EPS)


def integrated(x):
    b = blocks(kweight(x), int(.4 * SR), int(.1 * SR))
    b = b[b > -70]
    if not len(b):
        return -70.0
    m = lambda v: 10 * np.log10(np.mean(10 ** (v / 10)))
    return float(m(b[b > m(b) - 10]))


def loudest(x):
    """`level` in the cue sheet: the loudest 100 ms, K-weighted. One ruler for a 30 ms tick and a 15 s bed."""
    pad = np.zeros((int(.1 * SR), 2))
    return float(blocks(kweight(np.concatenate([pad, x, pad])), int(.1 * SR), int(.01 * SR)).max())


def onset(x, rel=0.12):
    """First sample where the sound really begins (12 % of its peak, 1 ms smoothing)."""
    e = np.convolve(np.abs(x).max(1), np.ones(48) / 48, "same")
    return int(np.argmax(e > rel * e.max()))


def trim_dead(x, floor=-50):
    """Cut dead air at both ends; also says how many samples went from the front."""
    e = np.convolve(np.abs(x).max(1), np.ones(240) / 240, "same")
    on = np.flatnonzero(e > lin(floor) * e.max())
    if not len(on):
        return x, 0
    a = max(0, on[0] - 96)
    return x[a: on[-1] + 480], a


def sync_marks():
    """Where the sounds' makers say the hit is, in seconds: {path relative to films/folded: s}. Read fresh every time."""
    marks = {}

    def read(rel):
        p = ROOT / rel
        try:
            return json.loads(p.read_text()) if p.exists() else None
        except json.JSONDecodeError:  # being written right now
            return None
    for v in (read("sound/folds_b/cues.json") or {}).values():
        if isinstance(v, dict) and "hit_ms" in v:
            marks[v["file"]] = v["hit_ms"] / 1000
    for v in read("sound/folds/measured.json") or []:
        if v.get("sync_frame") is not None:
            marks["sound/folds/" + v["file"]] = v["sync_frame"] / 24
    for job in ("foley_1", "foley_2"):
        got = read(f"sound/{job}/cues.json")
        for v in (got.get("cues", []) if isinstance(got, dict) else got or []):
            t = v.get("sync_seconds", v.get("sync"))
            if isinstance(t, (int, float)):
                marks[f"sound/{job}/{v['file'].split('/')[-1]}"] = t
    return marks


def resample(x, speed):
    if abs(speed - 1) < 1e-6:
        return x
    if speed > 1:
        x = synth.band(x, None, SR / 2 / speed * 0.92, 6)
    p = np.arange(0, len(x) - 1, speed)
    return np.stack([np.interp(p, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1)


def fade(x, fin, fout):
    a, b = min(int(fin * SPF), len(x)), min(int(fout * SPF), len(x))
    if a:
        x[:a] *= (np.sin(np.linspace(0, np.pi / 2, a)) ** 2)[:, None]
    if b:
        x[-b:] *= (np.cos(np.linspace(0, np.pi / 2, b)) ** 2)[:, None]
    return x


def loop_to(x, n, cross=0.8):
    """Repeat a bed with equal-power crossfades until it is n samples long."""
    c = min(int(cross * SR), len(x) // 3)
    out = x.copy()
    up, down = np.sin(np.linspace(0, np.pi / 2, c))[:, None], np.cos(np.linspace(0, np.pi / 2, c))[:, None]
    while len(out) < n:
        out = np.concatenate([out[:-c], out[-c:] * down + x[:c] * up, x[c:]])
    return out[:n]


# ---------- rooms ---------------------------------------------------------------------------------------------------
ROOMS = {  # decay s, darkness Hz, predelay ms, seed, slaps [(ms, gain)]
    "box": (0.10, 7000, 1, 21, []),
    "office": (0.42, 5200, 7, 22, [(11, .5), (17, .35), (23, .3)]),
    "hall": (1.5, 3800, 18, 23, [(31, .4), (47, .3), (71, .25)]),
    "building": (2.6, 2600, 28, 24, [(43, .5), (67, .4), (101, .35), (149, .25)]),
    "sky": (3.6, 3000, 60, 25, [(170, .55), (310, .4), (520, .28), (810, .16)]),
}


def room_ir(name):
    dec, dark, pre, seed, slaps = ROOMS[name]
    r = np.random.default_rng(seed)
    n = int((dec * 1.3 + 1.0) * SR) if slaps else int(dec * 1.5 * SR)
    t = np.arange(n) / SR
    ir = np.zeros((n, 2))
    for lo, hi, k in [(280, 900, 1.0), (900, 2800, 0.85), (2800, dark * 2.4, 0.55)]:
        ir += synth.band(r.standard_normal((n, 2)), lo, hi) * np.exp(-6.9 * t / (dec * k))[:, None]
    for ms, g in slaps:
        p = int(ms / 1000 * SR)
        w = 400
        ir[p:p + w] += r.standard_normal((w, 2)) * np.exp(-np.linspace(0, 5, w))[:, None] * g * np.abs(ir).max() * 2.2
    ir = np.concatenate([np.zeros((int(pre / 1000 * SR), 2)), ir])
    return ir / np.sqrt((ir ** 2).sum(0).mean())


_irs = {}


def reverb(x, name):
    ir = _irs.setdefault(name, room_ir(name))
    n = len(x) + len(ir)
    m = 1 << int(np.ceil(np.log2(n)))
    mono = np.fft.rfft(0.7 * x + 0.3 * x[:, ::-1], m, axis=0)
    return np.fft.irfft(mono * np.fft.rfft(ir, m, axis=0), m, axis=0)[:n]


class Lane:
    """One cue's audio and the sample it starts on."""

    def __init__(self, a, x):
        self.a, self.x = a, x

    def add_to(self, bus, gain=1.0):
        bus[self.a:self.a + len(self.x)] += self.x * gain

    def times(self, g):
        self.x = self.x * g[self.a:self.a + len(self.x), None]


# ---------- one cue -------------------------------------------------------------------------------------------------
def find(cue, placeholders):
    if not placeholders:
        for pat in cue.get("file", []):
            hits = sorted(glob.glob(str(ROOT / pat)))
            if hits:
                return Path(hits[cue.get("nth", 0) % len(hits)])
    return None


def curve(points, clock, n0, n):
    """[[frame, value], ...] in film time, read out for samples n0..n0+n."""
    f = [clock(p[0]) * SPF for p in points]
    return np.interp(np.arange(n0, n0 + n), f, [p[1] for p in points])


def render(cue, clock, total, placeholders, marks):
    src = find(cue, placeholders)
    skip, mark = 0, None
    own = cue.get("synth") if not cue.get("file") else None
    if src:
        x = load(src)
        x = x[int(cue.get("in", 0) * SR): int(cue["out"] * SR) if "out" in cue else None]
        speed, cut = cue.get("speed", 1.0), cue.get("cut")
        mark = cue.get("mark", marks.get(str(src.relative_to(ROOT))))  # seconds in the untouched file
    else:
        spec = own or cue["synth"]
        x, speed, cut = synth.make(spec), (cue.get("speed", 1.0) if own else 1.0), None
    bed = cue.get("loop", False)
    if not bed and not cue.get("raw"):
        x, skip = trim_dead(x)
    if cut:  # keep only this many film frames after the beginning
        x = x[:int(cut * SPF * speed)]
    if "fit" in cue:  # a line sounds for exactly as long as it takes to draw itself
        speed = float(np.clip(len(x) / ((clock(cue["fit"]) - clock(cue["at"])) * SPF), 0.6, 2.2))
    x = resample(x, speed)
    if cue.get("reverse"):
        x = x[::-1].copy()
    if "lo" in cue or "hi" in cue:
        x = synth.band(x, cue.get("lo"), cue.get("hi"), cue.get("slope", 2))
    if "width" in cue:
        m, s = x.mean(1, keepdims=True), (x[:, :1] - x[:, 1:]) / 2 * cue["width"]
        x = np.concatenate([m + s, m - s], 1)
    at = clock(cue["at"]) * SPF
    if bed:
        x = loop_to(x, int(clock(cue["until"]) * SPF - at))
    if "drive" in cue:
        x = np.tanh(x / (np.abs(x).max() + EPS) * cue["drive"])
    x *= lin(cue["level"] - loudest(x))
    cap = cue["level"] + cue.get("crest", 16)  # a tick may be sharp, but not a needle
    if db(np.abs(x).max()) > cap:
        x = limiter(x, cap, look=0.001, release=0.02)[0]

    align = cue.get("align", "start" if bed or cue.get("raw") else "onset")
    x = fade(x, cue.get("fade_in", 0.05), cue.get("fade_out", 0.3))
    ref = {"start": 0, "onset": onset(x), "peak": int(np.argmax(np.convolve(np.abs(x).max(1), np.ones(96) / 96, "same"))),
           "end": len(x)}
    if align == "mark":
        ref = int(((mark - cue.get("in", 0)) * SR - skip) / speed) if mark is not None else ref["peak"]
    else:
        ref = ref[align]
    p0 = int(round(at)) - ref

    if "pan" in cue:
        pan = cue["pan"]
        a = curve(pan, clock, p0, len(x)) if isinstance(pan, list) else np.full(len(x), float(pan))
        m = x.mean(1)
        side = np.minimum(1 - np.abs(a), 1) * 0.6
        x = np.stack([m * np.cos((a + 1) * np.pi / 4) * 1.414, m * np.sin((a + 1) * np.pi / 4) * 1.414], 1) + \
            side[:, None] * (x - m[:, None])
    if "env" in cue:
        x = x * lin(curve(cue["env"], clock, p0, len(x)))[:, None]

    if "room" in cue:
        wet = reverb(x, cue["room"]) * lin(cue.get("wet", -12))
        wet[:len(x)] += x * lin(cue.get("dry", 0))
        x = wet
    a, b = max(0, p0), min(total, p0 + len(x))
    if "stop" in cue:  # dead stop, room and all
        b = min(b, int(clock(cue["stop"]) * SPF))
    lane = Lane(a, x[a - p0:max(a, b) - p0].copy())
    if "stop" in cue and len(lane.x):
        k = min(int(cue.get("stop_ms", 4) / 1000 * SR), len(lane.x))
        if p0 + len(x) > b and k:
            lane.x[-k:] *= np.linspace(1, 0, k)[:, None]
    info = {"name": cue["name"], "bus": cue["bus"], "frame": round(clock(cue["at"]), 2), "align": align,
            "level": cue["level"],
            "source": str(src.relative_to(ROOT)) if src else ("synth" if own else "PLACEHOLDER"),
            "sha1": hashlib.sha1(src.read_bytes()).hexdigest()[:10] if src else None,
            "first_frame": round(max(0, p0) / SPF, 2), "last_frame": round(max(a, b) / SPF, 2)}
    return lane, info


# ---------- the desk ------------------------------------------------------------------------------------------------
def duck_gain(key, depth, attack, release, ahead):
    """Gain curve that dips while `key` is sounding."""
    hop = 240
    e = np.sqrt(np.add.reduceat((key ** 2).sum(1), np.arange(0, len(key), hop)) / hop)
    on = (db(e) > -48).astype(float)
    k = int(round(ahead * SPF / hop))
    if k:
        on = np.concatenate([on[k:], np.zeros(k)])
    g, y = np.zeros_like(on), 0.0
    ca, cr = np.exp(-hop / (attack * SPF)), np.exp(-hop / (release * SPF))
    for i, v in enumerate(on):
        c = ca if v > y else cr
        y = c * y + (1 - c) * v
        g[i] = y
    return lin(depth * np.interp(np.arange(len(key)), np.arange(len(g)) * hop, g))


def true_peak(x, os=4):
    """Peak of the 4x oversampled signal per sample (FFT interpolation, in pieces)."""
    out = np.zeros(len(x))
    size, pad = 1 << 16, 1024
    for a in range(0, len(x), size):
        lo, hi = max(0, a - pad), min(len(x), a + size + pad)
        seg = x[lo:hi]
        n = len(seg)
        up = np.fft.irfft(np.fft.rfft(seg, axis=0), n * os, axis=0) * os
        pk = np.abs(up).max(1).reshape(n, os).max(1)
        out[a:min(len(x), a + size)] = pk[a - lo: a - lo + min(size, len(x) - a)]
    return out


def limiter(x, ceiling=-1.2, look=0.004, release=0.09, hop=24):
    pk = true_peak(x)
    n = int(np.ceil(len(pk) / hop))
    pk = np.concatenate([pk, np.zeros(n * hop - len(pk))]).reshape(n, hop).max(1)
    need = np.minimum(1, lin(ceiling) / np.maximum(pk, EPS))
    w = int(look * SR / hop)
    pad = np.concatenate([np.ones(w + 1), need, np.ones(w + 1)])
    held = np.lib.stride_tricks.sliding_window_view(pad, 2 * w + 3).min(1)
    rel = np.exp(-hop / (release * SR))
    g, y = np.empty_like(held), 1.0
    for i, v in enumerate(held):
        y = v if v < y else rel * y + (1 - rel) * v
        g[i] = y
    ker = np.hanning(w + 2)[1:-1]
    g = np.convolve(np.concatenate([np.full(w, g[0]), g, np.full(w, g[-1])]), ker / ker.sum(), "same")[w:-w]
    fine = np.interp(np.arange(len(x)), (np.arange(n) + 0.5) * hop, np.minimum(g, 1))
    return x * fine[:, None], float(db(g.min())), float((db(g) < -3).sum() * hop / SR)


def write24(path, x):
    r = np.random.default_rng(0)
    d = (r.random(x.shape) - r.random(x.shape)) * (np.abs(x).max(1, keepdims=True) > 0)
    i = np.clip(np.round(x * 8388607 + d), -8388608, 8388607).astype("<i4")
    with wave.open(str(path), "wb") as w:
        w.setnchannels(2), w.setsampwidth(3), w.setframerate(SR)
        w.writeframes(i.view(np.uint8).reshape(-1, 4)[:, :3].tobytes())


def mix(sheet, picks, placeholders=False):
    clock = Clock(sheet, picks)
    total = sheet["film"]["frames"] * SPF
    buses, infos, lanes, marks = {}, [], {}, sync_marks()
    for cue in sheet["cue"]:
        if cue.get("off") or clock.missing(cue["at"]):
            continue
        lane, info = render(cue, clock, total, placeholders, marks)
        lanes[cue["name"]] = lane
        infos.append(info)
    for d in sheet.get("duck", []):
        key = np.zeros((total, 2))
        for i in infos:
            if i["bus"] in d["when"] or i["name"] in d["when"]:
                lanes[i["name"]].add_to(key)
        g = duck_gain(key, d["db"], d.get("attack", 2), d.get("release", 10), d.get("ahead", 1))
        for i in infos:
            if i["bus"] in d["turn_down"] or i["name"] in d["turn_down"]:
                lanes[i["name"]].times(g)
    for r in sheet.get("ride", []):  # a hand on a bus fader
        g = lin(curve(r["env"], clock, 0, total))
        for i in infos:
            if i["bus"] in r["buses"]:
                lanes[i["name"]].times(g)
    for h in sheet.get("hush", []):  # deliberate silence: these buses go away between two frames
        a, b = int(clock(h["from"]) * SPF), int(clock(h["to"]) * SPF)
        fi, fo = max(1, int(h.get("fade_in", .1) * SPF)), max(1, int(h.get("fade_out", .1) * SPF))
        g = np.interp(np.arange(total), [a - fi, a, b, b + fo], [0, h.get("db", -120), h.get("db", -120), 0])
        for i in infos:
            if (i["bus"] in h["buses"] or "all" in h["buses"]) and i["name"] not in h.get("keep", []):
                lanes[i["name"]].times(lin(g))
    for i in infos:
        lanes[i["name"]].add_to(buses.setdefault(i["bus"], np.zeros((total, 2))))
    out = sum(buses.values())
    low = synth.band(out, None, 120, 2)  # keep the bottom in the middle
    out = out - low + low.mean(1, keepdims=True)

    film = sheet["film"]
    room = film.get("max_gain", 3.0)  # the sheet's levels are the film's levels; the desk may only nudge them
    raw = integrated(out)
    gain = float(np.clip(film["lufs"] - raw, -room, room))
    for _ in range(4):  # the limiter takes a little back, so settle the gain
        y, gr, busy = limiter(out * lin(gain), film.get("ceiling", -1.2))
        new = float(np.clip(gain + film["lufs"] - integrated(y), -room, room))
        if abs(new - gain) < 0.05:
            break
        gain = new
    y[-48:] *= np.linspace(1, 0, 48)[:, None]
    y[:24] *= np.linspace(0, 1, 24)[:, None]
    scaled = {k: v * lin(gain) for k, v in buses.items()}
    return y, scaled, lanes, infos, clock, {"raw_lufs": round(raw, 2), "master_gain_db": round(gain, 2),
                                                "limiter_max_reduction_db": round(gr, 2), "limiter_seconds_over_3db": round(busy, 2)}


# ---------- looking at sound ----------------------------------------------------------------------------------------
def report(y, lanes, infos, clock, sheet, master):
    frames = sheet["film"]["frames"]
    k = kweight(y)
    mom = blocks(np.concatenate([np.zeros((SR // 5, 2)), k, np.zeros((SR // 5, 2))]), int(.4 * SR), SPF)[:frames]
    short = blocks(np.concatenate([np.zeros((SPF, 2)), k, np.zeros((SPF, 2))]), 2 * SPF, SPF)[:frames]
    phone = synth.band(np.repeat(y.mean(1, keepdims=True), 2, 1), 350, 9000, 3)
    pshort = blocks(np.concatenate([np.zeros((SPF, 2)), kweight(phone), np.zeros((SPF, 2))]), 2 * SPF, SPF)[:frames]
    starts = sorted(sheet["shots"].items(), key=lambda s: s[1])
    ends = [s for _, s in starts[1:]] + [frames]
    shots = {}
    for (name, a), b in zip(starts, ends):
        shots[name] = {"loudest_momentary": round(float(mom[a:b].max()), 1), "median": round(float(np.median(short[a:b])), 1),
                       "loudest_on_phone": round(float(pshort[a:b].max()), 1),
                       "peak_db": round(float(db(np.abs(y[a * SPF:b * SPF]).max())), 1)}
    quiet, run = [], None
    for f in range(frames + 1):
        q = f < frames and short[f] < -50
        if q and run is None:
            run = f
        if not q and run is not None:
            if f - run >= 6:
                quiet.append([run, f, round((f - run) / 24, 2)])
            run = None
    top = mom.max()
    loud, f = [], 0
    while f < frames:
        if mom[f] > top - 6:
            g = f
            while g < frames and mom[g:g + 24].max(initial=-99) > top - 6:
                g += 1
            loud.append([f, g, round(float(mom[f:g].max()), 1)])
            f = g
        f += 1
    peak = float(db(true_peak(y).max()))
    corr = float((y[:, 0] * y[:, 1]).sum() / (np.sqrt((y[:, 0] ** 2).sum() * (y[:, 1] ** 2).sum()) + EPS))
    # each cue: how far above everything else is it where it is loudest (two frames of the cue against the rest)
    full = np.zeros_like(y)
    for ln in lanes.values():
        ln.add_to(full, lin(master["master_gain_db"]))
    for i in infos:
        ln = lanes[i["name"]]
        if not len(ln.x):
            i["loudest_at"], i["loudest"], i["above_rest"] = 0, -120.0, 0.0
            continue
        pad = np.zeros((SPF, 2))
        ls = blocks(np.concatenate([pad, kweight(ln.x * lin(master["master_gain_db"])), pad]), 2 * SPF, SPF // 4)
        c = ln.a + int(ls.argmax()) * SPF // 4  # centre sample
        a, b = max(0, c - 4 * SPF), min(len(y), c + 4 * SPF)
        rest = full[a:b].copy()
        s0, s1 = max(a, ln.a), min(b, ln.a + len(ln.x))
        rest[s0 - a:s1 - a] -= ln.x[s0 - ln.a:s1 - ln.a] * lin(master["master_gain_db"])
        kr = kweight(rest)[max(0, c - a - SPF):c - a + SPF]
        i["loudest_at"], i["loudest"] = round(c / SPF, 1), round(float(ls.max()), 1)
        i["above_rest"] = round(float(min(60, ls.max() - blocks(kr, len(kr), len(kr))[0])), 1)
    return {"seconds": len(y) / SR, "integrated_lufs": round(integrated(y), 2), "true_peak_dbfs": round(peak, 2),
            "loudness_range_shots": round(max(s["loudest_momentary"] for s in shots.values()) -
                                          min(s["loudest_momentary"] for s in shots.values()), 1),
            "stereo_correlation": round(corr, 2), **master, "loud_moments": loud, "silences_frames": quiet, "shots": shots,
            "timed_to_takes": clock.takes,
            "placeholders": [i["name"] for i in infos if i["source"] == "PLACEHOLDER"], "cues": infos}, mom, short, pshort


def sheet_png(path, y, rep, mom, pshort, sheet):
    from PIL import Image, ImageDraw, ImageFont
    frames, px = sheet["film"]["frames"], 3
    W, H = frames * px + 80, 960 + 13 * len(rep["cues"])
    im = Image.new("RGB", (W, H), (250, 246, 236))
    d = ImageDraw.Draw(im)
    try:
        font = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", 17)
        small = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", 13)
    except OSError:
        font = small = ImageFont.load_default()
    X = lambda f: 60 + f * px
    # spectrogram, log frequency
    n, hop, h = 4096, SPF // px, 420
    w = np.hanning(n)
    m = np.concatenate([np.zeros(n // 2), y.mean(1), np.zeros(n)])
    edges = np.geomspace(40, 18000, h + 1) / SR * n
    img = np.zeros((h, frames * px))
    for c in range(frames * px):
        s = np.abs(np.fft.rfft(m[c * hop:c * hop + n] * w)) / n * 4
        cs = np.concatenate([[0], np.cumsum(s ** 2)])
        lo, hi = np.floor(edges[:-1]).astype(int), np.maximum(np.ceil(edges[1:]).astype(int), np.floor(edges[:-1]).astype(int) + 1)
        img[::-1, c][:] = np.sqrt((cs[np.minimum(hi, len(s))] - cs[lo]) / (hi - lo))
    v = np.clip((db(img) + 105) / 80, 0, 1)[..., None]
    col = (1 - v) * np.array([250, 246, 236]) + v * np.array([24, 30, 62])
    hot = np.clip(v * 2 - 1, 0, 1)
    im.paste(Image.fromarray((col * (1 - hot) + hot * np.array([214, 66, 40])).astype(np.uint8)), (60, 60))
    for f in (100, 300, 1000, 3000, 10000):
        yy = 60 + h - h * np.log(f / 40) / np.log(18000 / 40)
        d.text((8, yy - 8), f"{f if f < 1000 else str(f // 1000) + 'k'}", fill=(90, 80, 70), font=small)
    # waveform
    top, hh = 500, 150
    for c in range(frames * px):
        a = np.abs(y[c * hop:(c + 1) * hop]).max()
        d.line([(60 + c, top + hh / 2 - a * hh / 2), (60 + c, top + hh / 2 + a * hh / 2)], fill=(40, 60, 90))
    # loudness
    top, hh = 670, 230
    ly = lambda l: top + hh * (1 - (np.clip(l, -65, -5) + 65) / 60)
    for l in range(-60, 0, 10):
        d.line([(60, ly(l)), (W - 20, ly(l))], fill=(222, 212, 194))
        d.text((22, ly(l) - 8), str(l), fill=(90, 80, 70), font=small)
    d.line([(X(f), ly(v)) for f, v in enumerate(pshort)], fill=(190, 170, 140), width=1)
    d.line([(X(f), ly(v)) for f, v in enumerate(mom)], fill=(200, 50, 30), width=3)
    for name, a in sheet["shots"].items():
        d.line([(X(a), 40), (X(a), H - 10)], fill=(200, 188, 166))
        d.text((X(a) + 4, 36), f"{name} {a}", fill=(30, 30, 40), font=font)
    # cues
    colours = {"amb": (70, 130, 120), "fold": (200, 60, 40), "foley": (190, 140, 50), "voice": (110, 60, 140), "music": (50, 80, 160)}
    row = 920
    for i in rep["cues"]:
        a, b = X(i["first_frame"]), X(min(i["last_frame"], frames))
        c = colours.get(i["bus"], (90, 90, 90))
        d.rectangle([a, row, max(b, a + 2), row + 9], fill=c if i["source"] != "PLACEHOLDER" else None, outline=c)
        d.line([(X(i["frame"]), row - 1), (X(i["frame"]), row + 10)], fill=(0, 0, 0))
        t = f"{i['name']}  {i['source'].split('/')[-1]}"
        tw = d.textlength(t, font=small)
        d.text((b + 5 if b + tw + 10 < W else a - tw - 6, row - 3), t, fill=(50, 45, 40), font=small)
        row += 13
    d.text((60, 8), f"mix_b   {rep['integrated_lufs']} LUFS   true peak {rep['true_peak_dbfs']} dBFS   loud moments {rep['loud_moments']}"
                    f"   placeholders {len(rep['placeholders'])}", fill=(30, 30, 40), font=font)
    im.save(path)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--cues", default=str(HERE / "cues.toml"))
    ap.add_argument("--picks", default=str(ROOT / "src/picks.json"))
    ap.add_argument("--out", default=str(HERE / "mix_b.wav"))
    ap.add_argument("--stems", action="store_true")
    ap.add_argument("--lufs", type=float, help="override [film] lufs, e.g. -15 for a level match with another mix")
    ap.add_argument("--max-gain", type=float, help="override [film] max_gain")
    ap.add_argument("--placeholders", action="store_true")
    a = ap.parse_args()
    sheet = tomllib.loads(Path(a.cues).read_text())
    sheet["film"].update({k: v for k, v in (("lufs", a.lufs), ("max_gain", a.max_gain)) if v is not None})
    picks = json.loads(Path(a.picks).read_text()) if Path(a.picks).exists() else {}
    y, buses, lanes, infos, clock, master = mix(sheet, picks, a.placeholders)
    out = Path(a.out)
    write24(out, y)
    if a.stems:
        (out.parent / "stems").mkdir(exist_ok=True)
        for k, v in buses.items():
            write24(out.parent / "stems" / f"{out.stem}_{k}.wav", np.clip(v, -1, 1))
    rep, mom, short, pshort = report(y, lanes, infos, clock, sheet, master)
    old = json.loads(out.with_suffix(".json").read_text())["cues"] if out.with_suffix(".json").exists() else []
    was = {c["name"]: c.get("sha1") for c in old}
    moved = [i["name"] for i in infos if i["name"] in was and was[i["name"]] != i["sha1"]]
    out.with_suffix(".json").write_text(json.dumps(rep, indent=1, ensure_ascii=False))
    png = out.with_name(out.stem + "_sheet.png")
    sheet_png(png, y, rep, mom, pshort, sheet)
    print(json.dumps({k: v for k, v in rep.items() if k not in ("cues",)}, ensure_ascii=False))
    print(f"{'cue':22}{'frame':>8}{'loudest':>9}{'above':>7}  source")
    for i in infos:
        print(f"{i['name']:22}{i['frame']:8.1f}{i['loudest']:9.1f}{i['above_rest']:7.1f}  {i['source']}")
    if moved:
        print("sources that changed since the last mix:", ", ".join(moved))
    print("wrote", out, png)


if __name__ == "__main__":
    main()
