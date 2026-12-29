#!/usr/bin/env python3
"""s12d: the crease through her face. Seven drawings, timed in code. Run from anywhere:
   uv run --with numpy --with opencv-python-headless python render.py [first last] [--still out.png]
Plate space: 1152x2048 (work/plate.png). The crease is the column x = 512. Output 1080x1920."""
import cv2, numpy as np, os, sys, functools
HERE=os.path.dirname(os.path.abspath(__file__)); os.chdir(HERE)
sys.path.insert(0,os.path.join(HERE,'../../../art/lib/dust_light')); sys.path.insert(0,os.path.join(HERE,'../../../art/lib/crease'))
import dust_light as dl
from crease import crease
cv2.setNumThreads(2)
W,H,PAD=1152,2048,24; BW,BH=W+2*PAD,H+2*PAD; CX=512.0; OW,OH=1080,1920
N=72                                        # 60 play in the film, 12 more as a handle

# ------------------------------------------------------------------ the exposure sheet
def held(keys,f):
    v=keys[0][1]
    for k,x in keys:
        if f>=k: v=x
    return v
LEFT =[(0,'e1'),(6,'e1b'),(8,'e0b'),(14,'e5'),(31,'e2'),(33,'e3b'),(36,'e2'),(38,'e4')]
RIGHT=[(0,'e1'),(6,'e1b'),(8,'e0b'),(14,'e5'),(33,'e2'),(35,'e3b'),(38,'e2'),(40,'e4')]     # two frames late: she is two halves now
MOUTH=[(0,0),(34,1)]                                                                        # lips close while the eyes are shut
TIP  =[(0,None),(8,230),(9,410),(10,570),(11,690),(12,690),(13,880),(14,1120),(15,1370),(16,1620),(17,1870),(18,2200)]
SLIP =[(0,0.),(25,.55),(26,1.12),(27,1.)]
LIGHT=[(0,0.),(18,.10),(20,.18),(25,.7),(26,1.)]
SLIP_PX,TURN_L,TURN_R=20.0,7.0,4.0
WATER=[(0,0),(8,2.5),(12,3.5),(16,4.5),(20,5.5),(24,6.5),(28,7.5),(38,7),(44,5),(50,4)]
TEAR0,TEAR_RUN=38,43

# ------------------------------------------------------------------ plates
def pad(i): return cv2.copyMakeBorder(i,PAD,PAD,PAD,PAD,cv2.BORDER_REPLICATE)
BIG=cv2.imread('work/plate_big.png').astype(np.float32)
A=pad(cv2.imread('work/reg/alpha.png',0)).astype(np.float32)/255
CORE=pad(cv2.imread('work/reg/core.png',0))
BG=cv2.imread('work/reg/bg_big.png').astype(np.float32)
Yg,Xg=np.mgrid[0:BH,0:BW].astype(np.float32)
PX,PY=Xg-PAD,Yg-PAD                          # plate coordinates of every pixel of the big canvas
def ell(cx,cy,rx,ry,ang,feather):
    m=np.zeros((H,W),np.uint8); cv2.ellipse(m,((cx,cy),(2*rx,2*ry),ang),255,-1,cv2.LINE_AA)
    return cv2.GaussianBlur(m.astype(np.float32)/255,(0,0),feather)
MOUTHM=pad(ell(536,1352,150,120,17,10))
@functools.lru_cache(None)
def drawing(name,mouth):
    d=BIG.copy(); i=cv2.imread(f'work/reg/{name}.png').astype(np.float32); d[PAD:-PAD,PAD:-PAD]=i
    m=cv2.imread('work/reg/%s.png'%('e4' if mouth else 'e0b')).astype(np.float32); mm=BIG.copy(); mm[PAD:-PAD,PAD:-PAD]=m
    return d*(1-MOUTHM[...,None])+mm*MOUTHM[...,None]

# ------------------------------------------------------------------ water on the lower lids
LID={'L':{'e0b':[(363,823),(380,848),(407,868),(427,880),(445,888),(463,895),(487,902),(510,907),(530,911),(563,917),(583,922)],
          'e4':[(366,828),(385,852),(410,868),(427,877),(445,886),(480,897),(510,904),(530,907),(563,914),(580,919)]},
     'R':{'e0b':[(843,1022),(877,1039),(903,1051),(920,1060),(957,1075),(983,1083),(1010,1085),(1050,1086),(1083,1080)],
          'e4':[(843,1018),(873,1032),(900,1044),(920,1053),(957,1068),(983,1077),(1013,1082),(1048,1084),(1078,1080)]}}
