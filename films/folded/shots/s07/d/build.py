"""s07d: the flat man speaks. Key-pose animation, 108 frames at 24 fps, 1080x1920. Needs raw/ drawings and work/{grid,tone}.npz (prep.py).
   python build.py OUT.mp4            full render        python build.py --still 0,8,44 OUT.jpg   chosen frames"""
import cv2,numpy as np,subprocess,sys
from functools import lru_cache
cv2.setNumThreads(2); D='shots/s07/d/'; W,H,N=1152,2048,108
rd=lambda n:cv2.imread(D+'raw/'+n+'.png').astype(np.float32)
BASE=rd('key2'); yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
def soft(pts,f):
    m=np.zeros((H,W),np.float32); cv2.fillPoly(m,[np.array(pts,np.int32)],1.); return np.clip(cv2.GaussianBlur(m,(0,0),f),0,1)
def disc(c,r,aa=1.): return np.clip((r-np.hypot(xx-c[0],yy-c[1]))/aa+.5,0,1)
# ---------------------------------------------------------------- cels: only the mouth and the two eyes ever change
MM=soft([(415,1160),(520,1108),(560,1112),(610,1128),(655,1108),(790,1130),(838,1200),(830,1262),(740,1372),(600,1378),(455,1290),(410,1240)],7)
EL=soft([(196,700),(300,600),(420,560),(470,500),(566,500),(566,985),(330,1000),(196,930)],5)
ER=soft([(566,500),(660,500),(790,580),(905,655),(935,740),(915,880),(780,955),(600,985),(566,985)],5)
def patch(name,m):                                    # colour-match the redrawn cel to the base in the ring round the patch
    a=rd(name) if isinstance(name,str) else name; ring=(cv2.dilate((m>.02).astype(np.uint8),np.ones((41,41)))>0)&(m<.02)
    d=np.median((BASE-a)[ring],axis=0); return a+d
# irises: one small sprite from the key, moved over an emptied eye, so size and pupil never change
IL,IR=(363.9,798.4),(762.4,749.9); R0=18.4
def empty(im,c,r,off):                                # cover the drawn iris with eyeball texture from beside it
    M=np.float32([[1,0,-off[0]],[0,1,-off[1]]]); s=cv2.warpAffine(im,M,(W,H),flags=cv2.INTER_LINEAR); a=cv2.GaussianBlur(disc(c,r),(0,0),1.2)[...,None]
    lid=(im.max(2)<62)&(np.hypot(xx-c[0],yy-c[1])>r-5.5); a=a*(1-cv2.GaussianBlur(lid.astype(np.float32),(0,0),.7)[...,None]); return im*(1-a)+s*a
OPEN=empty(empty(BASE,IL,22,(48,-6)),IR,22,(48,-6))
# window side: the model drew bigger irises there. Lid edges are traced by hand, the old iris is cleaned out up to that edge
LIDL=[(262,822),(263,812),(265.5,801),(269,794),(274.5,787),(277,784),(288,770),(297.5,760.5),(307,754),(314,751),(323,746.5),(334,742.5),(354,739)]
LIDR=[(655.5,778),(656.5,768),(660,750),(665,740),(669,732.5),(679,720),(688,711),(697,705),(707,700.5),(718,695.5),(730,692),(746,690.5)]
def aapoly(pts):
    m=np.zeros((H,W),np.uint8); cv2.fillPoly(m,[np.round(np.array(pts)*16).astype(np.int32)],255,cv2.LINE_AA,4); return m.astype(np.float32)/255
def clean(im,lid,c,r,off,cr):
    ball=aapoly(lid+[(lid[-1][0],lid[0][1])]); M=np.float32([[1,0,-off[0]],[0,1,-off[1]]]); s=cv2.warpAffine(im,M,(W,H))
    m=np.zeros((H,W),np.uint8); cv2.polylines(m,[np.round(np.array(lid)*16).astype(np.int32)],False,255,17,cv2.LINE_AA,4)      # shade strip hugging the lid
    x,y=[int(v) for v in lid[-3]]; tint=np.median(im[y+3:y+6,x:x+8].reshape(-1,3),0); k=(m/255.)[...,None]; s=s*(1-k)+tint*k
    a=cv2.GaussianBlur(disc(c,r),(0,0),.8); o=im*(1-(a*ball)[...,None])+s*(a*ball)[...,None]
    h=np.zeros((H,W),np.uint8); cv2.line(h,*[tuple(int(v*16) for v in q) for q in cr],255,2,cv2.LINE_AA,4); h=(cv2.GaussianBlur(h.astype(np.float32)/255,(0,0),.6)*ball*.8)[...,None]
    return o*(1-h)+np.float32([150,222,255])*h,ball,h
