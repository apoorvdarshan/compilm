#!/usr/bin/env python3
"""mix_c: the warm, close, cinematic mix of "Folded".

  uv run --with numpy --with scipy --with pillow python sound/mix_c/mix.py            full mix, stems, report, picture
  ... mix.py --quick                                                                   no stems, no picture
  ... mix.py --only folds,voice --out /tmp/x.wav                                        some buses only

Reads sound/mix_c/cues.toml. Every cue names the files it would like, best first; the first one that exists plays. If none
has landed yet, a synthetic stand-in from synth.py plays, so the mix always runs. Levels are loudness, not peaks: `level` is
the K-weighted loudness (LUFS scale) of the loudest 100 ms of the cue, so a file can be swapped without touching the sheet
(`gain` instead is plain dB on the file as delivered). Any value may be a list: one per hit.
Out: 48 kHz stereo 24-bit, exactly 1062 film frames (44.25 s), -15 LUFS, true peak at or under -1 dBTP.
"""
import argparse, glob, hashlib, json, os, re, subprocess, sys, tomllib
import numpy as np
from scipy import signal
from scipy.ndimage import minimum_filter1d, uniform_filter1d

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
import synth  # noqa: E402

SR, FPS, SPF, FRAMES = 48000, 24, 2000, 1062
N = FRAMES * SPF
BUSES = ["ambience", "music", "foley", "folds", "voice"]
SHOTS = [("s01", 0), ("s02", 60), ("s03", 114), ("s04", 174), ("s05", 246), ("s06", 282), ("s07", 336), ("s08", 444),
         ("s09", 534), ("s10", 600), ("s11", 666), ("s12", 732), ("s13", 792), ("s14", 888), ("s15", 954), ("s16", 1026),
         ("end", 1062)]
db = lambda x: 10 ** (x / 20)


# ---------- measuring ----------
K1 = ([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585])
K2 = ([1, -2, 1], [1, -1.99004745483398, 0.99007225036621])


def kpow(x):
    """K-weighted power summed over channels, per sample."""
    y = signal.lfilter(*K2, signal.lfilter(*K1, x, axis=0), axis=0)
    return (y ** 2).sum(1)


def lufs(p):
    return -0.691 + 10 * np.log10(np.maximum(p, 1e-14))


def loud_curve(x, win=0.1):
    """Loudness over a sliding window, centred, one value per sample."""
    return lufs(uniform_filter1d(kpow(x), max(1, int(win * SR)), mode="constant"))


def integrated(x):
    p = kpow(x)
    c = np.concatenate([[0], np.cumsum(p)])
    w, h = int(.4 * SR), int(.1 * SR)
    i = np.arange(0, max(1, len(p) - w + 1), h)
    b = (c[np.minimum(i + w, len(p))] - c[i]) / w
    b1 = b[lufs(b) > -70]
    if not len(b1):
        return -99.0
    b2 = b1[lufs(b1) > lufs(b1.mean()) - 10]
    return float(lufs(b2.mean()))


def true_peak(x):
    return max(20 * np.log10(np.abs(signal.resample_poly(x[:, c], 4, 1)).max() + 1e-12) for c in range(2))


# ---------- files ----------
_cache = {}


def load(path):
    if path not in _cache:
        r = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-vn", "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"],
                           capture_output=True)
        if r.returncode:
            raise RuntimeError(f"cannot read {path}: {r.stderr.decode()[:300]}")
        _cache[path] = np.frombuffer(r.stdout, "<f4").reshape(-1, 2).astype(np.float64)
    return _cache[path].copy()


def save(path, x):
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    codec = ["-c:a", "flac", "-sample_fmt", "s32"] if path.endswith(".flac") else ["-c:a", "pcm_s24le"]
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ac", "2", "-ar", str(SR), "-i", "-", *codec, path],
                   input=x.astype("<f4").tobytes(), check=True)


def find(cue, i=0):
    want = cue.get("src", [])
    if "each" in cue:  # one file (or list of files) per hit
        e = cue["each"][i % len(cue["each"])]
        want = (e if isinstance(e, list) else [e]) + want
    for pat in want:
        hits = sorted(h for h in glob.glob(os.path.join(ROOT, pat)) if os.path.getsize(h) > 1000)
        if hits:
            return hits[cue.get("nth", 0) % len(hits)]
    return None


