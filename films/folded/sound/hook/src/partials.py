"""strongest steady partials and their decay times. usage: partials.py a.mp3 [start_s] [len_s]"""
import sys, numpy as np
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent)); import snd
p = sys.argv[1]; a = float(sys.argv[2]) if len(sys.argv) > 2 else .08; L = float(sys.argv[3]) if len(sys.argv) > 3 else 1.
x = snd.read(p); s = x[int(a*snd.SR):int((a+L)*snd.SR)]; n = 1 << 18
S = np.abs(np.fft.rfft(s*np.hanning(len(s)), n)); f = np.fft.rfftfreq(n, 1/snd.SR); S[f < 80] = 0
top = S.max(); out = []
while len(out) < 9:
    i = S.argmax(); out.append((f[i], snd.db(S[i]/top))); S[(f > f[i]*.97) & (f < f[i]*1.03)] = 0
note = lambda h: ["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"][round(69+12*np.log2(h/440)) % 12] + str(round(69+12*np.log2(h/440))//12-1) + f"{100*(69+12*np.log2(h/440)-round(69+12*np.log2(h/440))):+.0f}"
print(Path(p).stem, "  ".join(f"{h:.0f}Hz({note(h)}) {d:.0f}dB" for h, d in out))
