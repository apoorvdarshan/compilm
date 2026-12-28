"""transcribe.py file.mp3 [from to]: the top melody line as notes with times (salience on harmonics, not hearing)."""
import sys, numpy as np, librosa, warnings
warnings.filterwarnings("ignore")
f = sys.argv[1]; t0 = float(sys.argv[2]) if len(sys.argv) > 2 else 0; t1 = float(sys.argv[3]) if len(sys.argv) > 3 else None
y, sr = librosa.load(f, sr=22050, mono=True, offset=t0, duration=None if t1 is None else t1 - t0)
hop = 256
S = np.abs(librosa.stft(y, n_fft=4096, hop_length=hop)); fr = librosa.fft_frequencies(sr=sr, n_fft=4096)
sal = librosa.salience(S, freqs=fr, harmonics=[1, 2, 3, 4, 5], weights=[1, .8, .7, .5, .4], fill_value=0)
notes = np.arange(57, 87)  # A3..D6
P = np.stack([np.sqrt(np.array([np.interp(librosa.midi_to_hz(m + d), fr, sal[:, k]) for d in (-.25, 0, .25)]).max(0)) if False else 0 for k in range(1) for m in [0]]) if False else None
M = np.stack([np.max([sal[np.argmin(abs(fr - librosa.midi_to_hz(m + d)))] for d in (-.3, 0, .3)], 0) for m in notes])
M = M / (M.max() + 1e-9)
# Viterbi: stay on a note unless another is clearly stronger; favour the upper voice a little
L = np.log(M + 1e-4) + 0.03 * (notes - 57)[:, None]
stay, move = 0.0, -2.2
D = L[:, 0].copy(); B = []
for k in range(1, L.shape[1]):
    best = np.argmax(D); d2 = np.where(D + stay >= D[best] + move, D + stay, D[best] + move)
    B.append(np.where(D + stay >= D[best] + move, np.arange(len(D)), best)); D = d2 + L[:, k]
path = [int(np.argmax(D))]
for b in B[::-1]: path.append(int(b[path[-1]]))
path = path[::-1]
s = 0; out = []
for k in range(1, len(path) + 1):
    if k == len(path) or path[k] != path[s]:
        a, b = s * hop / sr + t0, k * hop / sr + t0
        if b - a > .09: out.append(f"{a:6.2f}-{b:5.2f} {librosa.midi_to_note(int(notes[path[s]]))}")
        s = k
print(f); print("  " + "\n  ".join(out))
