import cv2, numpy as np, sys, os
B=os.path.dirname(os.path.abspath(__file__))+"/"
key=cv2.imread(B+"k4_1.png"); g0=cv2.cvtColor(key,cv2.COLOR_BGR2GRAY).astype(np.float32)/255
H,W=g0.shape
m=np.ones((H,W),np.uint8)*255; m[520:1290,:]=0; m[:395]=0; m[:560,:330]=0        # static area only: tag and counter (wall and bell were repainted)
os.makedirs(B+"al",exist_ok=True)
for n in sys.argv[1:]:
    a=cv2.imread(B+n+".png"); g=cv2.cvtColor(a,cv2.COLOR_BGR2GRAY).astype(np.float32)/255
    M=np.eye(2,3,dtype=np.float32)
    mm=m.copy()
    if n=="k_notag": mm[1240:1660]=0
    cc,M=cv2.findTransformECC(g0,g,M,cv2.MOTION_AFFINE,(3,200,1e-7),mm,5)
    c=np.array([[0,0,1],[W,0,1],[0,H,1],[W,H,1]],np.float32)@M.T
    out=cv2.warpAffine(a,M,(W,H),flags=cv2.INTER_LANCZOS4|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REPLICATE)
    d=np.abs(out.astype(np.float32)-key).mean(2)
    print(n,"cc",round(float(cc),4),"corner shift",np.abs(c-np.array([[0,0],[W,0],[0,H],[W,H]])).max().round(2),"static diff",d[mm>0].mean().round(2),
          "mean bgr diff",(out[mm>0].mean(0)-key[mm>0].mean(0)).round(2))
    cv2.imwrite(B+"al/"+n+".png",out)
