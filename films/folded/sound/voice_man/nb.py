"""Narrowband picture (0-1.6 kHz, harmonics visible) + waveform + pitch, to judge how voiced and how steady a read is."""
import sys, os, numpy as np
from analyze import load, pitch, env_db, SR
from scipy.signal import spectrogram
import matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
fs=sys.argv[2:]; fig,ax=plt.subplots(len(fs),1,figsize=(16,2.7*len(fs)),squeeze=False)
for a,p in zip(ax[:,0],fs):
    x=load(p); t,f,c=pitch(x); F,T,S=spectrogram(x[::8] if 0 else x,SR,nperseg=2400,noverlap=2160,nfft=9600); m=F<1600
    S=10*np.log10(S[m]+1e-14); a.pcolormesh(T,F[m],S,vmin=S.max()-55,vmax=S.max(),cmap="magma",rasterized=True)
    db=env_db(x); a.plot(np.arange(len(db))*.005,(np.clip(db,-70,0)+70)*8+900,"w",lw=.7)
    v=(c>.6)&(np.interp(t,np.arange(len(db))*.005,db)>db.max()-28); a.plot(t[v]+.02,f[v],"c.",ms=3)
    a.set_title(os.path.basename(p),fontsize=8,loc="left"); a.set_xticks(np.arange(0,len(x)/SR,.25)); a.tick_params(labelsize=6)
plt.tight_layout(); plt.savefig(sys.argv[1],dpi=65)
