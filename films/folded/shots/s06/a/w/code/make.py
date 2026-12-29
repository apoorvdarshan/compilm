"""s06a: her reaction, built from three drawn poses (calm, half, wide), code-drawn loose hair and dust, multiplane push."""
import sys,os,math,cv2,numpy as np,subprocess
from concurrent.futures import ProcessPoolExecutor
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE); W_=os.path.dirname(HERE)
import hair,sets
hair.AMBER,hair.GOLD,hair.PALE=(238,124,36),(255,166,56),(255,206,112)
W,H=1152,2048; OW,OH=1080,1920; N=int(os.environ.get('N',60)); SNAP=10          # N includes 6 handle frames
EY={'A':((378,942),(796,942)),'H':((377,921),(792,921)),'E':((376,904),(789,904))}

def cel(p):
    im=cv2.imread(f'{W_}/{p}',-1).astype(np.float32); a=np.clip(im[...,3]/253.,0,1); return im[...,:3],a[...,None]
def ell(cx,cy,rx,ry,soft):
    y,x=np.mgrid[0:H,0:W].astype(np.float32); d=np.sqrt(((x-cx)/rx)**2+((y-cy)/ry)**2)
    return np.clip((1-d)*min(rx,ry)/soft+.5,0,1)[...,None]
def cheek(c): return np.median(c[1080:1150,640:760].reshape(-1,3),0)
def teal(c,eyes,r,ds,dv,hue=172.):
    out=c.copy()
    for ex,ey in eyes:
        x0,y0=int(ex-60),int(ey-60); p=out[y0:y0+120,x0:x0+120]
        h=cv2.cvtColor(p/255.,cv2.COLOR_BGR2HSV); y,x=np.mgrid[0:120,0:120]; d=np.hypot(x-60,y-60)
        m=np.clip((r-d)/2+.5,0,1)*np.clip((h[...,1]-.10)/.08,0,1)*((h[...,0]>70)&(h[...,0]<240))
        q=h.copy(); q[...,0]=hue+(h[...,0]-hue)*.25; q[...,1]=np.clip(h[...,1]*ds,0,1); q[...,2]=h[...,2]*dv
        out[y0:y0+120,x0:x0+120]=p*(1-m[...,None])+cv2.cvtColor(q.astype(np.float32),cv2.COLOR_HSV2BGR)*255*m[...,None]
    return out
