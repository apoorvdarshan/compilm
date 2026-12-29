"""check.py [name] [--from f --to f] [--png x.png]: measures the score against its own plan, because nobody here can hear it."""
import argparse, json
import numpy as np, soundfile as sf, parselmouth, pyloudnorm
from scipy import signal, ndimage
import matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
ap = argparse.ArgumentParser(); ap.add_argument("name", nargs="?", default="pick_score_c"); ap.add_argument("--from", dest="a", type=int, default=0)
ap.add_argument("--to", dest="b", type=int, default=1062); ap.add_argument("--png"); ap.add_argument("--stem", default=""); ap.add_argument("--fmax", type=float, default=2500)
a = ap.parse_args()
x, sr = sf.read(f"{a.name}.wav"); F = sr // 24; h = sf.read("stems/hum.wav")[0]
plan = json.load(open("notes.json"))["notes"]
SH = dict(s01=0, s02=60, s03=114, s04=174, s05=246, s06=282, s07=336, s08=444, s09=534, s10=600, s11=666, s12=732, s13=792, s14=888, s15=954, s16=1026, end=1062)
assert len(x) == 1062 * F and sr == 48000
pt = parselmouth.Sound(h.mean(1), sr).to_pitch_ac(time_step=.005, pitch_floor=90, pitch_ceiling=700, voicing_threshold=.35)
f = pt.selected_array["frequency"]; t = pt.xs() * 24; midi = np.where(f > 0, 69 + 12 * np.log2(np.maximum(f, 1) / 440), np.nan)
mom = 20 * np.log10(np.sqrt(ndimage.uniform_filter1d((x ** 2).sum(1), int(.03 * sr)).clip(1e-14)))
N = "C C# D Eb E F F# G Ab A Bb B".split()
bad = 0
print("note   frame -> until     want   got(cents)  onset(ms late)")
for n in plan:
    if n["frame"] < 0 or n["until"] - n["frame"] < 2: continue
    q = (t > n["frame"] + 1) & (t < n["until"] - .5); v = midi[q]; ok = ~np.isnan(v)
    c = (np.nanmedian(v) - n["midi"]) * 100 if ok.any() else np.nan
    near = np.flatnonzero((t > n["frame"] - 4) & (t < n["until"]) & (abs(midi - n["midi"]) < .8)); on = (t[near[0]] - n["frame"]) / 24 * 1000 if len(near) else np.nan
    flag = "  <<" if not (abs(c) < 25) else ""; bad += bool(flag); m = n["midi"]
    print(f"{n['frame']:7.1f} -> {n['until']:7.1f}{' CUT' if n['cut'] else '    '} {N[round(m)%12]}{round(m)//12-1:<2} {c:+6.0f}   {on:+6.0f}   voiced {ok.mean() if len(v) else 0:.2f}{flag}")
print("\nholes after each cut (dB, 30 ms): just before | +1 frame | +2 frames | quietest until the next note")
cuts = sorted({round(n["until"]) for n in plan if n["cut"]})
starts = sorted(n["frame"] for n in plan)
for c in cuts:
    nx = min([s for s in starts if s >= c + 1.5] + [1062]); i = lambda fr: min(len(mom) - 1, int(fr * F))
    print(f"  {c:5d}: {mom[i(c-1)]:6.1f} | {mom[i(c+1)]:6.1f} | {mom[i(c+2)]:6.1f} | {mom[i(c+.7):max(i(c+.7)+1, i(nx-.7))].min():6.1f}   next {nx:.0f}")
d = np.abs(np.diff(x, axis=0)).max(1); hp = np.abs(signal.sosfiltfilt(signal.butter(4, 9000, "highpass", fs=sr, output="sos"), x, axis=0)).max(1)
loc = ndimage.maximum_filter1d(hp, int(.002 * sr)); bg = ndimage.uniform_filter1d(hp, int(.05 * sr)) + 3e-4
k = np.flatnonzero(loc / bg > 14); k = k[np.r_[True, np.diff(k) > sr * .02]] if len(k) else k
print("\npossible clicks at frames:", [(round(float(i / F), 2), round(20 * np.log10(hp[i - 200:i + 200].max()))) for i in k][:30])
m = pyloudnorm.Meter(sr, block_size=.4); names = list(SH)
print("\nloudness by shot (LUFS), peak:")
for s, e in zip(names, names[1:]):
    y = x[SH[s] * F:SH[e] * F]; L = m.integrated_loudness(y); print(f"  {s} {L:6.1f}  {20*np.log10(abs(y).max()+1e-9):6.1f}", end="\n" if int(s[1:]) % 4 == 0 else "")
c = np.corrcoef(x.T)[0, 1]; mono = m.integrated_loudness(np.repeat(x.mean(1, keepdims=True), 2, 1))
print(f"whole {m.integrated_loudness(x):.1f} LUFS, peak {20*np.log10(abs(x).max()):.1f}, L/R corr {c:.2f}, mono fold-down {mono:.1f} LUFS, seam {abs(x[0]-x[-1]).max():.5f}, notes off {bad}")
ph = signal.sosfiltfilt(signal.butter(4, 400, "highpass", fs=sr, output="sos"), x, axis=0); print(f"above 400 Hz (what a phone plays): {m.integrated_loudness(ph):.1f} LUFS")
if a.png:
    y = (sf.read(f"stems/{a.stem}.wav")[0] if a.stem else x)[a.a * F:a.b * F].mean(1)
    fr, tt, Z = signal.stft(y, sr, nperseg=4096, noverlap=4096 - 480); q = fr < a.fmax
    fig, ax = plt.subplots(2, 1, figsize=(26, 11), gridspec_kw={"height_ratios": [4, 1]}, sharex=True)
    ax[0].pcolormesh(tt * 24 + a.a, fr[q], 20 * np.log10(abs(Z[q]) + 1e-7), vmin=-105, vmax=-30, cmap="magma", shading="auto")
    for n in plan: ax[0].plot([n["frame"], n["until"]], [440 * 2 ** ((n["midi"] - 69) / 12)] * 2, "c", lw=1, alpha=.8)
    for c in cuts: ax[0].axvline(c, color="w", lw=.7, ls=":")
    for s, v in SH.items():
        ax[0].axvline(v, color="lime", lw=.8); (a.a <= v < a.b) and ax[0].text(v + .5, a.fmax * .95, s, color="lime")
    ax[1].plot(np.arange(a.a * F, a.b * F, 240) / F, mom[a.a * F:a.b * F:240], lw=.9); ax[1].set_ylim(-75, -5); ax[1].grid(); ax[1].set_xlim(a.a, a.b)
    ax[1].set_xticks(np.arange(a.a, a.b + 1, 24 if a.b - a.a > 400 else 6)); plt.tight_layout(); plt.savefig(a.png, dpi=60)
