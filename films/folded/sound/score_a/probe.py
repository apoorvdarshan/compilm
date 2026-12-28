# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "scipy", "soundfile", "matplotlib"]
# ///
"""Look at source recordings: spectrogram, note onsets, pitch in cents against A=440. No playback."""
import sys, numpy as np, soundfile as sf, subprocess, io
from scipy import signal as sig
import matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
NN=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']
def load(p):
    b=subprocess.run(['ffmpeg','-v','error','-i',p,'-f','wav','-ar','48000','-c:a','pcm_f32le','-'],capture_output=True).stdout
    x,sr=sf.read(io.BytesIO(b)); return x if x.ndim==2 else np.stack([x,x],1)
def f0(x,sr=48000,lo=60,hi=3000):
    n=1<<17; X=np.abs(np.fft.rfft(x*np.hanning(len(x)),n)); f=np.fft.rfftfreq(n,1/sr)
    best=(0,0)
    for m in np.arange(36,103,.05):
        fr=440*2**((m-69)/12)
        s=sum(X[int(round(fr*h*n/sr))]*w for h,w in ((1,1.),(2,.6),(3,.45),(4,.3)) if fr*h<sr/2-10)
        s-=.5*sum(X[int(round(fr*h*n/sr))] for h in (.5,1.5))
        if s>best[0]: best=(s,m)
    return best[1]
def name(m): r=int(round(m)); return f"{NN[r%12]}{r//12-1}{(m-r)*100:+.0f}c"
for p in sys.argv[2:]:
    x=load(p); m=x.mean(1); n=len(m)
    e=np.array([np.sqrt(np.mean(m[i:i+960]**2)) for i in range(0,n-960,480)]); ed=20*np.log10(e+1e-7)
    d=np.maximum(0,ed[4:]-ed[:-4]); pk,_=sig.find_peaks(d,height=6,distance=20)
    print(p, f"{n/48000:.2f}s peak {20*np.log10(np.abs(x).max()+1e-9):.1f} side/mid {20*np.log10((x[:,0]-x[:,1]).std()/(x[:,0]+x[:,1]).std()+1e-6):.1f}")
    on=[(k+2)*.01 for k in pk]; on=on or [0.]
    for a,b in zip(on,on[1:]+[n/48000]):
        s=m[int((a+.08)*48000):int(min(b,a+1.6)*48000)]
        if len(s)>9600: print(f"  {a:6.2f}-{b:6.2f}  {name(f0(s))}  {20*np.log10(np.sqrt(np.mean(s**2))+1e-9):.1f} dB")
    fig,ax=plt.subplots(figsize=(18,6)); ax.specgram(m,NFFT=4096,Fs=48000,noverlap=3072,vmin=-140,vmax=-40,cmap='magma'); ax.set_ylim(40,9000); ax.set_yscale('log'); ax.set_title(p); fig.tight_layout(); fig.savefig(sys.argv[1]+p.split('/')[-1]+'.png',dpi=70); plt.close(fig)