def load():
    A,aA=cel('celA.png'); Hc,aH=cel('celH.png'); E,aE=cel('celE2.png')
    tgt=(cheek(A)*.55+cheek(E)*.45)
    def sun(c):
        p=c[1000:1500,250:420].reshape(-1,3); return np.median(p[(p[:,0]<.55*p[:,2])&(p[:,2]>215)],0)
    ts=sun(A)*.6+sun(E)*.4
    def match(c):
        g1,g2=tgt/cheek(c),ts/sun(c); r=c[...,:1]/np.maximum(c[...,2:],1); w=np.clip((.46-r)/.07,0,1)*np.clip((c[...,2:]-150)/60,0,1)*(1-ell(598,1328,120,95,20))
        return np.clip(c*(g1*(1-w)+g2*w),0,255)
    if os.environ.get('SAY'): print('sun',sun(A).round(),sun(Hc).round(),sun(E).round(),'cheek',cheek(A).round(),cheek(Hc).round(),cheek(E).round())
    A,Hc,E=match(A),match(Hc),match(E)
    A=teal(A,EY['A'],43,1.0,1.0); Hc=teal(Hc,EY['H'],40,1.05,.97); E=teal(E,EY['E'],31,1.40,.86)
    # one body for the whole cut, from E: only the head is redrawn at the snap
    y=np.mgrid[0:H,0:W][0].astype(np.float32); x=np.mgrid[0:H,0:W][1].astype(np.float32)
    line=1585-60*np.clip(1-np.abs(x-576)/330,0,1)*0+np.where(np.abs(x-576)<300,0,-60)
    body=np.clip((y-line)/16+.5,0,1)[...,None]
    A,aA=A*(1-body)+E*body,aA*(1-body)+aE*body; Hc,aH=Hc*(1-body)+E*body,aH*(1-body)+aE*body
    # closed lips for the wide face, lifted from the half pose
    m=ell(598,1328,104,72,26); M=np.float32([[1,0,0],[0,1,-5]])
    Hl=cv2.warpAffine(Hc,M,(W,H)); ring=((ell(598,1328,112,80,2)-ell(598,1328,96,64,2))[...,0]>.5)
    gain=np.median(E[ring],0)/np.median(Hl[ring],0); E0=E*(1-m)+np.clip(Hl*gain,0,255)*m
    # same lip paint before and after they part
    lipbox=lambda c:(lambda p:np.median(p[(p[:,1]<.60*p[:,2])&(p[:,2]>150)],0))(c[1290:1375,535:665].reshape(-1,3))
    gl=lipbox(E0)/lipbox(E)
    ml=ell(598,1332,92,52,12)*np.clip((.66-E[...,1:2]/np.maximum(E[...,2:],1))/.06,0,1); E=np.clip(E*(1-ml)+E*gl*ml,0,255)
    # her bun keeps one size: the bun of the wide drawing goes behind the calm and half faces
    def face(c,a):
        k=((c[...,2]>120)&(c[...,1]>70)&(a[...,0]>.9)).astype(np.uint8); k=cv2.morphologyEx(k,cv2.MORPH_OPEN,np.ones((5,5),np.uint8))
        n,l,st,_=cv2.connectedComponentsWithStats(k); z=(l==l[1200,650]).astype(np.uint8)
        cs,_=cv2.findContours(z,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); z[:]=0; cv2.drawContours(z,cs,-1,1,-1)
        return cv2.dilate(z,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(13,13)))
    R=np.zeros((H,W),np.float32); R[1262:1545,150:375]=1; R[1262:1545,790:1005]=1; R=cv2.GaussianBlur(R,(0,0),1.2)[...,None]
    fE=face(E,aE)[...,None]; bun=np.where(fE>0,np.array([26,16,22.],np.float32),E)
    def rebun(c,a):
        f=cv2.GaussianBlur(face(c,a).astype(np.float32),(0,0),.8)[...,None]; k=R*(1-f)*aE
        c,a=c*(1-k)+bun*k,np.maximum(a,k)
        # from the middle of the bun down everything except the jaw is the wide drawing: neck, collar, uniform stand still
        k=np.clip((y-1340)/4,0,1)[...,None]*(1-f)
        return c*(1-k)+bun*k,a*(1-k)+aE*k
    # one gold for the lit hair
    def gold(c,a):
        z=np.zeros((H,W),np.float32); z[60:1180,0:330]=1; z[820:1180,205:]=0; z=cv2.GaussianBlur(z,(0,0),14)
        return z*np.clip((c[...,2]-120)/60,0,1)*np.clip((.55-c[...,0]/np.maximum(c[...,2],1))/.1,0,1)*(a[...,0]>.9)
    gs=[gold(c,a) for c,a in((A,aA),(Hc,aH),(E,aE))]; md=[np.median(c[g>.9],0) for c,g in zip((A,Hc,E),gs)]; tg=.35*md[0]+.65*md[2]
    A,Hc,E,E0=[np.clip(c*(1-g[...,None])+c*(tg/m)*g[...,None],0,255) for c,g,m in((A,gs[0],md[0]),(Hc,gs[1],md[1]),(E,gs[2],md[2]),(E0,gs[2],md[2]))]
    A,aA=rebun(A,aA); Hc,aH=rebun(Hc,aH)
    return dict(A=(A,aA),H=(Hc,aH),E0=(E0,aE),E=(E,aE))

# ------------------------------------------------------------------ loose hair
rs=np.random.default_rng(11)
def theta_of(p):
    d=np.diff(p,axis=0); return np.unwrap(np.arctan2(d[:,1],d[:,0])),np.linalg.norm(d,axis=1)
