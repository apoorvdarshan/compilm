"""Measure sounds nobody can hear. usage: measure.py out.png a.mp3 b.wav ...
Prints every event (onset, peak, attack, -20/-40 dB decay, spectral centroid, tonality, band balance) and draws spectrograms."""
import sys, subprocess, numpy as np
from scipy.signal import stft
from PIL import Image, ImageDraw
SR=48000
def load(p):
    r=subprocess.run(["ffmpeg","-v","error","-i",p,"-f","f32le","-ac","2","-ar",str(SR),"-"],capture_output=True,check=True).stdout
    return np.frombuffer(r,np.float32).reshape(-1,2).astype(np.float64)
def db(x): return 20*np.log10(np.maximum(x,1e-7))
def env(m,ms=2):
    n=int(SR*ms/1000); k=len(m)//n
    return np.sqrt((m[:k*n].reshape(k,n)**2).mean(1)),n
def events(m,gap=.12,rel=30,rise=12):
    """onsets: short-term level jumps `rise` dB over the median of the previous 60 ms and lies within `rel` dB of the loudest"""
    e,n=env(m); d=db(e); top=d.max(); out=[]; last=-9e9
    for i in range(1,len(d)):
        prev=np.median(d[max(0,i-30):i]) if i>3 else -100
        if d[i]>top-rel and d[i]-prev>rise and (i-last)*n/SR>gap:
            out.append(i); last=i
        elif d[i]>top-rel and out and (i-last)*n/SR<=gap: pass
    return out,d,n
def feat(m,a,b):
    seg=m[a:b]; pk=np.abs(seg).max(); ip=int(np.abs(seg).argmax())
    e,n=env(seg,1); d=db(e); i0=d.argmax(); t10=next((i for i in range(i0,-1,-1) if d[i]<d[i0]-20),0)
    dec=lambda x: next((i for i in range(i0,len(d)) if d[i:i+8].max()<d[i0]-x),len(d))-i0
    w=seg[max(0,ip-240):ip+int(.12*SR)]; F=np.abs(np.fft.rfft(w*np.hanning(len(w)),16384))**2; f=np.fft.rfftfreq(16384,1/SR)
    c=(F*f).sum()/F.sum(); B=[(0,120),(120,500),(500,2000),(2000,6000),(6000,20000)]
    bb=[10*np.log10(F[(f>=l)&(f<h)].sum()/F.sum()+1e-9) for l,h in B]
    r=(f>150)&(f<9000); S=F[r]; ton=10*np.log10(S.max()/np.exp(np.log(S+1e-20).mean())); pf=f[r][S.argmax()]
    return dict(pk=db(pk),att=i0-t10,d20=dec(20),d40=dec(40),cen=c,ton=ton,pf=pf,bb=bb)
def report(p,quiet=False):
    x=load(p); m=x.mean(1); ev,d,n=events(m)
    s=f"\n{p.split('/')[-1]}  {len(m)/SR:.2f}s peak {db(np.abs(x).max()):.1f} floor {np.percentile(d,5):.0f} dB  L/R corr {np.corrcoef(x.T)[0,1]:.2f}"
    print(s)
    if quiet: return x,ev,n
    for j,i in enumerate(ev[:14]):
        a=max(0,i*n-int(.01*SR)); b=min(len(m),(ev[j+1]*n if j+1<len(ev) else len(m)))
        f=feat(m,a,b)
        print(f"  {i*n/SR:5.2f}s pk {f['pk']:6.1f} att {f['att']:3d}ms d20 {f['d20']:4d} d40 {f['d40']:4d}ms cen {f['cen']:6.0f} ton {f['ton']:4.0f}dB@{f['pf']:5.0f} bands "+" ".join(f"{v:4.0f}" for v in f['bb']))
    return x,ev,n
def draw(files,out,W=900,H=170,cols=2):
    rows=(len(files)+cols-1)//cols; im=Image.new("RGB",(W*cols,(H+60)*rows),(18,18,22)); dr=ImageDraw.Draw(im)
    for k,p in enumerate(files):
        x=load(p); m=x.mean(1); X0=(k%cols)*W; Y0=(k//cols)*(H+60)
        f,t,Z=stft(m,SR,nperseg=1024,noverlap=1024-max(64,len(m)//(W-10)),boundary=None); S=db(np.abs(Z)); S-=S.max()
        fq=np.geomspace(60,20000,H); idx=np.clip((fq/(SR/2)*(len(f)-1)).astype(int),0,len(f)-1)
        S=S[idx][::-1][:,np.linspace(0,S.shape[1]-1,W-10).astype(int)]; g=np.clip((S+80)/80,0,1)
        rgb=np.stack([g**.6*255,g**1.3*235,(1-g)*g*2.2*255],-1).clip(0,255).astype(np.uint8)
        im.paste(Image.fromarray(rgb),(X0,Y0+16))
        wv=np.abs(m[:len(m)//(W-10)*(W-10)].reshape(W-10,-1)).max(1); wv/=wv.max()+1e-9
        for i,v in enumerate(wv): dr.line([(X0+i,Y0+H+37-v*19),(X0+i,Y0+H+37+v*19)],fill=(255,190,90))
        dr.text((X0+4,Y0+2),f"{p.split('/')[-1]}  {len(m)/SR:.2f}s",fill=(230,230,230))
    im.save(out)
if __name__=="__main__":
    out,*fs=sys.argv[1:]
    for p in fs: report(p)
    draw(fs,out)
