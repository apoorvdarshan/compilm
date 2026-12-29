"""Cut the painted plates into clean layers (all in plate space, 1152x2048)."""
import cv2, numpy as np
P='work/plates/'; L='layers/'
rd=lambda f: cv2.imread(f)[:,:,::-1].astype(np.float32)
wr=lambda f,a: cv2.imwrite(f,np.clip(a,0,255).astype(np.uint8)[:,:,[2,1,0]+([3] if a.shape[2]==4 else [])])
ref=rd('../../../art/bg_town.png')
def reg(img,mask,name):
    g=lambda a: cv2.GaussianBlur(cv2.cvtColor(np.clip(a,0,255).astype(np.uint8),cv2.COLOR_RGB2GRAY),(0,0),1.5).astype(np.float32)
    M=np.eye(2,3,dtype=np.float32)
    cc,M=cv2.findTransformECC(g(img),g(ref),M,cv2.MOTION_AFFINE,(3,300,1e-7),mask.astype(np.uint8)*255,5)
    c=np.array([[0,0,1],[1152,0,1],[0,2048,1],[1152,2048,1]],np.float32)
    print(name,'ecc',round(cc,4),'corner shift',np.round((M@c.T).T-c[:,:2],2).tolist())
    return M
def key(img):
    r,g,b=img[...,0],img[...,1],img[...,2]
    d=g-np.maximum(r,b); K=np.median(img[d>200],axis=0); kd=K[1]-max(K[0],K[2])
    bg=cv2.dilate((d>150).astype(np.uint8),np.ones((9,9)))>0
    a=1-np.clip((d-26)/(kd*0.93-26),0,1); a=np.where(bg,a,1.0)
    C=(img-(1-a)[...,None]*K)/np.maximum(a,.12)[...,None]
    lim=np.maximum(C[...,0],C[...,2])+4
    near=cv2.dilate((d>150).astype(np.uint8),np.ones((7,7)))>0
    C[...,1]=np.where(near,np.minimum(C[...,1],lim),C[...,1])
    C=np.clip(C,0,255)
    # bleed solid colour outwards so resampling never picks up green
    w=(a>.85).astype(np.float32); acc=C*w[...,None]; fill=C.copy()
    b1=cv2.GaussianBlur(acc,(0,0),3); bw=cv2.GaussianBlur(w,(0,0),3)[...,None]
    fill=np.where((a>.85)[...,None],C,b1/np.maximum(bw,1e-3)); fill=np.where(bw>1e-3,fill,0)
    mix=np.clip((a-.3)/.55,0,1)[...,None]
    return C*mix+fill*(1-mix),a
near=rd(P+'near.png'); land=rd(P+'land.png'); sky=rd(P+'sky.png')
cn,an=key(near); cl,al=key(land)
wr(L+'near.png',np.dstack([cn,an*255])); wr(L+'land.png',np.dstack([cl,al*255])); wr(L+'sky.png',sky)
reg(near,(an>.99),'near')
m=(al>.99)&(cv2.dilate(an,np.ones((9,9)))<.01); reg(land,m,'land')
m=(cv2.dilate(al,np.ones((9,9)))<.01)&(cv2.dilate(an,np.ones((9,9)))<.01); reg(sky,m,'sky')
c=sky*(1-al[...,None])+cl*al[...,None]; c=c*(1-an[...,None])+cn*an[...,None]
wr('work/comp0.png',c)
cv2.imwrite('work/cmp0.jpg',np.hstack([ref,c]).astype(np.uint8)[:,:,::-1])
