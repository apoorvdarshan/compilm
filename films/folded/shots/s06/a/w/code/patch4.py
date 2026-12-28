"""One-off edit of make.py and hair.py: lips, bun, strand colour, dust. Run once from the w folder."""
import shutil


def rep(s, a, b):
    assert s.count(a) >= 1, a[:70]
    return s.replace(a, b)


shutil.copy('code/make.py', 'code/make_r3.py')
s = open('code/make.py').read()
# sun gain only on really sunlit skin, never on lips
s = rep(s, "w=np.clip((.60-r)/.12,0,1)*np.clip((c[...,2:]-150)/60,0,1)",
        "w=np.clip((.46-r)/.07,0,1)*np.clip((c[...,2:]-150)/60,0,1)*(1-ell(598,1328,120,95,20))")
s = rep(s, "    E0=E*(1-m)+cv2.warpAffine(Hc,M,(W,H))*m\n", """    Hl=cv2.warpAffine(Hc,M,(W,H)); ring=((ell(598,1328,112,80,2)-ell(598,1328,96,64,2))[...,0]>.5)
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
        return c*(1-k)+bun*k,np.maximum(a,k)
    A,aA=rebun(A,aA); Hc,aH=rebun(Hc,aH)
""")
s = rep(s, "def job(a):", """def poses():
    C=load(); return [np.clip(C[k][0]*C[k][1]+np.array([160,160,64.])*(1-C[k][1]),0,255).astype(np.uint8) for k in 'A H E0 E'.split()]
def job(a):""")
# screen the dust instead of painting it
s = rep(s, "    return img*(1-lay[...,None])+col*lay[...,None]",
        "    a=lay[...,None]; return img+(255-img)*(col/255.)*a*.95")
# fewer hay-thin companions on the temples
s = rep(s, "    for s in T:\n        r=np.random.default_rng(s.seed);", """    for s in T:
        r=np.random.default_rng(s.seed)
        if s.lock in('temple_L','side_L','temple_R','side_R') and s.width<2.6 and r.random()<.5: continue
        r=np.random.default_rng(s.seed);""")
s = rep(s, "import hair,sets\n", "import hair,sets\nhair.AMBER,hair.GOLD,hair.PALE=(238,124,36),(255,166,56),(255,206,112)\n")
s = rep(s, "ProcessPoolExecutor(6,", "ProcessPoolExecutor(4,")
open('code/make.py', 'w').write(s)

h = open('code/hair.py').read()
h = rep(h, "    knots = np.interp(u,", "    prof = prof * np.clip(u / 0.09, 0, 1) ** 0.7\n    knots = np.interp(u,")
h = rep(h, "0.42 * SS * np.clip((1 - u) * 12, 0, 1))", "0.42 * SS * np.clip((1 - u) * 12, 0, 1) * np.clip(u * 14, 0, 1))")
h = rep(h, "dark = np.clip(1 - (u - 0.07) / 0.13, 0, 1) ", "dark = 0.45 * np.clip(1 - (u - 0.07) / 0.13, 0, 1) ")
open('code/hair.py', 'w').write(h)
print('patched')
