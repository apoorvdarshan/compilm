import sys; from pathlib import Path; sys.path.insert(0, str(Path(__file__).parent)); from snd import *
for f in sys.argv[1:]:
    x = read(f); print("==", f)
    for t in (0.15, 0.8, 1.8):
        s = x[int(t*SR):int((t+.6)*SR)]; 
        if len(s) < 1000: continue
        S = np.abs(np.fft.rfft(s*np.hanning(len(s)), 1<<18)); fr = np.fft.rfftfreq(1<<18, 1/SR); D = db(S/len(s)*4)
        out = []; T = S.copy()
        for _ in range(9):
            i = int(np.argmax(T)); out.append((fr[i], D[i])); T[max(0,i-140):i+140] = 0
        print(f" t{t}: " + "  ".join(f"{a:.0f}Hz {b:.0f}" for a, b in sorted(out)))
