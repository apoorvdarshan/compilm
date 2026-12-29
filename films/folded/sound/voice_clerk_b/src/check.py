"""Verifies the delivered files: format, length, peaks, clicks, silence where silence is meant."""
import sys, glob, json; sys.path.insert(0, __file__.rsplit("/", 1)[0]); from ears import *
for p in sorted(glob.glob("pick_*.wav")+glob.glob("alt_*.wav")+["stem_clerk_b.wav"]):
    ch = int(subprocess.run(["ffprobe","-v","error","-show_entries","stream=channels","-of","csv=p=0",p],capture_output=True,text=True).stdout); x = load(p, ch); x = x.reshape(len(x), -1)
    d = np.abs(np.diff(x, axis=0)).max(); loc = np.abs(np.diff(x[:, 0])); sp = (loc > 14*np.sqrt(np.convolve(loc**2, np.ones(960)/960, "same"))+1e-4).sum()
    print(f"{p:32} {ch}ch {len(x)/SR:7.3f}s peak {db(np.abs(x).max()):6.1f} first {db(abs(x[0]).max()):.0f} last {db(abs(x[-1]).max()):.0f} dc {x.mean():.1e} clicks {sp}")
x = load("stem_clerk_b.wav", 2); F = 2000; print("stem samples", len(x), "=", len(x)/F, "frames")
r = json.load(open("timing.json"))["cues"]; m = np.zeros(1062, bool)
for c in r: m[c["frame"]:int(np.ceil(c["end_frame"]))+1] = True
q = np.array([np.abs(x[i*F:(i+1)*F]).max() for i in range(1062)]); print("frames with sound outside cues:", int((q[~m] > 0).sum())); 
s = q > 10**(-55/20); i = 0; out = []
while i < 1062:
    j = i
    while j < 1062 and s[j] == s[i]: j += 1
    if not s[i] and j-i >= 12: out.append((i, j))
    i = j
print("silences:", out)