def lidline(eye,name):
    p=np.array(LID[eye]['e4' if name=='e4' else 'e0b'],float); t=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]
    s=np.linspace(0,t[-1],160); q=np.stack([np.interp(s,t,p[:,0]),np.interp(s,t,p[:,1])],1)
    k=np.ones(15)/15; pq=np.pad(q,((7,7),(0,0)),mode='reflect',reflect_type='odd'); return np.stack([np.convolve(pq[:,c],k,'valid') for c in (0,1)],1)
def paint(img,poly,col,a,ss=4,soft=0,line=None,w=1.0,mask=None):
    """anti-aliased shape in plate coordinates onto the big canvas"""
    p=np.asarray(poly,float); m=(w if line else 0)+3+3*soft
    x0,y0=np.floor(p.min(0)-m).astype(int); x1,y1=np.ceil(p.max(0)+m).astype(int)
    x0,y0=max(x0,-PAD),max(y0,-PAD); x1,y1=min(x1,W+PAD),min(y1,H+PAD)
    if x1<=x0 or y1<=y0: return
    c=np.zeros(((y1-y0)*ss,(x1-x0)*ss),np.uint8); q=np.round((p-[x0,y0])*ss*16).astype(np.int32)
    if line: cv2.polylines(c,[q],line=='closed',255,max(1,int(round(w*ss))),cv2.LINE_AA,4)
    else: cv2.fillPoly(c,[q],255,cv2.LINE_AA,4)
    c=cv2.resize(c,(x1-x0,y1-y0),interpolation=cv2.INTER_AREA).astype(np.float32)/255
    if soft: c=cv2.GaussianBlur(c,(0,0),soft)
    if mask is not None: c=c*mask[y0+PAD:y1+PAD,x0+PAD:x1+PAD]
    r=img[y0+PAD:y1+PAD,x0+PAD:x1+PAD]; r+=(np.float32(col)-r)*(c*a)[...,None]
