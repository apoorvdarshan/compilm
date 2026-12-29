import cv2, numpy as np
from fold08 import *
H1=Hinge((0,540),(1152,772),2300.)      # crease in the sky
H2=Hinge((0,1400),(1152,790),1750.)     # crease through the town
E1=Hinge((0,1372),(1152,930),1.)          # lower edge of the sky-and-sea sheet, hidden behind the town (n points down)
B2=1436.                                # lower edge of the town sheet, hidden behind the station
R2=1152+40                              # right edge of the town sheet, hidden by the window frame
VIO=V(.50,.40,.68)
def hexv(h): return V(*(int(h[i:i+2],16)/255 for i in (0,2,4)))
def make_void(w,kind):
    if kind in w.void: return w.void[kind]
    x,y=w.xx,w.yy; paper=cv2.imread(HERE+'/work/plates/paper.png')[:,:,::-1].astype(np.float32)/255
    paper=pad(np.dstack([paper,np.ones((PH,PW),np.float32)]))[...,:3]; g=paper.mean(2); g=g/g.mean(); g=1+(g-1)*1.2
    r=np.hypot((x-420)/760,(y-1130)/620)
    if kind=='gold':   c=lerp(hexv('FFF3CE'),hexv('FFC766'),ss(r,0,1.0)[...,None]); c=lerp(c,hexv('F2925A'),ss(r,.8,1.9)[...,None])
    if kind=='teal':   c=lerp(hexv('3FB7AE'),hexv('1E6C8C'),ss(r,0,1.1)[...,None]); c=lerp(c,hexv('3B3F8F'),ss(r,.8,1.9)[...,None])
    if kind=='red':
        r=np.hypot((x-560)/980,(y-1330)/760)
        c=lerp(hexv('FFE9A6'),hexv('FFBE55'),ss(r,.05,.42)[...,None]); c=lerp(c,hexv('F9763A'),ss(r,.28,.72)[...,None]); c=lerp(c,hexv('E63A33'),ss(r,.55,1.0)[...,None]); c=lerp(c,hexv('A81F48'),ss(r,1.0,1.7)[...,None])
        gx=np.abs((x*.905+y*.425+40)%236-118); gy=np.abs((-x*.425+y*.905+70)%236-118)      # it has been folded before
        for q in (gx,gy): c=c*(1+.10*np.exp(-np.abs(q-1.5)/1.6)-.10*np.exp(-np.abs(q+1.5-3)/2.5))[...,None]
        g=1+(g-1)*1.6
    if kind=='amber':  c=lerp(hexv('FFD76A'),hexv('FF9A35'),ss(r,0,1.0)[...,None]); c=lerp(c,hexv('D9483B'),ss(r,.8,1.9)[...,None])
    if kind=='violet': c=lerp(hexv('B58BE0'),hexv('6E4FB8'),ss(r,0,1.0)[...,None]); c=lerp(c,hexv('3A2F86'),ss(r,.8,1.9)[...,None])
    c=c*g[...,None]
    w.void[kind]=np.dstack([np.clip(c,0,1),np.ones_like(g)]).astype(np.float32); return w.void[kind]
def glow_line(w,img,p,q,prog,g,mask=None,head=1.,core=3.2,hot=V(1,.97,.86),amb=V(1,.62,.22)):
    """a dead-straight line of light from p to q, prog 0..1 drawn, g brightness"""
    if prog<=0 or g<=0: return img
    d,a,L=w.dist(p,q); d=np.abs(d); e=prog*L*1.02
    on=np.clip(e-a+.5,0,1)*np.clip(a+1,0,1)
    tail=np.clip(1-(e-a)/(L*.9),.0,1)*(prog<1)+(prog>=1)
    c=np.clip(core/2*(.75+.5*g)+.6-d,0,1)*on
    gl=(np.exp(-d/9)*.75+np.exp(-d/34)*.38+np.exp(-d/110)*.13)*on*(.45+.55*tail)
    out=img
    if head>0 and prog<1:
        r=np.hypot(d,(a-e)); star=np.exp(-r/16)*1.1+np.exp(-r/70)*.55+np.exp(-d/2.2-np.abs(a-e)/120)*.8+np.exp(-np.abs(a-e)/2.0-d/60)*.7
        gl=gl+star*head
    gl=gl*g; c=c*min(1,g*1.25)
    if mask is not None: gl=gl*mask; c=c*mask
    out=1-(1-out)*(1-np.clip(gl[...,None]*amb,0,.98)); return out*(1-c[...,None])+hot*c[...,None]
def ink_line(w,img,p,q,wd=3.,dark=.86,edge=1.4,side=0,mask=None):
    """drawn edge: ink, with a thin lit paper edge beside it"""
    n=np.array([-(q-p)[1],(q-p)[0]])/max(np.hypot(*(q-p)),1e-6)*w.ssf
    if side:
        m=w.line(p+n*side*(wd/2+edge/2),q+n*side*(wd/2+edge/2),edge)*.8
        if mask is not None: m=m*mask
        img=over(img,V(1,.95,.80),m)
    m=w.line(p,q,wd)*dark
    if mask is not None: m=m*mask
    return over(img,V(.12,.07,.13),m)
