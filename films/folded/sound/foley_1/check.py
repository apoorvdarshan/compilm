# /// script
# dependencies = ["numpy", "scipy", "soundfile"]
# ///
import json, sys; sys.path.insert(0, "sound/foley_1")
from lib import *; import soundfile as sf
C = json.load(open("sound/foley_1/cues.json")); T = {}
bad = 0
for p in sorted(HERE.glob("*.wav")):
    x, sr = sf.read(p, always_2d=True); i = sf.info(p); e = max(np.abs(x[0]).max(), np.abs(x[-1]).max()); dc = np.abs(x.mean(0)).max(); mono = 10 * np.log10(((x.mean(1)) ** 2).mean() / ((x ** 2).mean() + 1e-15) + 1e-15)
    ok = sr == 48000 and i.channels == 2 and i.subtype == "PCM_24" and e < .003 and dc < .002 and np.abs(x).max() < 1 and np.isfinite(x).all(); bad += not ok
    if not ok or mono < -1.5: print(p.name, sr, i.channels, i.subtype, "edge", round(e, 5), "dc", round(dc, 5), "mono loss", round(mono, 1))
print("files with a fault:", bad)
x, _ = sf.read("sound/foley_1/stem.wav"); print("stem samples", len(x), "wanted", 444 * 2000, "peak", round(float(dB(np.abs(x).max())), 2))
for c in C["cues"]:                                            # is the attack where the cue says?
    if c["file"][5:-4] in ("tag_drop", "eye_snap", "thump_eye", "button_tick", "lens_tick", "unfold_1", "unfold_2", "string_slip", "roll_eye", "flap_lift", "mouth_unstick"):
        a = int((c["frame"] - 6) * PF); g = x[a:a + 9 * PF]; e = envelope(hp(g, 700), 2); print(c["file"], c["frame"], "loudest instant in the stem", round(c["frame"] - 6 + e.argmax() / PF, 2))
for n, a, b in (("s05 before the snap", 246, 254), ("s06 after the air stops", 319, 336), ("s04 end", 244, 246)):
    print(n, "rms dBFS", round(10 * np.log10((x[a * PF:b * PF] ** 2).mean() + 1e-15), 1))
def part(f):
    m = sf.read(f, always_2d=True)[0].mean(1); X = np.abs(np.fft.rfft(m * np.hanning(len(m)), 1 << 18)); fr = np.fft.rfftfreq(1 << 18, 1 / SR); return [int(round(fr[(fr > lo) & (fr < hi)][X[(fr > lo) & (fr < hi)].argmax()])) for lo, hi in ((900, 1300), (2400, 3100), (4950, 5400), (8500, 9300))]
print("bell partials, tremble / shiver / foley_2 ding:", part("sound/foley_1/pick_bell_tremble.wav"), part("sound/foley_1/pick_bell_shiver.wav"), part("sound/foley_2/pick_ding.wav"))
V = json.load(open("sound/voice_man/timing.json")); S = {c["file"]: c for c in C["cues"]}
print("mouth cues:", [(k, S[f"pick_mouth_{k}.wav"]["frame"]) for k in ("tanomu", "tatande", "mitsukaru")], "voice lines:", [(l["id"], round(336 + l["start"] * 24, 2)) for l in V["lines"]])
