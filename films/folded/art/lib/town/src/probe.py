import cv2, numpy as np
D='art/lib/town/work/'; R=lambda n:cv2.imread(D+n+'.png')
p1,p5,p6,cf,cm,cb=[R(n) for n in('p1','p5','p6','cfar','cmid','cbig')]
o=cv2.imread('art/bg_town.png')
# original in 4K canvas, by measured homography (1440 canvas -> *1.5)
H=np.array([[9.97226086e-01,-4.55813205e-04,1.45529688e+02],[1.65574955e-03,1.00064613,2.54536271e+02],[1.30655192e-06,-4.74953567e-07,1]])
S=np.diag([1.5,1.5,1]); ow=cv2.warpPerspective(o,S@H,(2160,3840),flags=cv2.INTER_CUBIC)
cv2.imwrite(D+'orig4k.png',ow)
L=lambda a:cv2.cvtColor(a,cv2.COLOR_BGR2LAB).astype(np.float32)
print('sky rows: y, p6, cfar median, p5 low-R median, orig')
for y in range(60,1670,130):
    f=lambda a:np.median(a[y-8:y+8,1100:2000].reshape(-1,3),0)
    print(y,f(p6),f(cf),np.median(cf[y-8:y+8].reshape(-1,3),0),f(p1))
# horizon row
for n,a in (('p1',p1),('p5',p5),('p6',p6),('cfar',cf),('cmid',cm),('cbig',cb)):
    c=a[1600:1700,1100:1160].astype(int).mean(1).sum(1); d=np.diff(c); print(n,'horizon',1600+d.argmin(),d.min(), 1600+np.abs(d).argmax())
a=L(ow)[430:3300,270:1880]; b=L(p1)[430:3300,270:1880]
for nm,(y0,y1,x0,x1) in dict(blue=(100,600,50,500),cloud=(500,1000,700,1400),sea=(1280,1500,100,700),green=(1300,1700,1000,1500),plat=(2300,2850,900,1500)).items():
    print(nm,'orig',a[y0:y1,x0:x1].mean((0,1)).round(1),a[y0:y1,x0:x1].std((0,1)).round(1),'p1',b[y0:y1,x0:x1].mean((0,1)).round(1),b[y0:y1,x0:x1].std((0,1)).round(1))
cv2.imwrite(D+'v_e.jpg',np.hstack([cv2.resize(x[500:1700,500:2000],None,fx=.6,fy=.6,interpolation=cv2.INTER_AREA) for x in(ow,p1)]))
