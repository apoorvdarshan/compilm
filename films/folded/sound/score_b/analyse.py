"""Measure raw material: pitch, steadiness, level, onsets, spectral shape. Pictures go to look/."""
import sys, numpy as np, librosa, warnings
from pathlib import Path
warnings.filterwarnings("ignore")
HERE = Path(__file__).resolve().parent
for f in sorted((HERE / "raw").glob("*.mp3")):
    y, sr = librosa.load(f, sr=22050, mono=True)
    n = len(y) / sr
    rms = librosa.feature.rms(y=y, frame_length=2048, hop_length=512)[0]
    db = 20 * np.log10(rms + 1e-9)
    env = " ".join(f"{v:.0f}" for v in db[:: max(1, len(db) // 14)])
    cent = librosa.feature.spectral_centroid(y=y, sr=sr)[0].mean()
    if f.stem.startswith("song"):
        t, beats = librosa.beat.beat_track(y=y, sr=sr, units="time", start_bpm=80)
        ch = librosa.feature.chroma_cqt(y=y, sr=sr).mean(1)
        names = "C C# D D# E F F# G G# A A# B".split()
        top = sorted(zip(ch, names), reverse=True)[:7]
        iv = np.diff(beats)
        print(f"{f.stem:14s} {n:5.1f}s bpm {float(np.atleast_1d(t)[0]):.1f} beat iv {iv.mean():.3f}+-{iv.std():.3f} centroid {cent:.0f} chroma " + " ".join(f"{b}:{a:.2f}" for a, b in top))
    else:
        f0, v, p = librosa.pyin(y, fmin=50, fmax=2000, sr=sr, frame_length=4096)
        g = f0[v & (p > .3)] if v is not None else np.array([])
        if len(g) > 5:
            m = np.median(g); sd = np.std(1200 * np.log2(g / m))
            pit = f"{m:7.1f} Hz {librosa.hz_to_note(m, cents=True):8s} sd {sd:5.0f}c voiced {len(g) / len(f0):.2f}"
        else:
            pit = "no pitch"
        print(f"{f.stem:14s} {n:5.1f}s {pit} centroid {cent:.0f}")
    print("    env dB", env)