# ---------- tone ----------
def shelf(x, f, g, hi=False, q=0.707):
    A, w = 10 ** (g / 40), 2 * np.pi * f / SR
    c, a = np.cos(w), np.sin(w) / (2 * q)
    s = 2 * np.sqrt(A) * a
    k = -1 if hi else 1
    b = [A * ((A + 1) - k * (A - 1) * c + s), k * 2 * A * ((A - 1) - k * (A + 1) * c), A * ((A + 1) - k * (A - 1) * c - s)]
    d = [(A + 1) + k * (A - 1) * c + s, -k * 2 * ((A - 1) + k * (A + 1) * c), (A + 1) + k * (A - 1) * c - s]
    return signal.lfilter(np.array(b) / d[0], np.array(d) / d[0], x, axis=0)


def bell(x, f, g, q=1.0):
    A, w = 10 ** (g / 40), 2 * np.pi * f / SR
    a, c = np.sin(w) / (2 * q), np.cos(w)
    b, d = [1 + a * A, -2 * c, 1 - a * A], [1 + a / A, -2 * c, 1 - a / A]
    return signal.lfilter(np.array(b) / d[0], np.array(d) / d[0], x, axis=0)


def hp(x, f, n=2):
    return signal.sosfilt(signal.butter(n, f, "hp", fs=SR, output="sos"), x, axis=0)


def lp(x, f, n=2):
    return signal.sosfilt(signal.butter(n, min(f, SR * .49), "lp", fs=SR, output="sos"), x, axis=0)


def warm(x, drive_db):
    """Tape-like: soft odd and a little even harmonics, unity gain for small signals. 4x oversampled."""
    if drive_db <= 0:
        return x
    g = db(drive_db)
    y = signal.resample_poly(x, 4, 1, axis=0) * g
    y = np.tanh(y + .12 * y ** 2 / (1 + y ** 2))
    y = signal.resample_poly(y, 1, 4, axis=0)[:len(x)] / g
    return hp(y, 12, 1)


def eq(x, chain):
    for e in chain:
        k = e[0]
        x = {"hp": lambda: hp(x, e[1], int(e[2]) if len(e) > 2 else 2), "lp": lambda: lp(x, e[1], int(e[2]) if len(e) > 2 else 2),
             "low": lambda: shelf(x, e[1], e[2]), "high": lambda: shelf(x, e[1], e[2], True),
             "bell": lambda: bell(x, e[1], e[2], e[3] if len(e) > 3 else 1.0)}[k]()
    return x


def width(x, w):
    m, s = x.mean(1), (x[:, 0] - x[:, 1]) / 2
    return np.stack([m + s * w, m - s * w], 1)


def pan(x, p):
    """Equal-power balance that keeps some of the other side: p -1..1; scalar or per sample."""
    a = (np.clip(p, -1, 1) + 1) * np.pi / 4
    m = x.mean(1)
    keep = 1 - np.abs(p)
    l, r = np.cos(a) * np.sqrt(2), np.sin(a) * np.sqrt(2)
    return np.stack([(x[:, 0] * keep + m * (1 - keep)) * l, (x[:, 1] * keep + m * (1 - keep)) * r], 1)


# ---------- rooms: made, not sampled, so they are the same every time ----------
def room_ir(rt, size_ms, lo, hi, seed, early=8, pre=0.0, tail=1.0):
    rng = np.random.default_rng(seed)
    n = int((rt * 1.3 + pre + size_ms / 1000) * SR)
    t = np.arange(n) / SR
    out = np.zeros((n, 2))
    for c in range(2):
        for f0, f1, k in ((60, 250, 1.1), (250, 1000, 1.0), (1000, 3500, .75), (3500, 11000, .42)):
            b = signal.sosfilt(signal.butter(2, [f0, f1], "bp", fs=SR, output="sos"), rng.standard_normal(n))
            out[:, c] += b * np.exp(-6.91 * t / (rt * k)) * (1 - np.exp(-t / (size_ms / 1000)))
        out[:, c] *= tail / np.sqrt((out[:, c] ** 2).sum())
        for i in range(early):
            d = int((size_ms * (0.35 + 1.9 * (i + rng.random()) / early)) / 1000 * SR)
            if d < n:
                out[d, c] += .42 * rng.choice([-1, 1]) * .82 ** i
    p = int(pre * SR)
    out = np.concatenate([np.zeros((p, 2)), out])[:n]
    out = hp(lp(out, hi), lo)
    return out / np.sqrt((out ** 2).sum(0).mean())


