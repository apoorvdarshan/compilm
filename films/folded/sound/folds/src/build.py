"""Builds every delivered file. Run from anywhere:
  uv run --with numpy --with opencv-python-headless --with pillow python sound/folds/src/build.py [--stem-only]
Edit cues.json (frames, sizes, pans, gains) and run with --stem-only to refit the stem to the picture."""
import json, sys
from fold import *
OUT = Path(__file__).resolve().parent.parent
F = lambda f: f / 24

# ---------------------------------------------------------------- measuring
def kw(x):
    """BS.1770 K-weighting (48 kHz coefficients), channel-summed mean square per 10 ms."""
    n = len(x); m = 1 << int(np.ceil(np.log2(n + SR // 2))); z = np.exp(-2j * np.pi * np.arange(m // 2 + 1) / m)
    H = (1.53512485958697 - 2.69169618940638 * z + 1.19839281085285 * z * z) / (1 - 1.69065929318241 * z + .73248077421585 * z * z)
    H = H * (1 - 2 * z + z * z) / (1 - 1.99004745483398 * z + .99007225036621 * z * z)
    y = np.fft.irfft(np.fft.rfft(x, m, axis=0) * H[:, None], m, axis=0)[:n]; k = n // 480
    return (y[:k * 480].reshape(k, 480, 2) ** 2).mean(1).sum(1)

def loud(x, win=.2):
    p = kw(np.pad(x, ((0, SR), (0, 0)))); w = int(win * 100); c = np.convolve(p, np.ones(w) / w)[:len(p)]
    return float(-.691 + 10 * np.log10(c.max() + 1e-12))

def phone(x): return filt(x, ("hp", 350), ("hp", 350), ("lp", 9000))

def report(name, x, sync):
    m = x.mean(1); a, b = np.sqrt((x ** 2).sum()), np.sqrt((np.stack([m, m], 1) ** 2).sum())
    return dict(file=name, frames=round(len(x) / FR, 2), sync_frame=sync, peak_db=round(float(db(np.abs(x).max())), 1), loud200_lufs=round(loud(x), 1),
                loud200_phone=round(loud(phone(x)), 1), centroid_hz=round(centroid(x)), mono_loss_db=round(float(db(b / a)), 2))

ROWS = []
def save(name, x, sync=None):
    p = OUT / name; p.parent.mkdir(exist_ok=True); x = x.copy(); x[-1] = 0; write(p, x); ROWS.append(report(name, x, sync)); return x

# ---------------------------------------------------------------- the other members of the family
def line(frames, size, seed, count=None, w0=None):
    """a crease drawing itself: only the run, even speed, no snap at the end; it simply arrives and stops."""
    rng = np.random.default_rng(seed); name, _, fr, _, r, cnt, f0, w, width, peak, _ = SIZES[size]; n = (frames + 3) * FR; t1 = F(frames)
    c = count or int(cnt * frames / fr * .8)
    x = run_layer(n, 0.004, t1, c, r, width, rng, .5) + run_layer(n, .004, t1, int(c * .7), 1.12, width, rng, .75) * G(-7)
    x = filt(x, ("hp", f0 * .5)); return x * G(peak - 5) / np.abs(x).max()

def opened(size, seed=0):
    """unfolding: the crease lets go first (one soft pop), ticks slow down along the line, the panel comes to rest."""
    name, _, fr, tail, r, cnt, f0, w, width, peak, use = SIZES[size]; rng = np.random.default_rng(5000 + 10 * size + seed)
    fr = int(fr * 1.15); n = (2 + fr + tail) * FR; t0 = F(2); b = np.zeros((n, 2))
    put(b, filt(pitch(S[use[-1]], r ** .5 * 1.12), ("hp", 300)), t0 * SR - .0015 * SR, .62)
    a = run_layer(fr * FR, 0, F(fr) - .01, cnt, r * 1.06, width, rng, .55) + run_layer(fr * FR, 0, F(fr) - .01, int(cnt * .5), 1.12, width, rng, .7) * G(-8)
    t = np.zeros_like(b); c = int(.012 * SR); k = fr * FR // c                  # keep each tick forwards, reverse their order: slowing down
    seg = [a[i * c:(i + 1) * c] for i in range(k)][::-1]; q = np.concatenate(seg)
    ed = np.ones(c); e = 40; ed[:e] = np.linspace(0, 1, e); ed[-e:] = np.linspace(1, 0, e); q = q * np.tile(ed, k)[:, None]
    q *= np.linspace(1, .35, len(q))[:, None]; s = int(t0 * SR + .02 * SR); t[s:s + len(q)] = q[:n - s]; b += t * G(-5)
    put(b, slap(f0, w * .7, rng), (2 + fr) * FR, .30 + .25 * w); b = filt(b, ("hp", f0 * .5))
    return b * G(peak - 2) / np.abs(b).max(), 2, 2 + fr

def texture(n, src, a, b, rng, r=1.0, win=.07):
    """real tissue-paper rustle, re-laid as overlapping slices so it can be any length without a loop."""
    x = pitch(read(RAW / src)[int(a * SR):int(b * SR)], r); w = int(win * SR); h = np.hanning(w); y = np.zeros((n + 2 * w, 2))
    for i in range(0, n + w, w // 3):
        for c in (0, 1):
            j = rng.integers(0, len(x) - w); g = x[j:j + w]; y[i:i + w, c] += g * h / (np.sqrt((g ** 2).mean()) + 1e-6)
    return y[w // 2:w // 2 + n] / 4

def sweep(x, f0, f1, q, n=24):
    """a slow vowel: band-pass centre gliding f0 -> f1, cross-faded between fixed filters."""
    f = np.geomspace(f0, f1, n); pos = np.linspace(0, n - 1, len(x)); y = np.zeros_like(x)
    for i in range(n):
        g = np.clip(1 - np.abs(pos - i), 0, 1); y += filt(x, ("bp", f[i], q)) * g[:, None]
    return y

def bell(n, up): u = np.linspace(0, 1, n); return np.where(u < up, np.sin(np.pi / 2 * u / up) ** 2, np.cos(np.pi / 2 * np.clip((u - up) / (1 - up), 0, 1)) ** 1.7)

def puff(frames, inward, seed):
    """one half of a breath made of paper: rustle shaped by a throat, with single ticks where the fibres give."""
    rng = np.random.default_rng(seed); n = int(frames * FR); x = texture(n, "breath_b.mp3", .7, 1.6, rng, 1.0 if inward else .84)
    y = sweep(x, *((1100, 2100) if inward else (1500, 720)), 1.6) + .55 * sweep(x, *((2900, 4300) if inward else (3400, 2300)), 2.2) + .16 * filt(x, ("hp", 5200))
    e = bell(n, .72 if inward else .22); m = y.mean(1, keepdims=True); y = (m * 1.25 + (y - m) * .5) * e[:, None]; y /= np.abs(y).max(); k = np.zeros((n, 2)); c = int(frames * .55)
    for u in np.sort(rng.beta(2.4, 1.5, c) if inward else rng.beta(1.3, 2.6, c)):
        put(k, pitch(T[rng.integers(40, len(T) - 20)]["x"], 1.05 if inward else .8), u * n * .97, G(rng.uniform(-17, -5)) * e[int(u * .97 * n)] ** .8, rng.uniform(-.2, .2))
    return filt(y * .8 + k * .55, ("hp", 180))

def breath(i=17, hold=5, o=24, seed=3):
    n = (i + hold + o + 2) * FR; b = np.zeros((n, 2)); a = puff(i, True, seed); c = puff(o, False, seed + 1) * .8
    b[:len(a)] += a; s = (i + hold) * FR; b[s:s + len(c)] += c
    return b * G(-12) / np.abs(b).max()

def swell(i=17, hold=14, o=17, seed=11):
    """s01: folds tighten and lift (ticks quicken, bed rises), hold, then settle with one small shut."""
    rng = np.random.default_rng(seed); n = (i + hold + o + 6) * FR; b = np.zeros((n, 2)); up = i * FR
    a = puff(i, True, seed) * .5; b[:len(a)] += a
    h = (hold + 6) * FR; q = filt(texture(h, "breath_b.mp3", .7, 1.6, rng), ("hp", 900), ("lp", 5200)); q *= (np.sin(np.linspace(0, np.pi, h)) ** .7 * G(-31) / np.abs(q).max())[:, None]
    b[(i - 3) * FR:(i - 3) * FR + h] += q                         # held, not empty: the fibres stay under tension
    for u in 1 - (1 - (np.arange(13) + .5) / 13) ** .62: put(b, pitch(T[rng.integers(50, 210)]["x"], .8 + .35 * u), u * up, G(-22 + 17 * u + rng.uniform(-2, 2)), .15 * (2 * u - 1))
    for f in (i + hold * .32, i + hold * .7): put(b, pitch(T[rng.integers(60, 160)]["x"], .9), f * FR, G(-13), rng.uniform(-.1, .1))
    s = (i + hold) * FR; c = puff(o, False, seed + 1) * .42; b[s:s + len(c)] += c
    for u in ((np.arange(8) + .3) / 8) ** 1.35: put(b, pitch(T[rng.integers(20, 150)]["x"], .95 - .25 * u), s + u * o * FR * .9, G(-10 - 8 * u + rng.uniform(-2, 2)), .15 * (1 - 2 * u))
    L, ts = fold(1, 7); m = mix(L); m = m / np.abs(m).max(); j = int((i + hold + o) * FR - ts * SR); b[j:j + len(m)] += m[:n - j] * .62
    b = filt(b, ("hp", 160)); return b * G(-11) / np.abs(b).max()

def tail(size, seed=1):
    """optional space for the two biggest, on its own file, same sync frame: lay it under the dry fold or leave it out."""
    L, ts = fold(size); x = filt(L["set"], ("lp", 2600)); rng = np.random.default_rng(seed); n = len(x) + 2 * SR; y = np.zeros((n, 2))
    if size == 7:                                                 # open air: the far shore answers three times, duller each time
        for d, g, p, lp in ((.46, -9, .6, 1500), (.79, -14, -.7, 1000), (1.21, -20, .3, 700)):
            e = filt(x, ("lp", lp), ("hp", 90)).mean(1); put(y, e, d * SR, G(g), p)
    else:                                                         # a building: its own walls, close and quick
        m = int(.9 * SR); ir = noise(m * 2, rng).reshape(m, 2) * np.exp(-np.arange(m) / SR / .13)[:, None]; ir[:int(.012 * SR)] = 0; ir = filt(ir, ("lp", 2200), ("hp", 110))
        N = 1 << 19; q = np.fft.irfft(np.fft.rfft(np.pad(x, ((0, n - len(x)), (0, 0))), N, axis=0) * np.fft.rfft(ir, N, axis=0), N, axis=0)[:n]; y = q / np.abs(q).max() * np.abs(x).max() * G(-13)
    y[-SR // 4:] *= np.linspace(1, 0, SR // 4)[:, None]; return y, ts

# ---------------------------------------------------------------- stem
def get(c):
    s = c["size"]; k = c["kind"]
    if k == "fold": L, ts = fold(s, c.get("take", 0), c.get("run")); return mix(L), ts * 24
    if k == "line": return line(c["frames"], s, 700 + c.get("take", 0) + s, c.get("count")), 0
    if k == "open": x, a, b = opened(s, c.get("take", 0)); return x, a
    if k == "swell": return swell(), 0
    if k == "breath": return breath(*c.get("shape", (17, 5, 24))), 0
    if k == "tail": x, ts = tail(s); return x, ts * 24

def stem(cues, frames=1062):
    y = np.zeros((frames * FR, 2))
    for c in cues:
        x, sync = get(c); g = G(c.get("gain", 0)); p = c.get("pan", 0); x = x * g * np.array([min(1, 1 - p), min(1, 1 + p)])
        i = int(round((c["frame"] - sync) * FR)); j = max(0, -i); i = max(0, i); e = min(len(x) - j, len(y) - i)
        if "until" in c: e = min(e, int(c["until"] * FR) - i)
        x = x[j:j + e].copy(); f = min(len(x), 240); x[-f:] *= np.linspace(1, 0, f)[:, None]; y[i:i + len(x)] += x
    return y

if __name__ == "__main__":
    cues = json.loads((OUT / "cues.json").read_text())["cues"]
    if "--stem-only" not in sys.argv:
        for s, v in SIZES.items():
            L, ts = fold(s); save(f"pick_{s}_{v[0]}.wav", mix(L), round(ts * 24))
            save(f"layers/{s}_run.wav", L["run"] + L["air"] + L["tell"], round(ts * 24)); save(f"layers/{s}_set.wav", L["set"], round(ts * 24))
            for k, a in zip((1, 2, 4) if s == 7 else range(1, 7), "bcd" if s != 5 else "bcdefg"): L, ts = fold(s, k); save(f"takes/{s}_{v[0]}_{a}.wav", mix(L), round(ts * 24))
        for s in (1, 2, 3, 4, 5): x, a, b = opened(s); save(f"open/open_{s}_{SIZES[s][0]}.wav", x, a)
        for nm, f, s, c in (("fingernail_12f", 12, 1, 18), ("face_20f", 20, 1, 26), ("wrist_26f", 26, 2, 30), ("sky_34f", 34, 6, 60)): save(f"lines/line_{nm}.wav", line(f, s, 700 + s, c), 0)
        save("pick_swell.wav", swell(), 0); save("pick_breath.wav", breath(), 0)
        for nm, x in (("in", puff(20, True, 21)), ("out", puff(28, False, 22))): save(f"pick_breath_{nm}.wav", np.pad(x, ((0, FR), (0, 0))) * G(-13) / np.abs(x).max(), 0)
        for s in (7, 8): x, ts = tail(s); save(f"layers/{s}_tail.wav", x, round(ts * 24))
        for nm, a, b in (("commuters_s09", 534, 600), ("room_s13", 792, 888)):
            y = stem([c for c in cues if a <= c["frame"] < b])[a * FR:b * FR]; save(f"seq/seq_{nm}.wav", y, None)
    if "--stem-only" not in sys.argv:                             # audition: up the sizes, a rest, back down
        c, f = [], 0
        for s in (1, 2, 3, 4, 5, 6, 7, 8, 0, 8, 7, 6, 5, 4, 3, 2, 1):
            if s: c.append(dict(kind="fold", size=s, take=len(c) // 8, frame=f + SIZES[s][1])); f += SIZES[s][1] + SIZES[s][3] + 4
            else: f += 18
        save("reel_up_and_down.wav", stem(c, f + 6), None)
    y = stem(cues); pk = np.abs(y).max(); print("stem peak", round(float(db(pk)), 2)); y = y * min(1, G(-1) / pk); save("stem_folds.wav", y, None)
    if "--stem-only" not in sys.argv: (OUT / "measured.json").write_text("[\n" + ",\n".join(json.dumps(r) for r in ROWS) + "\n]\n")
    for r in ROWS: print(r["file"].ljust(34), *(f"{k}={v}" for k, v in r.items() if k != "file"))
