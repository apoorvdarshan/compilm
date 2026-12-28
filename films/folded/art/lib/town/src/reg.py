# how far is the wide plate p1 from bg_town.png? feature-match, then report scale, shift, residual
import cv2, numpy as np, sys
o=cv2.imread('art/bg_town.png'); p=cv2.imread('art/lib/town/work/p1.png')
s=cv2.SIFT_create(8000); g=lambda a:cv2.cvtColor(a,cv2.COLOR_BGR2GRAY)
m=np.zeros(o.shape[:2],np.uint8); m[5:1680,45:1105]=255
ko,do=s.detectAndCompute(g(o),m); kp,dp=s.detectAndCompute(g(cv2.resize(p,(1440,2560),interpolation=cv2.INTER_AREA)),None)
r=[a for a,b in cv2.BFMatcher().knnMatch(do,dp,k=2) if a.distance<.72*b.distance]
A=np.float32([ko[a.queryIdx].pt for a in r]); B=np.float32([kp[a.trainIdx].pt for a in r])
H,i=cv2.findHomography(A,B,cv2.RANSAC,4); i=i.ravel()>0
print(len(r),i.sum()); print(H)
P=cv2.perspectiveTransform(A[None],H)[0]; e=(B-P)[i]; print('resid med',np.median(np.abs(e),0),'p95',np.percentile(np.abs(e),95,0))
d=(B-A-[144,256])[i]
for y0 in range(0,1700,250):
    for x0 in range(0,1152,384):
        k=(A[i][:,1]//250==y0//250)&(A[i][:,0]//384==x0//384)
        if k.sum()>4: print(y0,x0,k.sum(),np.median(d[k],0).round(1))
