"""check.py name: picture and numbers of the finished score, since nobody here can hear it. Writes look/<name>.png"""
import sys, json, numpy as np, soundfile as sf, cv2
from pathlib import Path
from scipy import signal, ndimage
H = Path(__file__).resolve().parent; name = sys.argv[1]; SR, PF = 48000, 2000
SHOT = dict(s01=0, s02=60, s03=114, s04=174, s05=246, s06=282, s07=336, s08=444, s09=534, s10=600, s11=666, s12=732, s13=792, s14=888, s15=954, s16=1026, end=1062)
x, sr = sf.read(H / f"{name}.wav"); assert sr == SR and x.shape == (1062 * PF, 2), x.shape
st = {k: sf.read(H / "stems" / f"{k}.wav")[0] for k in ("glass", "breath", "sub", "radio")}
def kw(y):
    y = signal.lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585], y, axis=0)
    return signal.lfilter([1, -2, 1], [1, -1.99004745483398, .99007225036621], y, axis=0)
lu = lambda y: -.691 + 10 * np.log10((kw(y) ** 2).mean(0).sum() + 1e-12)
hp = signal.butter(4, 300, "highpass", fs=SR, output="sos")
db = lambda v: 20 * np.log10(np.sqrt((v ** 2).mean()) + 1e-9)
print("shot    LUFS | phone(>300Hz) | " + " ".join(f"{k:>7s}" for k in st) + " | L/R corr | peak")
ks = list(SHOT)
for a, b in zip(ks, ks[1:]):
    s = slice(SHOT[a] * PF, SHOT[b] * PF); y = x[s]
    c = np.corrcoef(y.T)[0, 1] if y.std() > 1e-6 else 1
    print(f"{a}  {lu(y):7.1f} | {db(signal.sosfilt(hp, y, axis=0)):13.1f} | " + " ".join(f"{lu(v[s]):7.1f}" for v in st.values()) + f" | {c:8.2f} | {20*np.log10(np.abs(y).max()+1e-9):5.1f}")
mo = x.mean(1, keepdims=True).repeat(2, 1); print("mono minus stereo, LU per shot:", " ".join(f"{a} {lu(mo[SHOT[a]*PF:SHOT[b]*PF]) - lu(x[SHOT[a]*PF:SHOT[b]*PF]):+.1f}" for a, b in zip(ks, ks[1:])))
C = json.loads((H / "cues.json").read_text()); fo = [C["flap"], *C["unfold"], *C["sky_folds"], *C["commuters"], *C["wrong"], C["grip"], C["wrist_tip"], C["face_slip"], *C["room"], C["title_shut"]]
print("low notes: frame, all / above 200 Hz, dB over the first 150 ms:", " ".join(f"{a}:{db(st['sub'][a*PF:a*PF+7200]):.0f}/{db(signal.sosfilt(signal.butter(4, 200, 'highpass', fs=SR, output='sos'), st['sub'], axis=0)[a*PF:a*PF+7200]):.0f}" for a in fo))
# momentary (400 ms) loudness curve
w = int(.4 * SR); k = (kw(x) ** 2).sum(1); m = -.691 + 10 * np.log10(ndimage.uniform_filter1d(k, w) + 1e-12)
gate = m[::4800]; ok = gate[gate > -70]; r = 10 * np.log10((10 ** (ok / 10)).mean()) - 10; I = 10 * np.log10((10 ** (ok[ok > r] / 10)).mean())
print(f"integrated about {I:.1f} LUFS, loudest 400 ms {m.max():.1f} at frame {m.argmax() / PF:.0f}, max peak {20*np.log10(np.abs(x).max()):.2f} dBFS, DC {x.mean(0)}")
# clicks: very short broadband jumps, listed with frame
hf = signal.sosfilt(signal.butter(4, 9000, "highpass", fs=SR, output="sos"), x.sum(1)); e = np.abs(hf); loc = ndimage.maximum_filter1d(e, 4000)
pk = np.where((e == loc) & (e > 10 ** (-42 / 20)))[0]; print("possible clicks (frame, dB >9k):", [(round(p / PF, 1), round(20 * np.log10(e[p]))) for p in pk][:30])
# frames with true silence
fr = np.sqrt((x.reshape(1062, PF, 2) ** 2).mean((1, 2))); q = np.where(fr < 10 ** (-75 / 20))[0]
runs = np.split(q, np.where(np.diff(q) > 1)[0] + 1) if len(q) else []; print("silence:", [(int(r[0]), int(r[-1])) for r in runs])
# picture
W = 2124; rows = []
f = np.geomspace(30, 12000, 420)
def spec(y, floor=-95):
    F, T, S = signal.stft(y, SR, nperseg=8192, noverlap=8192 - 1000); S = np.abs(S) ; im = np.stack([np.interp(f, F, S[:, i]) for i in range(S.shape[1])], 1)
    d = 20 * np.log10(im + 1e-9); im = np.clip((d - floor) / -floor * 1.6, 0, 1); im = cv2.resize((im[::-1] * 255).astype(np.uint8), (W, 420), interpolation=cv2.INTER_AREA)
    return cv2.applyColorMap(im, cv2.COLORMAP_INFERNO)
im = spec(x.mean(1))
for fz in (55, 110, 220, 440, 659, 880, 1760, 3520, 7040):
    yy = 420 - int(np.searchsorted(f, fz)); cv2.putText(im, str(fz), (2, yy + 4), 0, .35, (255, 255, 255), 1)
lv = np.zeros((260, W, 3), np.uint8); cols = dict(glass=(255, 200, 80), breath=(200, 200, 200), sub=(80, 80, 255), radio=(80, 220, 120))
for g in range(-70, 0, 10): yy = int(-g / 80 * 260); cv2.line(lv, (0, yy), (W, yy), (45, 45, 45), 1); cv2.putText(lv, str(g), (2, yy - 2), 0, .35, (120, 120, 120), 1)
for k, v in st.items():
    e = np.sqrt((v.reshape(1062, PF, 2) ** 2).mean((1, 2))); y = np.clip(-20 * np.log10(e + 1e-9) / 80 * 260, 0, 259)
    cv2.polylines(lv, [np.stack([np.arange(1062) * 2, y], 1).astype(np.int32)], False, cols[k], 1, cv2.LINE_AA); cv2.putText(lv, k, (60 + 90 * list(st).index(k), 14), 0, .45, cols[k], 1)
out = np.vstack([im, lv])
for n_, fr_ in SHOT.items(): cv2.line(out, (fr_ * 2, 0), (fr_ * 2, 680), (150, 150, 60), 1); cv2.putText(out, n_, (fr_ * 2 + 3, 672), 0, .42, (180, 220, 180), 1)
(H / "look").mkdir(exist_ok=True); cv2.imwrite(str(H / "look" / f"{name}.png"), out)
