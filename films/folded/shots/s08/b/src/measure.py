import cv2, numpy as np, sys
sys.path.insert(0,'src')
g=lambda n: cv2.cvtColor(cv2.imread(f'work/{n}.png'),cv2.COLOR_BGR2GRAY)
f0=g('f0')
dis=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
regs={'foreground':(1620,2040,20,1130),'train':(1260,1570,490,670),'townL':(1330,1560,130,470),'shelter':(1180,1560,830,1140),'pole':(1050,1160,25,135),'sky':(60,840,20,1130),'harbour':(1205,1290,140,900)}
for n in ('s1','s2','s3','matteA','matteB'):
    fl=dis.calc(f0,g(n),None)
    out=[]
    for k,(a,b,c,d) in regs.items():
        r=fl[a:b,c:d]; out.append(f"{k}: dx {np.median(r[...,0]):+.2f} dy {np.median(r[...,1]):+.2f} p90 {np.percentile(np.hypot(r[...,0],r[...,1]),90):.1f}")
    print(n,' | '.join(out))
# crease rows: brightest thin row profile per column band
for n,rows in (('s1',(879,1200)),('s2',(153,633,1300)),('s3',(460,1580))):
    im=cv2.imread(f'work/{n}.png').astype(np.float32); L=im.mean(2)
    hp=L-cv2.GaussianBlur(L,(0,0),12)
    for r in rows:
        res=[]
        for x0,x1 in ((150,300),(300,460),(700,820),(820,1100)):
            seg=hp[r-25:r+26,x0:x1].mean(1); res.append((r-25+int(seg.argmax()), round(float(seg.max()))))
        print(n,r,res)
for n in ('f0','s1','s2','s3'): print(n,'luma',round(float(g(n).mean()),1))
