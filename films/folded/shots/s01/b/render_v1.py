"""s01b: four fingers feel their way out of the packet, freeze, whip back in; the fold snaps shut dead straight. 60 frames.
Drawn poses (key, mid4, tips4, empty, end) composited and timed in code.  render.py out.mp4 [--frames 0,8,20 --png dir]"""
import cv2, numpy as np, os, sys, subprocess, argparse
B=os.path.dirname(os.path.abspath(__file__))+"/"; ROOT=os.path.abspath(B+"../../..")
sys.path.insert(0,ROOT+"/art/lib/dust_light"); import dust_light as dl
ap=argparse.ArgumentParser(); ap.add_argument("out"); ap.add_argument("--frames"); ap.add_argument("--png"); A=ap.parse_args()
N=60; W,H=1152,2048
rd=lambda n:cv2.imread(B+n).astype(np.float32)
yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
blur=lambda m,s:cv2.GaussianBlur(m.astype(np.float32),(0,0),s)
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def poly(pts,feather=1.0,grow=0):
    m=np.zeros((H,W),np.uint8); cv2.fillPoly(m,[np.round(np.array(pts)).astype(np.int32)],1,cv2.LINE_AA)
    if grow: m=cv2.dilate(m,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*grow+1,2*grow+1)))
    return np.clip(blur(m,feather),0,1)
mix=lambda a,b,m:a+(b-a)*m[...,None]

K=rd("key.png"); wall=rd("al/k_wall.png"); E=rd("al/k_empty.png"); END=rd("al/end.png"); NT=rd("al/k_notag.png")
c=np.load(B+"curves.npz"); X=np.arange(W,dtype=np.float32)
# ---- colour: every plate to the key's cloth
def match(p,box=(970,1200,70,360)):
    a,b,l,r=box; q=p[a:b,l:r].reshape(-1,3); k=K[a:b,l:r].reshape(-1,3); return np.clip((p-q.mean(0))*np.clip(k.std(0)/q.std(0),.85,1.15)+k.mean(0),0,255)
cE=match(E); cEND=match(END); cNT=match(NT,(1690,1800,60,1090))
SKIN=np.array([1.42,1.13,1.03],np.float32)                       # paler, less orange than the drawing
F={}
for n in "KMT":
    for i in range(4):
        im=cv2.imread(B+f"al/f_{n}_{i}.png",-1).astype(np.float32); a=im[...,3]/255; F[n,i]=(np.clip(im[...,:3]*SKIN,0,250),a)
hand=np.clip(sum(F["K",i][1] for i in range(4)),0,1); K=mix(K,np.clip(K*SKIN,0,250),hand)
# ---- bell: half way back to brass, so it glows but stays behind the cloth
bell=poly([(0,20),(60,20),(118,40),(118,75),(85,90),(85,150),(110,185),(190,225),(245,300),(262,345),(262,385),(300,400),(315,440),(312,480),(240,520),(120,552),(0,566)],3,2)
K=mix(K,wall,bell*.62)
# ---- packet silhouettes
op=[(194,540),(400,534),(945,540),(968,556),(1030,740),(1075,860),(1100,846),(1100,872),(1080,905),(1098,945),(1098,1000),(1094,1060),(1100,1130),(1094,1200),(1080,1216),(60,1218),(36,1205),(30,1120),(34,1040),(24,985),(36,935),(70,850),(110,730)]
PK=poly(op,2.0,3)
PEND=poly([(150,520),(980,520),(1152,700),(1152,1130),(1120,1236),(20,1236),(8,1100),(8,940),(60,820)],9)
# ---- flap: columns of cloth between the back edge and the lip slide with the lip
T0,RIG=560.,34.
def opening(lip):
    o=np.maximum(c["stack"]-lip,0)*ss(40,120,X)*(1-ss(955,1040,X)); return cv2.GaussianBlur(o.astype(np.float32)[None],(0,0),6)[0]
