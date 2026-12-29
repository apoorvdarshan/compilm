import cv2, numpy as np
o=cv2.imread('art/bg_town.png'); print(o.shape)
h,w=o.shape[:2]
W=w*5//4; H=h*5//4
c=np.full((H,W,3),128,np.uint8); x=(W-w)//2; y=(H-h)//2
c[y:y+h,x:x+w]=o; cv2.imwrite('art/lib/town/work/canvas.png',c); print(W,H,x,y)
for n,(a,b,cc,d) in dict(z_sky=(0,0,w,860),z_mid=(0,800,w,1420),z_low=(0,1300,w,h)).items():
    cv2.imwrite(f'art/lib/town/work/{n}.png',o[b:d,a:cc])
