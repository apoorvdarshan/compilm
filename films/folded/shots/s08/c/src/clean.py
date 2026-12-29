"""remove the faint key residue floating in the open sea and sky of the cut-out layers"""
import cv2,numpy as np
for n in ('land','near'):
    a=cv2.imread(f'layers/{n}.png',cv2.IMREAD_UNCHANGED); al=a[...,3].astype(np.float32)/255
    solid=cv2.dilate((al>.6).astype(np.uint8),np.ones((7,7)))>0            # real drawing and its soft edge
    bad=(al>0)&~solid; print(n,'residue px',int(bad.sum()),'max',round(float(al[bad].max()) if bad.any() else 0,2),'solid px touched',int((bad&(al>.6)).sum()))
    ys,xs=np.nonzero(bad&(al>.05)); print('  box',(xs.min(),ys.min(),xs.max(),ys.max()) if len(xs) else None)
    a[...,3]=np.where(bad&(al<.35),0,a[...,3]); cv2.imwrite(f'layers/{n}.png',a)
