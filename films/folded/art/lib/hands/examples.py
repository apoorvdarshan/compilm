"""The hands on the film's own plates. uv run --with numpy --with opencv-python-headless python art/lib/hands/examples.py OUTDIR [half]   (from films/folded)"""
import sys; sys.path.insert(0, "art/lib/hands")
from hands import *
cv2.setNumThreads(2)
out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True); half = len(sys.argv) > 2
plate = lambda p: cv2.resize(cv2.imread(p), (540, 960) if half else (1080, 1920), interpolation=cv2.INTER_AREA)
k = .5 if half else 1.0
P = lambda x, y: (x * k, y * k)
save = lambda n, im: cv2.imwrite(str(out / f"{n}.jpg"), im, [cv2.IMWRITE_JPEG_QUALITY, 93])
hook, navy = plate("art/v2/hook.png"), plate("art/v2/packet_navy.png")

# s03: her right hand holds the end of the string, her left index finger is under the first flap
a = place(hook, "R02_string", P(655, 1010), "pinch", .5 * k, 0, lift=34 * k)
save("s03", place(a, "L03_lift", P(850, 830), "index", .5 * k, 8, lift=16 * k))
# s10: his flat hand comes from under the coat and closes on her wrist
bare = plate("art/v2/hook.png")
for i, (t, sl) in enumerate(((0, 90), (.45, 0), (1, 0))): save(f"s10_{i}", clasp(bare, P(560, 800), t, .78 * k, 0, slide=sl * k))
# s15: our own hand from below, open, then shut on the packet's corner
for i, n in enumerate(("R05_ours_open", "R05b_ours_shut")): save(f"s15_{i}", place(navy, n, P(590, 1214), "pinch", .72 * k, 0, lift=30 * k))
