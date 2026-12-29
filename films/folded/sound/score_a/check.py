# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "scipy", "soundfile", "matplotlib"]
# ///
"""Measure the score: `uv run check.py folder picture.png`. Levels per shot, peaks, stops, clicks, note pitches. No playback."""
import json, subprocess, sys, re
from pathlib import Path
import numpy as np, soundfile as sf
from scipy import signal as sig
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
P = Path(sys.argv[1]); x, sr = sf.read(P / 'pick.wav'); st = {p.stem: sf.read(p)[0] for p in sorted((P / 'stems').glob('*.wav'))}
S = dict(s01=0, s02=60, s03=114, s04=174, s05=246, s06=282, s07=336, s08=444, s09=534, s10=600, s11=666, s12=732, s13=792, s14=888, s15=954, s16=1026, end=1062)
dB = lambda v: 20 * np.log10(v + 1e-9); rms = lambda a: np.sqrt(np.mean(a ** 2))
print('len', len(x) / sr, len(x), 'sr', sr, 'peak', round(dB(np.abs(x).max()), 2), 'true', round(dB(np.abs(sig.resample_poly(x, 4, 1, axis=0)).max()), 2), 'dc', x.mean(0))
r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', str(P / 'pick.wav'), '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
print(' '.join(re.findall(r'(?:I|LRA):\s+[-\d.]+ \w+', r[-700:])))
k = list(S)
kw = sig.butter(2, 60, 'high', fs=sr, output='sos'); phone = sig.butter(4, 250, 'high', fs=sr, output='sos'); ph = sig.sosfilt(phone, x, axis=0)
print('shot   rms   peak  phone(>250)  centroid  corr | ' + ' '.join(f'{n:>8s}' for n in st))
for a, b in zip(k, k[1:]):
    i, j = S[a] * 2000, S[b] * 2000; y = x[i:j]; X = np.abs(np.fft.rfft(y.mean(1))) ** 2; f = np.fft.rfftfreq(j - i, 1 / sr)
    c = np.corrcoef(y.T)[0, 1] if y.std() else 0
    print(f'{a}  {dB(rms(y)):6.1f} {dB(np.abs(y).max()):6.1f} {dB(rms(ph[i:j])):6.1f}      {(f * X).sum() / X.sum():6.0f}   {c:5.2f} | ' + ' '.join(f'{dB(rms(v[i:j])):8.1f}' for v in st.values()))
e = np.array([rms(x[i:i + 2000]) for i in range(0, len(x), 2000)])
q = np.flatnonzero(e < 10 ** (-70 / 20)); runs = np.split(q, np.flatnonzero(np.diff(q) > 1) + 1) if len(q) else []
print('silent (< -70 dB) frames:', [(int(a[0]), int(a[-1])) for a in runs if len(a)])
hf = sig.sosfilt(sig.butter(4, 11000, 'high', fs=sr, output='sos'), x.mean(1)); he = np.sqrt(sig.oaconvolve(hf ** 2, np.ones(48) / 48, 'same').clip(0)); hp, _ = sig.find_peaks(he, height=max(he.max() * .25, 1e-4), distance=2400)
print('sharpest clicks (frame, dB):', [(round(p / 2000, 1), round(dB(he[p]))) for p in hp][:24])
ev = json.loads((P / 'cues.json').read_text())['events']; off = []
for n in ev:
    if n['midi'] is None or n['stem'] not in ('bells',) or n['what'] in ('eye opens', 'eye', 'half face R'): continue
    y = st['bells'][int((n['t'] + .03) * sr):int((n['t'] + .33) * sr)].mean(1); nf = 1 << 18
    if len(y) < 4000: continue
    X = np.abs(np.fft.rfft(y * np.hanning(len(y)), nf)); f = np.fft.rfftfreq(nf, 1 / sr); f0 = 440 * 2 ** ((n['midi'] - 69) / 12)
    w = np.abs(1200 * np.log2(np.maximum(f, 1) / f0)) < 60; p = np.argmax(X * w); off.append((n['what'], n['frame'], round(1200 * np.log2(f[p] / f0)), round(dB(X[p] / X.max()))))
print('bell notes (what, frame, cents off, dB under strongest):', off)
mel = [n for n in ev if n['stem'] == 'strings' and 'tune' in n['what']]        # is the tune on top of the strings, or buried?
for n in mel:
    nx = min([m['t'] for m in mel if m['t'] > n['t'] + .01] + [n['t'] + .5]); y = st['strings'][int((n['t'] + .02) * sr):int(min(nx, n['t'] + .5) * sr)].mean(1); nf = 1 << 17
    X = np.abs(np.fft.rfft(y * np.hanning(len(y)), nf)) ** 2; f = np.fft.rfftfreq(nf, 1 / sr); lev = lambda m: X[np.abs(1200 * np.log2(np.maximum(f, 1) / (440 * 2 ** ((m - 69) / 12)))) < 45].sum()
    al = {m: lev(m) for m in range(67, 96)}; o = sorted(al, key=al.get, reverse=True)[:4]; print('  tune', n['what'], n['frame'], n['midi'], 'rank among G4..B6:', o.index(n['midi']) + 1 if n['midi'] in o else '>4', 'strongest', o)
fig, ax = plt.subplots(3, 1, figsize=(24, 15), gridspec_kw=dict(height_ratios=[1, 1, 3])); t = np.arange(len(x)) / sr
ax[0].plot(t, x[:, 0], lw=.3); ax[0].plot(t, x[:, 1], lw=.3, alpha=.6); ax[1].plot((np.arange(len(e)) + .5) / 24, dB(e), 'k', lw=1.5)
for n, v in st.items(): ax[1].plot((np.arange(len(e)) + .5) / 24, dB(np.array([rms(v[i:i + 2000]) for i in range(0, len(v), 2000)])), lw=.8, label=n)
ax[1].set_ylim(-80, 0); ax[1].legend(loc='lower left'); ax[2].specgram(x.mean(1) + 1e-9, NFFT=6144, Fs=sr, noverlap=5120, vmin=-140, vmax=-45, cmap='magma'); ax[2].set_yscale('log'); ax[2].set_ylim(50, 10000)
for a in ax:
    a.set_xlim(0, 44.25)
    for n, f in S.items(): a.axvline(f / 24, color='c', lw=.8); 
for n, f in S.items(): ax[0].text(f / 24, ax[0].get_ylim()[1], n)
fig.tight_layout(); fig.savefig(sys.argv[2], dpi=75)
