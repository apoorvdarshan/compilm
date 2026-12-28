"""look at the endings and measure the seam. python src/check.py TAG [1..5]"""
from kit import *
E = json.load(open(HERE / "events.json")); N = E["seam"] * F; tag = sys.argv[1]; which = [int(a) for a in sys.argv[2:]] or [1, 2, 3, 4, 5]
def kw(x):
    f = np.fft.rfftfreq(len(x), 1 / SR); z = np.exp(-2j * np.pi * f / SR)
    h = (1.53512485958697 - 2.69169618940638 * z + 1.19839281085285 * z ** 2) / (1 - 1.69065929318241 * z + .73248077421585 * z ** 2) * (1 - 2 * z + z ** 2) / (1 - 1.99004745483398 * z + .99007225036621 * z ** 2)
    return np.fft.irfft(np.fft.rfft(x, axis=0) * h[:, None], len(x), axis=0)
lufs = lambda k: -.691 + 10 * np.log10((k ** 2).mean(0).sum() + 1e-12)
def oct_(x):
    S = (np.abs(np.fft.rfft(x.mean(1) * np.hanning(len(x)))) ** 2); f = np.fft.rfftfreq(len(x), 1 / SR); return np.array([10 * np.log10(S[(f >= a) & (f < a * 2)].sum() + 1e-9) for a in 125 * 2.0 ** np.arange(7)])
rows = []
for k in which:
    x = read(HERE / f"look/strip_{k}.wav", 2); w = kw(x); a, b = x[:N], x[N:]
    st = lambda i, j: lufs(w[int(i * F):int(j * F)])
    d = np.abs(np.diff(x[N - 480:N + 480], axis=0)).max(1); click = d[479] / (np.percentile(d, 99) + 1e-12)
    ph = filt(x, 350, 9000, 3); m = x.mean(1); mono = 10 * np.log10((m ** 2).mean() / ((x ** 2).mean() + 1e-15) + 1e-12)
    ms = 50; q = int(ms * SR / 1000); L0, L1 = lufs(w[N - q:N]), lufs(w[N:N + q]); jump = np.abs(oct_(x[N - 4800:N]) - oct_(x[N:N + 4800]))
    print(f"\n#{k} integrated {lufs(w[:N]):.1f} LUFS  phone band {lufs(kw(ph)[:N]):.1f}  mono fold {mono:+.1f} dB  peak {db(np.abs(a).max()):.1f}")
    print("   by part (LUFS): before eye %.0f | eye %.0f | ding %.0f | wave1 %.0f | wave2 %.0f | hold %.0f | pinch %.0f | black %.0f | line %.0f | shut %.0f | last 10 f %.0f || s01 first 10 f %.0f | next 20 f %.0f" % tuple(st(*z) for z in ((0, 29), (29, 34), (48, 60), (74, 94), (94, 114), (118, 122), (122, 134), (138, 146), (148, 160), (161, 165), (164, 174), (174, 184), (184, 204))))
    print(f"   seam: level {L0:.1f} -> {L1:.1f} LUFS (50 ms each side), sample step {click:.2f} x the steps around it, octaves differ by {np.round(jump, 0).astype(int)} dB")
    im = spec(x, w=1500, h=300, marks=[E[e] / 24 for e in ("eye", "ding", "wave", "wave_end", "pinch", "black", "shut", "seam")]); bar = np.zeros((26, 1500, 3), np.uint8)
    cv2.putText(bar, f"{k}   eye 30  ding 48  wave 74-114  pinch 124  black 138  shut 162 | seam 174 | s01", (6, 18), 0, .5, (255, 255, 255), 1, cv2.LINE_AA); rows.append(np.vstack([bar, im]))
for i in range(0, len(rows), 3): cv2.imwrite(str(HERE / f"look/ends_{tag}_{i // 3}.png"), np.vstack(rows[i:i + 3]))
