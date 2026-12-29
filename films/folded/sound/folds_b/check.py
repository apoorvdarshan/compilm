"""Checks the finished files against the design (nobody can hear them, so everything that can be measured is)."""
import json, glob, numpy as np, family as f
C=json.load(open(f.HERE+"/cues.json")); SR=f.SR; ms=f.ms
db=lambda v:20*np.log10(max(v,1e-9)); bad=[]
def spec(y):
    F=np.abs(np.fft.rfft(y*np.hanning(2*len(y))[len(y):],65536))**2; q=np.fft.rfftfreq(65536,1/SR); return F,q
def clickof(n):
    x=f.load(n).mean(1); h=ms(C[n]["hit_ms"]); return x[h-ms(1):h+ms(12)]
print("file                 hit err  hold     click    gap->lay  lay attack  lay centre  -40 dB   tail floor  mono loss  click = nail's click (corr)")
last=None
for n in sorted(k for k in C if k.startswith("fold_")):
    k=int(n[5]); x=f.load(n); m=x.mean(1); h=int(round(C[n]["hit_ms"]*SR/1000)); L=h+ms(f.GAP[k])
    c=m[h-ms(1):h+ms(10)]; err=(int(np.argmax(np.abs(c)>.3*np.abs(c).max()))-ms(1))/SR*1000
    hold=db(np.abs(m[h-ms(f.HOLD[k])+ms(.5):h-ms(.8)]).max())-db(np.abs(c).max())
    y=m[L:]; e=np.array([np.abs(y[i:i+48]).max() for i in range(0,len(y)-48,48)]); att=int(np.argmax(e>e.max()*.8))+1
    pk=e.argmax(); d40=next((i for i in range(pk,len(e)) if e[i:].max()<e.max()/100),len(e))
    F,q=spec(y[:ms(max(20,f.TAIL[k]*.4))]); r=(q>60)&(q<12000); cen=np.exp((np.log(q[r])*F[r]).sum()/F[r].sum())
    ref=clickof(f"fold_1_nail_{'abc'['abcdef'.index(n[-1])%3]}"); a=clickof(n); cc=max(np.correlate(a,ref,"full"))/np.sqrt((a**2).sum()*(ref**2).sum())
    mono=f.loud(np.stack([m,m],1))-f.loud(x)
    fl=db(np.abs(x[-ms(4):]).max())
    print(f"{n:20s} {err:+5.1f}ms {hold:6.0f}dB {db(np.abs(c).max()):6.1f}dB {f.GAP[k]:6.0f}ms {att:7d}ms {cen:9.0f}Hz {d40:7d}ms {fl:8.0f}dB {mono:8.1f}dB {cc:8.2f}")
    if abs(err)>1.2: bad.append((n,"hit",err))
    if hold>-25: bad.append((n,"hold not silent",hold))
    if att>6: bad.append((n,"soft landing",att))
    if fl>-60: bad.append((n,"tail cut",fl))
    if mono<-2.5: bad.append((n,"mono loss",mono))
    if cc<.75: bad.append((n,"click differs",cc))
    if n.startswith("fold_") and n.endswith("_a"):
        if last and cen>last*.9: bad.append((n,"lay not lower than the size before",(cen,last)))
        last=cen
for n in C:
    x=f.load(n); p=f.peak(x)
    if p>-2.5 or not np.isfinite(x).all() or abs(x.mean())>1e-3: bad.append((n,"level",p))
print("\nPROBLEMS" if bad else "\nno problems found",*bad,sep="\n  ")
