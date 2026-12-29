"""src/crop.py out.png file:start:end ... zoomed spectrograms"""
import sys; sys.path.insert(0, __file__.rsplit("/",1)[0]); from ears import *
it=[]
for a in sys.argv[2:]:
    p,s,e=a.split(":"); x=load(p)[int(float(s)*SR):int(float(e)*SR)]; r,f,v,c=feats(x)
    it.append((a,x,r,f,v)); m=[(i,int(f[i])) for i in range(len(f)) if v[i]>.6 and db(r[i])>-50]; print(a,"f0:",m[::2])
picture(it,sys.argv[1],tmax=max(len(i[1]) for i in it)/SR)
