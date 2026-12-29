import sys, numpy as np, cv2
a=cv2.imread(sys.argv[1]).astype(np.float32); H,W=a.shape[:2]
d=255-cv2.GaussianBlur(a[...,1],(0,0),3)
def lines(d,axis_len,n):  # centres of vertical bands in horizontal strips
    H,W=d.shape; prof=d.mean(0); prof=prof-cv2.GaussianBlur(prof[None],(0,0),60)[0]
    pk=[x for x in range(25,W-25) if prof[x]==prof[max(0,x-60):x+61].max() and prof[x]>6]
    out=[]
    for x0 in pk:
        c=[]
        for y in range(0,H,64):
            s=d[y:y+64,max(0,x0-38):x0+39].mean(0); s=np.clip(s-np.percentile(s,35),0,None); c.append(max(0,x0-38)+(s*np.arange(len(s))).sum()/max(s.sum(),1e-3))
        c=np.array(c); t=np.arange(len(c))*64+32; k=np.polyfit(t,c,1); out.append((x0,k[0]*H,np.abs(c-np.polyval(k,t)).max()))
    return out
for name,m in (('vertical',d),('horizontal',d.T)):
    for x,tilt,dev in lines(m,0,0): print(name,'at',x,'tilt over the plate %.1f px'%tilt,'max deviation %.1f px'%dev)
