"""Picture of each finished 4.5 s pick with its mouth events on top: check.py OUT.png [a b ...]"""
import json, sys, numpy as np
from analyze import load, SR
from scipy.signal import spectrogram
import matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
J=json.load(open("timing.json")); ks=sys.argv[2:] or list(J["picks"])
col=dict(closed="#ff4040",a="#40ff70",o="#40d0ff",u="#a080ff",e="#ffe040",i="#ff80ff",n="#c0c0c0",ts="#ff9030",part="#707070",rest="#ffffff")
fig,ax=plt.subplots(len(ks),1,figsize=(24,5*len(ks)),squeeze=False)
for a,k in zip(ax[:,0],ks):
    P=J["picks"][k]; x=load("../../"+P["file"]); F,T,S=spectrogram(x,SR,nperseg=360,noverlap=264,nfft=2048); m=F<8000; S=10*np.log10(S[m]+1e-14)
    a.pcolormesh(T*24,F[m]/1000,S,vmin=S.max()-60,vmax=S.max(),cmap="magma",rasterized=True); a.set_xlim(0,108); a.set_ylim(0,9.6); a.set_facecolor("k")
    for q in P["mouth"]:
        a.axvline(q["t"]*24,color=col[q["shape"]],lw=1.1,ymax=.85); a.text(q["t"]*24,8.2+(P["mouth"].index(q)%3)*.45,q["sound"] or q["shape"],color=col[q["shape"]],fontsize=9)
    a.set_xticks(range(0,109,2)); a.set_title(f"{k}  {P['voice']}   (x = frame of s07)",loc="left",fontsize=9)
plt.tight_layout(); plt.savefig(sys.argv[1],dpi=50)
