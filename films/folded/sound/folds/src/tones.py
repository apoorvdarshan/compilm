"""Is anything ringing? Highest narrow peak above the smoothed spectrum, 8-110 ms after the snap. Real wall snap for scale; a sine as a known fail."""
from build import *
def tone(g):
    S = db(np.abs(np.fft.rfft(g * np.hanning(len(g)), 1 << 15))); f = np.fft.rfftfreq(1 << 15, 1 / SR); k = (f > 60) & (f < 9000); S, f = S[k], f[k]
    w = np.array([S[(f > a / 1.5) & (f < a * 1.5)].mean() for a in f[::4]]); d = S[::4] - w; i = int(np.argmax(d)); return round(float(d[i]), 1), round(float(f[::4][i]))
a, b = int(.008 * SR), int(.11 * SR); t = np.arange(b) / SR
w = read(RAW / "wall_a.mp3"); i = int(2.55 * SR) + int(np.argmax(np.abs(w[int(2.55 * SR):int(2.8 * SR)]))); print("real wall snap", tone(w[i + a:i + b]), "| sine 200 Hz decaying", tone((np.sin(2 * np.pi * 200 * t) * np.exp(-t / .03))[a:b]))
for s, v in SIZES.items():
    x = read(OUT / f"pick_{s}_{v[0]}.wav"); i = v[1] * FR; print(s, v[0], tone(x[i + a:i + b]))