def water(img,eye,name,h,f):
    if name not in('e0b','e5','e4') or h<=0: return
    b=lidline(eye,name); n=len(b); u=np.linspace(0,1,n)
    if name=='e4':                          # paint out the drawn beads first
        strip=np.zeros((BH,BW),np.uint8); cv2.polylines(strip,[np.int32(np.round((b+[PAD,PAD-2])*16))],False,255,13,cv2.LINE_AA,4)
        y0,y1,x0,x1=[int(v) for v in (b[:,1].min(),b[:,1].max()+60,b[:,0].min(),b[:,0].max()+60)]
        c=img[y0:y1,x0:x1]; img[y0:y1,x0:x1]=cv2.inpaint(np.clip(c,0,255).astype(np.uint8),(strip[y0:y1,x0:x1]>90).astype(np.uint8),4,cv2.INPAINT_TELEA)
    prof=np.clip(np.sin(np.pi*np.clip(u*1.02,0,1))**.45,0,1)*h*(1+.10*np.sin(9*u+.9*(f//3)))
    top=b-np.stack([-.25*prof*0,prof],1); bot=b+[0,2.2]
    warm=eye=='L'; hi=(196,238,255) if warm else (232,206,214); glint=(246,255,255) if warm else (250,240,244)
    band=np.vstack([top,bot[::-1]]); body=(196,214,246) if warm else (206,178,196)
    paint(img,band,body,.34)
    lo=np.vstack([b-np.stack([0*prof,prof*.42],1),bot[::-1]]); paint(img,lo,(150,196,250) if warm else (176,150,196),.38)       # light caught low in the water
    paint(img,bot,(58,44,84),.50,line='open',w=1.4)
    paint(img,top-[0,.9],(70,52,70),.42,line='open',w=1.1)                                       # ink of the meniscus
    paint(img,top+[0,.6],hi,.62,line='open',w=1.2)
    j=(f//3)%3
    for c,l,g in ((.27+.006*j,.040,1.),(.335+.006*j,.010,.9),(.64-.008*j,.030,.95),(.80,.012,.8)):
        k=(u>c-l)&(u<c+l); q=b[k]-np.stack([0*prof[k],prof[k]*.55],1)
        paint(img,q,glint,g,line='open',w=max(1.6,h*.36))
IRIS={'L':(502,842),'R':(959,1010)}
def tremble(img,f,amp):
    """her gaze shakes: the irises shift by about a pixel, on twos"""
    if amp<=0: return img
    s=[(1,.2),(-.8,.5),(.4,-.7),(-.5,-.3),(.9,.4),(0,0)][(f//2)%6]; mx,my=Xg.copy(),Yg.copy(); 
    for (cx,cy) in IRIS.values():
        g=np.exp(-(((PX-cx)**2+(PY-cy)**2)/(2*44**2))**2); mx-=g*s[0]*amp; my-=g*s[1]*amp
    return cv2.remap(img,mx,my,cv2.INTER_CUBIC)

# ------------------------------------------------------------------ loose hair
DIST=cv2.distanceTransform((CORE<128).astype(np.uint8),cv2.DIST_L2,5)
SWAY=np.clip(DIST/110,0,1)**.8*(CORE<128); SWAY=cv2.GaussianBlur(SWAY.astype(np.float32),(0,0),6)*np.clip(DIST/8,0,1)
def hairfield(f):
    k=f//2*2; t=k/24.
    ph=PY/165+PX/310; pull=0
    if f>=25: q=(k-24)/24.; pull=np.exp(-3.2*q)*np.cos(9*q)          # the slip jolts the strands, they settle
    dx=SWAY*(6.5*np.sin(2*np.pi*.55*t-ph)+2.6*np.sin(2*np.pi*1.05*t-2.1*ph+1.3)); dy=SWAY*(2.0*np.sin(2*np.pi*.55*t-ph+1.1)-9*pull)
    return dx.astype(np.float32),dy.astype(np.float32)

# ------------------------------------------------------------------ her two halves as rigid panels
D=2.2*H; VY=1000.0
def panel_maps(side,ang,slip,z):
    """inverse map: output pixel -> her layer, for one half turned by `ang` degrees about the crease and slid by `slip`"""
    zx,zy=512.,960.                                            # the push-in goes to the wet eye and the crease
    ox=(np.arange(OW,dtype=np.float32)[None]+.5)*W/OW; oy=(np.arange(OH,dtype=np.float32)[:,None]+.5)*H/OH
    x=zx+(ox-zx)/z; y=zy+(oy-zy)/z
    x=np.broadcast_to(x,(OH,OW)); y=np.broadcast_to(y,(OH,OW))
    r=np.radians(ang); d=np.abs(x-CX); c,s=np.cos(r),np.sin(r)
    e=d/(c-d*s/D)                                              # distance along the turned sheet
    k=1+e*s/D
    sy=VY+(y-slip-VY)*k; sx=CX+side*e
    return sx+PAD-.5,sy+PAD-.5,side*(x-CX)*OW/W*z              # last: signed output px inside this half
def tear_y(f):
    if os.environ.get('TEARY'): return float(os.environ['TEARY'])
    if f<TEAR_RUN: return 0.
    q=(f-TEAR_RUN)/17.; q=q if q<1.8 else 1.8
    return 34*min(1,(f-TEAR_RUN+1)/3)+620*max(0,q-.06)**1.55
def lens(x,y0,y1,w,bow=0.):
    """a brush stroke that swells and tapers, standing on the crease"""
    t=np.linspace(0,1,24); y=y0+(y1-y0)*t; p=np.sin(np.pi*t)**.7*w/2; c=x+bow*np.sin(np.pi*t)
    return np.vstack([np.stack([c-p,y],1),np.stack([c+p,y],1)[::-1]])
def tear(img,f,slip):
    """In plate space, on top of the finished halves. Track and bead are one outline; the bead bends the light, so it shows
    the violet half on its left and the amber half on its right."""
    if f<TEAR0: return
    y0=910+slip*.5; g=min(1,(f-TEAR0+1)/(TEAR_RUN-TEAR0)); run=f>=TEAR_RUN
    r=8+14*g if not run else 22.; yc=y0+3+9*g if not run else min(y0+14+tear_y(f),2036)            # radius, centre of the bead
    st=1.0 if not run else 1.0+.16*min(1,(f-TEAR_RUN)/6)                                  # it stretches as it runs
    top=y0-2; ys=np.linspace(top,yc+r*st,220)
    neck=np.clip((ys-(yc-r*2.5*st))/(r*2.1*st),0,1); neck=neck*neck*(3-2*neck)
    tr=(3.4+1.1*np.sin(ys/37.)+.6*np.sin(ys/11.3+1))*np.clip((ys-top)/40+.55,0,1)
    if not run: tr=tr*0+4
    ball=r*np.sqrt(np.clip(1-((ys-yc)/(r*st))**2,0,1)); hw=np.where(ys<yc,np.maximum(tr*(1-neck)+r*neck,0),ball); hw=np.where(ys<yc,np.minimum(hw,np.where(ys>yc-r*st*.35,ball+2,99)),hw)
    if not run: hw=hw*np.clip((ys-top)/(r*.75),0,1)**.5
    L=np.stack([CX-hw,ys],1); R=np.stack([CX+hw*.96,ys],1); body=np.vstack([L,R[::-1]])
    paint(img,body+[4.5,5.5],(84,48,104),.40,soft=2.6)                                    # its shadow on the skin
    x0,x1,ya,yb=int(CX-r-6),int(CX+r+7),int(top-4),int(yc+r*st+6)
    c=np.zeros(((yb-ya)*4,(x1-x0)*4),np.uint8); cv2.fillPoly(c,[np.round((body-[x0,ya])*4*16).astype(np.int32)],255,cv2.LINE_AA,4)
    m=cv2.resize(c,(x1-x0,yb-ya),interpolation=cv2.INTER_AREA).astype(np.float32)[...,None]/255
    yy,xx=np.mgrid[ya:yb,x0:x1].astype(np.float32); u=(xx+.5-CX)/r; v=(yy+.5-yc)/(r*st)
    sx=CX-np.sign(u)*(10+26*np.abs(u)); sy=yy+20-14*v
    seen=cv2.remap(img,sx+PAD,sy+PAD,cv2.INTER_LINEAR); seen=cv2.GaussianBlur(seen,(0,0),1.4)
    mix=np.clip(u*2.6+.5,0,1)[...,None]; am=np.float32([150,206,255]); vi=np.float32([150,122,176])
    seen=seen*.60+(am*mix+vi*(1-mix))*.40
    low=np.clip(v*.75+.45,0,1)[...,None]; seen=seen*(.80+.34*low)+np.float32([16,34,44])*low*np.clip(1.25-np.abs(u)*.8,0,1)[...,None]
    inb=np.clip((yy-(yc-r*1.9*st))/(r*.9),0,1)[...,None]                                    # the track above is only thin wet skin
    reg=img[ya+PAD:yb+PAD,x0+PAD:x1+PAD]; wet=reg*1.0+np.float32([22,26,24])
    reg+=(wet*(1-inb)+seen*inb-reg)*m*(.55*(1-inb)+.94*inb)
    # contour: a pen line that starts thin beside the track, swells round the bead, and breaks where the light enters
    ang=np.linspace(0,1,220); ink=(48,30,66)
    k=ys>yc-r*2.0*st; paint(img,R[k],ink,.80,line='open',w=1.9); paint(img,L[ys>yc+r*.05],ink,.80,line='open',w=1.8)
    k=(ys>yc-r*2.0*st)&(ys<yc-r*.62); paint(img,L[k],ink,.55,line='open',w=1.2)
    k=ys>yc+r*st*.55; q=np.vstack([L[k],R[k][::-1]]); paint(img,q,ink,.55,line='open',w=2.6)   # heavier underneath
    # light: crescent at the bottom, window glint at the upper left, a spark lower right
    t=np.linspace(-.95,.95,40); cr=np.stack([CX+np.sin(t)*r*.70,yc+np.cos(t)*r*st*.72],1); ci=np.stack([CX+np.sin(t)*r*.62,yc+np.cos(t)*r*st*.46],1)
    paint(img,np.vstack([cr,ci[::-1]]),(178,232,255),.80,soft=.7)
    if r>9:
        w=r*.30; gl=np.array([[-.60,-.62],[-.20,-.74],[-.16,-.10],[-.54,.06]])*[r,r*st]+[CX,yc]
        paint(img,gl,(250,255,255),1.); paint(img,np.stack([CX+r*np.array([-.62,-.15]),yc+r*st*np.array([-.27,-.38])],1),(150,150,190),.55,line='open',w=1.1)
        paint(img,lens(CX+r*.42,yc+r*.18,yc+r*.52,r*.20),(255,255,255),.95)
    if run and yc-y0>60:                                                                  # broken light along the wet track
        n=yc-r*2.2*st-y0
        for p,q,dx,w,al in ((.02,.20,-2.4,2.4,.95),(.27,.33,-2.6,1.8,.8),(.46,.80,-2.5,2.6,.95),(.12,.42,2.7,1.5,.55),(.62,.97,2.9,1.7,.7)):
            if (q-p)*n>5: paint(img,lens(CX+dx,y0+p*n,y0+q*n,w),(224,246,255) if dx<0 else (226,204,226),al)

# ------------------------------------------------------------------ one frame
def bgr8(i): return np.clip(i+.5,0,255).astype(np.uint8)
def zoom(f): q=f/71.; return 1.004+.040*q
def frame(f):
    q=held(SLIP,f); slip=q*SLIP_PX; z=zoom(f); mouth=held(MOUTH,f); wl=held(WATER,f)
    amp=0 if f<16 else (1.0 if f<31 else .7)
    her={}
    for side,keys in ((-1,LEFT),(1,RIGHT)):
        n=held(keys,f); eye='L'
        if n not in her:
            i=drawing(n,mouth).copy()
            if n in('e5','e4'): i=tremble(i,f,amp)
            for e in 'LR': water(i,e,n,wl*(1 if e=='L' else .8),f)
            her[n]=i
    dx,dy=hairfield(f)
    # room
    zb=1+(z-1)*.45; bx=(np.arange(OW,dtype=np.float32)[None]+.5)*W/OW; by=(np.arange(OH,dtype=np.float32)[:,None]+.5)*H/OH
    mx=np.broadcast_to(512+(bx-512)/zb+PAD-.5,(OH,OW)).astype(np.float32); my=np.broadcast_to(960+(by-960)/zb+PAD-.5,(OH,OW)).astype(np.float32)
    lq=held(LIGHT,f)
    out=cv2.remap(BG,mx,my,cv2.INTER_LANCZOS4,borderMode=cv2.BORDER_REPLICATE)
    if held(TIP,f): tip=held(TIP,f)
    else: tip=None
    for side,keys,ang in ((1,RIGHT,TURN_R*min(q,1)),(-1,LEFT,TURN_L*min(q,1))):
        img=her[held(keys,f)]
        if tip:
            t=(tip-40)/(2140-40); v=pad_crease(img,t); 
        else: v=img
        pm=np.clip(v-BIGBG*(1-A[...,None]),0,255*A[...,None])                              # exact at rest: her + room = the drawing
        sx,sy,ins=panel_maps(side,ang,slip if side<0 else 0,z)
        hx=cv2.remap(dx,sx.astype(np.float32),sy.astype(np.float32),cv2.INTER_LINEAR); hy=cv2.remap(dy,sx.astype(np.float32),sy.astype(np.float32),cv2.INTER_LINEAR)
        sx=(sx-hx).astype(np.float32); sy=(sy-hy).astype(np.float32)
        c=cv2.remap(pm,sx,sy,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE); a=cv2.remap(A,sx,sy,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
        a=np.clip(a,0,1); edge=np.clip(ins+.5,0,1)
        if lq>0:                                                # light per panel: the left half turns to the window, the right half away
            d=np.maximum(ins,0); fall=np.exp(-d/150)*lq
            if side<0: g=1+np.float32([.02,.055,.07])*lq+fall[...,None]*np.float32([.00,.045,.07])
            else: g=1-np.float32([.035,.085,.075])*lq-fall[...,None]*np.float32([.06,.17,.15])
            c=c*g
        out=out*(1-(a*edge)[...,None])+c*edge[...,None]
        if q>0 and side<0: LEFT_A=cv2.remap(COREF,sx,sy,cv2.INTER_LINEAR)*a
    if q>0:                                                     # the open edge: a sliver of lit paper, a hairline of shadow beside it
        x=(CX-512)*z+512; ex=x*OW/W-.5; d=np.arange(OW)[None]-ex
        s=min(q,1); al=LEFT_A
        lit=np.clip(1.15-np.abs(d+.9),0,1)*al*.9*s; dark=np.clip(1.25-np.abs(d-1.3),0,1)*al*.72*s; soft=np.exp(-np.clip(d-1,0,None)/9)*(d>1)*al*.26*s
        out=out*(1-soft[...,None]*(1-np.float32([.62,.40,.50]))); out=out+(np.float32([44,22,40])-out)*dark[...,None]; out=out+(np.float32([196,234,255])-out)*lit[...,None]
    if f>=TEAR0:                                                # the tear is drawn in plate space, then follows the camera
        t0=np.zeros((BH,BW,3),np.float32); M=np.float32([[W/OW/z,0,512-512/z+PAD],[0,H/OH/z,960-960/z+PAD]])
        # draw on a plate-space copy of the picture so that it tints what is under it
        inv=cv2.invertAffineTransform(M); under=cv2.warpAffine(out,inv,(BW,BH),flags=cv2.INTER_CUBIC|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REPLICATE)
        drawn=under.copy(); tear(drawn,f,slip); diff=drawn-under
        out=out+cv2.warpAffine(diff,M,(OW,OH),flags=cv2.INTER_CUBIC|cv2.WARP_INVERSE_MAP)
    out=bgr8(out)
    out=dl.comp(out,f+20,'dust_close:0.42,glow_window:0.30')
    return out
BIGBG=BG
COREF=np.clip((cv2.GaussianBlur(CORE,(0,0),3).astype(np.float32)/255-.55)/.4,0,1)
MASKC=(cv2.GaussianBlur(CORE,(0,0),1.2))
def pad_crease(img,t):
    run=t<1; t=min(t,1.); u=bgr8(img); c=crease(u,(CX+PAD,40+PAD),(CX+PAD,2140+PAD),t=t,width=2.5,valley=False,mask=MASKC,seed=12,taper=70,breaks=0.0,strength=1.0)
    o=img+(c.astype(np.float32)-u.astype(np.float32))
    # the edge catches the sun: a brighter hairline where the hair is dark, and a glint that runs at the tip
    y=np.arange(BH,dtype=np.float32)-PAD; tip=40+t*2170; on=np.clip((tip-y)/60,0,1)*(y>40)
    x0,x1=int(CX)+PAD-60,int(CX)+PAD+61; reg=o[:,x0:x1]; x=np.arange(x0,x1,dtype=np.float32)+.5-PAD-CX
    lum=reg@np.float32([.114,.587,.299]); dark=np.clip((120-cv2.GaussianBlur(lum,(0,0),6))/90,0,1); m=MASKC[:,x0:x1].astype(np.float32)/255
    line=np.clip(1.55-np.abs(x+1.0),0,1)[None]*on[:,None]*(.18+.55*dark)*m
    if run:
        s=tip-35-y; core=np.exp(-(np.abs(x)[None]/2.2)**2)*np.where(s>0,np.exp(-s/70),np.exp(s/10))[:,None]
        halo=np.exp(-(np.abs(x)[None]/15)**1.4)*np.where(s>0,np.exp(-s/48),np.exp(s/16))[:,None]
        line=np.maximum(line,core*.95*m); reg+=(255-reg)*(halo*m*.42)[...,None]*np.float32([.45,.80,1.])
    reg+=(np.float32([205,240,255])-reg)*np.clip(line,0,1)[...,None]
    return o
if __name__=='__main__':
    a=[x for x in sys.argv[1:]]; os.makedirs('work/fr',exist_ok=True)
    fs=[int(x) for x in a[1:]] if a and a[0]=='pick' else range(int(a[0]),int(a[1])) if len(a)>=2 else range(N)
    for f in fs: cv2.imwrite('work/fr/%03d.png'%f,frame(f)); print(f,end=' ',flush=True)