ROOMS = {
    "desk": lambda: room_ir(.16, 4, 180, 7500, 1, 6),            # the wooden counter under the microphone
    "office": lambda: room_ir(.55, 14, 140, 6000, 2, 10, .004),   # small old timber room, window open
    "open": lambda: room_ir(1.2, 60, 200, 3600, 3, 5, .035),      # bay and hills answering
    "hall": lambda: room_ir(1.9, 40, 70, 4800, 4, 9, .02),        # a building that folds
}


# ---------- cue sheet ----------
def frame_of(v, ev):
    if isinstance(v, (int, float)):
        return float(v)
    m = re.fullmatch(r"([\w.]+?)\s*(?:([+-])\s*([\d.]+))?", v.strip())
    if not m or m[1] not in ev:
        raise SystemExit(f"cue sheet: unknown time {v!r}")
    return float(ev[m[1]]) + (float(m[3]) * (1 if m[2] == "+" else -1) if m[3] else 0)


def curve(points, ev, n=N, off=0):
    f = np.array([frame_of(p[0], ev) for p in points]) * SPF - off
    return np.interp(np.arange(n), f, [p[1] for p in points])


def onset(x, thr=24):
    e = np.sqrt(np.maximum(uniform_filter1d(kpow(x), int(.003 * SR), mode="constant"), 0))
    k = np.nonzero(e > e.max() * db(-thr))[0]
    return int(k[0]) if len(k) else 0


def at(v, i):
    return v[i % len(v)] if isinstance(v, list) else v


_meta = {}


def sync_of(path):
    """Seconds into the file where its maker says it lands, read from the sheet delivered next to it (None if not listed)."""
    if not _meta:
        def j(p):
            try:
                return json.load(open(os.path.join(ROOT, p)))
            except Exception:
                return {}
        for c in j("sound/foley_1/cues.json").get("cues", []):
            _meta["sound/foley_1/" + c["file"]] = c["sync"]
        for c in j("sound/foley_2/cues.json") or []:
            _meta[c["file"]] = _meta[c["mat"]] = c["sync_seconds"]
        for c in j("sound/folds/measured.json") or []:
            if c.get("sync_frame") is not None:
                _meta["sound/folds/" + c["file"]] = c["sync_frame"] / FPS
        for c in j("sound/folds_b/cues.json").values():
            if isinstance(c, dict) and "hit_ms" in c:
                _meta[c["file"]] = c["hit_ms"] / 1000
    return _meta.get(os.path.relpath(path, ROOT))


def home_note():
    try:
        return float(json.load(open(os.path.join(ROOT, "sound/mix_c/score/notes.json")))["home_hz"])
    except Exception:
        return 211.375


