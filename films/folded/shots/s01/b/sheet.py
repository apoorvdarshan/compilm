import sys,glob
from PIL import Image
d,out,cols,w=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4])
crop=tuple(map(int,sys.argv[5].split(","))) if len(sys.argv)>5 else None
fs=sorted(glob.glob(d+"/f*.png")); ims=[]
for f in fs:
    m=Image.open(f).convert("RGB"); m=m.crop(crop) if crop else m; ims.append(m.resize((w,round(m.height*w/m.width)),Image.LANCZOS))
h=ims[0].height; r=-(-len(ims)//cols); s=Image.new("RGB",(cols*w,r*h))
for i,m in enumerate(ims): s.paste(m,((i%cols)*w,(i//cols)*h))
s.save(out,quality=90); print([f[-6:-4] for f in fs],s.size)