win=rd('e_win2'); win,BL,HL=clean(win,LIDL,(294.5,767),29,(60,5),((301.5,752),(307.2,791))); WIN,BR,HR=clean(win,LIDR,(686.5,715.5),29,(62,6),((666.5,724),(668,738)))
def iris(im,src,dst,k=1.,clip=None,crease=None):
    M=np.float32([[k,0,dst[0]-k*src[0]],[0,k,dst[1]-k*src[1]]]); s=cv2.warpAffine(BASE,M,(W,H),flags=cv2.INTER_CUBIC)
    a=disc(dst,R0*k)
    if clip is not None: a=a*clip
    a=a[...,None]; o=im*(1-a)+s*a
    return o if crease is None else o*(1-crease*a*.45)+np.float32([150,222,255])*crease*a*.45
WL,WR=(301.,773.),(691.5,723.)
CELS={k:patch(k,MM) for k in('m_closed','m_amid','m_a2','m_o2','m_u','m_e2','m_i2')}; CELS['key']=BASE
# the 'u' drawing shrank his moustache: keep the 'o' cel (full moustache) and set only the 'u' lips into it
UL=soft([(340+x,1010+y) for x,y in((176,264),(196,238),(212,220),(228,211),(256,201),(285,192),(320,199),(348,211),(372,224),(384,250),(340,268),(318,272),(236,273),(205,274))],1.4)[...,None]
CELS['m_u']=CELS['m_o2']*(1-UL)+CELS['m_u']*UL
EYE={'half':(patch('e_half',EL),patch('e_half',ER)),'shut':(patch('e_shut',EL),patch('e_shut',ER)),'mid':(patch('e_mid',EL),patch('e_mid',ER)),
     'open':(OPEN,OPEN),'win':(patch(WIN,EL),patch(WIN,ER))}
# ---------------------------------------------------------------- timing (frames, from sound/voice_man/timing.json, lead voice, on twos)
def track(s):
    o=[None]*N
    for f,v in s: o[f:]=[v]*(N-f)
    return o
MOUTH=track([(0,'key'),(4,'m_i2'),(6,'m_a2'),(8,'m_amid'),(10,'m_o2'),(12,'m_closed'),(14,'m_u'),(20,'key'),(26,'m_i2'),(30,'key'),(32,'m_a2'),(38,'key'),
  (40,'m_a2'),(42,'m_i2'),(44,'m_amid'),(46,'key'),(48,'m_e2'),(50,'m_u'),(52,'m_e2'),(58,'key'),(64,'m_i2'),(66,'m_closed'),(74,'key'),
  (78,'m_closed'),(80,'m_i2'),(83,'m_u'),(86,'key'),(87,'m_amid'),(91,'m_u'),(94,'key')])
