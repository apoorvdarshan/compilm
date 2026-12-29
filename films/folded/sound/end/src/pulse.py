# pulse rate and depth of insect recordings: envelope spectrum 3..30 Hz of the loudest band
import sys; from pathlib import Path; sys.path.insert(0, str(Path(__file__).parent)); from snd import *
for f in sys.argv[1:]:
    x = read(f); S = np.abs(np.fft.rfft(x))**2; fr = np.fft.rfftfreq(len(x), 1/SR)
    m = (fr>1500)&(fr<9000); pkf = fr[m][np.argmax(np.convolve(S[m], np.ones(200), "same"))]
    X = np.fft.rfft(x); X[(fr<pkf*.75)|(fr>pkf*1.3)] = 0; b = np.fft.irfft(X, len(x)); e = env(b, 5); e = e/ e.mean()
    E = np.abs(np.fft.rfft((e-e.mean())*np.hanning(len(e))))/len(e)*4; ef = np.fft.rfftfreq(len(e), .005); k=(ef>2.5)&(ef<30)
    p = ef[k][np.argmax(E[k])]
    print(f"{Path(f).stem:18s} band {pkf:6.0f}Hz  strongest pulse {p:5.1f}/s depth {E[k].max():.2f}  1s-level spread {np.std([db(np.sqrt((e[i:i+200]**2).mean())) for i in range(0,len(e)-200,200)]):.1f}dB")
