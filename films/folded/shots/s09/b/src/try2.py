import sys; sys.path.insert(0,"shots/s09/b/src")
from stand import *
front=rd(W0+"cut_v.png"); back=rd(W0+"back_fit.png"); clean=rd(W0+"clean_v.png")
p=paper(front,back,ss=2); A=place(); bg=cv2.warpPerspective(clean,A,OUT,flags=cv2.INTER_AREA)
sel=eval(sys.argv[1]); row=[]
for k,d,l in sel:
    p.scene.lean=lean(l)
    f=compose(bg,*p.scene.draw(facets(p,k,d),A)); row.append(f[330:1650,130:1010])
cv2.imwrite(sys.argv[2],np.hstack(row))
