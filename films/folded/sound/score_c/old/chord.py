import sys; sys.path.insert(0, '.')
import numpy as np
from scipy import signal
from singer import load, SR
N = "C C# D Eb E F F# G Ab A Bb B".split()
nm = lambda f: (lambda m: f"{N[int(round(m)) % 12]}{int(round(m)) // 12 - 1}{(m - round(m)) * 100:+.0f}")(69 + 12 * np.log2(f / 440))
for p, spans in (("village_1", [(.2, 1.4), (1.7, 2.9), (3.2, 5.4), (6.2, 7.4), (7.7, 8.9), (9.2, 11.4), (15.2, 17.4), (21.2, 23.4), (27.3, 29.2)]), ("village_2", [(4.6, 5.6), (10.6, 11.6)])):
    x = load(f"raw/{p}.mp3")
    for a, b in spans:
        y = x[int(a * SR):int(b * SR)]; X = abs(np.fft.rfft(y * np.hanning(len(y)), 1 << 18)); f = np.fft.rfftfreq(1 << 18, 1 / SR)
        k, _ = signal.find_peaks(X, distance=int(12 / f[1])); k = k[(f[k] > 60) & (f[k] < 700)]; k = k[np.argsort(-X[k])][:9]
        print(p, a, b, [(nm(f[i]), round(20 * np.log10(X[i] / X[k].max()))) for i in sorted(k)])
