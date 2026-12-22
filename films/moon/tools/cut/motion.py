# motion.py DIR : mean change between neighbouring frames, flags jumps (>2.2x the local median) and brightness flicker
import sys,glob,subprocess,statistics as st
fs=sorted(glob.glob(sys.argv[1]+'/*.png')); W,H=54,96
def px(f): return subprocess.run(['ffmpeg','-v','error','-i',f,'-vf',f'scale={W}:{H}','-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True).stdout
P=[px(f) for f in fs]; n=lambda f:f.split('/')[-1][:-4]
d=[sum(abs(a-b) for a,b in zip(P[i],P[i+1]))/len(P[i]) for i in range(len(P)-1)]; L=[sum(p)/len(p) for p in P]
print('change',' '.join(f'{x:.1f}' for x in d)); print('luma',' '.join(f'{x:.0f}' for x in L))
for i,x in enumerate(d):
    m=st.median(d[max(0,i-4):i+5])
    if x>2.2*m and x>2: print('JUMP',n(fs[i]),'->',n(fs[i+1]),f'{x:.1f} vs {m:.1f}')
    if x<0.05: print('FROZEN',n(fs[i]),n(fs[i+1]))
