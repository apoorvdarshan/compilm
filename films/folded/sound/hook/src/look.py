"""measure raw takes and draw them. usage: look.py OUT.jpg a.mp3 b.mp3 ..."""
import sys, numpy as np
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import snd
items = []
for p in sys.argv[2:]:
    x = snd.read(p); e = snd.db(snd.env(x, 10)); pk = snd.db(np.abs(x).max())
    on = np.where(e > e.max() - 30)[0]
    print(f"{Path(p).stem:14s} len {len(x)/snd.SR:5.2f}  peak {pk:6.1f}  floor {np.percentile(e,5):6.1f}  loudest {e.argmax()*.01:4.2f}s  active {on[0]*.01:4.2f}-{on[-1]*.01:4.2f}s  centroid {snd.centroid(x):6.0f}  bands {snd.bands(x)}")
    items.append((Path(p).stem + f"  {len(x)/snd.SR:.2f}s peak {pk:.0f} dB", x, ()))
snd.sheet(items, sys.argv[1], cols=3, w=640, h=200)
