import sys; from pathlib import Path; sys.path.insert(0, str(Path(__file__).parent)); from snd import *
it = []
for f in map(Path, sys.argv[2:]):
    x = read(f); e = env(x, 5); d = db(e); pk = db(np.abs(x).max()); on = np.where(d > d.max() - 40)[0]
    s = f"{f.stem} {len(x)/SR:.2f}s pk{pk:.1f} at{np.argmax(np.abs(x))/SR:.2f} floor{np.percentile(d,10):.0f} on{on[0]*.005:.2f}-{on[-1]*.005:.2f} cen{centroid(x):.0f}"
    print(s, "bands", bands(x)); it.append((s, x / np.abs(x).max(), ()))
sheet(it, sys.argv[1], cols=3, w=600, h=200)
