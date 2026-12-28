"""timing: frame 0 of the shot = first frame in the film. usage: anim.py OUTDIR SS [f0 f1] ; frames -24..107"""
import sys,os
from comp import *
from multiprocessing import Pool
A1={20:1.5,22:4,24:8,26:15,28:27,30:45,32:68,34:93,36:118,38:141,40:160,42:173,44:180}
A2={55:2,57:6,59:14,61:28,63:50,65:78,67:108,69:136,71:158,73:173,75:180}
def step(d,f,v=0):
    for k in sorted(d):
        if f>=k: v=d[k]
    return v
LAND1,LAND2=44,75
def petal_set(f,t0,seed,n):
    if f<t0: return []
    r=np.random.default_rng(seed); o=[]; t=(f-t0)//2*2
    for i in range(n):
        x0,y0=r.uniform(40,560),r.uniform(1420,1640); d=int(r.integers(0,3))*2; u=t-d
        vx,vy=r.uniform(7,17),r.uniform(-19,-9); sz=r.uniform(6,11); ph=r.uniform(0,6)
        if u<=0: continue
        e=1-np.exp(-u/13); x=x0+vx*13*e*1.4+u*2.2; y=y0+vy*13*e+u*u*.05+6*np.sin(u*.33+ph)
        if u>46 or x>1110: continue
        o.append((x,y,sz,ph+u*.21,.45+.5*abs(np.sin(u*.29+ph)),i))
    return o
def state(f,void='red'):
    s=dict(void=void)
    # the evening, alive, until the line has crossed the sky
    LS,LE=6,16
    p=np.clip((f-LS+1)/(LE-LS),0,1); s['L1']=float(p) if f>=LS else 0.
    fr=min(f,LE); s['k']=(fr+24)//3; s['live']=1; s['drift']=(min(f,LE)//2*2)*.55
    s['frz']=float(ss(f,LE,LE+3))
    s['g1']=1. if f<=LE+1 else float(lerp(1.,.42,ss(f,LE+1,LE+7)))
    if f>=44: s['g1']=float(lerp(.42,.0,ss(f,44,52)))
    s['a1']=step(A1,f); s['a2']=step(A2,f)
    q=np.clip((f-46)/7.,0,1); s['L2']=float(q); s['g2']=1. if f<=55 else float(lerp(1.,.35,ss(f,55,61)))
    if f>=74: s['g2']=float(lerp(.35,0,ss(f,74,80)))
    q=np.clip((f-78)/6.,0,1); s['L3']=float(q); s['g3']=1.0 if f<86 else (.92 if (f//3)%2 else 1.)
    # gulls: each stops dead when the light reaches it
    G=[]
    for (x,y,wd,v,vy,off,stop,ro) in ((292,598,168,5.2,.0,0,9,0),(352,356,122,4.4,-.7,2,12,-4),(560,742,98,3.6,.2,4,13,3)):
        ff=min(f,stop); i=((ff+24)//3+off)%6; d=(ff//2*2)-stop
        G.append((CYC[i],x+v*d,y+vy*d+{'up':5,'bent':2,'flat':0,'down':-6}[CYC[i]]*wd/170,wd,ro))
    s['gull']=G
    # leaves: evening breeze, stillness, then the air pushed out by each fold
    if f<=LE: s['sw']=2.6; s['swp']=((f+24)//3)*.62
    else:
        s['sw']=2.6*float(1-ss(f,LE,LE+5)); s['swp']=((LE+24)//3)*.62
        for t0,a in ((LAND1-4,11.),(LAND2-4,13.)):
            if f>=t0: u=(f-t0)//2*2; s['sw']=a*float(np.exp(-u/7.5))*min(1,(u+2)/4); s['swp']=.6+u*.62
    s['pet']=petal_set(f,LAND1-2,5,9)+petal_set(f,LAND2-2,11,13)
    # the shadow of the standing sheet crosses the town and the platform
    a=s['a1']
    if 8<a<180:
        E1_=lerp(60,1650,ss(a,12,100)); E0_=lerp(-60,1800,ss(a,92,176)); s['e0'],s['e1']=E0_*.62,E1_*.62; s['f0'],s['f1']=E0_,E1_
    a=s['a2']
    if 8<a<180: s['f0'],s['f1']=lerp(420,1900,ss(a,88,172)),lerp(500,1800,ss(a,14,100))
    return s
W=None
def job(a):
    global W
    st,fs,ssf,d=a
    if W is None: W=world(ssf)
    L=render(W,**st); r=[]
    for f in fs:
        o=finish(W,L,(f+24)/132.); cv2.imwrite(f'{d}/{f+24:04d}.png',(o[:,:,::-1]*255+.5).astype(np.uint8)); r.append((f,float((o@V(.2126,.7152,.0722)).mean()*255)))
    return r
if __name__=='__main__':
    d,ssf=sys.argv[1],float(sys.argv[2]); void=os.environ.get('VOID','red'); os.makedirs(d,exist_ok=True)
    fs=range(int(sys.argv[3]),int(sys.argv[4])) if len(sys.argv)==5 else ([int(x) for x in sys.argv[3].split(',')] if len(sys.argv)==4 else range(-24,108)); n=int(os.environ.get('N','4'))
    G={}
    for f in fs:
        if os.path.exists(f'{d}/{f+24:04d}.png'): continue
        st=state(f,void); G.setdefault(repr(sorted(st.items())),(st,[]))[1].append(f)
    J=[(st,ff,ssf,d) for st,ff in G.values()]; print(len(J),'drawings for',len(fs),'frames',flush=True); r=[]
    with Pool(n) as p:
        for x in p.imap(job,J,chunksize=3): r+=x; print(len(r),end=' ',flush=True)
    print(); print(' '.join(f'{f}:{l:.0f}' for f,l in sorted(r)))
