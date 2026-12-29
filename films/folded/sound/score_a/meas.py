# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "scipy", "soundfile"]
# ///
"""Strongest partials, attack time and decay of every note sample. No playback."""
import sys, io, subprocess, numpy as np, soundfile as sf
from scipy import signal as sig
NN=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']
def nm(f):
    m=69+12*np.log2(f/440); r=round(m); return f"{NN[r%12]}{r//12-1}{(m-r)*100:+.0f}"
for p in sys.argv[1:]:
    b=subprocess.run(['ffmpeg','-v','error','-i',p,'-f','wav','-ar','48000','-c:a','pcm_f32le','-'],capture_output=True).stdout
    x,sr=sf.read(io.BytesIO(b)); m=x.mean(1) if x.ndim==2 else x
    e=np.sqrt(sig.oaconvolve(m**2,np.ones(480)/480,'same')); pk=e.max(); t0=np.argmax(e>.1*pk)/sr; tp=np.argmax(e)/sr
    ed=20*np.log10(e/pk+1e-9); 
    def lev(t): i=int((tp+t)*sr); return ed[min(i,len(ed)-1)]
    s=m[int((tp+.03)*sr):int((tp+1.0)*sr)]; n=1<<18; X=np.abs(np.fft.rfft(s*np.hanning(len(s)),n)); f=np.fft.rfftfreq(n,1/sr)
    q,_=sig.find_peaks(X,distance=200,height=X.max()*.003); q=q[np.argsort(-X[q])][:7]
    print(f"{p.split('/')[-1]:15s} on {t0:.3f} pk {tp:.3f} {20*np.log10(np.abs(x).max()+1e-9):6.1f}dB  -.25/.5/1/2s: {lev(.25):.0f} {lev(.5):.0f} {lev(1):.0f} {lev(2):.0f} | "+"  ".join(f"{f[k]:.0f}({nm(f[k])},{20*np.log10(X[k]/X.max()):.0f})" for k in q))
