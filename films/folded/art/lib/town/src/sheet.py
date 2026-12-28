import cv2, numpy as np, sys
out=sys.argv[1]; w=int(sys.argv[2]); r=[]
for f in sys.argv[3:]:
    a=cv2.imread(f,-1); a=cv2.resize(a,(w,w*a.shape[0]//a.shape[1]),interpolation=cv2.INTER_AREA)
    if a.shape[2]==4:
        k=a[...,3:]/255.; a=(a[...,:3]*k+np.array([200,60,230])*(1-k)).astype(np.uint8)
    r.append(a)
cv2.imwrite(out,np.hstack(r),[1,90])
