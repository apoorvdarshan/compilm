from scene import *
import sys
DEF=dict(a1=0,a2=0,L1=0,g1=0,L2=0,g2=0,L3=0,g3=0,frz=0,k=0,live=1,drift=0,sw=0,swp=0,e0=0,e1=0,f0=0,f1=0,void='red',gull=(),pet=())
X=clip_poly
def memo(w,name,key,fn):
    if not hasattr(w,'mm'): w.mm={}
    if name in w.mm and w.mm[name][0]==key: return w.mm[name][1]
    v=fn(); w.mm[name]=(key,v); return v
def bars(w,M):
    m=np.ones((w.Hh,w.W),np.float32)
    for q in ([(380,1748),(400,1748),(372,1938),(350,1938)],[(735,1748),(757,1748),(809,1938),(786,1938)],[(30,1800),(66,1800),(125,1975),(75,1975)],[(1080,1800),(1112,1800),(1080,1975),(1040,1975)]): m*=1-w.poly(w.pts(M,q),.8)
    return m
def render(w,**kw):
    """returns the world outside (rgb) and the window frame (rgb, alpha) on the big canvas"""
    s=dict(DEF); s.update(kw); M=w.cam(); lo,hi=-PAD+4,PW+PAD-4
    hA=memo(w,'hA',0,lambda: w.warp(w.hA,M,interp=cv2.INTER_LINEAR)); full=memo(w,'full',0,lambda: np.ones((w.Hh,w.W),np.float32))
    sq=X([(lo,-30),(hi,-30),(hi,1900),(lo,1900)],lambda x,y:-E1.d(x,y)); up1=X(sq,lambda x,y:-H1.d(x,y)); dn1=X(sq,lambda x,y:H1.d(x,y))
    gk=tuple(s['gull']); sk=(s['k'],round(s['live'],3),round(s['drift'],3),gk)
    def f_sky():
        t=living_sky(w,s['k'],s['live'],s['drift'])
        for (pose,x,y,wd,ro) in gk: t=put_gull(t,w.g,pose,x,y,wd,ro)
        return t
    skt=memo(w,'skt',sk,f_sky)
    def f_bk():
        b=w.skyb.copy()
        for (pose,x,y,wd,ro) in gk: b=put_gull(b,w.g,pose,x,y,wd,ro,True)
        return b
    def f_far():
        # --- 1 the sheet of sky above the crease
        c=memo(w,'skw',sk,lambda: w.warp(skt,M)[...,:3])
        if s['frz']>0:                          # the picture turns to paper: the two halves catch the light differently
            d=memo(w,'half',0,lambda: w.warp((H1.d(w.xx,w.yy)>0).astype(np.float32),M,interp=cv2.INTER_LINEAR))
            c=c*lerp(V(1,1,1),lerp(V(1.05,1.03,1.0),V(.90,.86,.95),d[...,None]),s['frz'])
        if s['a1']<=0: return c
        vd=memo(w,'void',s['void'],lambda: w.warp(make_void(w,s['void']),M)[...,:3])
        img=over(vd,shadow_on(w,c,H1,dn1,s['a1'],M,full,hat=hA,op=.62*ss(s['a1'],20,60)),w.poly(w.pts(M,up1)))
        # --- 2 the panel with the horizon on it
        e=[i for i in range(len(dn1)) if abs(E1.d(*dn1[i]))<2 and abs(E1.d(*dn1[(i+1)%len(dn1)]))<2]
        img,*_=flap(w,img,skt,memo(w,'bkt',gk,f_bk),H1,dn1,s['a1'],M,dict(rest=V(.99,.93,.88),lit=V(1.07,1.02,.95)),w.hA,e)
        p,q=w.pts(M,[(lo,H1.y(lo)),(hi,H1.y(hi))]); return ink_line(w,img,p,q,2.6,side=-1)
    img=memo(w,'far',(sk,s['frz'],s['a1'],s['void']),f_far)
    far=img
    if s['L1']>0 and s['g1']>0:
        p,q=w.pts(M,[(20,H1.y(20)),(1132,H1.y(1132))]); img=glow_line(w,img,p,q,s['L1'],s['g1'])
    # --- 3 the town
    qd=[(lo,300),(R2,300),(R2,B2),(lo,B2)]; lt=memo(w,'land',0,lambda: w.warp(w.land,M)); la=lt[...,3]; lc=lt[...,:3]
    up2=X(qd,lambda x,y:-H2.d(x,y)); dn2=X(qd,lambda x,y:H2.d(x,y)); m2=w.poly(w.pts(M,up2)) if s['a2']>0 else full
    lc=lc+wrap(w,img,la,.5)*V(1,.9,.7)*(1-lc*.5)
    lc,_=band(w,lc,M,H1,s['e0'],s['e1'],hat=hA)
    if s['a2']>0:
        op=.62*ss(s['a2'],20,60)
        lc=shadow_on(w,lc,H2,dn2,s['a2'],M,full,k=(-.20,-.34),hat=hA,op=op); img=shadow_on(w,img,H2,dn2,s['a2'],M,full,k=(-.20,-.34),hat=hA,op=op)
    img=over(img,lc,la*m2); p,q=w.pts(M,[(20,H2.y(20)),(1132,H2.y(1132))])
    if s['a2']>0:
        n=len(dn2); e=[i for i in range(n) if (abs(dn2[i][1]-B2)<2 and abs(dn2[(i+1)%n][1]-B2)<2) or (abs(dn2[i][0]-R2)<2 and abs(dn2[(i+1)%n][0]-R2)<2)]
        img,*_=flap(w,img,w.landf,w.landb,H2,dn2,s['a2'],M,dict(rest=V(1.03,1.0,.95),lit=V(1.07,1.03,.96)),w.hA,e)
        a,b=w.pts(M,[(lo,H2.y(lo)),(R2,H2.y(R2))]); img=ink_line(w,img,a,b,2.6,side=-1)
    if s['L2']>0 and s['g2']>0: img=glow_line(w,img,p,q,s['L2'],s['g2'])
    # --- 4 the station, poles, train and flowers
    nt=memo(w,'near',(round(s['sw'],2),round(s['swp'],3)) if s['sw']>.02 else 0,lambda: w.warp(sway(w,s['sw'],s['swp']),M,padded=False)); na=nt[...,3]; nc=nt[...,:3]
    behind=img; nc=nc+wrap(w,img,na,.55)*V(1,.9,.7)*(1-nc*.5)
    nc,_=band(w,nc,M,H1,s['f0'],s['f1'],hat=hA); img=over(img,nc,na)
    if s['L3']>0:
        a=np.array([520,H2.y(520)]); b=a+H2.n*((1724-a[1])/H2.n[1]); p,q=w.pts(M,[a,b]); img=glow_line(w,img,p,q,s['L3'],s['g3'],core=3.4)
    if s['pet']: img=petals(w,img,M,s['pet'])
    # --- 5 the window frame, nearest to us, with the sky mirrored in its pane
    fr=memo(w,'frame',0,lambda: w.warp(w.near,M,padded=False)); fm=memo(w,'fm',0,lambda: 1-w.poly(w.pts(M,w.open))); fc=fr[...,:3]
    if s['a1']>0:
        G=np.array([[122,1764],[1027,1764],[1112,1936],[38,1936]],float); S=w.pts(M,[(60,770),(1092,770),(1092,10),(60,10)])
        T=cv2.getPerspectiveTransform(S.astype(np.float32),w.pts(M,G).astype(np.float32))
        def refl(i): return cv2.GaussianBlur(cv2.warpPerspective(i.astype(np.float32),T,(w.W,w.Hh),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE),(0,0),5*w.ssf)
        rest=memo(w,'rest',0,lambda: refl(w.warp(w.sky,M)[...,:3])); gm=memo(w,'gm',0,lambda: w.poly(w.pts(M,G),1.5)*bars(w,M))
        now=refl(behind if s['a2']>0 else far); Lw=V(.3,.59,.11)
        ch=cv2.GaussianBlur(ss(np.abs(now-rest).max(2),.10,.34).astype(np.float32),(0,0),2*w.ssf)
        rl=np.clip((now@Lw+.12)/(rest@Lw+.12),.6,1.5)[...,None]; fl=(fc@Lw)[...,None]
        fc2=lerp(fc*rl,now*(.36+1.1*fl),.55); fc=lerp(fc,np.clip(fc2,0,1),(gm*ch)[...,None])
    fc,_=band(w,fc,M,H1,s['f0']-140,s['f1']-140,hat=hA)
    return np.clip(img,0,1),np.clip(fc,0,1),fm*fr[...,3]
def finish(w,layers,z=0.):
    """camera: a slow push in, the window frame coming a little faster than the world"""
    img,fc,fa=layers; c=np.array([576,1010])*w.k
    def zoom(a,s): return cv2.warpAffine(a,np.array([[s,0,c[0]*(1-s)],[0,s,c[1]*(1-s)]]),(w.W,w.Hh),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
    o=over(zoom(img,1+.010*z),zoom(fc,1+.028*z),np.clip(zoom(fa,1+.028*z),0,1)); size=(1080,1920) if w.ssf>=1 else (w.W,w.Hh)
    return np.clip(cv2.resize(o,size,interpolation=cv2.INTER_AREA),0,1)
def world(ssf):
    w=World(ssf); w.g=gulls(); a=w.land[...,3:]; w.landf=np.dstack([w.land[...,:3]*a+w.sky[...,:3]*(1-a),np.ones(a.shape[:2],np.float32)]); return w
