"""Measure voice takes: segments, level, pitch, voicing (how whispered), spectral tilt, and an offline transcript.
uv run --with numpy --with scipy --with matplotlib python analyze.py SHEET.png a.mp3 b.wav ..."""
import json, subprocess, sys, tempfile, os
import numpy as np
from scipy.signal import spectrogram
import matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
SR = 48000
MODEL = os.environ.get("WHISPER_MODEL", "")

def load(p, sr=SR):
    b = subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-ac", "1", "-ar", str(sr), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(b, np.float32).astype(np.float64)

def env_db(x, sr=SR, hop=0.005, win=0.02):
    h, w = int(sr*hop), int(sr*win)
    c = np.concatenate([[0], np.cumsum(np.pad(x, (w//2, w))**2)])
    i = np.arange(0, len(x), h)
    return 10*np.log10((c[i+w]-c[i])/w + 1e-12)

def segments(db, hop=0.005, below=38, floor=-62, gap=0.12, minlen=0.05):
    thr = max(np.percentile(db, 98)-below, floor)
    on = db > thr; segs = []; s = None
    for i, v in enumerate(np.append(on, False)):
        if v and s is None: s = i
        if not v and s is not None: segs.append([s*hop, i*hop]); s = None
    out = []
    for a in segs:
        if out and a[0]-out[-1][1] < gap: out[-1][1] = a[1]
        else: out.append(a)
    return [a for a in out if a[1]-a[0] >= minlen]

def pitch(x, sr=SR, hop=0.01, win=0.04, lo=60, hi=260):
    """autocorrelation pitch: (times, f0, clarity)"""
    from scipy.signal import butter, sosfiltfilt
    d = 8; y = sosfiltfilt(butter(4, [70, 900], "band", fs=sr, output="sos"), x)[::d]; r = sr//d
    w = int(win*r); h = int(hop*r); T, F, C = [], [], []
    for i in range(0, len(y)-w, h):
        f = y[i:i+w]-y[i:i+w].mean(); f = f*np.hanning(w)
        a = np.fft.irfft(np.abs(np.fft.rfft(f, 4*w))**2)[:w]
        W = np.fft.irfft(np.abs(np.fft.rfft(np.hanning(w), 4*w))**2)[:w]
        if a[0] <= 1e-10: T.append(i/r); F.append(0); C.append(0); continue
        n = a/a[0]/(W/W[0]+1e-3); l, u = r//hi, min(r//lo, int(w*0.75)); k = l+int(np.argmax(n[l:u]))
        T.append(i/r); F.append(r/k); C.append(float(min(1, n[k])))
    return np.array(T), np.array(F), np.array(C)

def stt(p):
    if not MODEL: return ""
    with tempfile.TemporaryDirectory() as d:
        w = d+"/a.wav"
        subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-af", "adelay=300:all=1,apad=pad_dur=0.6,loudnorm=I=-18", "-ac", "1", "-ar", "16000", w], check=True)
        subprocess.run(["whisper-cli", "-m", MODEL, "-l", "ja", "-ml", "1", "-oj", "-of", d+"/o", "-np", w], capture_output=True)
        try: j = json.loads(open(d+"/o.json","rb").read().decode("utf-8","replace"))
        except Exception as e: return f"? {e}"
        return "".join(t["text"] for t in j["transcription"]).strip()

if __name__ == "__main__":
    sheet, files = sys.argv[1], sys.argv[2:]
    fig, ax = plt.subplots(len(files), 1, figsize=(15, 2.5*len(files)), squeeze=False)
    for k, p in enumerate(files):
        x = load(p); db = env_db(x); segs = segments(db); t, f, c = pitch(x)
        lev = np.interp(t, np.arange(len(db))*0.005, db); act = lev > np.percentile(db, 98)-25
        v = act & (c > 0.6); hf = np.abs(np.fft.rfft(x))**2; q = np.fft.rfftfreq(len(x), 1/SR)
        tilt = 10*np.log10(hf[(q > 2500) & (q < 10000)].sum()/hf[(q > 80) & (q < 1000)].sum())
        print(f"{os.path.basename(p):26s} {len(x)/SR:5.2f}s f0 {np.median(f[v]) if v.any() else 0:4.0f} [{np.percentile(f[v],10) if v.any() else 0:.0f}-{np.percentile(f[v],90) if v.any() else 0:.0f}] voiced {v.sum()/max(1,act.sum()):.2f} "
              f"tilt {tilt:5.1f} peak {20*np.log10(np.abs(x).max()+1e-9):5.1f} floor {np.percentile(db,3):5.0f} segs "+" ".join(f"{a:.2f}-{b:.2f}" for a, b in segs)+"  | "+stt(p))
        F, T, S = spectrogram(x, SR, nperseg=1024, noverlap=768); m = F < 9000
        S = 10*np.log10(S[m]+1e-14); a = ax[k][0]
        a.pcolormesh(T, F[m]/1000, S, vmin=S.max()-75, vmax=S.max(), cmap="magma", rasterized=True)
        a.plot(t[v], f[v]/1000*10, "c.", ms=2); a.set_title(os.path.basename(p)+"  (cyan: pitch x10)", fontsize=8, loc="left"); a.set_xticks(np.arange(0, len(x)/SR, .25)); a.tick_params(labelsize=6)
    plt.tight_layout(); plt.savefig(sheet, dpi=70)
