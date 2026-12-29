"""Small audio helpers for the fold family: read, write, measure, draw. numpy only (ffmpeg decodes)."""
import subprocess, wave
import numpy as np, cv2
SR = 48000

def read(p, ch=1):
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", str(p), "-f", "f32le", "-ac", str(ch), "-ar", str(SR), "-"], capture_output=True, check=True)
    x = np.frombuffer(r.stdout, np.float32).astype(np.float64)
    return x if ch == 1 else x.reshape(-1, ch)

def write(p, x):
    """24-bit wav, 48 kHz; refuses to clip."""
    x = np.asarray(x, float)
    if x.ndim == 1: x = np.stack([x, x], 1)
    pk = np.abs(x).max()
    assert pk <= 0.9999, f"{p}: peak {pk:.3f} would clip"
    rng = np.random.default_rng(1)
    q = np.round(x * 8388607 + rng.triangular(-1, 0, 1, x.shape)).astype(np.int32)
    b = q.reshape(-1, 1).view(np.uint8).reshape(-1, 4)[:, :3].tobytes()
    with wave.open(str(p), "wb") as w:
        w.setnchannels(2); w.setsampwidth(3); w.setframerate(SR); w.writeframes(b)

def db(v): return 20 * np.log10(np.maximum(v, 1e-9))

def env(x, ms=2.0):
    m = np.abs(x).max(1) if x.ndim > 1 else np.abs(x)
    n = max(1, int(SR * ms / 1000)); k = len(m) // n
    return np.sqrt((m[:k * n].reshape(k, n) ** 2).mean(1))

def centroid(x):
    m = x.mean(1) if x.ndim > 1 else x
    S = np.abs(np.fft.rfft(m)) ** 2; f = np.fft.rfftfreq(len(m), 1 / SR)
    return float((S * f).sum() / max(S.sum(), 1e-20))

def bands(x):
    m = x.mean(1) if x.ndim > 1 else x
    S = np.abs(np.fft.rfft(m)) ** 2; f = np.fft.rfftfreq(len(m), 1 / SR); t = S.sum() + 1e-20
    return [round(100 * S[(f >= a) & (f < b)].sum() / t, 1) for a, b in ((0, 60), (60, 250), (250, 1000), (1000, 4000), (4000, 10000), (10000, 24000))]

def spec(x, w=900, h=260, fmin=30, fmax=20000, n=2048, rngdb=80, marks=()):
    """log-frequency spectrogram on top of a dB envelope; marks = seconds drawn as thin lines."""
    m = x.mean(1) if x.ndim > 1 else x
    m = np.pad(m, (n // 2, n)); hop = max(1, (len(m) - n) // w)
    idx = np.arange(w) * hop; idx = idx[idx + n <= len(m)]
    F = np.abs(np.fft.rfft(np.stack([m[i:i + n] for i in idx]) * np.hanning(n), axis=1)).T
    fr = np.geomspace(fmin, fmax, h)[::-1] / (SR / n)
    lo = np.floor(fr).astype(int); a = (fr - lo)[:, None]
    P = db(F[lo] * (1 - a) + F[np.minimum(lo + 1, n // 2)] * a); P = np.clip((P - P.max() + rngdb) / rngdb, 0, 1)
    im = cv2.applyColorMap((P * 255).astype(np.uint8), cv2.COLORMAP_INFERNO); im = cv2.resize(im, (w, h))
    e = np.zeros((110, w, 3), np.uint8); T = len(m) / SR
    ev = np.abs(m[n // 2:]);
    for i in range(w):
        s = ev[i * hop:(i + 1) * hop]
        if len(s):
            y = int(np.clip(-db(s.max()) / 72, 0, 1) * 108); cv2.line(e, (i, 109), (i, y), (120, 200, 90), 1)
    for d in range(0, 72, 12): cv2.line(e, (0, int(d / 72 * 108)), (w, int(d / 72 * 108)), (60, 60, 60), 1)
    out = np.vstack([im, e])
    for f in (100, 1000, 10000):
        y = int(np.argmin(np.abs(np.geomspace(fmin, fmax, h)[::-1] - f))); cv2.line(out, (0, y), (12, y), (255, 255, 255), 1); cv2.putText(out, str(f), (14, y + 4), 0, .35, (255, 255, 255), 1)
    dur = hop * w / SR; st = 0.1 if dur < 2.6 else 0.5
    for k in np.arange(0, dur, st): cv2.line(out, (int(k / dur * w), h - 5), (int(k / dur * w), h), (255, 255, 255), 1)
    for k in marks: cv2.line(out, (int(k / dur * w), 0), (int(k / dur * w), h + 109), (255, 220, 0), 1)
    return out

def sheet(items, p, cols=2, **k):
    """items = [(label, x, marks)]"""
    c = []
    for lab, x, mk in items:
        im = spec(x, marks=mk, **k); bar = np.zeros((26, im.shape[1], 3), np.uint8)
        cv2.putText(bar, lab, (6, 18), 0, .5, (255, 255, 255), 1, cv2.LINE_AA); c.append(np.vstack([bar, im]))
    while len(c) % cols: c.append(np.zeros_like(c[0]))
    cv2.imwrite(str(p), np.vstack([np.hstack(c[i:i + cols]) for i in range(0, len(c), cols)]))
