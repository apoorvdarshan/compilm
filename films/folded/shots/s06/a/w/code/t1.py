import sys,cv2,numpy as np
sys.path.insert(0,'code')
import hair,sets
from collections import Counter
W,H=1152,2048
def cel(p):
    im=cv2.imread(p,-1).astype(np.float32); a=np.clip(im[...,3]/253.,0,1); return im[...,:3],a[...,None]
bg=cv2.imread('bg.png').astype(np.float32)
S=sets.strands('front'); src=sets.SETS['front']['eyes']
print(Counter(s.lock for s in S))
outs=[]
for p,eyes,wind in [('celA.png',((378,942),(796,942)),'breath'),('celE.png',((376,904),(789,904)),dict(amp=.1,k=.6,lean=0,lift=.8)),('celE.png',((376,904),(789,904)),dict(amp=.1,k=.7,lean=0,lift=.45,pull=.8,to=(576,2300)))]:
    c,a=cel(p); T=hair.place(S,src,eyes)
    back=[s for s in T if s.lock[:4] in('top','crow','nape')]; front=[s for s in T if s.lock[:4] not in('top','crow','nape','frin')]
    im=bg.copy()
    r=hair.render(back,(W,H),.2,wind).astype(np.float32)
    f=hair.render(front,(W,H),.2,wind).astype(np.float32)
    for rgb,al in((r[...,2::-1],r[...,3:]/255),(c,a),(f[...,2::-1],f[...,3:]/255)): im=im*(1-al)+rgb*al
    outs.append(im)
cv2.imwrite('hair_t1.jpg',np.hstack(outs)[::2,::2] if 0 else cv2.resize(np.hstack(outs).astype(np.uint8),None,fx=.6,fy=.6,interpolation=cv2.INTER_AREA))