def render_cue(cue, ev, i, start):
    """One hit of a cue: (first sample on the timeline, stereo signal, file used)."""
    path = find(cue, i)
    if path:
        x, used = load(path), os.path.relpath(path, ROOT)
    elif cue.get("synth"):
        x, used = getattr(synth, cue["synth"])(**cue.get("synth_args", {})), "synth:" + cue["synth"]
    else:
        return None
    bed = "until" in cue
    if at(cue.get("rev", False), i):
        x = x[::-1]
    r = at(cue.get("rate", 1.0), i)
    if "tune" in cue:  # bring a pitched sound to the key she hums in, at the octave nearest to where it was
        up = np.log2(home_note() / cue["tune"])
        r *= 2 ** (up - round(up))
    if abs(r - 1) > 1e-3:
        x = signal.resample_poly(x, 2000, int(round(2000 * r)), axis=0)
    if bed:
        end = frame_of(cue["until"], ev)
        n = int(round((end - start) * SPF))
        # `pos` is where the file stands at film frame 0, so one bed keeps running through every cut and across the loop
        p = int(cue.get("pos", 0.0) * SR) + int(round((start - (FRAMES if cue.get("wrap") else 0)) * SPF))
        if "ss" in cue:
            p = int(cue["ss"] * SR)
        if p < 0 or p + n > len(x):
            xf = min(int(1.0 * SR), len(x) // 4)
            body = x[:len(x) - xf].copy()
            f = np.linspace(0, 1, xf)[:, None]
            body[:xf] = body[:xf] * np.sqrt(f) + x[len(x) - xf:] * np.sqrt(1 - f)
            x = body[(np.arange(n) + p) % len(body)]
        else:
            x = x[p:p + n].copy()
        s0 = int(round(start * SPF))
        lv = integrated(x) if len(x) > .5 * SR else lufs(kpow(x).mean())
    else:
        anchor = at(cue.get("anchor", "onset"), i)  # sync (as its maker notes it), onset, peak, start, end, or seconds
        if "seg" in cue:
            x = x[int(cue["seg"][0] * SR):int(cue["seg"][1] * SR)]
        if anchor == "sync":
            anchor = sync_of(path) if path else None
            if anchor is None:
                anchor = "peak"
        if anchor == "start":
            a = 0
        elif anchor == "end":
            a = len(x)
        elif isinstance(anchor, (int, float)):
            a = int(round(anchor * SR / r))
        elif anchor == "peak":
            a = int(np.argmax(uniform_filter1d(kpow(x), int(.01 * SR), mode="constant")))
        else:
            a = onset(x, cue.get("thr", 24))
        pre, post = cue.get("take", [.03 if anchor == "onset" else 99, 99])
        if "run" in cue:  # film frames of run-up kept before the hit; it grows out of nothing
            pre = at(cue["run"], i) / FPS
        lo, hi = max(0, a - int(pre * SR)), min(len(x), a + int(post * SR))
        x = x[lo:hi].copy()
        s0 = int(round(start * SPF)) - (a - lo)
        lv = float(loud_curve(np.pad(x, ((2400, 2400), (0, 0)))).max())
    x = eq(x, cue.get("eq", []))
    x = warm(x * db(-18 - lv), cue.get("drive", 0)) * db(18 + lv) if cue.get("drive") else x
    if cue.get("eq") or cue.get("drive"):
        lv = (integrated(x) if bed and len(x) > .5 * SR else float(loud_curve(np.pad(x, ((2400, 2400), (0, 0)))).max()))
    x = x * db(at(cue["gain"], i) if "gain" in cue else at(cue["level"], i) - lv)
    if "width" in cue:
        x = width(x, cue["width"])
    p = cue.get("pan", 0)
    if isinstance(p, list) and p and isinstance(p[0], list):
        x = pan(x, curve(p, ev, len(x), s0))
    elif at(p, i):
        x = pan(x, at(p, i))
    fi, fo = cue.get("fade", [at(cue["run"], i) / FPS * .6 if "run" in cue else .002, .03])
    fi, fo = min(int(fi * SR), len(x)), min(int(fo * SR), len(x))
    if fi:
        x[:fi] *= np.sin(np.linspace(0, np.pi / 2, fi))[:, None] ** 2
    if fo:
        x[-fo:] *= np.cos(np.linspace(0, np.pi / 2, fo))[:, None] ** 2
    if "auto" in cue:
        x *= db(curve(cue["auto"], ev, len(x), s0))[:, None]
    return s0, x, used


def put(buf, s0, x):
    a, b = max(0, s0), min(len(buf), s0 + len(x))
    if b > a:
        buf[a:b] += x[a - s0:b - s0]


# ---------- dynamics ----------
def follow(x, attack, release, block=48):
    """Peak follower in 1 ms blocks, returned per sample."""
    n = len(x) // block
    p = np.abs(x[:n * block]).max(1).reshape(n, block).max(1)
    a, r = np.exp(-block / SR / attack), np.exp(-block / SR / release)
    e, out = 0.0, np.empty(n)
    for i, v in enumerate(p):
        e = v + (e - v) * (a if v > e else r)
        out[i] = e
    return np.interp(np.arange(len(x)), np.arange(n) * block + block / 2, out)


def glue(x, thr, ratio, attack=.03, release=.25):
    e = 20 * np.log10(follow(x, attack, release) + 1e-9)
    return x * db(-np.maximum(0, e - thr) * (1 - 1 / ratio))[:, None]


def limit(x, ceil_db):
    """Look-ahead true-peak limiter: 4 ms in, about 90 ms out. Returns signal and gain."""
    pk = np.zeros(len(x))
    for c in range(2):
        u = np.abs(signal.resample_poly(x[:, c], 4, 1))[:len(x) * 4]
        pk = np.maximum(pk, u.reshape(-1, 4).max(1))
    g = np.minimum(1, db(ceil_db) / np.maximum(pk, 1e-9))
    la = int(.004 * SR)
    g = minimum_filter1d(g, 2 * la + 1)
    block, rel = 24, np.exp(-24 / SR / .09)
    m = g[:len(g) // block * block].reshape(-1, block).min(1)
    e, out = 1.0, np.empty(len(m))
    for i, v in enumerate(m):
        e = v if v < e else v + (e - v) * rel
        out[i] = e
    g2 = np.minimum(g, np.repeat(out, block)[:len(g)] if len(out) * block >= len(g) else np.pad(np.repeat(out, block), (0, len(g) - len(out) * block), mode="edge"))
    w = signal.windows.hann(la | 1)
    g2 = signal.fftconvolve(np.pad(g2, la, mode="edge"), w / w.sum(), "same")[la:-la]
    return x * g2[:, None], g2


# ---------- the mix ----------
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--cues", default=os.path.join(HERE, "cues.toml"))
    ap.add_argument("--out", default=os.path.join(HERE, "mix_c.wav"))
    ap.add_argument("--only", default="")
    ap.add_argument("--quick", action="store_true")
    a = ap.parse_args()
    sheet = tomllib.load(open(a.cues, "rb"))
    ev, M = sheet["events"], sheet["mix"]
    only = set(a.only.split(",")) if a.only else set(BUSES)
    dry = {b: np.zeros((N, 2)) for b in BUSES}
    send = {(b, r): np.zeros((N, 2)) for b in BUSES for r in ROOMS}
    hits, key = [], {b: np.zeros((N, 2)) for b in ("duck", "voice")}
    for cue in sheet["cue"]:
        if cue.get("off") or cue["bus"] not in only:
            continue
        times = cue["at"] if isinstance(cue["at"], list) else [cue["at"]]
        for i, t in enumerate(times):
            f = frame_of(t, ev)
            r = render_cue(cue, ev, i, f)
            if r is None:
                hits.append(dict(name=cue["name"], bus=cue["bus"], frame=f, file=None))
                continue
            s0, x, used = r
            put(dry[cue["bus"]], s0, x)
            for k, v in cue.get("send", {}).items():
                if at(v, i) > -60:
                    put(send[cue["bus"], k], s0, x * db(at(v, i)))
            if cue["bus"] == "voice":
                put(key["voice"], s0, x)
            if cue.get("duck"):
                put(key["duck"], s0, x * db(cue["duck"]))
            hits.append(dict(name=cue["name"] + (f" {i + 1}" if len(times) > 1 else ""), bus=cue["bus"], frame=f, file=used,
                             s0=s0, x=x, bed="until" in cue))
    irs = {k: v() for k, v in ROOMS.items()}
    bus, gains = {}, {}
    duck_v = np.clip((20 * np.log10(follow(key["voice"], .03, .35) + 1e-9) - M["voice_thr"]) / 12, 0, 1)
    duck_f = np.clip((20 * np.log10(follow(key["duck"], .004, .30) + 1e-9) - M["fold_thr"]) / 12, 0, 1)
    for b in BUSES:
        y = dry[b].copy()
        for r in ROOMS:
            s = send[b, r]
            if s.any():
                y += signal.fftconvolve(s, irs[r], axes=0)[:N]
        B = sheet["bus"].get(b, {})
        y = eq(y, B.get("eq", []))
        g = curve(B.get("auto", [[0, 0]]), ev) + B.get("gain", 0) - duck_v * B.get("under_voice", 0) - duck_f * B.get("under_folds", 0)
        if "far" in B:  # 0 = open and near, 1 = heard through a wall
            d = curve(B["far"], ev)[:, None]
            y = y * (1 - d) + lp(y, B.get("far_hz", 900)) * d
        gains[b] = db(g)
        y = y * gains[b][:, None]
        if "width" in B:
            w = curve(B["width"], ev)[:, None]
            m = y.mean(1, keepdims=True)
            y = m + (y - m) * w
        bus[b] = y
    mix = sum(bus.values())
    # ---- master: warmth, glue, level, ceiling
    w = curve(M.get("width", [[0, 1]]), ev)[:, None]
    m = mix.mean(1, keepdims=True)
    mix = m + (mix - m) * w
    mix = hp(mix, 28)
    mix = eq(mix, M.get("eq", []))
    pre = db(-16 - integrated(mix))
    mix = glue(mix * pre, M["glue_thr"], M["glue_ratio"])
    mix = warm(mix, M["drive"])
    fin = curve(M["master_fade"], ev)[:, None] if "master_fade" in M else 1
    mix = mix * fin
    g = M["lufs"] - integrated(mix)
    for _ in range(12):
        y, red = limit(mix * db(g), M["ceiling"] - .1)
        d = M["lufs"] - integrated(y)
        g += d
        if abs(d) < .02:
            break
    over = true_peak(y) - M["ceiling"]
    if over > 0:
        y *= db(-over)
    assert y.shape == (N, 2)
    save(a.out, y)

    # ---- report: does every cue land, and can it be heard?
    k_tot = kpow(y)
    total = pre * db(g)
    phone = lambda s: np.repeat(hp(lp(s, 11000), 260, 4).mean(1, keepdims=True), 2, 1)
    yp = phone(y)
    rep = dict(out=os.path.relpath(a.out, ROOT), samples=len(y), seconds=len(y) / SR, lufs=round(integrated(y), 2), true_peak=round(true_peak(y), 2),
               limiter_max_db=round(20 * np.log10(red.min()), 1), limiter_busy_pct=round(100 * float((red < db(-1)).mean()), 1),
               seam=dict(last=[round(float(v), 5) for v in y[-1]], first=[round(float(v), 5) for v in y[0]]), shots={}, cues=[])
    for (s, f0), (_, f1) in zip(SHOTS, SHOTS[1:]):
        q, qp = y[f0 * SPF:f1 * SPF], yp[f0 * SPF:f1 * SPF]
        rep["shots"][s] = dict(mean=round(float(lufs(kpow(q).mean())), 1), loudest=round(float(loud_curve(q).max()), 1),
                               quietest=round(float(loud_curve(q)[4800:-4800].min()), 1), phone_loss=round(float(lufs(kpow(qp).mean()) - lufs(kpow(q).mean())), 1))
    for h in hits:
        if h["file"] is None:
            rep["cues"].append(dict(name=h["name"], frame=h["frame"], file=None, note="MISSING"))
            continue
        lo, hi = max(0, h["s0"]), min(N, h["s0"] + len(h["x"]))
        if hi <= lo:
            continue
        c = h["x"][lo - h["s0"]:hi - h["s0"]] * gains[h["bus"]][lo:hi, None] * total
        rest = y[lo:hi] - c * red[lo:hi, None]
        def margin(u, v):
            lu = uniform_filter1d(kpow(u), 4800, mode="constant"); i = int(np.argmax(lu))
            lv = uniform_filter1d(kpow(v), 4800, mode="constant")[i]
            return float(lufs(lu[i])), float(lufs(lu[i]) - lufs(lv)), i
        L, mg, i = margin(c, rest)
        _, mp, _ = margin(phone(c), phone(rest))
        on = (lo + onset(c)) / SPF if not h["bed"] else lo / SPF
        rep["cues"].append(dict(name=h["name"], bus=h["bus"], frame=round(h["frame"], 2), sounds_from=round(on, 1), peak_at=round((lo + i) / SPF, 1),
                                level=round(L, 1), over_rest=round(mg, 1), over_rest_phone=round(mp, 1), file=h["file"]))
    json.dump(rep, open(os.path.join(HERE, "report.json"), "w"), indent=1, ensure_ascii=False)
    print(f"{rep['out']}  {rep['seconds']} s  {rep['lufs']} LUFS  {rep['true_peak']} dBTP  limiter {rep['limiter_max_db']} dB max, over 1 dB for {rep['limiter_busy_pct']} %  seam {rep['seam']}")
    for s, v in rep["shots"].items():
        print(f"  {s}  mean {v['mean']:6}  loudest {v['loudest']:6}  quietest {v['quietest']:6}  phone {v['phone_loss']:+}")
    for c in rep["cues"]:
        if c["file"] is None:
            print(f"  !! {c['name']}: nothing landed"); continue
        flag = "  <- buried" if max(c["over_rest"], c["over_rest_phone"]) < -3 and c["bus"] not in ("ambience", "music") else ""
        print(f"  {c['frame']:7} {c['bus'][:5]:5} {c['name'][:30]:30} from {c['sounds_from']:7} peak {c['peak_at']:7}  {c['level']:6} LU  over {c['over_rest']:+6} phone {c['over_rest_phone']:+6}  {c['file']}{flag}")
    if a.quick:
        return
    for b in BUSES:
        save(os.path.join(HERE, "stems", f"{b}.flac"), bus[b] * total * (red[:, None]))
    picture(y, bus, total, hits, os.path.join(HERE, "mix_c.png"))


def picture(y, bus, total, hits, path):
    """The mix as a picture: loudness line, stems, spectrogram, shot borders and cue names."""
    from PIL import Image, ImageDraw
    W, L = 2400, 70
    X = lambda f: L + f / FRAMES * (W - L - 10)
    im = Image.new("RGB", (W, 1500), (18, 18, 22)); d = ImageDraw.Draw(im)
    f, t, S = signal.stft(y.mean(1), SR, nperseg=2048, noverlap=1024)
    S = 20 * np.log10(np.abs(S) + 1e-7)
    fr = np.geomspace(40, 16000, 420)[::-1]
    row = np.searchsorted(f, fr).clip(0, len(f) - 1)
    G = np.clip((S[row] + 95) / 70, 0, 1)
    sp = Image.fromarray((np.stack([G ** .8, G ** 1.5, .25 + .5 * G ** 3], 2) * 255).astype("uint8")).resize((W - L - 10, 420))
    im.paste(sp, (L, 20))
    for hz in (100, 300, 1000, 3000, 10000):
        yy = 20 + 420 * np.log(16000 / hz) / np.log(400); d.text((8, yy - 6), f"{hz}", fill=(190, 190, 190))
    lc = loud_curve(y, .1)[::SPF // 2]
    ys = lambda v: 470 + np.clip(-v - 5, 0, 60) / 60 * 260
    for v in (-10, -20, -30, -40, -50, -60):
        d.line([(L, ys(v)), (W - 10, ys(v))], fill=(50, 50, 58)); d.text((8, ys(v) - 6), f"{v}", fill=(150, 150, 150))
    d.line([(X(i / 2), ys(v)) for i, v in enumerate(lc)], fill=(255, 205, 90), width=2)
    col = dict(ambience=(90, 190, 170), music=(190, 130, 230), foley=(230, 170, 90), folds=(250, 250, 250), voice=(250, 110, 110))
    for k, b in enumerate(BUSES):
        y0 = 760 + k * 80
        e = loud_curve(bus[b] * total, .03)[::SPF // 2]
        h = np.clip((e + 65) / 55, 0, 1) * 70
        for i, v in enumerate(h):
            d.line([(X(i / 2), y0 + 74), (X(i / 2), y0 + 74 - v)], fill=col[b])
        d.text((4, y0 + 30), b, fill=col[b])
    for s, fr0 in SHOTS:
        d.line([(X(fr0), 10), (X(fr0), 1165)], fill=(110, 110, 130)); d.text((X(fr0) + 4, 6), s, fill=(255, 255, 255))
    for i, h in enumerate(sorted((h for h in hits if h["file"]), key=lambda h: h["frame"])):
        yy = 1180 + (i % 20) * 15
        d.line([(X(h["frame"]), 1165), (X(h["frame"]), yy + 6)], fill=(70, 70, 80)); d.text((X(h["frame"]) + 3, yy), h["name"][:26], fill=col[h["bus"]])
    im.save(path)


if __name__ == "__main__":
    main()
