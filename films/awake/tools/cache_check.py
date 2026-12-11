import sys, struct, numpy as np
path = sys.argv[1]
with open(path, 'rb') as fh:
    sig, ver, n, start, rate, frames = struct.unpack('<12siiffi', fh.read(32))
    P = np.fromfile(fh, np.float32).reshape(frames, n, 3)
d = np.sqrt(((P[1:] - P[:-1]) ** 2).sum(-1))
for a, b in ((0, 15), (15, 27), (52.5, 63), (63, 66), (67, 76), (76, 84)):
    fa, fb = int(a * 24), min(frames - 1, int(b * 24))
    seg = d[fa:fb]
    k = np.unravel_index(int(seg.argmax()), seg.shape)
    # how many points keep trembling: move more than 0.3 mm in more than a third of the frames
    tremble = ((seg > 0.0003).mean(0) > 0.33) & (seg.max(0) < 0.004)
    print(f'{a:5.1f}-{b:5.1f}s  most in a frame {seg.max() * 1000:6.2f} mm at t={(fa + k[0]) / 24:.2f}s near {np.round(P[fa + k[0], k[1]], 2)};  mean {seg.mean() * 1000:.3f} mm;  trembling points {int(tremble.sum())}')