class Lock:
    """a strand with two drawn shapes: hanging, and pulled towards the lens"""
    def __init__(s,st,ex,r):
        s.st=st; q=hair.curve(st.pts,6.0); s.n=24
        i=np.linspace(0,len(q)-1,s.n+1); q=np.c_[np.interp(i,np.arange(len(q)),q[:,0]),np.interp(i,np.arange(len(q)),q[:,1])]
        s.q0=q[0]; s.th,s.seg=theta_of(q); u=(np.arange(s.n)+.5)/s.n; s.u=u
        side=st.side or (-1 if q[0,0]<576 else 1); L=s.seg.sum(); s.start=SNAP+r.uniform(.5,3.5); s.fq=r.uniform(.20,.27); s.dc=r.uniform(6,9)
        big=st.width>4.0*1.04; j=lambda a:r.uniform(-a,a)
        inn=r.random()<.62
        # angles measured from straight down, + = outwards
        if inn: k=np.array([24+j(9),18+j(8),-2+j(10),-34+j(12),-60+j(16)])        # bows out, tip sweeps in to us
        else:   k=np.array([18+j(8),27+j(8),20+j(10),32+j(14),62+j(18)])           # floats out and up
        if st.lock=='fringe': k=np.array([4,10,16,26,34])*(1 if r.random()<.5 else -1)*r.uniform(.5,1)
        if st.lock[:4]=='chee': k=np.array([6+j(6),2+j(6),-6+j(8),-20+j(12),-38+j(14)])
        dev=np.radians(np.interp(u,np.linspace(0,1,5),k)); s.tb=np.pi/2-side*dev*1.0 if side>0 else np.pi/2+dev
        s.tb=np.where(True,s.tb,0); off=2*np.pi*np.round((s.th[:4].mean()-s.tb[:4].mean())/(2*np.pi)); s.tb=s.tb+off
        s.len=1.10 if big else 1.0; s.fat=1.45 if big else 1.15; s.flat=st.lock[:4] in('crow','top','nape'); s.side=side
    def k(s,f):
        d=np.maximum(f-s.start-4.5*s.u,0); return 1-np.exp(-d/s.dc)*np.cos(d*s.fq)
    def at(s,f):
        k=s.k(f)
        if s.flat: return s.st,None,float(k.mean())
        th=s.th*(1-k)+s.tb*k; sg=getattr(s,'segb',None); seg=s.seg*(1+(s.len-1)*k) if sg is None else s.seg*(1-k)+sg*k
        q=np.vstack([s.q0,s.q0+np.cumsum(np.c_[np.cos(th),np.sin(th)]*seg[:,None],0)])
        km=float(np.clip(k.mean(),0,1.1)); st=s.st
        return hair.Strand([tuple(v) for v in q[::2]],st.width*(1+(s.fat-1)*km),st.lock,st.light,st.side,st.stiff,st.seed),None,km
