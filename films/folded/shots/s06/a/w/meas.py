import cv2,numpy as np,sys
for f in ['celA.png','celE.png','../../../../art/clerk_sheet.png','endA_1.png','keyA.png']:
    im=cv2.imread(f,-1); 
    if im.shape[2]==4: print(f,'amax',im[...,3].max(), np.percentile(im[...,3][900:1100,500:600],[1,50,99]))
    hsv=cv2.cvtColor(im[...,:3],cv2.COLOR_BGR2HSV_FULL).astype(float)
    if 'sheet' in f: box=[(150,240,50,40),(275,240,50,40)]
    else: box=[(300,840,160,150),(700,840,160,150)]
    for x,y,w,h in box:
        p=hsv[y:y+h,x:x+w]; H=p[...,0]*360/256
        m=(H>120)&(H<215)&(p[...,1]>50)&(p[...,2]>40)
        ys,xs=np.nonzero(m)
        print('  hue %.0f sat %.2f val %.2f n %d centre %.1f %.1f r %.1f'%(np.median(H[m]),np.median(p[...,1][m])/255,np.median(p[...,2][m])/255,m.sum(),x+np.median(xs),y+np.median(ys),(np.percentile(xs,99)-np.percentile(xs,1))/2))
