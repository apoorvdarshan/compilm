"""Trace the lip of the top flap (key, end of breath) and the top edge of the stack (empty plate). Saves curves.npz + a check picture."""
import cv2, numpy as np, os
B=os.path.dirname(os.path.abspath(__file__))+"/"
k=cv2.imread(B+"k4_1.png"); e=cv2.imread(B+"al/k_empty.png")
s=0.7986; P=lambda pts:np.array([(x/s,y/s+500) for x,y in pts],np.float64)
lipk=np.array([(50,955),(90,946),(130,938),(200,926),(300,906),(400,887),(460,881),(520,878),(600,878),(700,890),(800,910),(900,927),(1000,943)],float)
lip0=P([(40,362),(80,340),(150,322),(250,306),(330,302),(420,300),(500,300),(600,310),(700,330),(760,346),(800,362)])
stk0=P([(40,372),(110,372),(250,378),(420,386),(600,380),(740,372),(800,372)])
X=np.arange(1152)
def trace(img,pts,sign,r):
    v=cv2.GaussianBlur(img.max(2).astype(np.float32),(0,0),1.6)
    g=cv2.Sobel(v,cv2.CV_32F,0,1,ksize=5)*sign
    xs=np.arange(int(pts[0,0]),int(pts[-1,0])); y0=np.interp(xs,pts[:,0],pts[:,1]); ys=[]
    for x,y in zip(xs,y0):
        a=int(y)-r; col=g[a:a+2*r+1,x]*np.exp(-((np.arange(2*r+1)-r)/(r*.8))**2); ys.append(a+int(col.argmax()))
    ys=np.array(ys,float); w=np.ones_like(ys)
    for _ in range(8):                                   # robust smooth polynomial
        t=(xs-xs.mean())/(np.ptp(xs)/2); c=np.polyfit(t,ys,8,w=w); f=np.polyval(c,t); w=1/(1+((ys-f)/2.0)**2)
    return xs,ys,f
out=k.copy(); oe=e.copy()
xs,ys,f=trace(k,lipk,-1,7); xe,ye,fe=trace(e,lip0,-1,16); xb,yb,fb=trace(e,stk0,1,14)
print("lip resid",np.median(abs(ys-f)).round(2),"key-vs-empty lip",np.abs(f-np.interp(xs,xe,fe))[40:-40].max().round(2),"stack resid",np.median(abs(yb-fb)).round(2))
for a,b in zip(xs,f): cv2.circle(out,(int(a),int(round(b))),0,(255,255,0),-1)
for a,b in zip(xb,fb): cv2.circle(oe,(int(a),int(round(b))),0,(0,255,0),-1)
for a,b in zip(xe,fe): cv2.circle(oe,(int(a),int(round(b))),0,(255,255,0),-1)
print("gap max",(fb-np.interp(xb,xs,f)).max().round(1),"at",xb[(fb-np.interp(xb,xs,f)).argmax()],"ends",f[0],f[-1],fb[0],fb[-1])
np.savez(B+"curves.npz",x=X,lip=np.interp(X,xs,f),lipe=np.interp(X,xe,fe),stack=np.interp(X,xb,fb),x0=xs[0],x1=xs[-1])
cv2.imwrite(B+"cur_chk2.jpg",np.vstack([out[820:1010,:],oe[820:1010,:]]),[1,95])
