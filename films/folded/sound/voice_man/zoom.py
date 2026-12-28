"""zoom.py OUT.png file t0 t1 [file t0 t1 ...]: large wideband picture with a waveform, 50 ms grid, for placing mora boundaries."""
import sys, os, numpy as np
from analyze import load, pitch, SR
from scipy.signal import spectrogram
import matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
A=sys.argv[2:]; R=[(A[i],float(A[i+1]),float(A[i+2])) for i in range(0,len(A),3)]
fig,ax=plt.subplots(2*len(R),1,figsize=(18,5.2*len(R)),gridspec_kw={"height_ratios":[1,3]*len(R)},squeeze=False); ax=ax[:,0]
for k,(p,a,b) in enumerate(R):
    x=load(p)[int(a*SR):int(b*SR)]; w,s=ax[2*k],ax[2*k+1]; n=np.arange(len(x))/SR+a
    w.plot(n,x,lw=.4); w.set_xlim(a,b); w.set_title(f"{os.path.basename(p)} {a}-{b}",fontsize=9,loc="left")
    F,T,S=spectrogram(x,SR,nperseg=360,noverlap=264,nfft=2048); m=F<8000; S=10*np.log10(S[m]+1e-14)
    s.pcolormesh(T+a,F[m]/1000,S,vmin=S.max()-62,vmax=S.max(),cmap="magma",rasterized=True); s.set_xlim(a,b)
    t,f,c=pitch(x); v=c>.65; s.plot(t[v]+a+.02,f[v]/100,"c.",ms=3)
    for q in (w,s): q.set_xticks(np.arange(np.ceil(a*20)/20,b,.05)); q.grid(axis="x",alpha=.35,lw=.5); q.tick_params(labelsize=7)
plt.tight_layout(); plt.savefig(sys.argv[1],dpi=62)
