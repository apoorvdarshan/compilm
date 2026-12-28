# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy==2.5.5", "scipy==1.18.1", "soundfile==0.14.0", "pyloudnorm==0.2.0"]
# ///
"""Measures what nobody has heard: length, the dead stop, the loop seam, clicks, mono, phone speaker, room for the voice."""
import sys
from pathlib import Path
import numpy as np, soundfile as sf, pyloudnorm
from scipy import signal
H = Path(__file__).resolve().parent
SR, PF = 48000, 2000
STOP = int(sys.argv[1]) if len(sys.argv) > 1 else 444
db = lambda x: 20 * np.log10(np.sqrt((np.asarray(x) ** 2).mean()) + 1e-9)
sos = lambda k, f, o=4: signal.butter(o, f, k, fs=SR, output='sos')
fr = lambda x, a, b: x[int(a * PF):int(b * PF)]
for name in ('pick_bed', 'pick_bed_empty', 'pick_bed_return'):
    x, sr = sf.read(H / f'{name}.wav')
    m = x.mean(1)
    print(f'\n{name}: {len(x)} samples = {len(x) / PF:.3f} frames, {sr} Hz, dc {abs(x.mean()):.1e}')
    s = STOP * PF
    print(f'  stop: 200 ms before {db(x[s - 9600:s]):.1f} dBFS | last ms {db(x[s - 48:s]):.1f} | first 200 ms after {db(x[s:s + 9600]):.1f} | next second {db(x[s + 9600:s + 57600]):.1f}')
    d = np.abs(np.diff(m))
    big = np.argsort(d)[-3:]
    print(f'  largest sample step {d.max():.4f} at frames {sorted(round(float(b) / PF, 2) for b in big)}; at the seam {abs(m[0] - m[-1]):.4f} (99.9 % of steps are below {np.quantile(d, .999):.4f})')
    print(f'  seam level: last 100 ms {db(x[-4800:]):.1f}, first 100 ms {db(x[:4800]):.1f}')
    phone = signal.sosfilt(sos('highpass', 500), m)
    print('  per shot, full / phone speaker:', ' '.join(f's{i + 1:02d} {db(fr(x, a, b)):.0f}/{db(fr(phone, a, b)):.0f}' for i, (a, b) in enumerate(zip(*[(0, 60, 114, 174, 246, 282, 336, 444, 534, 600, 666, 732, 792, 888, 954, 1026), (60, 114, 174, 246, 282, 336, 444, 534, 600, 666, 732, 792, 888, 954, 1026, 1062)]))))
    print(f'  mono loses {db(fr(x, 0, STOP)) - db(fr(m, 0, STOP)):.1f} dB; side/mid evening {db(fr(x[:, 0] - x[:, 1], 0, STOP)) - db(fr(x.sum(1), 0, STOP)):.1f} dB, silence {db(fr(x[:, 0] - x[:, 1], STOP, 1020)) - db(fr(x.sum(1), STOP, 1020)):.1f} dB')
    v = signal.sosfilt(sos('bandpass', (300, 4000)), m)
    print(f'  where his voice sits (300-4000 Hz) in s07: {db(fr(v, 344, 430)):.1f} dBFS')
x, _ = sf.read(H / 'stems/crossing.wav')
e = np.abs(signal.hilbert(x.mean(1))); e = signal.sosfiltfilt(sos('lowpass', 25, 2), e)
pk, _ = signal.find_peaks(e, distance=int(.3 * SR), height=e.max() * .15)
print('\ncrossing: strokes', len(pk), 'beat', np.round(np.diff(pk).mean() / SR, 4), 's, depth between strokes',
      round(float(np.median([20 * np.log10(e[p] / e[p:p + int(.44 * SR)].min()) for p in pk[:-1]])), 1), 'dB, last stroke at frame', round(pk[-1] / PF, 2))
x, _ = sf.read(H / 'stems/higurashi.wav')
e = np.abs(signal.hilbert(x.mean(1)))[:int(2.5 * SR)]; e = signal.sosfiltfilt(sos('lowpass', 30, 2), e)
S = np.abs(np.fft.rfft(e - e.mean(), 1 << 19)); f = np.fft.rfftfreq(1 << 19, 1 / SR); k = (f > 2) & (f < 20)
print('higurashi: syllables a second in the opening call', round(float(f[k][S[k].argmax()]), 2))
