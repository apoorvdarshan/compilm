"""Cuts the raw recordings into bones: single paper ticks, flat snaps, a fingernail stroke, air."""
import sys; from pathlib import Path; sys.path.insert(0, str(Path(__file__).parent)); from snd import *
RAW = Path(__file__).resolve().parent.parent / "raw"

def biq(kind, f0, q=0.707, g=0.0):
    """RBJ biquad coefficients."""
    w = 2 * np.pi * min(f0, SR * .49) / SR; a = np.sin(w) / (2 * q); c = np.cos(w); A = 10 ** (g / 40)
    if kind == "lp": b = [(1 - c) / 2, 1 - c, (1 - c) / 2]; d = [1 + a, -2 * c, 1 - a]
    elif kind == "hp": b = [(1 + c) / 2, -(1 + c), (1 + c) / 2]; d = [1 + a, -2 * c, 1 - a]
    elif kind == "bp": b = [a, 0, -a]; d = [1 + a, -2 * c, 1 - a]
    elif kind == "pk": b = [1 + a * A, -2 * c, 1 - a * A]; d = [1 + a / A, -2 * c, 1 - a / A]
    return b, d

def filt(x, *stages):
    """causal biquad chain, done through its frequency response (zero padded, so no wrap-around)."""
    n = len(x) + SR // 2; m = 1 << int(np.ceil(np.log2(n))); X = np.fft.rfft(x, m, axis=0)
    z = np.exp(-2j * np.pi * np.arange(m // 2 + 1) / m); H = np.ones_like(z)
    for s in stages:
        b, d = biq(*s); H = H * (b[0] + b[1] * z + b[2] * z * z) / (d[0] + d[1] * z + d[2] * z * z)
    return np.fft.irfft(X * (H if x.ndim == 1 else H[:, None]), m, axis=0)[:len(x)]

def pitch(x, r):
    """band-limited resample: r < 1 lower and longer."""
    n = len(x); m = max(8, int(round(n / r))); X = np.fft.rfft(x); k = m // 2 + 1
    Y = np.zeros(k, complex); j = min(k, len(X)); Y[:j] = X[:j]
    return np.fft.irfft(Y, m) * m / n

def fade(x, a=.0004, b=.006):
    x = x.copy(); i, j = max(1, int(a * SR)), max(1, int(b * SR)); i = min(i, len(x) // 3); j = min(j, len(x) // 2)
    x[:i] *= np.sin(np.linspace(0, np.pi / 2, i)) ** 2; x[-j:] *= np.cos(np.linspace(0, np.pi / 2, j)) ** 2
    return x

def ticks():
    """separate real paper ticks, each at most 45 ms, normalised, with low rumble removed."""
    out = []
    for name in ("crackle_a", "sheet_b", "body_a", "swell_b", "stroke_a", "nail_b"):
        x = filt(read(RAW / f"{name}.mp3"), ("hp", 350)); n = SR // 1000
        e = db(env(x, 1)); k = len(e); med = np.array([np.median(e[max(0, i - 60):i + 60]) for i in range(k)])
        last = -99
        for i in range(3, k - 50):
            if e[i] == e[max(0, i - 9):i + 10].max() and e[i] > med[i] + 11 and i - last > 14:
                j = i + 6
                while j < min(k - 1, i + 45) and e[j] > e[i] - 34 and not (j > i + 9 and e[j] > e[i] - 7): j += 1
                s = i * n + int(np.argmax(np.abs(x[i * n:(i + 1) * n]))); g = x[max(0, s - int(.0016 * SR)):j * n]
                if len(g) < 300: continue
                g = fade(g, .0008, min(.012, len(g) / SR / 3)); g = g / np.abs(g).max()
                out.append(dict(x=g, cen=centroid(g), crest=float(db(1 / np.sqrt((g ** 2).mean()))), src=name, at=round(s / SR, 3))); last = i
    return sorted([g for g in out if g["crest"] > 11], key=lambda g: g["cen"])

def snaps():
    """flat snaps: one hit each, starting 1.5 ms before the peak, tail closed fast so the paper stays dry."""
    out = {}
    for lab, name, a, b, L in (("wall1", "wall_a", 1.90, 2.30, .16), ("wall2", "wall_a", 2.55, 2.80, .16), ("sheet1", "sheet_a", .65, .90, .13),
                               ("sheet2", "sheet_a", 1.60, 1.80, .13), ("card", "snap_a", .50, .70, .12)):
        x = read(RAW / f"{name}.mp3"); s = x[int(a * SR):int(b * SR)]; h = np.abs(filt(s, ("hp", 900)))
        i = int(np.argmax(h > .5 * h.max())); g = x[int(a * SR) + i - int(.0015 * SR):][:int(L * SR)]
        t = np.arange(len(g)) / SR; g = g * np.where(t < .02, 1, np.exp(-(t - .02) / (L / 4))); g = fade(filt(g, ("hp", 30)), .0006, .02)
        out[lab] = g / np.abs(g).max()
    return out

if __name__ == "__main__":
    T = ticks(); S = snaps()
    print(len(T), "ticks", {n: sum(t["src"] == n for t in T) for n in {t["src"] for t in T}})
    print("centroid", [round(T[int(q * (len(T) - 1))]["cen"]) for q in (0, .1, .25, .5, .75, .9, 1)], "len ms", [round(1000 * np.percentile([len(t["x"]) / SR for t in T], q)) for q in (5, 50, 95)])
    row = np.concatenate([np.concatenate([t["x"], np.zeros(1500)]) for t in T[::max(1, len(T) // 40)]])
    for k, v in S.items(): print(k, len(v) / SR, round(centroid(v)), [float(b) for b in bands(v)], "rise ms", round(1000 * np.argmax(np.abs(v)) / SR, 2))
    sheet([("ticks, low to high", row, ())] + [(k, np.pad(v, (2400, 4800)), ()) for k, v in S.items()], Path(__file__).parent.parent / "look/bones1.png", cols=3, w=600, h=200, n=1024)
