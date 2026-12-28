"""How far is a drawn back from its front? Local shift by phase correlation of edge maps, on a grid of windows."""
import sys; sys.path.insert(0,'art/lib/paper_back')
import numpy as np, cv2
from back import load
def edges(a):
    g=cv2.cvtColor(a[...,:3],cv2.COLOR_RGB2GRAY).astype(np.float32); g=cv2.GaussianBlur(g,(0,0),1.5)
    m=cv2.magnitude(cv2.Sobel(g,cv2.CV_32F,1,0),cv2.Sobel(g,cv2.CV_32F,0,1))
    return m/(cv2.GaussianBlur(m,(0,0),40)+4)
def field(front,back,win=256,step=128):
    A,B=edges(front),edges(back); H,W=A.shape; han=cv2.createHanningWindow((win,win),cv2.CV_32F); r=[]
    for y in range(0,H-win+1,step):
        for x in range(0,W-win+1,step):
            (dx,dy),q=cv2.phaseCorrelate(A[y:y+win,x:x+win],B[y:y+win,x:x+win],han); r.append((x+win//2,y+win//2,dx,dy,q))
    return np.array(r)
if __name__=='__main__':
    f,b=load(sys.argv[1]),load(sys.argv[2]); print(f.shape,b.shape)
    r=field(f,b); g=r[r[:,4]>0.08]; d=np.hypot(g[:,2],g[:,3])
    print('windows',len(r),'trusted',len(g),'median shift %.2f px  p90 %.2f  max %.2f'%(np.median(d),np.percentile(d,90),d.max()),'mean dx,dy',g[:,2:4].mean(0).round(2))