def wrap(w,bg,a,s=.55,r=9):
    """light from behind creeping over the edge of a cut-out"""
    k=w.ssf; sm=(w.W//4,w.Hh//4); A=cv2.resize(a,sm,interpolation=cv2.INTER_AREA); B=cv2.resize(bg,sm,interpolation=cv2.INTER_AREA)
    ia=cv2.GaussianBlur(1-A,(0,0),r*k/4)[...,None]; b=cv2.GaussianBlur(B*(1-A[...,None]),(0,0),r*k/4)
    b=b*np.clip((1-ia-.30)/.35,0,1)
    return cv2.resize(b,(w.W,w.Hh),interpolation=cv2.INTER_LINEAR)*s
def flap(w,bg,tex,back,hin,poly,deg,M,sh,hat,edges,landing=None,alpha_tex=False,front_sh=1.):
    """one rigid panel. sh = dict of light. edges = indices of polygon edges that get an ink contour"""
    q,z,_=hin.proj(poly,deg); area=0
    for i in range(len(q)): j=(i+1)%len(q); area+=q[i][0]*q[j][1]-q[j][0]*q[i][1]
    q0=np.asarray(poly); a0=0
    for i in range(len(q0)): j=(i+1)%len(q0); a0+=q0[i][0]*q0[j][1]-q0[j][0]*q0[i][1]
    front=(area*a0)>0; T=M@hin.H(deg); src=tex if front else back; Q=w.pts(M,q)
    im=w.warp(src,T); m=w.poly(Q); a=m
    if alpha_tex: at=w.warp(tex[...,3],T)*m; a=at
    c=im[...,:3]
    # distance from the crease in sheet space, for the falling-off of light
    D=np.abs(hin.d(w.xx,w.yy)).astype(np.float32); Dm=max(abs(hin.d(*p)) for p in poly); Dn=w.warp(np.clip(D/Dm,0,1),T,interp=cv2.INTER_LINEAR)
    th=np.radians(deg)
    if front:
        s=ss(deg,8,85); base=lerp(V(1,1,1),VIO*1.12,s*front_sh); c=c*base*(1+.10*ss(deg,0,14)*(1-ss(deg,14,40)))
        hk=s*.38
    else:
        open_=1-ss(deg,95,180)
        lit=lerp(sh['rest'],sh['lit'],open_); c=c*lit
        near=1-ss(Dn,0,.42); c=c*lerp(V(1,1,1),VIO*1.3,(near*(.34+.35*open_))[...,None])
        hk=(.34+.25*open_)*(1-ss(Dn,.02,.45+.35*open_))
    h=w.warp(hat,T,interp=cv2.INTER_LINEAR); c=c*(1-(h*hk)[...,None]*(1-V(.30,.16,.34)))
    out=over(bg,c,a)
    for i in edges:
        p,qq=Q[i],Q[(i+1)%len(Q)]; cen=Q.mean(0); n=np.array([-(qq-p)[1],(qq-p)[0]]); side=1 if (cen-p)@n>0 else -1
        out=ink_line(w,out,p,qq,3.0,side=side,mask=None)
    return out,a,Q,front,z
def shadow_on(w,img,hin,poly,deg,M,mask,k=(.10,-.42),op=.62,soft=1.2,hat=None):
    """the panel's own shadow thrown on what lies behind it, light coming from low and in front"""
    _,z,P=hin.proj(poly,deg); S=P+np.outer(np.maximum(z,0)+14,k); m=w.poly(w.pts(M,S),soft)*mask*op
    if hat is not None: img=img*(1-(hat*m*.45)[...,None]*(1-V(.35,.2,.4)))
    return img*lerp(V(1,1,1),VIO,m[...,None])
def band(w,img,M,hin,e0,e1,op=.72,hat=None,mask=1.,soft=2.):
    """a straight-edged shadow crossing the country: between distances e0 and e1 from the crease (plate px)"""
    if e1<=e0: return img,0
    a=hin.p0-hin.u*900; b=hin.p1+hin.u*900; pl=[a+hin.n*e0,b+hin.n*e0,b+hin.n*e1,a+hin.n*e1]
    m=w.poly(w.pts(M,pl),soft)*mask*op
    if hat is not None: img=img*(1-(hat*m*.5)[...,None]*(1-V(.30,.18,.40)))
    return img*lerp(V(1,1,1),VIO,m[...,None]),m
def living_sky(w,k,amt,drift):
    """water glitter and drifting cloud, one drawing per k"""
    x,y=w.xx+PAD,w.yy; dx=np.zeros_like(x)
    sea=ss(y,850,900); r=np.random.default_rng(100+k%6); ph=np.sin(y*.55+(k%6)*2.1)+.7*np.sin(y*.23+(k%6)*4.0+x*.012)
    dx+=sea*ph*(2.0+3.6*ss(y,850,1300))*amt
    dx+=-drift*(1-ss(y,120,820))
    im=cv2.remap(w.sky,x+dx,y,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REFLECT_101)
    n=cv2.resize(r.random((120,60)).astype(np.float32),(x.shape[1],x.shape[0]),interpolation=cv2.INTER_CUBIC)
    lum=im[...,:3].mean(2); hi=ss(lum,.52,.8)*sea*amt
    v=hi*np.clip((n-.45)*.8,-.22,.4); up=np.maximum(v,0); dn=np.minimum(v,0)          # a dip goes to orange, never to olive
    im[...,0]*=1+up+dn*.15; im[...,1]*=1+up+dn*1.25; im[...,2]*=1+up+dn*.2
    return np.clip(im,0,1)
def sway(w,amp,ph):
    if amp<=.02: return w.near
    y,x=np.mgrid[0:PH,0:PW].astype(np.float32)
    g=(1-ss(x,420+(y-1400)*.9,760+(y-1400)*.9))*ss(y,1290,1360)*ss(1740-y,20,330)
    dx=g*amp*np.sin(ph+x*.011+y*.006); dy=g*amp*.35*np.sin(ph*1.3+x*.017)
    # keep the pole and the fence where they stand
    keep=1-(np.abs(x-119)<24)*(y<1392); dx*=keep; dy*=keep
    return cv2.remap(w.near,x+dx,y+dy,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REFLECT_101)

def key_green(im):
    r,g,b=im[...,0],im[...,1],im[...,2]; d=g-np.maximum(r,b); a=1-np.clip((d-.12)/.70,0,1); c=im.copy(); c[...,1]=np.minimum(g,np.maximum(r,b)+.02)
    return np.dstack([c,a])
def gulls():
    im=cv2.imread(HERE+'/work/plates/gulls.png')[:,:,::-1].astype(np.float32)/255; im=key_green(im)
    # body centre of each pose, so the bird does not jump between drawings
    C=dict(up=(265,360),flat=(745,360),down=(265,750),bent=(745,760)); o={}
    for k,(x,y) in C.items():
        p=np.zeros((720,720,4),np.float32); x0,y0=x-360,y-360
        ax,ay=max(0,x0),max(0,y0); bx,by=min(1024,x0+720),min(1024,y0+720)
        lim=(0,512) if x<512 else (450,1024); ax=max(ax,lim[0]); bx=min(bx,470 if x<512 else 1024); 
        ylim=(0,512) if y<512 else (512,1024); ay=max(ay,ylim[0]); by=min(by,ylim[1])
        p[ay-y0:by-y0,ax-x0:bx-x0]=im[ay:by,ax:bx]; o[k]=p
    return o
CYC=['up','bent','flat','down','flat','bent']
def put_gull(tex,g,pose,x,y,width,rot=0,ghost=False):
    s=width/500; M=cv2.getRotationMatrix2D((360,360),rot,s); M[:,2]+=np.array([x+PAD-360,y-360]); src=g[pose]
    k=1/s/2.2; src=cv2.GaussianBlur(src,(0,0),max(.3,k*.8))
    h,w=tex.shape[:2]; p=src.copy(); p[...,:3]*=p[...,3:]
    q=cv2.warpAffine(p,M,(w,h),flags=cv2.INTER_LINEAR); a=q[...,3:]
    if ghost: tex[...,:3]=tex[...,:3]*(1-a*.0)*(1-cv2.GaussianBlur(a[...,0]*(1-q[...,:3].mean(2)/np.maximum(a[...,0],.01)),(0,0),2)[...,None]*V(.45,.55,.40))
    else: tex[...,:3]=tex[...,:3]*(1-a)+q[...,:3]
    return tex

def petals(w,img,M,items):
    """a few hydrangea petals torn loose: (x,y,size,rot,squash,shade)"""
    for x,y,sz,ro,sq,sh in items:
        a=np.linspace(0,2*np.pi,23)[:-1]; P=np.c_[np.cos(a)*sz,np.sin(a)*np.sin(a/2)**1.4*sz*(.38+.42*sq)]; c_,s_=np.cos(ro),np.sin(ro)
        P=P@np.array([[c_,s_],[-s_,c_]])+np.array([x,y]); Q=w.pts(M,P); cen=Q.mean(0)
        img=over(img,V(.16,.07,.16),w.poly(cen+(Q-cen)*(1+2.2/max(sz,1)))*.9); col=[V(1,.62,.72),V(.86,.60,.95),V(1,.80,.80)][sh%3]
        img=over(img,col,w.poly(Q)); img=over(img,col*VIO*1.5,w.poly(np.vstack([Q[:11],cen+(Q[:11][::-1]-cen)*.2]))*.5)
    return img