LEFT=track([(0,'open'),(28,'half'),(30,'shut'),(34,'half'),(36,'open'),(67,'mid'),(69,'win')])
RIGHT=track([(0,'open'),(28,'half'),(30,'shut'),(34,'half'),(36,'open'),(73,'mid'),(75,'win')])
rng=np.random.default_rng(57)
JIT=np.round(rng.normal(0,.55,(N//3+1,2)),2)          # the stare is never quite still: tiny shifts on threes
def eyes(im,f):
    j=JIT[f//3]; pin=1.-.16*np.clip((f-96)/4,0,1)
    for m,st,side,o,w in((EL,LEFT[f],0,IL,WL),(ER,RIGHT[f],1,IR,WR)):
        c=EYE[st][side]
        if st=='open': c=iris(c,o,(o[0]+j[0],o[1]+j[1]))
        if st=='win': c=iris(c,o,(w[0]+j[0]*.8,w[1]+j[1]*.6),pin,(BL,BR)[side],(HL,HR)[side])
        im=im*(1-m[...,None])+c*m[...,None]
    return im
# ---------------------------------------------------------------- light: a hard beam over folded paper, a little different on every square
z=np.load(D+'work/grid.npz'); row,col=z['row'].astype(int),z['col'].astype(int); T=dict(np.load(D+'work/tone.npz'))
def tone(im,k):
    a=im/255; X=np.dstack([a,a*a,np.ones((H,W),np.float32)]); return np.clip(X@T[k].astype(np.float32),0,1)*255
MAN=cv2.imread(D+'work/man_mask.png',0).astype(np.float32)/255
SHAPES=sorted(set(MOUTH)); nr,nc=row.max()+1,col.max()+1
near=np.array([[np.exp(-((r-5.6)/1.5)**2-((c-3.6)/1.5)**2) for c in range(nc)] for r in range(nr)])
stay=rng.uniform(-1,1,(nr,nc)); TILT={s:rng.uniform(-1,1,(nr,nc)) for s in SHAPES}; TILT['key']*=.25
P=.77*xx-.64*yy
def light(im,f):
    t=f/(N-1); g=TILT[MOUTH[f]]*near; off=((stay*5+g*11)[row,col])*MAN; gain=1+((stay*.012+g*.04)[row,col])*MAN
    p=P+off; lo,hi=-452+16*t,192+26*t
    edge=lambda e:np.clip((p-e)/1.6+.5,0,1)
    b=edge(lo)*(1-edge(hi)); b=np.maximum(b,1-edge(-705+16*t)); b=np.maximum(b,edge(640+26*t))
    fr=np.exp(-((p-lo-2.5)/2.2)**2)+np.exp(-((hi-p-2.5)/2.2)**2)
    lit=tone(im,'lit')*.55+im*.45; sh=tone(im,'shade'); k=(.72+.28*MAN)[...,None]; sh=im*(1-k)+sh*k
    o=sh*(1-b[...,None])+lit*b[...,None]; o*=gain[...,None]; o*=1+fr[...,None]*np.float32([-.16,-.02,.05]); return o,b
# ---------------------------------------------------------------- dust in the beam, and at the very end the line in his glasses
K=54; d0=np.c_[rng.uniform(0,W,K),rng.uniform(0,H,K)]; dv=np.c_[rng.uniform(4,15,K),rng.uniform(-10,5,K)]; ds=rng.choice([1.4,1.9,2.6,3.4],K,p=[.2,.3,.3,.2]); dp=rng.uniform(0,6.28,K)
def dust(o,b,f):
    t=(f//2)*2/24; a=np.zeros((H,W),np.float32)
    for i in range(K):
        x=(d0[i,0]+dv[i,0]*t+5*np.sin(t*1.3+dp[i]))%W; y=(d0[i,1]+dv[i,1]*t+4*np.cos(t+dp[i]))%H
        cv2.circle(a,(int(x*8),int(y*8)),int(ds[i]*8),float(.55+.4*np.sin(t*2.1+dp[i]*3)),-1,cv2.LINE_AA,3)
    a=(cv2.GaussianBlur(a,(0,0),.7)+.35*cv2.GaussianBlur(a,(0,0),4))*(.12+.88*b); a=np.clip(a,0,1)[...,None]
    return o*(1-a)+np.float32([150,222,255])*a
LENS=((369.5,833.5),(763.,785.))
def glint(o,f,f0=98,n=7,sl=-.42):
    if f<f0: return o
    g=min(1,(f-f0+1)/n); a=np.zeros((H,W),np.float32); u=np.float32([1,sl])/np.hypot(1,sl)
    for c in LENS:
        q=(c[0]-6,c[1]-46); s=(xx-q[0])*u[0]+(yy-q[1])*u[1]; d=np.abs((xx-q[0])*-u[1]+(yy-q[1])*u[0]); on=(s<-140+280*g)*disc(c,129,1.5)
        a+=on*(np.clip(1.9-d,0,1)+.42*np.exp(-(d/7)**2)+.16*np.exp(-(d/22)**2))
    a=np.clip(a,0,1)[...,None]; return o*(1-a)+np.float32([214,246,255])*a
# ----------------------------------------------------------------
def frame(f):
    m=MM[...,None]; im=BASE*(1-m)+CELS[MOUTH[f]]*m; im=eyes(im,f); o,b=light(im,f); o=glint(o,f); o=dust(o,b,f)
    t=f/(N-1); k=(1080/W)*(1.004+.058*(t*t*(3-2*t)*.35+t*.65)); cx,cy=585,975
    M=np.float32([[k,0,0],[0,k,0]]); M[0,2]=np.clip(540+(cx-576)*k*0-k*576,1080-k*W,0); M[1,2]=np.clip(960-k*(1024+(cy-1024)*t),1920-k*H,0)
    return np.clip(cv2.warpAffine(o,M,(1080,1920),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REFLECT),0,255).round().astype(np.uint8)
if __name__=='__main__':
    if sys.argv[1]=='--still':
        cv2.imwrite(sys.argv[3],np.hstack([frame(int(f)) for f in sys.argv[2].split(',')])) ; sys.exit()
    ff=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s','1080x1920','-r','24','-i','-','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
        '-c:v','libx264','-preset','slow','-crf','8','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-movflags','+faststart',sys.argv[1]],stdin=subprocess.PIPE)
    for f in range(N): ff.stdin.write(frame(f).tobytes())
    ff.stdin.close(); sys.exit(ff.wait())
