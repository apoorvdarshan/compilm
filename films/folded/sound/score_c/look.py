"""look.py a.mp3 [b.mp3 ...] --out x.png : see a hum, since nobody here can hear it.
Spectrogram 0-6 kHz with Praat's pitch on top, level below; prints notes, clarity (HNR), floor and stereo width."""
import argparse, subprocess, numpy as np, parselmouth
from scipy import signal
import matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
ap = argparse.ArgumentParser(); ap.add_argument("files", nargs="+"); ap.add_argument("--out", required=True)
ap.add_argument("--lo", type=float, default=90); ap.add_argument("--hi", type=float, default=700); ap.add_argument("--fmax", type=float, default=6000)
ap.add_argument("--from", dest="a", type=float, default=0); ap.add_argument("--to", dest="b", type=float, default=0); ap.add_argument("--quiet", action="store_true")
a = ap.parse_args(); SR = 44100
def load(p):
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"], capture_output=True).stdout
    return np.frombuffer(r, "<f4").reshape(-1, 2).astype(float)
N = "C C# D Eb E F F# G Ab A Bb B".split()
name = lambda m: f"{N[int(round(m)) % 12]}{int(round(m)) // 12 - 1}{(m - round(m)) * 100:+.0f}"
fig, ax = plt.subplots(2 * len(a.files), 1, figsize=(22, 6.4 * len(a.files)), gridspec_kw={"height_ratios": [4, 1] * len(a.files)}, squeeze=False)
for k, p in enumerate(a.files):
    x = load(p); x = x[int(a.a * SR):int(a.b * SR) if a.b else None]; m = x.mean(1); s = (x[:, 0] - x[:, 1]) / 2
    snd = parselmouth.Sound(m, SR); pt = snd.to_pitch_ac(time_step=.005, pitch_floor=a.lo, pitch_ceiling=a.hi, voicing_threshold=.5)
    f = pt.selected_array["frequency"]; t = pt.xs(); h = snd.to_harmonicity_cc(.01, a.lo); hv = h.values[h.values > -100]
    lev = 20 * np.log10(np.sqrt(signal.fftconvolve(m ** 2, np.ones(2205) / 2205, "same").clip(1e-14)))
    print(f"\n== {p}  {len(m)/SR:.2f}s  peak {20*np.log10(abs(x).max()+1e-9):.1f}  rms {20*np.log10(m.std()+1e-9):.1f}  floor(5%) {np.percentile(lev,5):.1f}  side/mid {20*np.log10((s.std()+1e-9)/m.std()):.1f} dB  HNR med {np.median(hv):.1f}  voiced {np.mean(f>0):.2f}")
    midi = np.where(f > 0, 69 + 12 * np.log2(np.maximum(f, 1) / 440), np.nan); i = 0; out = []
    while i < len(midi):
        if np.isnan(midi[i]): i += 1; continue
        j = i + 1
        while j < len(midi) and not np.isnan(midi[j]) and abs(midi[j] - np.median(midi[max(i, j - 30):j])) < .7: j += 1
        if j - i >= 24:
            q = midi[i:j]; out.append(f"{t[i]:.2f}+{(j-i)*.005:.2f} {name(np.median(q))} sd{np.std(q)*100:.0f} {np.mean(lev[(t[i:j]*SR).astype(int).clip(0,len(lev)-1)]):.0f}dB")
        i = j
    if not a.quiet: print("  " + " | ".join(out))
    F, T, Z = signal.stft(m, SR, nperseg=4096, noverlap=4096 - 512); Q = F <= a.fmax
    A = ax[2 * k][0]; A.pcolormesh(T, F[Q], 20 * np.log10(abs(Z[Q]) + 1e-7), vmin=-105, vmax=-25, cmap="magma", shading="auto"); A.plot(t, np.where(f > 0, f, np.nan), "c.", ms=2); A.set_title(p.split("/")[-1]); A.set_xticks(np.arange(0, len(m) / SR, max(1, round(len(m)/SR/40))))
    B = ax[2 * k + 1][0]; B.plot(np.arange(0, len(lev), 441) / SR, lev[::441], lw=.8); B.set_ylim(-80, 0); B.set_xlim(0, len(m) / SR); B.grid()
plt.tight_layout(); plt.savefig(a.out, dpi=55)
