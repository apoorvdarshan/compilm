"""The plates on real folds (art/lib/crease/fold.py): is the ghost exactly behind its front, does it read as paper?"""
import sys; sys.path.insert(0,'art/lib/crease')
import cv2, numpy as np
from fold import Paper
P='art/lib/paper_back/'; rd=lambda p: cv2.imread(p, cv2.IMREAD_UNCHANGED)
v=sys.argv[1]
desk=rd('art/look/hook.png')[...,:3]
out=[]
t=Paper(rd('art/bg_town.png')[...,:3], rd(P+'town_back.png'), under=rd(P+'plain_back.png')).fold((0,846),(1152,846),'below')
out+=[t.frame(0,60),t.frame(0,125),t.frame(0,180)]
r=Paper(rd('art/bg_office_wide.png')[...,:3], rd(P+'room_back.png'), bg=(60,30,40)).fold((288,0),(288,2048),'left').fold((864,0),(864,2048),'right').fold((0,1300),(1152,1300),'below')
out+=[r.frame(1,130),r.frame(2,110)]
m=rd(P+'man_back.png'); f=np.dstack([rd('art/man_flat.png')[...,:3],m[...,3]])
q=Paper(f,m,bg=(70,40,90)).fold((565,0),(565,2048),'right').fold((0,1100),(1152,1100),'below')
out+=[q.frame(0,120),q.frame(0,180),q.frame(1,130)]
cv2.imwrite(P+f'tools_check/folds_{v}.jpg', np.vstack([np.hstack([cv2.resize(x[...,:3],(500,889),interpolation=cv2.INTER_AREA) for x in out[i:i+4]]) for i in (0,4)]))
cv2.imwrite(P+f'tools_check/fold_town_{v}.png', out[1])
