"""One-off edit of make.py: one neck and collar for the whole cut, one gold in the hair, fewer threads. Run once from the w folder."""
import shutil


def rep(s, a, b):
    assert s.count(a) == 1, (s.count(a), a[:70])
    return s.replace(a, b)


shutil.copy('code/make.py', 'code/make_r4.py')
s = open('code/make.py').read()
s = rep(s, """        f=cv2.GaussianBlur(face(c,a).astype(np.float32),(0,0),.8)[...,None]; k=R*(1-f)*aE
        return c*(1-k)+bun*k,np.maximum(a,k)
""", """        f=cv2.GaussianBlur(face(c,a).astype(np.float32),(0,0),.8)[...,None]; k=R*(1-f)*aE
        c,a=c*(1-k)+bun*k,np.maximum(a,k)
        # from the middle of the bun down everything except the jaw is the wide drawing: neck, collar, uniform stand still
        k=np.clip((y-1340)/4,0,1)[...,None]*(1-f)
        return c*(1-k)+bun*k,a*(1-k)+aE*k
    # one gold for the lit hair
    def gold(c,a):
        z=np.zeros((H,W),np.float32); z[60:1180,0:330]=1; z[820:1180,205:]=0; z=cv2.GaussianBlur(z,(0,0),14)
        return z*np.clip((c[...,2]-120)/60,0,1)*np.clip((.55-c[...,0]/np.maximum(c[...,2],1))/.1,0,1)*(a[...,0]>.9)
    gs=[gold(c,a) for c,a in((A,aA),(Hc,aH),(E,aE))]; md=[np.median(c[g>.9],0) for c,g in zip((A,Hc,E),gs)]; tg=.35*md[0]+.65*md[2]
    A,Hc,E,E0=[np.clip(c*(1-g[...,None])+c*(tg/m)*g[...,None],0,255) for c,g,m in((A,gs[0],md[0]),(Hc,gs[1],md[1]),(E,gs[2],md[2]),(E0,gs[2],md[2]))]
""")
s = rep(s, "    cv2.setNumThreads(1)\n", "    cv2.setNumThreads(1)\n")
s = rep(s, "ProcessPoolExecutor(4,", "ProcessPoolExecutor(3,")
s = rep(s, "    print('sun',", "    if os.environ.get('SAY'): print('sun',")
open('code/make.py', 'w').write(s)
p = open('code/poses.py').read()
open('code/poses.py', 'w').write(p.replace(
    "cv2.imwrite(sys.argv[1], np.vstack([np.hstack([p[1000:1600] for p in P[:2]]), np.hstack([p[1000:1600] for p in P[2:]])]))",
    "cv2.imwrite(sys.argv[1], np.hstack([p[:1700] for p in (P[0], P[1], P[3])]))"))
print('patched')
