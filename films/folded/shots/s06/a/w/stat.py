import cv2,sys
for p in sys.argv[1:]:
    a=cv2.imread(p); a=cv2.resize(a,(1080,1920),interpolation=cv2.INTER_AREA)
    l=cv2.cvtColor(a,cv2.COLOR_BGR2GRAY)
    c=a[1050:1110,620:760].reshape(-1,3).mean(0)[::-1]  # shadow cheek
    s=cv2.cvtColor(a,cv2.COLOR_BGR2HSV)[...,1].mean()
    print(p,'luma %.1f sat %.1f cheek'%(l.mean(),s),c.round(1),'sharp %.0f'%cv2.Laplacian(l,cv2.CV_64F).var())
