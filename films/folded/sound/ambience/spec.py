"""spec.py OUT.png [--max hz] [--t0 s --t1 s] files...: labelled log-magnitude spectrograms plus level curve."""
import sys, subprocess, numpy as np, argparse
import matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
ap=argparse.ArgumentParser(); ap.add_argument("out"); ap.add_argument("files",nargs="+"); ap.add_argument("--max",type=float,default=12000)
ap.add_argument("--t0",type=float,default=0); ap.add_argument("--t1",type=float,default=1e9); ap.add_argument("--cols",type=int,default=2); ap.add_argument("--n",type=int,default=2048)
a=ap.parse_args()
def load(f):
    r=subprocess.run(["ffmpeg","-v","error","-i",f,"-f","f32le","-ac","2","-ar","48000","-"],capture_output=True).stdout
    return np.frombuffer(r,np.float32).reshape(-1,2)
rows=-(-len(a.files)//a.cols)
fig,ax=plt.subplots(rows,a.cols,figsize=(9*a.cols,2.7*rows),squeeze=False)
for i,f in enumerate(a.files):
    x=load(f)[int(a.t0*48000):int(min(a.t1,1e6)*48000)]; m=x.mean(1); p=ax[i//a.cols][i%a.cols]
    p.specgram(m+1e-9,NFFT=a.n,Fs=48000,noverlap=a.n*3//4,cmap="magma",vmin=-150,vmax=-40,xextent=(a.t0,a.t0+len(m)/48000)); p.set_ylim(0,a.max)
    q=p.twinx(); h=2400; k=len(m)//h; l=20*np.log10(np.sqrt((m[:k*h].reshape(k,h)**2).mean(1))+1e-7); q.plot(a.t0+(np.arange(k)+.5)*.05,l,"c",lw=.8); q.set_ylim(-90,0)
    p.set_title(f.split("/")[-1],fontsize=9)
plt.tight_layout(); plt.savefig(a.out,dpi=70)
