"""folds_b: one fold, eight sizes. Built only from the generated foley takes in raw/ (starched linen, playing cards, roof tin, sail canvas).

The gesture is always the same four moves:
  DRAW   friction runs along the crease, dead even, left to right, rising
  HOLD   a few ms of nothing
  CLICK  one playing card. The SAME card, same pitch, in all eight sizes. The building folds with the fingernail's click.
  LAY    the panel lands flat, then silence
Sizes step like paper formats: from one size to the next every time grows by sqrt 2 and over the eight sizes the lay sinks three octaves in equal steps.

  uv run --with numpy --with scipy python family.py            builds every file and cues.json
  uv run --with numpy --with scipy python family.py place out.wav FRAMES 8a@17 7b@40:-3 draw_sky@26 ...
        lays files so that the panel LANDS exactly on a 24 fps frame (for the draws: the click) (optional :gain in dB on top of the size ladder, ~pan -1..1)
"""
import sys, os, json, subprocess, functools
from fractions import Fraction
import numpy as np
from scipy.signal import resample_poly, butter, sosfilt, sosfiltfilt, lfilter
SR=48000; HERE=os.path.dirname(os.path.abspath(__file__)); R2=2**.5
ms=lambda t:int(round(t*SR/1000))
lin=lambda d:10**(d/20)

# ---------- bones ----------
@functools.lru_cache(None)
def raw(name):
    b=subprocess.run(["ffmpeg","-v","error","-i",f"{HERE}/raw/{name}.mp3","-f","f32le","-ac","1","-ar",str(SR),"-"],capture_output=True,check=True).stdout
    return np.frombuffer(b,np.float32).astype(np.float64)
def speed(x,r):
    f=Fraction(1/r).limit_denominator(160); return resample_poly(x,f.numerator,f.denominator)
def filt(x,lo=None,hi=None,o=4,zero=False):
    f=sosfiltfilt if zero else sosfilt
    if lo: x=f(butter(o,lo,"hp",fs=SR,output="sos"),x,axis=0)
    if hi and hi<SR/2-500: x=f(butter(o,hi,"lp",fs=SR,output="sos"),x,axis=0)
    return x
def bell(x,f0,g,q=1.0):
    A=10**(g/40); w=2*np.pi*f0/SR; a=np.sin(w)/(2*q); c=np.cos(w)
    b=np.array([1+a*A,-2*c,1-a*A]); d=np.array([1+a/A,-2*c,1-a/A]); return lfilter(b/d[0],d/d[0],x,axis=0)
def fade(x,a=.4,b=2):
    x=x.copy(); i=min(ms(a),len(x)); o=min(ms(b),len(x))
    if i: x[:i]*=np.linspace(0,1,i)
    if o: x[-o:]*=np.cos(np.linspace(0,np.pi/2,o))**2
    return x
def hit(name,t,dur,r=1.0,back=.5,thr=-14,lo=None,hi=None):
    """one struck event: starts `back` ms before it first reaches `thr` dB of its own peak. Peak = 1."""
    x=raw(name); a=max(0,int((t-.05)*SR)); s=x[a:a+int((dur*r/1000+.12)*SR)]
    w=np.abs(s[:ms(110)]); i=int(np.argmax(w>w.max()*lin(thr))); s=s[max(0,i-ms(back)):]
    s=filt(speed(s,r),lo,hi)[:ms(dur)]; return fade(s/np.abs(s).max(),.3,min(20,dur/4))
def even(name,t0,t1,r=1.0,lo=None,hi=None,win=18):
    """steady friction with its own wobble taken out, so the line it draws is dead straight. RMS = 1."""
    x=filt(speed(raw(name)[int(t0*SR):int(t1*SR)],r),lo,hi); n=ms(win)
    e=np.sqrt(np.convolve(x**2,np.hanning(n)/np.hanning(n).sum(),"same")+1e-10); y=x/np.maximum(e,e.max()*.02)
    return np.clip(y,-3.2,3.2)[n:-n]
def decay(x,d40,hold=0):
    n=np.arange(len(x)); t=np.maximum(0,n-ms(hold))/SR*1000; return x*10**(-2*t/d40)
