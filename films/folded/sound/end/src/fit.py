# decay time and beating of each partial of a real bell, so the same bell can be struck, shaken and un-rung in code
import sys; from pathlib import Path; sys.path.insert(0, str(Path(__file__).parent)); from snd import *
x = read(sys.argv[1]); fs = [float(a) for a in sys.argv[2:]]; t = np.arange(len(x))/SR
i0 = int(np.argmax(np.abs(x) > np.abs(x).max()*.3)); print("strike at", i0/SR)
for f in fs:
    z = x*np.exp(-2j*np.pi*f*t); k = np.hanning(int(SR*.03)); k /= k.sum()
    n = 1<<int(np.ceil(np.log2(len(z)+len(k)))); y = np.fft.ifft(np.fft.fft(z,n)*np.fft.fft(k,n))[len(k)//2:len(k)//2+len(z)]
    a = db(np.abs(y)*2); s = i0+int(.04*SR); fl = np.percentile(a, 5)
    g = a[s:]; e = np.argmax(g < max(fl+8, g[0]-45)) or len(g); tt = np.arange(e)/SR
    p = np.polyfit(tt, g[:e], 1); ph = np.unwrap(np.angle(y[s:s+e])); df = np.polyfit(tt, ph, 1)[0]/2/np.pi
    r = g[:e]-np.polyval(p, tt)
    print(f"{f:7.0f}Hz (true {f+df:8.2f})  level {p[1]:6.1f} dB  T60 {-60/p[0]:5.2f}s  over {e/SR:.2f}s  wobble {np.std(r):.1f} dB")
