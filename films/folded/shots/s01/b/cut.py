"""Cut the four fingers out of the three hand drawings (key, mid4, tips4) as separate layers: al/f_<pose>_<i>.png (BGRA)."""
import cv2, numpy as np, os
cv2.setNumThreads(2)
B=os.path.dirname(os.path.abspath(__file__))+"/"
rd=lambda n:cv2.imread(B+n)
E=rd("al/k_empty.png"); c=np.load(B+"curves.npz"); H,W=E.shape[:2]; yy,xx=np.mgrid[0:H,0:W]
Z=lambda pts:np.array([(250+x/1.4154,800+y/1.4154) for x,y in pts])
Q=lambda pts:np.array([(x/.7986,y/.7986+500) for x,y in pts])
poses={"K":(rd("k4_1.png"),"lip",1100+90,[Z([(328,110),(331,200),(333,330),(338,470),(340,560)]),Z([(448,110),(446,200),(440,330),(440,420),(443,560)]),Z([(563,110),(557,200),(540,340),(532,440),(528,560)])]),
       "M":(rd("al/k_mid4.png"),"lipe",1035,[Q([(390,300),(390,345),(389,420)]),Q([(443,300),(441,345),(437,420)]),Q([(498,300),(494,345),(488,420)])]),
       "T":(rd("al/k_tips4.png"),"lipe",949,[Q([(392,300),(392,345),(392,420)]),Q([(448,300),(447,345),(447,420)]),Q([(502,300),(498,345),(496,420)])])}
tiles=[]
blur1=lambda m:np.clip(cv2.GaussianBlur(m.astype(np.float32),(0,0),.7)*1.4,0,1)
for n,(img,lipn,bot,gaps) in poses.items():
    f=img.astype(np.float32); q=cv2.medianBlur(img,5).astype(np.float32); b,g,r=q[...,0],q[...,1],q[...,2]
    below=(yy>c[lipn][None,:]+1)&(yy<bot)&(xx>375)&(xx<735)
    skin=(b/(r+1)>.27)&(g/(r+1)>.42)&(r>(98 if n!="T" else 58))&below
    skin=cv2.morphologyEx(skin.astype(np.uint8),cv2.MORPH_OPEN,np.ones((3,3),np.uint8))
    k,lab,st,_=cv2.connectedComponentsWithStats(skin)
    for i in range(1,k):
        if st[i,4]<260: skin[lab==i]=0
    core=cv2.morphologyEx(skin,cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(11,11)))
    near=cv2.dilate(core,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(13,13)))
    m=np.full((H,W),cv2.GC_BGD,np.uint8); m[(near>0)&below]=cv2.GC_PR_BGD; m[(core>0)&below]=cv2.GC_PR_FGD; m[(cv2.erode(core,np.ones((5,5)))>0)&below]=cv2.GC_FGD
    y0,y1,x0,x1=840,1210,340,770
    sub=m[y0:y1,x0:x1].copy(); cv2.grabCut(img[y0:y1,x0:x1],sub,None,np.zeros((1,65)),np.zeros((1,65)),4,cv2.GC_INIT_WITH_MASK)
    a=np.zeros((H,W),np.uint8); a[y0:y1,x0:x1]=np.isin(sub,(1,3)); a=cv2.morphologyEx(a,cv2.MORPH_CLOSE,np.ones((7,7),np.uint8))
    a=cv2.dilate(a,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(5,5)))            # take the ink contour along
    cn,_=cv2.findContours(a,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); a[:]=0; cv2.drawContours(a,[q for q in cn if cv2.contourArea(q)>500],-1,1,-1)
    a[~((yy>c[lipn][None,:]-2)&(yy<bot))]=0
    al=np.clip(cv2.GaussianBlur(a.astype(np.float32),(0,0),1.0),0,1)
    gx=[np.interp(np.arange(H),p[:,1],p[:,0]) for p in gaps]; edges=[np.full(H,-1.)]+gx+[np.full(H,9999.)]
    chk=(f*.35).copy()
    for i in range(4):
        band=np.clip(xx-edges[i][:,None]+.5,0,1)*np.clip(edges[i+1][:,None]-xx+.5,0,1); ai=al*band
        own=((skin>0)&(band>.5)).astype(np.uint8); own=cv2.morphologyEx(own,cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(13,13)))
        own=cv2.morphologyEx(own,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(13,13)))      # the pale crease line must not stick out sideways
        k2,l2,s2,_=cv2.connectedComponentsWithStats(own)
        if k2>1: own=(l2==1+s2[1:,4].argmax()).astype(np.uint8)
        ai=ai*np.clip(cv2.GaussianBlur(cv2.dilate(own,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(9,9))).astype(np.float32),(0,0),1.0),0,1)   # only this finger and its ink line
        rim=blur1((own==0)&(ai>0)&(f.max(2)>120))[...,None]            # bright crumbs on the ink line (the crease line's ends) become ink
        pic=np.clip(f*(1-rim)+np.array([34,20,32],np.float32)*rim,0,255).round().astype(np.uint8)
        cv2.imwrite(B+f"al/f_{n}_{i}.png",np.dstack([pic,(ai*255).round().astype(np.uint8)]))
        chk=chk*(1-ai[...,None])+(f*.8+np.array([[0,0,60],[0,60,0],[60,0,0],[50,50,0]][i]))*ai[...,None]
    print(n,"area",int(al.sum()),"per finger",[int((cv2.imread(B+f'al/f_{n}_{i}.png',-1)[...,3]>128).sum()) for i in range(4)])
    tiles.append(cv2.resize(np.clip(chk,0,255).astype(np.uint8)[850:1210,340:770],None,fx=1.4,fy=1.4,interpolation=cv2.INTER_CUBIC))
cv2.imwrite(B+"cut_chk1.jpg",np.hstack(tiles),[1,93])
