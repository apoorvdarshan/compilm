import cv2,numpy as np,sys
A=cv2.imread('celE.png',-1)
def g(im): 
    a=im[...,3:]/255.; return cv2.cvtColor((im[...,:3]*a+128*(1-a)).astype(np.uint8),cv2.COLOR_BGR2GRAY)
ga=g(A)
for f in sys.argv[1:]:
    B=cv2.imread(f,-1); gb=g(B)
    print(f,'alpha hist',[(int((B[...,3]==0).mean()*1000)),int((B[...,3]==255).mean()*1000)])
    # local shift at patches (x,y,w,h)
    for n,(x,y,w,h) in dict(nose=(540,1000,140,240),jawL=(330,1360,200,180),chin=(500,1450,200,120),earL=(90,960,180,300),earR=(900,960,180,300),collar=(270,1520,620,300),knot=(480,1780,240,200),top=(480,60,220,200),bunL=(160,1240,200,240)).items():
        t=ga[y:y+h,x:x+w]; m=20; s=gb[max(0,y-m):y+h+m,max(0,x-m):x+w+m]
        r=cv2.matchTemplate(s,t,cv2.TM_CCOEFF_NORMED); _,v,_,p=cv2.minMaxLoc(r)
        print('  %-6s dx %d dy %d  %.2f'%(n,p[0]-min(m,x),p[1]-min(m,y),v))
