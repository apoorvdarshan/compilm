"""Step 1: exact geometry. Tracks the shelf wall (a flat plane) and the counter through the Veo pull-back, saves work/geo.npz."""
import cv2, numpy as np
W='shots/s15/a/work/'; CL=1
P=cv2.imread(W+'E_shut_1.png'); PV=cv2.resize(P,(1080,1920),interpolation=cv2.INTER_AREA); g=lambda i:cv2.cvtColor(i,cv2.COLOR_BGR2GRAY)
sift=cv2.SIFT_create(5000,contrastThreshold=.02); mask=np.zeros((1920,1080),np.uint8); mask[0:1160,290:948]=255
kp,dp=sift.detectAndCompute(g(PV),mask); rows=[]
for k in range(21,78,2):
    F=cv2.imread(W+f'pf{CL}/{k:03d}.png'); kf,df=sift.detectAndCompute(g(F),None)
    m=[a for a,b in cv2.BFMatcher().knnMatch(dp,df,k=2) if a.distance<.8*b.distance]
    if len(m)<8: continue
    A=np.float64([kp[a.queryIdx].pt for a in m]); B=np.float64([kf[a.trainIdx].pt for a in m]); best=None
    rng=np.random.default_rng(k)
    for _ in range(1500):      # scale + shift only: the wall faces the camera
        i,j=rng.integers(0,len(m),2); da=A[i]-A[j]; db=B[i]-B[j]
        if np.hypot(*da)<120: continue
        s=(da@db)/(da@da)
        if not .9<s<2.6: continue
        t=B[i]-s*A[i]; e=np.hypot(*(A*s+t-B).T); n=(e<3).sum()
        if best is None or n>best[0]: best=(n,e<3)
    if best is None or best[0]<8: continue
    q=best[1]; a,b=A[q],B[q]; ca,cb=a.mean(0),b.mean(0); s=((a-ca)*(b-cb)).sum()/((a-ca)**2).sum(); t=cb-s*ca
    rows.append((k,s,*t,q.sum(),np.hypot(*(a*s+t-b).T).mean()))
R=np.array(rows)
for r in R[::3]: print('src %d s %.4f t %.1f %.1f n %d err %.2f'%tuple(r))
np.save(W+'wall_raw.npy',R)
