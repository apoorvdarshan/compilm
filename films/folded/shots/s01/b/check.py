import cv2,numpy as np,sys
cv2.setNumThreads(2)
c=cv2.VideoCapture(sys.argv[1]); fr=[]
while True:
    ok,f=c.read()
    if not ok: break
    fr.append(f)
sm=[cv2.resize(f,(270,480),interpolation=cv2.INTER_AREA) for f in fr]
l=[float((f*[.0722,.7152,.2126]).sum(2).mean()) for f in sm]
print("frames",len(fr),"luma min/max",round(min(l),1),round(max(l),1),"biggest step",round(max(abs(np.diff(l))),2))
print("motion",[round(float(np.abs(sm[i+1].astype(int)-sm[i]).mean()),1) for i in range(len(sm)-1)])
g=lambda i,b:cv2.resize(fr[i][b[1]:b[3],b[0]:b[2]],None,fx=1.25,fy=1.25,interpolation=cv2.INTER_CUBIC)
b=(230,740,830,1140); rows=[np.hstack([g(i,b) for i in r]) for r in ((0,2),(8,16),(17,18),(19,21))]
cv2.imwrite(sys.argv[2],np.vstack(rows),[1,90])
b=(560,860,1080,1300); b2=(0,1180,520,1620)
cv2.imwrite(sys.argv[3],np.vstack([np.hstack([g(24,b),g(34,b)]),np.hstack([g(0,b2),g(37,b2)])]),[1,90])
