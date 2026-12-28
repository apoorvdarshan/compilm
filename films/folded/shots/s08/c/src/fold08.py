"""s08c: the sky folds. Exact geometry on painted plates. Everything is in plate space (1152x2048) until the last step."""
import cv2, numpy as np, os
HERE=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
cv2.setNumThreads(2)
PW,PH=1152,2048
PAD=360                                   # sheets are wider than the window, mirrored outwards
EYE=(576.,846.)                           # eye level is the painted horizon
def rd(n):
    a=cv2.imread(f'{HERE}/layers/{n}.png',cv2.IMREAD_UNCHANGED)
    a=cv2.cvtColor(a,cv2.COLOR_BGRA2RGBA if a.shape[2]==4 else cv2.COLOR_BGR2RGB).astype(np.float32)/255
    return a if a.shape[2]==4 else np.dstack([a,np.ones(a.shape[:2],np.float32)])
def pad(a): return cv2.copyMakeBorder(a,0,0,PAD,PAD,cv2.BORDER_REFLECT_101)
def lerp(a,b,t): return a+(b-a)*t
def ss(x,a=0.,b=1.):
    t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def V(*a): return np.array(a,np.float32)

class Hinge:
    """crease through p0,p1 (plate px). n points to the side that folds. dist = camera distance to that sheet"""
    def __init__(s,p0,p1,dist):
        s.p0=np.array(p0,float); s.p1=np.array(p1,float); d=s.p1-s.p0; s.u=d/np.hypot(*d); s.n=np.array([-s.u[1],s.u[0]]); s.D=dist
        if s.n[1]<0: s.n=-s.n
    def y(s,x): return s.p0[1]+(x-s.p0[0])*s.u[1]/s.u[0]
    def d(s,x,y): return (x-s.p0[0])*s.n[0]+(y-s.p0[1])*s.n[1]
    def proj(s,pts,deg,lift=0.):
        """rigid turn about the crease, then perspective; returns plate-space points and z"""
        th=np.radians(deg); pts=np.asarray(pts,float); r=pts-s.p0; a=r@s.u; b=r@s.n
        P=s.p0+a[:,None]*s.u+(b*np.cos(th))[:,None]*s.n; z=b*np.sin(th)+lift
        q=np.array(EYE)+(P-np.array(EYE))*(s.D/(s.D-z))[:,None]
        return q,z,P
    def H(s,deg):
        src=np.array([s.p0,s.p1,s.p1+s.n*600,s.p0+s.n*600]); q,_,_=s.proj(src,deg)
        return cv2.getPerspectiveTransform(src.astype(np.float32),q.astype(np.float32))

def clip_poly(poly,f):
    """keep the part of a convex polygon where f(x,y)>=0 (f linear)"""
    out=[]
    for i in range(len(poly)):
        a,b=np.array(poly[i],float),np.array(poly[(i+1)%len(poly)],float); fa,fb=f(*a),f(*b)
        if fa>=0: out.append(a)
        if (fa>=0)!=(fb>=0): out.append(a+(b-a)*fa/(fa-fb))
    return np.array(out)

def hatch(seed,ang,gap,w,h=PH,wd=PW+2*PAD,cover=.8):
    """pen hatching: parallel strokes, broken, uneven weight. 1 = ink"""
    r=np.random.default_rng(seed); m=np.zeros((h,wd),np.uint8); a=np.radians(ang); u=np.array([np.cos(a),np.sin(a)]); n=np.array([-u[1],u[0]])
    c=np.array([wd/2,h/2]); L=np.hypot(h,wd)/2+50
    for k in np.arange(-L,L,gap):
        t=-L+r.uniform(0,120)
        while t<L:
            ln=r.uniform(90,340); o=k+r.normal(0,gap*.10); sl=r.normal(0,.006)
            if r.random()<cover:
                p=c+n*o+u*t; q=c+n*(o+sl*ln)+u*(t+ln); mid=(p+q)/2
                cv2.line(m,tuple(int(v*16) for v in p),tuple(int(v*16) for v in q),int(255*r.uniform(.55,1)),1 if r.random()<.6*(2-w) else max(1,int(round(w))),cv2.LINE_AA,4)
            t+=ln+r.uniform(4,26)
    return m.astype(np.float32)/255

class World:
    def __init__(s,ssf=1.5):
        s.ssf=ssf; s.W,s.Hh=int(1080*ssf),int(1920*ssf); s.k=1080/PW*ssf
        s.sky=pad(rd('sky')); s.skyb=pad(rd('sky_back')); s.land=pad(rd('land')); s.landb=pad(rd('land_back')); s.near=rd('near')
        s.hA=hatch(1,-52,8.5,1.6); s.hB=hatch(2,34,10,1.4)
        yy,xx=np.mgrid[0:PH,0:PW+2*PAD].astype(np.float32); s.xx=xx-PAD; s.yy=yy
        s.T=np.array([[1,0,-PAD],[0,1,0],[0,0,1.]])
        s.void={}
        # the window frame is the part of the near plate outside this opening
        s.open=np.array([[27.5,-20],[1123,-20],[1123,1800],[1062,1719],[86,1719],[27.5,1800]],np.float32)
        s.glass=np.array([[122,1764],[1027,1764],[1112,1936],[38,1936]],np.float32)
        s.hor=None
    def cam(s,z=1.,c=(576,960),dx=0,dy=0):
        k=s.k; return np.array([[k*z,0,k*(c[0]*(1-z)+dx)],[0,k*z,k*(c[1]*(1-z)+dy)],[0,0,1.]])
    def warp(s,img,M,padded=True,interp=cv2.INTER_CUBIC):
        M=M@s.T if padded else M
        return np.clip(cv2.warpPerspective(img,M,(s.W,s.Hh),flags=interp,borderMode=cv2.BORDER_CONSTANT,borderValue=0),0,1)
    def pts(s,M,p):
        q=np.c_[np.asarray(p,float),np.ones(len(p))]@M.T; return q[:,:2]/q[:,2:]
    def poly(s,p,soft=0.):
        m=np.zeros((s.Hh,s.W),np.uint8)
        if len(p)>2: cv2.fillPoly(m,[np.round(np.clip(p,-20000,20000)*16).astype(np.int32)],255,cv2.LINE_AA,4)
        m=m.astype(np.float32)/255
        return cv2.GaussianBlur(m,(0,0),soft*s.ssf) if soft else m
    def line(s,p,q,w):
        m=np.zeros((s.Hh,s.W),np.uint8); p,q=np.clip([p,q],-20000,20000)
        d=(q-p)/max(np.hypot(*(q-p)),1e-6); n=np.array([-d[1],d[0]])*w*s.ssf/2
        cv2.fillPoly(m,[np.round(np.array([p+n,q+n,q-n,p-n])*16).astype(np.int32)],255,cv2.LINE_AA,4)
        return m.astype(np.float32)/255
    def dist(s,p,q):
        """signed distance to the line and position along it, canvas px / ssf"""
        if not hasattr(s,'cy'): s.cy,s.cx=np.mgrid[0:s.Hh,0:s.W].astype(np.float32)
        d=q-p; L=np.hypot(*d); d=d/L
        return ((s.cx-p[0])*-d[1]+(s.cy-p[1])*d[0])/s.ssf,((s.cx-p[0])*d[0]+(s.cy-p[1])*d[1])/s.ssf,L/s.ssf
over=lambda bg,c,a: bg*(1-a[...,None])+c*a[...,None]
