import cv2,numpy as np
from back import make_back,load,save
s=load('layers/sky.png').astype(np.float32)/255
# help the sea soak through: heavier colour, a drawn horizon, dark ripples
y=np.arange(2048)[:,None]
f=np.clip((s-.5)*1.18+.44,0,1); f=np.where((np.abs(y-846)<3)[...,None],f*.12,f)
b=make_back(f,strength=1.0,ink=1.25,stain=2.6,seed=3).astype(np.float32)/255
# the glitter column stays clean paper, the water round it is stained
lum=cv2.GaussianBlur(s.mean(2),(0,0),5); sea=np.clip((y-846)/20,0,1)
b=b*(1-sea[...,None]*np.clip((.62-lum)/.3,0,1)[...,None]*np.array([.20,.13,.02]))
save('layers/sky_back.png',np.clip(b,0,1))
l=load('layers/land.png')[...,:3]; b=make_back(l,seed=5,stain=1.9,ink=.30).astype(np.float32)/255
def lines(s,sig,lo,hi,soft):
    L=s@np.array([.3,.59,.11],np.float32) if s.ndim==3 else s
    L=cv2.GaussianBlur(L,(0,0),1.1); k=np.clip((cv2.GaussianBlur(L,(0,0),sig)-L-lo)/(hi-lo),0,1); return cv2.GaussianBlur(k.astype(np.float32),(0,0),soft)
INKC=np.array([.42,.26,.36],np.float32)
def ghost(b,k,o): return b*(1-(np.clip(k*1.25,0,1)*o)[...,None]*(1-INKC))
L=l.astype(np.float32)/255@np.array([.3,.59,.11],np.float32)
g=lambda a,s: cv2.GaussianBlur(a,(0,0),s)
k=np.clip((g(L,8)-g(L,2.0)-.035)/.10,0,1)*np.clip((.60-g(L,2))/.25,0,1); k=cv2.morphologyEx(k.astype(np.float32),cv2.MORPH_CLOSE,np.ones((5,5))); k=g(k,1.2)
r=np.random.default_rng(9); m=cv2.resize(r.random((2048//46,1152//46)).astype(np.float32),(1152,2048),interpolation=cv2.INTER_CUBIC); k=k*(.45+.75*np.clip((m-.2)/.5,0,1))
b=ghost(b,k,.46); save('layers/land_back.png',np.clip(b,0,1))
b=load('layers/sky_back.png').astype(np.float32)/255; b=ghost(b,lines(s,10,.05,.20,1.6),.42); save('layers/sky_back.png',np.clip(b,0,1))
