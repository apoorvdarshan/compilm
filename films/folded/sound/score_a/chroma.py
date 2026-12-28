# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "scipy", "soundfile"]
# ///
"""Which notes sound in a recording, in 1 s steps, and how loud. No playback."""
import sys, io, subprocess, numpy as np, soundfile as sf
NN=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']
for p in sys.argv[1:]:
    b=subprocess.run(['ffmpeg','-v','error','-i',p,'-f','wav','-ar','48000','-c:a','pcm_f32le','-'],capture_output=True).stdout
    x,sr=sf.read(io.BytesIO(b)); m=x.mean(1) if x.ndim==2 else x; print('==',p)
    for t in np.arange(0,len(m)/sr-.9,1.):
        s=m[int(t*sr):int((t+1)*sr)]; nf=1<<18; X=np.abs(np.fft.rfft(s*np.hanning(len(s)),nf)); f=np.fft.rfftfreq(nf,1/sr)
        res=[]; Y=X.copy()
        for _ in range(9):                                       # take the strongest harmonic series out, again and again
            best=(0,0,0)
            for q in range(36,90):
                for c in (-30,-15,0,15,30):
                    f0=440*2**((q+c/100-69)/12); v=sum(Y[int(f0*h*nf/sr)-3:int(f0*h*nf/sr)+4].max()/h**.3 for h in range(1,7)); lo=Y[int(f0*nf/sr)-4:int(f0*nf/sr)+5].max()
                    v*= lo>.03*X.max()
                    if v>best[0]: best=(v,q,c)
            if best[0]==0: break
            res.append((best[1],best[2],best[0]))
            f0=440*2**((best[1]+best[2]/100-69)/12)
            for h in range(1,13): k=int(f0*h*nf/sr); w=int(f0*h*.02*nf/sr); Y[max(0,k-w):k+w]*=.15
        top=res[0][2] if res else 1
        print(f"  {t:4.1f}s {20*np.log10(np.sqrt(np.mean(s**2))+1e-9):6.1f} dB  "+' '.join(f"{NN[q%12]}{q//12-1}{c:+d}({20*np.log10(v/top):.0f})" for q,c,v in sorted(res) if v>top*.1))
