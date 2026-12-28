# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy==2.5.5", "scipy==1.18.1", "soundfile==0.14.0", "pyloudnorm==0.2.0", "pillow==12.0.0"]
# ///
"""Lengths, levels and hit points of sound files, measured the way mix.py measures them; --shots for full-length files."""
import sys
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import mix as m
args = [a for a in sys.argv[1:] if a != '--shots']
cuts = [0, 60, 114, 174, 246, 282, 336, 444, 454, 488, 534, 600, 666, 732, 792, 888, 954, 1026, 1062]
if '--shots' in sys.argv:
    print(' ' * 44 + ' '.join(f'{c:5d}' for c in cuts[:-1]))
for a in args:
    x = m.read(Path(a).resolve())
    l = m.loudness(m.kweight(x), .2)
    if '--shots' in sys.argv:
        row = [l[c * 2000:d * 2000].max() if c * 2000 < len(l) else -200 for c, d in zip(cuts, cuts[1:])]
        print(f'{a[-43:]:44s}' + ' '.join(f'{v:5.0f}' for v in row))
    else:
        live = np.flatnonzero(np.abs(x).max(1) > 1e-3)
        print(f'{a[-52:]:53s} {len(x) / 48000:6.2f}s  peak {m.db(np.abs(x).max()):6.1f}  loud200 {l.max():6.1f} at {l.argmax() / 48000:5.2f}s  hit {m.attack(x) / 48000:6.3f}s  live {live[0] / 48000:5.2f}-{live[-1] / 48000:5.2f}  L-R {m.db(np.sqrt((x[:, 0] ** 2).mean())) - m.db(np.sqrt((x[:, 1] ** 2).mean())):+.1f}')
