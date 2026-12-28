"""write single layers to listen to with the classifier"""
import sys; sys.argv = ["make.py"]
from make import *
o = HOOK / "work" / "solo"; o.mkdir(exist_ok=True)
v = raw("say_masamune.mp3")
for n, x in {"shiver": shiver(12), "exh": exhale(21), "exh_cloth": (lambda y: cloth(y, curve([(0, 7000), (21, 3200)], len(y))))(exhale(21)), "inh": inhale(21), "wool": wool(18), "say_raw": v, "say_cloth": cloth(v, np.full(len(v), 3000.)),
             "inh_cloth": (lambda y: cloth(y, curve([(0, 2600), (3, 3200), (21, 11000)], len(y))))(inhale(21, .5)), "strain": strain(20), "tag": tag_rustle(), "ding": DING[:SR * 2], "bed": bed([(0, 0), (60, 0)])}.items():
    y = np.pad(x, ((0, max(0, SR * 3 // 2 - len(x))),) + ((0, 0),) * (x.ndim - 1)); snd.write(o / f"{n}.wav", y / np.abs(y).max() * .4)
