from comp import *
w=world(1.0)
G=[("bent",300,600,165,0),("flat",560,742,96,4),("up",330,352,120,-4)]
F=dict(frz=1,live=0,void='red',gull=G)
st=[dict(L1=.62,g1=1,void='red',gull=G),dict(F,a1=60,L1=1,g1=.4),dict(F,a1=112,L1=1,g1=.3),dict(F,a1=180),dict(F,a1=180,a2=70),dict(F,a1=180,a2=120),dict(F,a1=180,a2=150),dict(F,a1=180,a2=180)]
ims=[]
for i,x in enumerate(st):
    im=render(w,**x); ims.append(cv2.resize(im,(540,960),interpolation=cv2.INTER_AREA)); print(i,round(float((im@V(.2126,.7152,.0722)).mean()*255)))
    if i in (0,7): out(im,f'work/t3_{i}.png')
cv2.imwrite(sys.argv[1],(np.vstack([np.hstack(ims[:4]),np.hstack(ims[4:])])[:,:,::-1]*255).astype(np.uint8))