def locks():
    S=sets.strands('front'); src=sets.SETS['front']['eyes']; out=[]
    T=hair.place(S,src,EY['H'])
    for s in T:
        r=np.random.default_rng(s.seed)
        if s.lock in('temple_L','side_L','temple_R','side_R') and s.width<2.6 and r.random()<.5: continue
        r=np.random.default_rng(s.seed); s.side=s.side or (-1 if s.pts[0][0]<576 else 1)
        out.append(Lock(s,None,r))
    out=[L for L in out if L.st.lock!='fringe']
    # the near locks: (lock, width, light, side, hanging, pulled). The pulled shapes are traced from the approved end drawing.
    V=1152/1125.; P=[
     ('temple_L',6.8,1.,-1,[(190,850),(196,1000),(184,1180),(166,1340),(172,1500),(202,1660),(232,1790),(240,1930)],
        [(190,850),(150,960),(82,1120),(34,1270),(8,1420),(18,1550),(80,1660),(182,1745),(272,1806),(332,1880),(352,1975)]),
     ('temple_L',5.6,1.,-1,[(206,880),(214,1030),(206,1180),(214,1330),(236,1470),(262,1590),(268,1700)],
        [(206,880),(186,1000),(150,1130),(108,1245),(104,1340),(146,1410),(236,1455),(346,1492),(436,1556),(486,1640),(504,1730)]),
     ('temple_L',4.6,1.,-1,[(172,930),(160,1080),(140,1230),(146,1380),(170,1520),(178,1650)],
        [(172,930),(140,1060),(112,1200),(108,1330),(140,1450),(190,1570),(262,1680),(348,1742),(402,1806),(424,1880)]),
     ('side_L',4.2,1.,-1,[(110,880),(94,1020),(92,1160),(108,1300),(128,1420),(130,1520)],
        [(110,880),(66,980),(30,1090),(22,1200),(52,1300),(118,1365),(196,1400),(262,1386)]),
     ('side_L',3.8,.85,-1,[(96,820),(76,960),(74,1090),(88,1220),(92,1330)],
        [(96,820),(60,900),(34,990),(38,1080),(82,1150),(150,1180),(206,1168)]),
     ('temple_R',6.4,.4,1,[(950,860),(942,1000),(948,1150),(966,1300),(968,1450),(946,1600),(926,1740),(934,1880)],
        [(950,860),(966,990),(990,1110),(1034,1220),(1076,1320),(1074,1420),(1010,1486),(918,1540),(846,1600),(812,1690),(806,1790),(836,1870)]),
     ('temple_R',5.4,.4,1,[(934,880),(924,1010),(922,1150),(930,1290),(922,1420),(900,1530),(890,1620)],
        [(934,880),(944,1010),(938,1130),(886,1220),(798,1290),(732,1372),(710,1452),(738,1530),(800,1592),(862,1622)]),
     ('side_R',5.6,.75,1,[(1000,880),(1012,1030),(1022,1180),(1016,1330),(1000,1470),(984,1590),(986,1710)],
        [(1000,880),(1044,1010),(1090,1150),(1108,1300),(1096,1440),(1040,1560),(960,1640),(872,1716),(796,1790),(766,1870),(776,1965)]),
     ('side_R',4.4,.75,1,[(1030,860),(1050,990),(1056,1120),(1046,1250),(1030,1370),(1030,1480)],
        [(1030,860),(1074,960),(1100,1070),(1098,1180),(1050,1270),(972,1322),(900,1330),(856,1300)]),
     ('side_R',3.6,.85,1,[(1048,800),(1070,920),(1074,1040),(1062,1160),(1056,1260)],
        [(1048,800),(1084,890),(1104,980),(1092,1060),(1046,1112),(990,1128)])]
    for i,(lk,w,li,sd,pa,pb) in enumerate(P):
        r=np.random.default_rng(100+i); sc=lambda p:[(x*V,y*V) for x,y in p]
        main=hair.Strand(sc(pa),w,lk,li,sd,seed=900+i)
        for m,(dx,wd,lt) in enumerate([(0,1,li),(r.uniform(5,11),.42,li),(-r.uniform(5,12),.34,li if r.random()<.6 else 0.)]):
            jj=np.random.default_rng(500+10*i+m); st=main if m==0 else hair.Strand([(x+dx*sd*(.3+k/len(pa)),y) for k,(x,y) in enumerate(sc(pa))],w*wd,lk,lt,sd,seed=950+10*i+m)
            L=Lock(st,None,jj); q=hair.curve(sc(pb),6.0); idx=np.linspace(0,len(q)-1,L.n+1); q=np.c_[np.interp(idx,np.arange(len(q)),q[:,0]),np.interp(idx,np.arange(len(q)),q[:,1])]
            tb,sb=theta_of(q)
            if m: tb=tb+np.radians(jj.uniform(-7,7))+np.radians(jj.uniform(-22,22))*L.u**1.5; sb=sb*jj.uniform(.72,1.0)
            tb=tb+2*np.pi*np.round((L.th[:4].mean()-tb[:4].mean())/(2*np.pi)); L.tb=tb; L.segb=sb; L.fat=1.5; out.append(L)
    return out

