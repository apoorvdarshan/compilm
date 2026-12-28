"""rich.py files... : how much voice is above the fundamental? H2..H10 relative to H1 (median over voiced frames), clarity, pitch range."""
import sys, numpy as np, parselmouth
from singer import load, SR
for p in sys.argv[1:]:
    x = load(p); lo, hi = (60, 330) if "man" in p else (110, 600)
    pt = parselmouth.Sound(x, SR).to_pitch_ac(time_step=.02, pitch_floor=lo, pitch_ceiling=hi, voicing_threshold=.5); f = pt.selected_array["frequency"]; t = pt.xs(); H = []
    for ti, fi in zip(t, f):
        i = int(ti * SR)
        if fi == 0 or i < 2048 or i + 2048 > len(x): continue
        X = abs(np.fft.rfft(x[i - 2048:i + 2048] * np.hanning(4096), 16384)); b = SR / 16384
        H.append([20 * np.log10(X[int(k * fi * .97 / b):int(k * fi * 1.03 / b) + 2].max() + 1e-9) for k in range(1, 11)])
    H = np.array(H); H = H[H[:, 0] > np.percentile(H[:, 0], 30)]; h = H - H[:, :1]
    m = 69 + 12 * np.log2(f[f > 0] / 440)
    hn = parselmouth.Sound(x, SR).to_harmonicity_cc(.02, lo).values; hn = hn[hn > -100]
    print(f"{p.split('/')[-1]:16s} voiced {np.mean(f>0):.2f}  midi {np.percentile(m,5):.1f}..{np.percentile(m,95):.1f}  HNR {np.median(hn):4.1f}  H2..H10 {np.round(np.median(h,0)[1:]).astype(int)}")
