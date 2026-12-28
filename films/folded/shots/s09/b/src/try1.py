import sys; sys.path.insert(0,"shots/s09/b/src")
from stand import *
front=rd(W0+"cut_v.png"); back=match_back(front,rd(W0+"back_v.png")); cv2.imwrite(W0+"back_fit.png",back)
clean=rd(W0+"clean_v.png")
p=paper(front,back,ss=1)
A=place(); bg=cv2.warpPerspective(clean,A,OUT,flags=cv2.INTER_AREA)
c=clean
def m(x0,y0,x1,y1): return clean[y0:y1,x0:x1].reshape(-1,3).mean(0).round(1)
print('basket shadow',m(860,1500,960,1560),'lit near',m(700,1600,850,1660), 'packet shadow', m(860,1030,930,1060))
row=[]
for k,d,l in [(0,0,0),(0,40,0),(0,90,0),(0,140,0),(1,0,0),(1,80,0),(2,0,0),(2,70,0),(3,0,0),(3,60,0),(3,125,0),(4,0,0),(4,0,9)]:
    p.scene.lean=lean(l)
    f=compose(bg,*p.scene.draw(facets(p,k,d),A)); row.append(cv2.resize(f,None,fx=.42,fy=.42,interpolation=cv2.INTER_AREA))
row.append(np.zeros_like(row[0]))
cv2.imwrite(W0+"try1.jpg",np.vstack([np.hstack(row[:7]),np.hstack(row[7:])]))
