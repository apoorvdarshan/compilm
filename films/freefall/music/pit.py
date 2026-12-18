"""Sample player and mix desk for the Free Fall score."""
from collections import defaultdict
from functools import lru_cache
import math, re, subprocess
import numpy as np
from scipy import signal, ndimage
import soundfile as sf
from library import parts, drums, ROOT, CACHE

sr=48000
rand=np.random.default_rng(8787)
stage=np.zeros((60*sr,2))
bank=defaultdict(lambda:defaultdict(list))
turn=defaultdict(int)
events=[]
for f in sorted(CACHE.glob('*-*-*.wav')):
    name,root,_=f.stem.split('-')
    bank[name][int(root)].append(f)

longs={'reed','fl','ob','bow','va','cello','hn','br','tr'}
trim=dict(db=1.25,vc=1.12,pz=1.16,bn=.94,tu=1.08,tp=.77,tb=.8,br=.85,
          gl=.65,xy=.8,hp=1.22,pf=.93,crash=.71,tri=.66,cl=1.06,sp=1.02)

@lru_cache(maxsize=160)
def sample(file):
    name,root,_=file.stem.split('-')
    x,rate=sf.read(file,frames=192000,always_2d=True,dtype='float32')
    # Preserve stereo ambience but narrow each chair to make room for its neighbours.
    mid=x.mean(axis=1)
    side=(x[:,0]-x[:,-1])*.31
    x=np.column_stack((mid+side,mid-side))
    x=signal.sosfilt(signal.butter(2,32 if name in ('tu','db','kick','cello') else 78,
                                   'highpass',fs=rate,output='sos'),x,axis=0)
    n=rate//200
    power=(x[:len(x)//n*n].reshape(-1,2*n)**2).mean(1)
    peak=power[:240].max()
    arrival=np.argmax(power>.09*peak)*n
    rms=math.sqrt(ndimage.uniform_filter1d(power[:360],10,mode='constant').max())
    cents={'xy':1215,'gl':1215,'hp':-9}.get(name,0)
    # The low clarinet shorts sit somewhat flat. Match each attack to the sustained reeds.
    if name in ('cl','db','pz','vc','tu'):
        a=x[arrival:arrival+int(rate*.24)].mean(1)
        s=np.abs(np.fft.rfft(a*np.hanning(len(a))**.5,65536))
        hz=440*2**((int(root)-69)/12)
        grid=np.arange(-42,43)
        bins=(hz*65536/rate)*2**(grid/1200)
        scores=sum(np.interp(bins*h,np.arange(len(s)),s) for h in range(1,6))
        cents=.86*grid[scores.argmax()]
    return x/rms,rate,arrival,cents

def note(i,t,key,d,v=1,*,swell=0,bend=0,scoop=0,pan=None,exact=False):
    """Seconds; amplitude relative to a soloist; bends/scoops in semitones."""
    if isinstance(key,(list,tuple)):
        for k in key:note(i,t,k,d,v,swell=swell,bend=bend,scoop=scoop,pan=pan,exact=exact)
        return
    root=min(bank[i],key=lambda k:abs(k-key+(12 if i in ('gl','xy') else 0)))
    choice=bank[i][root]
    idx=(i,root)
    file=choice[turn[idx]%len(choice)]
    turn[idx]+=1
    x,rate,arrival,cents=sample(file)
    speed=rate/sr*2**((key-root-cents/100+rand.normal(0,.023 if i not in drums else .26))/12)
    lead=min(arrival,int((.095 if i in longs else .044)*rate))
    skip=arrival-lead
    dt=0 if exact else np.clip(rand.normal(0,.006),-.014,.014)
    start=round((t+dt)*sr-lead/speed)
    release=min(.165,d*.42) if i in longs else min(.096,d*.52)
    n=int((d+release)*sr+lead/speed)
    time=np.arange(n)/sr-lead/(sr*speed)
    pos=np.arange(n)*speed+skip
    if bend or scoop:
        movement=bend*np.clip((time/d-.35)/.65,0,1)**1.5+scoop*np.clip(1-time/.115,0,1)**2
        pos=skip+np.cumsum(speed*2**(movement/12))
    stop=min(n,np.searchsorted(pos,len(x)-1),len(stage)-start)
    pos=pos[:stop]
    a=pos.astype(int)
    y=x[a]+(x[a+1]-x[a])*(pos-a)[:,None]
    env=np.interp(time[:stop],(time[0],0,d*.2,d*.68,d,d+release),
                  (1-swell*.76,1-swell*.76,1-swell*.62,1,1-swell*.08,0))
    attack=min(stop//2,96 if i not in longs else 500)
    env[:attack]*=np.linspace(0,1,attack)
    env[-160:]*=np.linspace(1,0,min(stop,160))
    if pan is None:pan=parts[i][-1] if i in parts else (-.25 if i in ('ride','sn','tap') else .17)
    gains=np.sqrt([1-pan,1+pan])*v*trim.get(i,1)*rand.uniform(.944,1.052)
    stage[max(start,0):start+stop]+=y[max(-start,0):]*env[max(-start,0):,None]*gains
    events.append((t,i,key,d,v,dt))

def loud(file):
    text=subprocess.run(['ffmpeg','-hide_banner','-nostats','-i',file,'-af',
                         'ebur128=peak=true:framelog=verbose','-f','null','-'],
                        capture_output=True,text=True,check=True).stderr
    print(text.split('Summary:')[-1])
    return float(re.findall(r'I:\s+([-\d.]+) LUFS',text)[-1])

def finish():
    (CACHE/'notes.tsv').write_text('time\tpart\tmidi\tduration\tlevel\toffset\n'+
        ''.join('%.4f\t%s\t%d\t%.4f\t%.3f\t%.4f\n'%x for x in sorted(events)))
    print(len(events),'attacks')
    mix=stage.copy()
    # Small scoring room. Early reflections and a diffuse tail with treble damping.
    for ch in (0,1):
        t=np.arange(sr*2)/sr
        ir=rand.normal(size=len(t))*np.exp(-6*t)*np.clip((t-.024)*38,0,1)
        ir=signal.sosfilt(signal.butter(2,[185,6900],'bandpass',fs=sr,output='sos'),ir)
        ir*=.146/np.linalg.norm(ir)
        for sec,level in [(.017,.065),(.032,-.06),(.044,.047),(.067,.034)]:
            ir[int(sr*(sec+rand.uniform(-.003,.003)))]+=level
        mix[:,ch]+=signal.oaconvolve(.71*stage[:,ch]+.29*stage[:,1-ch],ir)[:len(mix)]
    rms=np.sqrt(np.maximum(ndimage.uniform_filter1d(np.mean(mix**2,axis=1),sr//5),0))
    mix/=np.maximum(1,rms[:,None]/1.02)**.43
    # Conductor's rides, in dB. Back away from the couple and the kitten,
    # carry the dive through the catch, then open up at the waterline.
    rides=[
        (0,-.3),(1.8,-.9),(2.2,0),(3.24,-2),(3.7,-1),(5.05,.25),
        (6.47,.6),(7.14,-1),(8,0),(9.84,.2),(12.1,-.4),(13.35,0),
        (14.3,0),(15.58,-1),(16.52,-2.5),(18.32,-2.5),(18.64,.7),
        (19.16,-.65),(20.3,-1.2),(20.7,0),(22,-1.5),(23.65,-1.5),
        (23.9,.1),(26.9,.2),(27.55,-1),(28,-3.2),(29.35,-3.2),
        (30.25,-2.3),(31.1,-1.3),(31.82,-.4),(32.4,-1.4),(33.26,-.4),
        (34.48,.35),(35.55,.8),(36.18,-.6),(37.45,-1.5),(37.8,-.3),
        (39,0),(41.7,.75),(42.35,.35),(43.05,1.4),(44.5,1.6),
        (46.95,.66),(47.31,1.2),(48.72,1.83),(50.1,.2),(50.96,-2.46),
        (52,-2.5),(53.5,-1.65),(54.85,0),(55.45,.1),(56.95,-.7),
        (58,.38),(58.91,.8)]
    mix*=10**(np.interp(np.arange(len(mix))/sr,*zip(*rides))[:,None]/20)
    mix[:240]*=np.linspace(0,1,240)[:,None]
    mix[-14400:]*=np.linspace(1,0,14400)[:,None]**2
    file=CACHE/'premaster.wav'
    sf.write(file,mix,sr,subtype='FLOAT')
    mix*=10**((-17.95-loud(file))/20)
    peak=ndimage.maximum_filter1d(np.max(abs(mix),axis=1),size=1201)
    gain=ndimage.uniform_filter1d(np.minimum(1,.742/np.maximum(peak,1e-7)),961)
    print('Limiter reduction dB',20*np.log10(gain.min()))
    file=ROOT/'out/music.wav'
    sf.write(file,mix*gain[:,None],sr,subtype='PCM_24')
    loud(file)