LK,LE=c["lip"].astype(np.float32),c["lipe"].astype(np.float32); OK_,OE=opening(LK),opening(LE)
def flap(img,under,lip,op_,q,dome=0.):
    """q: 0 as drawn, <0 lifted, 1 shut. under: what is seen below the lip."""
    L1=lip+q*op_; d=(L1-lip)[None]; lp=lip[None]; l1=L1[None]
    t=np.clip((yy-T0)/(l1-RIG-T0),0,1); my=np.where(yy<l1-RIG,T0+t*(lp-RIG-T0),yy-d)
    my=np.where(yy<T0,yy,my)
    if dome: my=my+dome*np.sin(np.pi*t)*np.exp(-((xx-560)/330)**2)*(yy>T0)*(yy<l1-RIG)
    up=cv2.remap(img,xx,my.astype(np.float32),cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
    reach=70.; u=np.clip((yy-l1)/np.maximum(lp+reach-l1,1),0,1); my2=np.where((yy>=l1)&(yy<lp+reach)&(q<0),lp+2+u*(reach-2),yy)
    dn=cv2.remap(under,xx,my2.astype(np.float32),cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
    a=np.clip(l1-yy+.5,0,1)
    if q>0:                                                        # the falling lip throws a shadow just below it
        dn=dn*(1-.55*np.clip(1-(yy-l1)/26,0,1)*(yy>l1)*np.clip(op_/20,0,1)[None])[...,None]
    return mix(dn,up,a)
# ---- finger bands in the key, for small presses
Z=lambda pts:np.array([(250+x/1.4154,800+y/1.4154) for x,y in pts])
gaps=[Z([(205,110),(212,190),(228,300),(258,470)]),Z([(328,110),(331,200),(333,330),(338,470),(340,560)]),Z([(448,110),(446,200),(440,330),(440,420),(443,560)]),Z([(563,110),(557,200),(540,340),(532,440),(528,560)]),Z([(655,110),(645,200),(615,390),(600,470)])]
G=[np.interp(np.arange(H),g[:,1],g[:,0])[:,None].astype(np.float32) for g in gaps]
TIP=[1137,1171,1160,1132]
def press(img,amt):
    """amt[i] px: finger i reaches further out (+) or draws up (-)."""
    dy=np.zeros((H,W),np.float32)
    for i,a in enumerate(amt):
        if a: dy+=a*np.clip((xx-G[i])/5+.5,0,1)*np.clip((G[i+1]-xx)/5+.5,0,1)*ss(900,TIP[i]-40,yy)*(1-ss(TIP[i]+4,TIP[i]+46,yy))
    return cv2.remap(img,xx,yy-dy,cv2.INTER_CUBIC) if any(amt) else img
def dent(img,d):
    if d<=0: return img
    f=d*np.exp(-((xx-553)/165)**4)*ss(935,985,yy)*(1-ss(1090,1200,yy)); return cv2.remap(img,xx,yy-f,cv2.INTER_CUBIC)
VIO=np.array([.62,.40,.44],np.float32)
def shift(im,a,dx,dy):
    M=np.float32([[1,0,dx],[0,1,dy]]); return cv2.warpAffine(im,M,(W,H),flags=cv2.INTER_CUBIC),np.clip(cv2.warpAffine(a,M,(W,H),flags=cv2.INTER_LINEAR),0,1)
def put(base,parts,shadow=True):
    if shadow and parts:
        s=np.clip(sum(p[1] for p in parts),0,1); s=blur(cv2.warpAffine(s,np.float32([[1,0,13],[0,1,17]]),(W,H)),1.6)*(yy>c["stack"][None]-4)
        base=base*(1-s[...,None]*(1-VIO))
    for im,a in parts: base=mix(base,im,a)
    return base
def hand_out(p):
    """p[i]: time of finger i in its way back (frames). 0 = out, 6 = gone."""
    out=[]
    for i,t in enumerate(p):
        ax=[.16,.03,-.03,-.16][i]                                   # each finger goes back along its own length
        if t<0: out.append(F["K",i])
        elif t<2: d=[86,104,98,82][i]*(.62 if t<1 else 1.); out.append(shift(*F["K",i],-ax*d,-d))
        elif t<4: out.append(F["M",i])
        elif t<6: out.append(F["T",i])
    return out
# ---- tag
TAG=[(178,1291),(890,1277),(925,1287),(975,1318),(984,1343),(1042,1572),(1003,1622),(94,1626),(52,1577),(115,1335)]
tm=poly(TAG,1.0,1); tin=poly(TAG,3,3); eye=(872,1332)
under_tag=cNT*np.array([.70,.50,.52],np.float32)
def tag(img,a):
    if a==0: return img
    h=a*30.; src=np.float32([(115,1335),(984,1343),(1042,1572),(52,1577)]); dst=src+np.float32([(3,-.62*h),(0,-.02*h),(1,-.10*h),(-5,-h)])
    M=cv2.getPerspectiveTransform(src,dst); t=cv2.warpPerspective(img,M,(W,H),flags=cv2.INTER_CUBIC); m=np.clip(cv2.warpPerspective(tm,M,(W,H)),0,1)
    s=blur(cv2.warpAffine(tm,np.float32([[1,0,6+.3*h],[0,1,8+.2*h]]),(W,H)),2+.12*h)
    b=mix(img,under_tag,tin); b=b*(1-.35*s*(1-tin))[...,None]
    string=poly([(1000,930),(1048,930),(1030,1100),(950,1230),(905,1330),(850,1345),(862,1290),(925,1220),(985,1110)],2)
    return mix(mix(b,t,m),img,string*(1-0))
def wobble(img,a):
    if a==0: return img
    fall=blur(poly([(0,0),(330,0),(330,400),(326,520),(0,585)],1),9); dx=a*(1-yy/575).clip(0,1)*fall; return cv2.remap(img,xx-dx.astype(np.float32),yy,cv2.INTER_CUBIC)
# ---- timing
BREATH={0:0,2:-.07,4:-.15,6:-.22,8:-.27,10:-.29,12:-.27,14:-.25}
def frame(f):
    d=f-f%2
    if f<16:                                                        # out: they feel their way down the cloth, then freeze
        amt=[14*ss(-1+i*2,3+i*2,d)+(-5 if d>=12 else 0) for i in range(4)]
        im=press(K,amt); im=flap(im,im,LK,OK_,BREATH[d],dome=10*-BREATH[d]/.29); im=mix(K,im,PK)
    elif f<33:                                                      # gone: index finger first
        p=[f-16-i*1.4 for i in range(4)]; parts=hand_out(p); left=sum(t<2 for t in p)/4
        base=put(dent(cE,20*left),parts); q=-.25 if f<22 else -.20 if f<28 else -.26
        if f==31: q=.42
        if f==32: q=.90
        im=mix(K,flap(cE,base,LE,OE,q,dome=9 if q<0 else 0),PK)
    else:
        a={33:7,34:7,35:-3,36:-3}.get(f,0); im=cEND
        if a: im=cv2.remap(cEND,xx,yy-(a*ss(540,600,yy)*(1-ss(960,1210,yy))).astype(np.float32),cv2.INTER_CUBIC)
        im=mix(K,im,PEND)
        im=mix(im,K,tin)                                            # the tag is always the key's own
    im=tag(im,{35:.55,36:.55,37:1,38:1,39:.7,40:.7,41:.2,42:.2,45:.18,46:.18}.get(f,0))
    b=0
    if 9<=f<20: b=[3.2,-3.2][(f//2)%2]*(1-(f-9)/13)
    if 33<=f<46: b=[3.6,-3.6][(f//2)%2]*(1-(f-33)/14)
    im=wobble(im,b)
    # camera: slow push towards the slit
    s=.9375*(1+.042*f/(N-1)); cx,cy=.485*W,.47*H; ox,oy=.485*1080,.47*1920
    M=np.float32([[2*s,0,2*(ox-s*cx)+.5],[0,2*s,2*(oy-s*cy)+.5]])
    big=cv2.warpAffine(np.clip(im,0,255),M,(2160,3840),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE); im=cv2.resize(big,(1080,1920),interpolation=cv2.INTER_AREA)
    im=np.clip(im,0,255).round().astype(np.uint8)
    im=dl.comp(im,f+20,"ivy_shadow:0.38,dust_beam:1.0")
    if f>=33: im=dl.comp(im,f-33+4,"dust_puff:0.95",opts={"dust_puff":{"at":(.485,.487),"width":.80}})
    return im
if A.frames:
    os.makedirs(A.png,exist_ok=True)
    for f in map(int,A.frames.split(",")): cv2.imwrite(f"{A.png}/f{f:02d}.png",frame(f))
else:
    p=subprocess.Popen(["ffmpeg","-v","error","-n","-f","rawvideo","-pix_fmt","bgr24","-s","1080x1920","-r","24","-i","-","-vf","scale=out_color_matrix=bt709:out_range=tv","-c:v","libx264","-crf","9","-preset","slow","-pix_fmt","yuv420p","-colorspace","bt709","-color_primaries","bt709","-color_trc","bt709","-movflags","+faststart",A.out],stdin=subprocess.PIPE)
    for f in range(N): p.stdin.write(frame(f).tobytes())
    p.stdin.close(); sys.exit(p.wait())
