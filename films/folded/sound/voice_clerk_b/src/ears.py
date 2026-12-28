"""Measure and draw what cannot be heard: finds segments, pitch, voicing, brightness; draws a spectrogram with pitch line.
uv run --with numpy --with scipy --with pillow python src/ears.py out.png file [file...]"""
import sys, subprocess, numpy as np
from pathlib import Path
from PIL import Image, ImageDraw
from scipy.signal import stft
SR = 48000
def load(p, ch=1):
    r = subprocess.run(["ffmpeg","-v","error","-i",str(p),"-f","f32le","-ac",str(ch),"-ar",str(SR),"-"],capture_output=True,check=True).stdout
    a = np.frombuffer(r, np.float32).astype(np.float64)
    return a if ch == 1 else a.reshape(-1, ch)
db = lambda x: 20*np.log10(np.maximum(x, 1e-7))
def feats(x, hop=480, win=1920):
    n = max(1, (len(x)-win)//hop+1); rms=np.zeros(n); f0=np.zeros(n); vo=np.zeros(n); cen=np.zeros(n)
    w = np.hanning(win); fr = np.fft.rfftfreq(win, 1/SR)
    wa = np.fft.irfft(np.abs(np.fft.rfft(w, 2*win))**2)[:win]
    lo, hi = int(SR/520), int(SR/95)
    for i in range(n):
        s = x[i*hop:i*hop+win]; rms[i] = np.sqrt(np.mean(s**2)+1e-14)
        s = s - s.mean(); S = np.abs(np.fft.rfft(s*w)); P = S**2
        cen[i] = (fr[4:]*P[4:]).sum()/(P[4:].sum()+1e-20)
        ac = np.fft.irfft(np.abs(np.fft.rfft(s*w, 2*win))**2)[:win]
        ac = ac/(wa+1e-9*wa[0]); ac = ac/(ac[0]+1e-20)
        seg = ac[lo:hi]; k = int(np.argmax(seg))
        # prefer the shortest lag that is nearly as good (avoid octave-down errors)
        for j in range(1, len(seg)-1):
            if seg[j] > 0.9*seg[k] and seg[j] >= seg[j-1] and seg[j] >= seg[j+1]: k = j; break
        f0[i] = SR/(lo+k); vo[i] = seg[k]
    return rms, f0, vo, cen
def segments(rms, gate=-52, gap=18, minlen=6):
    on = db(rms) > gate; seg = []; i = 0
    while i < len(on):
        if on[i]:
            j = i; miss = 0; k = i
            while k < len(on) and miss <= gap:
                if on[k]: j = k; miss = 0
                else: miss += 1
                k += 1
            if j-i >= minlen: seg.append((i, j+1))
            i = k
        else: i += 1
    return seg
def report(p, gate=-52, gap=18):
    x = load(p); rms, f0, vo, cen = feats(x); out = []
    print(f"== {p}  {len(x)/SR:.2f}s  peak {db(np.abs(x).max()):.1f}  floor {np.percentile(db(rms),5):.0f}")
    for a, b in segments(rms, gate, gap):
        v = (vo[a:b] > .6); m = np.where(v)[0]; r = db(rms[a:b])
        t = f"voiced {v.mean():.0%}"
        if len(m) > 4:
            f = f0[a:b][m]; k = max(2, len(f)//4)
            t += f"  f0 med {np.median(f):.0f}  start {np.median(f[:k]):.0f} end {np.median(f[-k:]):.0f} max {np.percentile(f,95):.0f}  clear {np.median(vo[a:b][m]):.2f}"
        print(f"  {a/100:6.2f}-{b/100:6.2f} ({(b-a)/100:.2f}s) lvl {r.max():.0f} avg {10*np.log10(np.mean(rms[a:b]**2)):.0f}  bright {np.average(cen[a:b],weights=rms[a:b]):.0f}Hz  {t}")
        out.append((a/100, b/100))
    return x, rms, f0, vo, out
def picture(items, out, W=1800, H=230, tmax=None):
    im = Image.new("RGB", (W, (H+22)*len(items)), "white"); d = ImageDraw.Draw(im)
    for n, (p, x, rms, f0, vo) in enumerate(items):
        T = tmax or len(x)/SR; y0 = n*(H+22)+20
        f, t, Z = stft(x, SR, nperseg=1536, noverlap=1536-384, nfft=4096)
        Z = db(np.abs(Z)); mel = lambda q: 2595*np.log10(1+q/700)
        ys = np.linspace(mel(60), mel(14000), H)[::-1]; idx = np.clip((700*(10**(ys/2595)-1)/(f[1])).astype(int), 0, len(f)-1)
        tw = int(W*min(1, len(x)/SR/T)); xi = np.linspace(0, len(t)-1, tw).astype(int)
        g = np.clip((Z[np.ix_(idx, xi)]+105)/75, 0, 1); g = (255*(1-g)).astype(np.uint8)
        im.paste(Image.fromarray(np.dstack([g, g, np.minimum(255, g.astype(int)+12).astype(np.uint8)])), (0, y0))
        for i in range(len(f0)):
            if vo[i] > .6 and db(rms[i]) > -55:
                X = i/100/T*W+W*.02/T; Y = y0+np.interp(mel(f0[i]), ys[::-1], np.arange(H)[::-1]); d.rectangle([X-1, Y-1, X+1, Y+1], fill=(230, 40, 20))
            if i: 
                q = lambda k: y0+H-1-np.clip((db(rms[k])+70)/60, 0, 1)*(H-1)
                d.line([(i-1)/100/T*W, q(i-1), i/100/T*W, q(i)], fill=(20, 120, 220))
        d.text((4, y0-16), f"{p}  {len(x)/SR:.2f}s", fill="black")
        for s in np.arange(0, T, .5 if T < 12 else 1): d.line([s/T*W, y0, s/T*W, y0+(8 if s % 1 == 0 else 4)], fill=(200, 0, 120))
    im.save(out)
if __name__ == "__main__":
    a = sys.argv[1:]; gate = -52; gap = 18
    if a[0] == "-g": gate = float(a[1]); a = a[2:]
    if a[0] == "-j": gap = int(a[1]); a = a[2:]
    it = []
    for p in a[1:]:
        x, rms, f0, vo, _ = report(p, gate, gap); it.append((Path(p).name, x, rms, f0, vo))
    picture(it, a[0])
