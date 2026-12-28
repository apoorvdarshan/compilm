"""Checks every delivered file: format, snap on its frame, silence after, no clip, no DC, and draws the sheets."""
import json, wave
from build import *
rows = json.loads((OUT / "measured.json").read_text()); bad = 0
def attack(x):
    y = filt(x, ("hp", 200)); e = np.sqrt(np.convolve((y ** 2).sum(1), np.ones(144) / 144, "same")); k = int(np.argmax(e)); t = e[k] * G(-14)
    while k > 0 and e[k] > t: k -= 1
    return k + 72
for r in rows:
    f = OUT / r["file"]; w = wave.open(str(f)); x = read(f, 2); msg = []
    if (w.getframerate(), w.getnchannels(), w.getsampwidth()) != (48000, 2, 3): msg.append("format")
    if np.abs(x).max() > .92: msg.append("hot")
    if np.abs(x.mean(0)).max() > 2e-4: msg.append("dc")
    if db(np.abs(x[-240:]).max()) > db(np.abs(x).max()) - 45: msg.append(f"end not silent {db(np.abs(x[-240:]).max()):.0f}")
    if r["file"].startswith(("pick_", "takes")) and "breath" not in r["file"] and "swell" not in r["file"]:
        d = (attack(x) - r["sync_frame"] * FR) / 48
        s = int(r["sync_frame"] * FR); q = env(x, 5); pre = q[int(s / 240) - 1:int(s / 240)]; msg.append(f"snap {d:+.1f} ms"); bad += abs(d) > 5
    if msg and not (len(msg) == 1 and abs(float(msg[0].split()[1]) if msg[0].startswith("snap") else 9) < 5): print(r["file"], msg); bad += 1
print("problems:", bad, "of", len(rows))
L = lambda n: read(OUT / n, 2)
A = [(n, L(n), ()) for n in ("pick_swell.wav", "pick_breath.wav", "pick_breath_in.wav", "pick_breath_out.wav", "open/open_2_letter.wav", "open/open_4_sheet.wav", "lines/line_face_20f.wav", "lines/line_sky_34f.wav", "layers/7_tail.wav", "layers/8_tail.wav")]
sheet(A, OUT / f"look/{sys.argv[1]}_a.png", cols=2, w=900, h=200)
c = json.loads((OUT / "cues.json").read_text())["cues"]; y = L("stem_folds.wav")
sheet([(n, x, m) for n, x, m in (("seq s09 commuters", L("seq/seq_commuters_s09.wav"), [(q["frame"] - 534) / 24 for q in c if q["shot"] == "s09"]), ("seq s13 room", L("seq/seq_room_s13.wav"), [(q["frame"] - 792) / 24 for q in c if q["shot"] == "s13"]),
       ("stem 0-44.25 s", y, [k / 24 for k in (0, 60, 114, 174, 246, 282, 336, 444, 534, 600, 666, 732, 792, 888, 954, 1026)]))], OUT / f"look/{sys.argv[1]}_b.png", cols=1, w=1700, h=220)
for sh, a, b in (("s01", 0, 60), ("s03", 114, 174), ("s04", 174, 246), ("s08", 444, 534), ("s09", 534, 600), ("s10", 600, 666), ("s11", 666, 732), ("s12", 732, 792), ("s13", 792, 888), ("s16", 1026, 1062)):
    print(sh, "loudest 200 ms", round(loud(y[a * FR:b * FR]), 1), "phone", round(loud(phone(y[a * FR:b * FR])), 1), "LUFS")