def hairlayers(LK,f):
    fr=[];bk=[]; ks=[]
    for L in LK:
        st,_,k=L.at(f)
        if L.flat: bk.append(st); ks.append(k)
        else: fr.append(st)
    k=float(np.mean(ks)); t=f/44.; amp=.045+.05*np.clip((f-SNAP)/14,0,1)
    wb=hair.blend(dict(amp=.05,k=.45),'lift',min(max(k,0),1.1)*.95)
    B=hair.render(bk,(W,H),t%1,wb,phase_id=f//2)
    F=hair.render(fr,(W,H),t%1,dict(amp=amp,k=.75,lean=0,lift=0),phase_id=f//2)
    return B,F

# ------------------------------------------------------------------ brows and fringe tips
YY,XX=np.mgrid[0:H,0:W].astype(np.float32)
def acting(img,brow,sway):
    """brow: how far the inner ends are held down, px. sway: fringe tips and side locks drift, px"""
    y0,y1=520,1120; y,x=YY[y0:y1],XX[y0:y1]
    g=np.exp(-((x-520)/66)**2-((y-738)/52)**2)+np.exp(-((x-642)/66)**2-((y-732)/52)**2); g=np.minimum(g,1)
    my=y-brow*g
    mid=np.clip((y-600)/200,0,1)*np.clip((960-y)/60,0,1)*np.exp(-((x-582)/80)**4)
    sd=np.clip((y-820)/160,0,1)*(np.clip((262-x)/40,0,1)*np.clip((x-150)/40,0,1)+np.clip((x-905)/40,0,1)*np.clip((1010-x)/40,0,1))
    mx=x-sway*np.sin(y/70.)*mid-sway*.8*sd
    out=img.copy(); out[y0:y1]=cv2.remap(img,mx.astype(np.float32),my.astype(np.float32),cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE); return out
# ------------------------------------------------------------------ eyes
def pupils(img,eyes,r,shift):
    """r: pupil radius to paint (None = as drawn); shift: tremble in px"""
    out=img.copy()
    for ex,ey in eyes:
        x0,y0=int(ex)-80,int(ey)-80; p=out[y0:y0+160,x0:x0+160]; cx,cy=ex-x0,ey-y0
        if r:
            S=8; m=np.zeros((160*S,160*S),np.uint8); an=np.linspace(0,2*np.pi,60,endpoint=False); q=np.random.default_rng(int(r*10)); rr=r*(1+q.normal(0,.02,60))
            pts=np.c_[(cx+rr*np.cos(an)+.5)*S,(cy+rr*np.sin(an)+.5)*S].astype(np.int32); cv2.fillPoly(m,[pts],255)
            m=cv2.resize(m,(160,160),interpolation=cv2.INTER_AREA)[...,None]/255.
            lum=p.mean(2,keepdims=True); y,x=np.mgrid[0:160,0:160]; hl=np.clip((lum-150)/50,0,1)*(np.hypot(x-cx,y-cy)<27)[...,None]
            p=p*(1-m*(1-hl))+np.array([30,20,22.])*m*(1-hl)
        if shift and (shift[0] or shift[1]):
            y,x=np.mgrid[0:160,0:160].astype(np.float32); d=np.hypot(x-cx,y-cy); w=np.clip((56-d)/20,0,1); w=w*w*(3-2*w)
            p=cv2.remap(p.astype(np.float32),(x-shift[0]*w).astype(np.float32),(y-shift[1]*w).astype(np.float32),cv2.INTER_CUBIC)
        out[y0:y0+160,x0:x0+160]=p
    return out

# ------------------------------------------------------------------ dust
rd=np.random.default_rng(4)
MOT=[]
while len(MOT)<46:
    x,y=rd.uniform(-40,1120),rd.uniform(-60,1850); z=rd.uniform(.9,3.0)
    if abs(x-546)<300 and 650<y<1330: continue
    MOT.append((x,y,z,rd.uniform(0,6.28),rd.uniform(.7,1.5),rd.integers(0,3)))
def dust(img,f):
    COL=np.array([[102,204,255],[184,237,255],[70,150,245.]])
    lay=np.zeros((OH,OW),np.float32); col=np.zeros((OH,OW,3),np.float32)
    d=max(0,f-SNAP-1); adv=.0016*d*d if d<16 else .0016*(256+ (d-16)*18)
    for x,y,z,ph,sz,c in MOT:
        zz=z-adv*(.8+.5*sz)
        if zz<.28: continue
        s=z/zz; px=540+(x-540)*s+7*math.sin(f/19+ph)+f*.22; py=1120+(y-1120)*s+5*math.cos(f/23+ph)+f*.16
        r=2.5*sz*(2.2/z)**.5*min(s,3.6)
        if not(-20<px<OW+20 and -20<py<OH+20): continue
        a=.85*min(1,(zz-.28)/.35)*(.7+.3*math.sin(f/9+ph*2))/(1+.10*max(0,r-2.5))
        R=int(r*2+4); x0,y0=int(px)-R,int(py)-R; yy,xx=np.mgrid[y0:y0+2*R+1,x0:x0+2*R+1]
        k=(yy>=0)&(yy<OH)&(xx>=0)&(xx<OW)
        dd=np.hypot(xx-px,yy-py); g=np.clip((r-dd)/max(.8,r*.45)+.5,0,1)*a; yy,xx,g=yy[k],xx[k],g[k]
        lay[yy,xx]=np.maximum(lay[yy,xx],g); col[yy,xx]=COL[c]
    a=lay[...,None]; return img+(255-img)*(col/255.)*a*.95

def cam(im,s,cx,cy,dy=0,interp=cv2.INTER_AREA):
    k=s*OW/W; M=np.float32([[k,0,cx*OW/W-cx*k],[0,k,cy*OW/W-cy*k+dy*k]])
    # supersample a little so the ink stays crisp but never shimmers
    return cv2.warpAffine(im.astype(np.float32),M,(OW,OH),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)

G={}
def init():
    cv2.setNumThreads(1)
    G['C']=load(); G['L']=locks(); b=cv2.imread(f'{W_}/bg.png').astype(np.float32); G['bg']=cv2.GaussianBlur(b,(0,0),2.2)
TREM=np.random.default_rng(2).choice([-1.1,-.5,.5,1.1],40)
def pose(d):
    """which drawing, pupil radius, tremble, head bob, for drawing time d (on twos)"""
    if d<SNAP: return 'A',None,None,0,'A'
    if d<SNAP+2: return 'H',None,None,3,'H'
    r={0:13.5,2:9.5,4:7.}.get(d-SNAP-2); dy={0:-7,2:-5,4:-2}.get(d-SNAP-2,0)
    tr=None if d<SNAP+12 else (TREM[(d//2)%40]*(.5+.5*min(1,(d-SNAP-12)/14)),0)
    return ('E' if d>=38 else 'E0'),r,tr,dy,'E'
def frame(f):
    d=f-f%2; nm,r,tr,dy,e=pose(d); c,a=G['C'][nm]
    if e=='E' and (r or tr): c=pupils(c,EY['E'],r,tr)
    if e=='E':
        q=d-SNAP-2; br={0:46,2:34}.get(q,24) if d<38 else {38:17}.get(d,12)
        c=np.clip(acting(c.astype(np.float32),br,2.6*math.sin(d*2*math.pi/34)),0,255)
    B,F=hairlayers(G['L'],d)
    fig=np.zeros((H,W,4),np.float32)
    def over(rgb,al): fig[...,:3]=fig[...,:3]*(1-al)+rgb*al; fig[...,3:]=fig[...,3:]*(1-al)+al     # premultiplied
    over(B[...,2::-1].astype(np.float32),B[...,3:]/255.); over(c,a); over(F[...,2::-1].astype(np.float32),F[...,3:]/255.)
    p=f/53.; s=1.012+.062*(.35*p+.65*p*p*(3-2*p) if p<1 else 1+.35*(p-1))
    q=np.clip((f-SNAP)/43.,0,1); sb=1.06-.045*q*q*(3-2*q)
    bg=cam(G['bg'],sb,576,860); fg=cam(fig,s,576,900,dy)
    out=bg*(1-np.clip(fg[...,3:],0,1))+fg[...,:3]
    return np.clip(dust(out,f)+.5,0,255).astype(np.uint8)
def poses():
    C=load(); return [np.clip(C[k][0]*C[k][1]+np.array([160,160,64.])*(1-C[k][1]),0,255).astype(np.uint8) for k in 'A H E0 E'.split()]
def job(a): f,out=a; cv2.imwrite(f'{out}/{f:03d}.png',frame(f)); return f
if __name__=='__main__':
    out=sys.argv[1]; os.makedirs(out,exist_ok=True); fs=[int(v) for v in sys.argv[2].split(',')] if len(sys.argv)>2 else range(N)
    with ProcessPoolExecutor(3,initializer=init) as ex: print(len(list(ex.map(job,[(f,out) for f in fs]))),'frames')