def soft(x,d):
    return np.tanh(x*d)/np.tanh(d) if d else x
class Tape:
    def __init__(s,n): s.x=np.zeros((n,2))
    def put(s,y,at,g=0,pan=0.0):
        """y mono or stereo, `at` in samples, g dB, pan -1..1 (equal power)"""
        if y.ndim==1:
            p=(pan+1)*np.pi/4; y=np.stack([y*np.cos(p),y*np.sin(p)],1)*R2
        a=max(0,at); y=y[a-at:]; m=min(len(y),len(s.x)-a)
        if m>0: s.x[a:a+m]+=y[:m]*lin(g)

# ---------- the parts ----------
CARD=[.82,1.84,3.21]                                   # three clicks of one card
def click(v):
    c=hit("card_snap",CARD[v%3],42,r=[1,1.012,.99][(v//3)%3],lo=280,hi=15000)
    i=int(np.argmax(np.abs(c)>.3)); c=np.r_[np.zeros(ms(.5)),c][i:]                       # its edge sits exactly .5 ms in
    return decay(fade(c,.3,4),60,hold=4)
TICK=[("linen_crackle",1.27),("card_riffle",2.505),("linen_crackle",1.63),("card_riffle",3.42),("linen_crackle",1.92),("card_riffle",3.565)]
def grain(n,every,r,lo,v=0):
    """the edge of a riffled deck: tiny ticks, evenly spaced (6 % loose so it never becomes a note), each one a different card or fibre"""
    g=np.random.default_rng(100+v); T=[hit(b,t,9,r*q,back=.2,lo=lo) for b,t in TICK for q in (.9,1.0,1.12)]; y=np.zeros(n+ms(12)); p=0.0
    while p<n:
        k=T[g.integers(len(T))]; y[int(p):int(p)+len(k)]+=k*lin(-abs(g.normal(0,5)))*g.choice([-1,1]); p+=ms(1)*every*(1+.06*g.normal())
    y=y[:n]; return y/np.sqrt((y**2).mean()+1e-12)
def line(name,t,dur,r,lo,hi,width,rise=26,v=0,tick=0,tick_g=-3):
    """the draw: even friction, rises `rise` dB, stops as if cut with a knife; runs across the stereo field at constant speed"""
    y=even(name,*t,r=r,lo=lo,hi=hi); n=ms(dur); off=int((v*.37%1)*max(1,len(y)-n-1)); y=y[off:off+n]
    if len(y)<n: y=np.pad(y,(0,n-len(y)),mode="reflect")
    if tick: y=y*lin(-3)+grain(n,tick,max(.45,min(1.3,r)),lo,v)*lin(tick_g)
    u=np.linspace(0,1,n); y=y*10**((u**.8-1)*rise/20); y[:ms(3)]*=np.linspace(0,1,ms(3)); y[-ms(.7):]*=np.linspace(1,0,ms(.7))
    p=((2*u-1)*width+1)*np.pi/4; return np.stack([y*np.cos(p),y*np.sin(p)],1)*R2
# friction per size: bone, window, speed, low cut, high cut, level against the click (dB, RMS), second bone
DRAW={1:[("linen_press",(1.5,5.1),1.5,2500,None,-32)],
      2:[("linen_press",(1.5,5.1),1.2,1800,None,-31)],
      3:[("linen_press",(1.5,5.1),1.0,1200,None,-29)],
      4:[("linen_press",(1.5,5.1),.84,800,14000,-28)],
      5:[("linen_press",(1.5,5.1),.7,600,12000,-28),("sail_draw",(.3,1.5),1.4,300,7000,-31)],
      6:[("linen_press",(1.5,5.1),.6,500,11000,-29),("sail_draw",(.3,1.5),1.0,220,6000,-26)],
      7:[("tin_seam",(1.1,4.2),.8,400,9000,-28),("sail_draw",(.3,1.5),.75,160,5000,-24)],
      8:[("tin_seam",(1.1,4.2),.6,300,9000,-26),("sail_draw",(.3,1.5),.56,110,4000,-21)]}
FLICK=[.49,3.46,.90]; AIR=[2.33,3.28,3.61]; LIN=[.18,1.52,2.22,2.52,3.42,4.05,4.79]; SNAP=[.26,2.01,5.43]; EDGE=[.35,3.31]; CRACK=[.12,.97,2.75]
# the lay per size: (bone, times, speed, dB, low cut, high cut)
LAY={1:[("card_edge",EDGE,2.0,0,900,None),("linen_lay",LIN,4.6,-3,500,None)],
     2:[("card_edge",EDGE,1.5,0,650,None),("linen_lay",LIN,3.4,-2,380,None)],
     3:[("card_edge",EDGE,1.15,-1,420,None),("linen_flick",FLICK,2.2,-1,350,None),("linen_lay",LIN,2.5,-1,280,None),("linen_snap",SNAP,.95,-6,700,None)],
     4:[("linen_flick",FLICK,1.6,0,240,None),("linen_snap",SNAP,.7,-2,380,None),("linen_lay",LIN,1.9,-1,200,None),("card_edge",EDGE,.85,-3,300,None),("linen_air",AIR,1.5,-9,300,None)],
     5:[("sail_lay",[3.55,.09],1.5,0,150,None),("linen_flick",FLICK,1.15,0,170,None),("linen_snap",SNAP,.5,-2,260,None),("card_edge",EDGE,.62,-3,200,None),("linen_air",AIR,1.1,-8,220,None)],
     6:[("sail_crack",CRACK,.8,-3,250,None),("sail_lay",[3.55,.09],1.1,0,100,None),("tin_flex",[.63,.97],.9,-5,180,6000),("linen_snap",SNAP,.36,-3,180,None)],
     7:[("sail_crack",CRACK,.56,-3,180,None),("tin_damped",[.0],1.0,-1,75,None),("sail_draw",[3.29],1.2,-4,70,None),("tin_flex",[.63,.97],.62,-6,120,5000)],
     8:[("roof_slam",[.0],.82,-1,45,None),("tin_big",[.0],.72,-2,45,None),("sail_crack",CRACK,.42,-5,130,None),("tin_groan",[3.44],.55,-8,120,4000),("sail_draw",[3.29],.8,-4,38,300)]}
TAIL={1:30,2:42,3:60,4:92,5:140,6:260,7:480,8:900}     # ms to -40 dB, then nothing
LAYG={1:-9,2:-8,3:-6,4:-4,5:-2,6:1,7:4,8:6}            # lay against the click: the click stays, the world around it grows
WIDTH={1:0,2:.1,3:.2,4:.35,5:.4,6:.6,7:.8,8:1.0}
SAT={1:0,2:0,3:0,4:.5,5:.8,6:1.2,7:1.6,8:2.0}
PEAK=[None]+[2100/8**(k/7) for k in range(8)]          # Hz, where the lay is centred: 2100 ... 262, three octaves in seven equal steps
GAP=[None]+[15*R2**k for k in range(8)]                # ms click -> lay: 15 ... 170
LEN=[None]+[55*R2**k for k in range(8)]                # ms of draw: 55 ... 622
TICKS=[None]+[2.2*R2**k for k in range(8)]             # ms between the ticks of the draw: 2.2 ... 25
HOLD=[None]+[4*R2**(k*.7) for k in range(8)]           # ms of nothing before the click
WHO=[None,"nail","flap","letter","sheet","body","wall","hill","building"]
LOUD=[None,-33,-31,-28.5,-26,-23.5,-20,-16.5,-13]      # LUFS momentary each size has in the film; keeps the click itself at much the same level in all eight
def centre(y,d):
    n=min(len(y),ms(max(20,d*.4))); F=np.abs(np.fft.rfft(y[:n]*np.hanning(2*n)[n:],65536))**2; q=np.fft.rfftfreq(65536,1/SR); r=(q>60)&(q<12000)
    return np.exp((np.log(q[r])*F[r]).sum()/F[r].sum())
def tune(y,f0,d):
    """tilts the spectrum (a straight line in dB per octave) until the lay is centred on f0"""
    N=2**int(np.ceil(np.log2(len(y)*2))); Y=np.fft.rfft(y,N); o=np.log2(np.clip(np.fft.rfftfreq(N,1/SR),40,16000)/f0); a,b=-9,9
    for _ in range(18):
        m=(a+b)/2; z=np.fft.irfft(Y*10**(m*o/20),N)[:len(y)]; a,b=(m,b) if centre(z,d)<f0 else (a,m)
    return z
def lay(k,v=0,side=0):
    d=TAIL[k]*1.15+12; out=np.zeros(ms(d)+1)
    for j,(b,ts,r,g,lo,hi) in enumerate(LAY[k]):
        y=hit(b,ts[(v+side+j*side)%len(ts)],d,r*(1+.013*((v*2+side*3+j)%4-1.5)),thr=-4 if k>4 else -9,lo=lo,hi=hi); out[:len(y)]+=y[:len(out)]*lin(g)
    if k>4:                                                                     # exact landing: the edge arrives at full force in the first millisecond
        e=hit("card_edge",EDGE[(v+side)%2],45,[0,0,0,0,0,.8,.7,.6,.5][k],thr=-6,lo=250); out[:len(e)]+=e[:len(out)]*np.abs(out).max()*.9
        n=np.arange(len(out)); out*=1+1.0*np.exp(-n/ms(7))
    out=bell(out,PEAK[k],4,.7); out=decay(out,TAIL[k]*1.25,hold=3+k); out=tune(out,PEAK[k],TAIL[k]); return fade(out/np.abs(out).max(),.3,TAIL[k]*.35)
def fold(k,v=0,draw=True):
    """returns stereo array and the sample index of the click"""
    pre=ms(LEN[k]+HOLD[k]) if draw else ms(5); T=Tape(pre+ms(GAP[k])+ms(TAIL[k]*1.15+14)+ms(6))
    if draw:
        for j,(b,t,r,lo,hi,g) in enumerate(DRAW[k]):
            T.put(line(b,t,LEN[k],r,lo,hi,WIDTH[k],v=v+j,tick=0 if j else TICKS[k]),0,g+11)
    m=lay(k,v); s=filt(lay(k,v,1),180)*WIDTH[k]*.55; n=min(len(m),len(s)); st=np.stack([m[:n]+s[:n],m[:n]-s[:n]],1)
    st=soft(st/np.abs(st).max(),SAT[k]); T.put(st,pre+ms(GAP[k]),LAYG[k]); T.put(click(v),pre-ms(.5),0)
    return T.x,pre
def land(k,v=0):
    """only the panel landing: for when a lone draw has already made the crease and the picture holds its breath in between"""
    pre=ms(5); T=Tape(pre+ms(TAIL[k]*1.15+20)); m=lay(k,v); s=filt(lay(k,v,1),180)*WIDTH[k]*.55; n=min(len(m),len(s)); st=np.stack([m[:n]+s[:n],m[:n]-s[:n]],1)
    T.put(soft(st/np.abs(st).max(),SAT[k]),pre); return T.x,pre
def lone_draw(kind,frames,v=0):
    """the crease drawing itself, ending on the click exactly `frames` film frames after its first sample; nothing lands"""
    P={"skin":([("linen_press",(1.5,5.1),1.25,1500,None,-29)],.25,34),"face":([("linen_press",(1.5,5.1),.95,900,None,-29)],0,38),
       "sky":([("tin_seam",(1.1,4.2),.7,350,9000,-27),("linen_press",(1.5,5.1),.62,500,11000,-28),("sail_draw",(.3,1.5),.7,140,4000,-24)],1.0,40)}[kind]
    hold=ms(33 if kind=="sky" else 12); pre=frames*2000; dur=(pre-hold)/SR*1000; T=Tape(pre+ms(70))
    for j,(b,t,r,lo,hi,g) in enumerate(P[0]):
        T.put(line(b,t,dur,r,lo,hi,P[1],P[2],v+j),0,g+13)
    T.put(click(v),pre-ms(.5)); return T.x,pre
def unfold(k,v=0):
    """the same gesture backwards in time order: click first (the crease lets go), then the pull, then the sheet lands open with a breath of air"""
    pull=LEN[k]*1.2; pre=ms(5); at=pre+ms(18); L=at+ms(pull); T=Tape(L+ms(470))
    T.put(click(v),pre-ms(.5),-3)
    for j,(b,t,r,lo,hi,g) in enumerate(DRAW[k]): T.put(line(b,t,pull,r*1.12,lo,hi,-WIDTH[k],16,v+j),at,g+12)
    T.put(hit("linen_flick",FLICK[v%3],160,[1.3,1.0][v%2],lo=200),L,0); T.put(hit("linen_snap",SNAP[v%3],90,.8,lo=300),L,-4); T.put(np.repeat(lay(k,v)[:,None],2,1),L+ms(5),-5)
    for i,p in enumerate((-.7,.7)):                                             # the sheet pushes the air out to both sides
        a=raw("linen_air")[int([2.02,3.0][i]*SR):int([2.55,3.55][i]*SR)]; a=filt(speed(a,[1.05,.95][i]),220); T.put(fade(a/np.abs(a).max(),90,200),L-ms(110),-11,p)
    return T.x,L
def breath(v=0):
    """s01: the packet swells (air under starched cloth, fibres straining closer and closer together) and settles once on its smallest fold. 2.5 s."""
    T=Tape(int(2.5*SR)); W=raw("linen_swell"); up=ms(1050)
    a=raw("linen_air")[int(1.95*SR):int(2.5*SR)]; a=filt(speed(a/np.abs(a).max(),.52),170,6000); T.put(fade(a,500,260),ms(150),-15)       # in
    y=even("linen_press",1.5,5.1,r=.7,lo=1100)[:up]; u=np.linspace(0,1,len(y)); T.put(y*np.sin(np.pi*u**1.4)**2,ms(40),-42)
    for i,(t,q) in enumerate(zip([0,310,560,760,915,1035,1125],[2.39,2.54,2.68,2.83,2.95,3.08,2.0])):                                 # fibres: gaps shrink by sqrt 2 as everywhere else
        w=W[int((q-.015)*SR):int((q+.10)*SR)]; w=filt(speed(w/np.abs(w).max(),[.9,1,1.08,.95,1.02,1.1,1][i]),260); w=decay(w,95,hold=6); T.put(fade(w,1,30),ms(20+t),[-9,-12,-10,-8,-7,-9,-14][i],(-.3,.3,-.15,.2,0,.25,-.2)[i])
    a=raw("linen_air")[int(3.0*SR):int(3.6*SR)]; a=filt(speed(a/np.abs(a).max(),.8),200,7000); T.put(fade(a,150,420),ms(1190),-17)       # out
    f,p=fold(2,v,draw=False); at=ms(1500); T.put(f,at-p,-5); return T.x,at

# ---------- measuring and writing ----------
def kw(x):
    for b,a in (([1.53512485958697,-2.69169618940638,1.19839281085285],[1,-1.69065929318241,.73248077421585]),([1,-2,1],[1,-1.99004745483398,.99007225036621])): x=lfilter(b,a,x,axis=0)
    return x
def loud(x,phone=False):
    """momentary LUFS, loudest 400 ms; phone=True first removes what a phone speaker cannot play (below 300 Hz)"""
    x=np.pad(x,((ms(400),ms(400)),(0,0)))
    if phone: x=filt(x,300)
    c=np.cumsum((kw(x)**2).sum(1)); n=ms(400); return -.691+10*np.log10((c[n:]-c[:-n]).max()/n+1e-12)
def peak(x):
    return 20*np.log10(np.abs(resample_poly(x,4,1,axis=0)).max()+1e-9)
def write(path,x):
    x=np.clip(x,-1,1); p=subprocess.run(["ffmpeg","-v","error","-y","-f","f64le","-ac","2","-ar",str(SR),"-i","-","-c:a","pcm_s24le",path],input=x.astype("<f8").tobytes()); assert p.returncode==0
def finish(x,pk=-3.0):
    x=filt(x,32,o=2); x=x*lin(pk-peak(x)); x[-ms(3):]*=np.linspace(1,0,ms(3))[:,None]; return x
def main():
    C={}
    def add(name,xp,target,what,after=0):
        x=finish(xp[0]); L=loud(x); write(f"{HERE}/{name}.wav",x)
        C[name]=dict(file=f"sound/folds_b/{name}.wav",hit_ms=round(xp[1]/SR*1000,2),land_ms=round(xp[1]/SR*1000+after,2),len_ms=round(len(x)/SR*1000,1),gain_db=round(target-L,1),lufs_m=round(L,1),phone_loss_db=round(L-loud(x,True),1),use=what)
    use=[None,"s03 fingernail on the crease; last squares of s13","s03 first flap; s12 the slip; s14 last fold","s10 hands folding him back; s14","s04, s10, s16 title shut","s09 one per commuter; s11 the hand lands","s13 shelves and window; s08 hills","s08 the bay; s13 walls","s13 the room; s08 the horizon"]
    for k in range(1,9):
        for v in range(6 if k==5 else 3): add(f"fold_{k}_{WHO[k]}_{'abcdef'[v]}",fold(k,v),LOUD[k],use[k],GAP[k])
    for k,v in ((4,1),(5,1),(6,1),(7,1),(8,2)): add(f"land_{k}_{WHO[k]}",land(k,v),LOUD[k],"only the landing: "+{4:"s11 the hand tips over",5:"s10 his flat hand closes",6:"s13, s16",7:"s08 hills",8:"s08 the horizon, after draw_sky"}[k])
    add("draw_wrist",lone_draw("skin",24),-33,"s11 the crease draws itself across the wrist")
    add("draw_face",lone_draw("face",22,1),-32,"s12 the crease runs down her face")
    add("draw_sky",lone_draw("sky",26),-22,"s08 the line of light crosses the sky; cicadas stop on the click")
    for v in range(2): add(f"unfold_4_{'ab'[v]}",unfold(4+v,v),-26+v,"s04 the two unfolds; hit = sheet lands open")
    add("breath_packet",breath(),-36,"s01 swell and settle, 60 frames long: start it at frame 0 (land = the settle, frame 36)")
    json.dump(C,open(f"{HERE}/cues.json","w"),indent=1); return C
def load(name):
    b=subprocess.run(["ffmpeg","-v","error","-i",f"{HERE}/{name}.wav","-f","f32le","-ac","2","-ar",str(SR),"-"],capture_output=True,check=True).stdout
    return np.frombuffer(b,np.float32).reshape(-1,2).astype(np.float64)
def place(out,frames,items):
    C=json.load(open(f"{HERE}/cues.json")); T=Tape(int(round(frames*SR/24)))
    todo=[]
    for it in items:
        n,f=it.split("@"); f,_,q=f.partition("~"); f,_,g=f.partition(":"); q=float(q or 0)
        if n[0].isdigit(): n=f"fold_{n[0]}_{WHO[int(n[0])]}_{n[1]}"
        todo.append((float(f),n,float(g or 0),q))
    for f,n,g,q in sorted(todo):
        c=C[n]; at=int(round(f*SR/24))-int(round(c["land_ms"]*SR/1000)); k=int(n[5]) if n.startswith("fold_") else 0
        # every fold silences the one before it: whatever still rings is gone when this one holds its breath
        cut=at+int(round(c["hit_ms"]*SR/1000))-ms(HOLD[k] if k else 12 if n.startswith("draw") else 0); w=ms(14)
        if 0<cut-w and cut<len(T.x) and not n.startswith("breath"): T.x[cut-w:cut]*=np.cos(np.linspace(0,np.pi/2,w))[:,None]**2; T.x[cut:]=0
        T.put(load(n)*[min(1,1-q),min(1,1+q)],at,c["gain_db"]+g)
    x=T.x; p=peak(x); x=x*lin(min(0,-1-p)); write(out,x); print(f"{out}: {len(x)/SR:.3f}s, peak {peak(x):.1f} dBTP, loudest 400 ms {loud(x):.1f} LUFS, phone {loud(x,True):.1f}"+(f", turned down {p+1:.1f} dB" if p>-1 else ""))
if __name__=="__main__":
    if sys.argv[1:2]==["place"]: place(sys.argv[2],float(sys.argv[3]),sys.argv[4:])
    else:
        for n,c in main().items(): print(f"{n:22s} hit {c['hit_ms']:7.1f}  len {c['len_ms']:7.1f}  LUFSm {c['lufs_m']:6.1f}  gain {c['gain_db']:+6.1f}  phone loss {c['phone_loss_db']:4.1f}")
