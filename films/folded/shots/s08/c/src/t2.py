from comp import *
w=World(1.0); ims=[]
F=dict(frz=1,live=0,a1=180)
for v in ('gold','amber','teal','red','violet'):
    ims.append([cv2.resize(render(w,void=v,**F,a2=a),(420,747),interpolation=cv2.INTER_AREA) for a in (0,180)])
cv2.imwrite(sys.argv[1],(np.vstack([np.hstack([i[j] for i in ims]) for j in (0,1)])[:,:,::-1]*255).astype(np.uint8))
