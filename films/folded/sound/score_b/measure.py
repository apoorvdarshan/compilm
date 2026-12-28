import numpy as np, librosa, warnings
from scipy.signal import get_window
warnings.filterwarnings("ignore")
def peak(y, sr, lo, hi, n=1 << 18):
    Y = np.abs(np.fft.rfft(y * np.hanning(len(y)), n)); f = np.fft.rfftfreq(n, 1 / sr); k = (f > lo) & (f < hi); i = np.argmax(Y * k)
    return f[i], Y[i]
for nm, lo, hi, a, b in [("glass_rim", 200, 2000, 1.5, 9), ("glass_bow", 300, 2000, 1, 7), ("glass_low", 100, 1000, .6, 5), ("breath_bottle", 60, 300, .4, 2.4), ("violins_a4", 300, 600, .3, 3.8)]:
    y, sr = librosa.load(f"raw/{nm}.mp3", sr=48000, mono=True); s = y[int(a * sr):int(b * sr)]
    f, _ = peak(s, sr, lo, hi)
    parts = [f"{peak(s, sr, c * .97, c * 1.03)[0]:.0f}" for c in (2 * f, 3 * f)]
    print(nm, f"{f:.2f} Hz", librosa.hz_to_note(f, cents=True), "near 2f,3f:", parts, "peak", f"{np.abs(y).max():.2f}")
y, sr = librosa.load("raw/tune_b.mp3", sr=22050, mono=True)
# violin line: strongest 2nd+3rd+4th harmonic sum, 160 ms steps, upper register only
print("tune_b violin line")
last = None
for t in np.arange(2.2, 15.2, .1):
    s = y[int((t - .08) * sr):int((t + .08) * sr)]; Y = np.abs(np.fft.rfft(s * np.hanning(len(s)), 1 << 16)); fr = np.fft.rfftfreq(1 << 16, 1 / sr)
    best = max(range(66, 80), key=lambda m: sum(w * Y[(fr > h * 440 * 2 ** ((m - 69) / 12) * .985) & (fr < h * 440 * 2 ** ((m - 69) / 12) * 1.015)].max() for h, w in ((1, .5), (2, 1), (3, 1.5), (4, 1.5), (5, 1.5))))
    nm = librosa.midi_to_note(best)
    e = 20 * np.log10(np.sqrt((s ** 2).mean()) + 1e-9)
    if nm != last: print(f"  {t:5.2f} {nm}  {e:.0f} dB"); last = nm
o = librosa.onset.onset_detect(y=y, sr=sr, units="time", hop_length=128)
print("onsets", " ".join(f"{x:.2f}" for x in o))
for a, b, c in [(0, 3, "bar0"), (3, 6, "bar1"), (6, 9, "bar2"), (9, 10.5, "bar3a"), (10.5, 12, "bar3b"), (12, 15, "bar4")]:
    ch = librosa.feature.chroma_cqt(y=y[int(a * sr):int(b * sr)], sr=sr).mean(1); N = "C C# D D# E F F# G G# A A# B".split()
    print(c, " ".join(f"{n}{v:.2f}" for v, n in sorted(zip(ch, N), reverse=True)[:5]))
print("tuning cents", 100 * librosa.estimate_tuning(y=y, sr=sr))
