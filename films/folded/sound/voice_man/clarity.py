"""Offline intelligibility test: play each line (and whole pick) through 12 rough conditions, transcribe, count correct hearings."""
import subprocess, sys, tempfile, os, json, re, wave
import numpy as np
from analyze import load
from scipy.signal import butter, sosfiltfilt
M=os.environ["WHISPER_MODEL"]; R=16000
def noise(n, rng):
    X=np.fft.rfft(rng.standard_normal(n)); f=np.fft.rfftfreq(n,1/R); return np.fft.irfft(X/np.sqrt(np.maximum(f,60)),n)
def conds(x):
    a=np.sqrt(np.mean(x[np.abs(x)>np.abs(x).max()*.05]**2)); phone=sosfiltfilt(butter(2,[350,6000],"band",fs=R,output="sos"),x)
    for i,(y,snr) in enumerate([(x,40),(x,20),(x,14),(x,10),(phone,40),(phone,20),(phone,14),(phone,10)]):
        for pad in (.3,.8):
            rng=np.random.default_rng(i*7+int(pad*10)); p=int(pad*R); z=np.concatenate([np.zeros(p),y,np.zeros(int(.7*R))]); n=noise(len(z),rng); n*=a/np.sqrt(np.mean(n**2))*10**(-snr/20)
            yield z+n
PAT=dict(tanomu=r"頼む|たのむ|タノム", tatande=r"[たタ畳立経断建裁]?[たタ]?[んン]でく?れ", mitsukaru=r"見つかる|みつかる|見付かる")
def run(specs):
    with tempfile.TemporaryDirectory() as d:
        fs=[]
        for k,(p,a,b,w) in enumerate(specs):
            x=load(p,R); x=x[int(a*R):int(b*R)] if b else x
            for j,z in enumerate(conds(x)):
                f=f"{d}/{k}_{j}.wav"; q=(np.clip(z/np.abs(z).max()*.6,-1,1)*32767).astype("<i2"); h=wave.open(f,"wb"); h.setnchannels(1); h.setsampwidth(2); h.setframerate(R); h.writeframes(q.tobytes()); h.close(); fs.append(f)
        for i in range(0,len(fs),40): subprocess.run(["whisper-cli","-m",M,"-l","ja","-otxt","-np",*fs[i:i+40]],capture_output=True)
        for k,(p,a,b,w) in enumerate(specs):
            T=[]
            for j in range(16):
                try: T.append(open(f"{d}/{k}_{j}.wav.txt","rb").read().decode("utf8","replace").replace("\n"," ").strip())
                except FileNotFoundError: T.append("?")
            hit={ww:sum(bool(re.search(PAT[ww],t)) for t in T) for ww in w}
            bad=sorted({t for t in T if not all(re.search(PAT[ww],t) for ww in w)})
            print(f"{os.path.basename(p):28s} {a:.2f}-{b or 0:.2f}", " ".join(f"{q}:{n}/16" for q,n in hit.items()), " misses:", " / ".join(bad)[:230], flush=True)
if __name__=="__main__":
    S=[]
    for s in sys.argv[1:]:
        p,a,b,w=(s.split(",")+["0","0","tanomu+tatande+mitsukaru"])[:4] if s.count(",")==3 else (s,"0","0","tanomu+tatande+mitsukaru")
        S.append((p,float(a),float(b),w.split("+")))
    run(S)
