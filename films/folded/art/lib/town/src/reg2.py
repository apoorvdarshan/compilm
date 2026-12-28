# registration of every plate against p1 (4K), in 4K pixels
import cv2, numpy as np, sys
D='art/lib/town/work/'
s=cv2.SIFT_create(12000); g=lambda a:cv2.cvtColor(a[...,:3],cv2.COLOR_BGR2GRAY)
p=cv2.imread(D+'p1.png'); kp,dp=s.detectAndCompute(g(p),None)
for n in sys.argv[1:]:
    a=cv2.imread(D+n+'.png',-1); m=None
    if a.shape[2]==4: m=(a[...,3]>200).astype(np.uint8)*255; print(n,'alpha levels',[(a[...,3]<8).mean().round(3),(a[...,3]>247).mean().round(3)])
    ka,da=s.detectAndCompute(g(a),m)
    r=[x for x,y in cv2.BFMatcher().knnMatch(da,dp,k=2) if x.distance<.72*y.distance]
    A=np.float32([ka[x.queryIdx].pt for x in r]); B=np.float32([kp[x.trainIdx].pt for x in r])
    H,i=cv2.findHomography(A,B,cv2.RANSAC,5); i=i.ravel()>0
    print(n,len(r),i.sum(),H.round(5).tolist()); d=(B-A)[i]
    print('  shift p5/med/p95',np.percentile(d,[5,50,95],0).round(1).tolist())
