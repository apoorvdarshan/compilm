from kit import *; E = json.load(open(HERE/"events.json")); N = E["seam"]*F
x = read(HERE/"stems/3_insects_are_eyes/evening.wav", 2); h = sum(read(HERE/f"src/dep/ev_{k}.wav", 2) for k in ("cicadas","higurashi","gulls","sea","railcar","room","crossing"))[:N]
y = np.vstack([x[N-30000:], h[:30000]]); W, H_ = 1500, 130; im = []
for lab, lo, hi in (("near cicada 3.6-4.7k", 3600, 4700), ("drone 5-8k", 5000, 8000), ("sea and town 100-1000", 100, 1000)):
    b = filt(y, lo, hi, 4).mean(1); e = env(b, 4); e = e/e.max(); p = np.zeros((H_, W, 3), np.uint8)
    for i in range(W): v = e[int(i/W*len(e))]; cv2.line(p, (i, H_-1), (i, int(H_-1-v*(H_-22))), (120,200,90), 1)
    cv2.line(p, (W//2, 0), (W//2, H_), (0,220,255), 1); cv2.putText(p, lab, (6,16), 0, .5, (255,255,255), 1, cv2.LINE_AA); im.append(p)
cv2.imwrite(str(HERE/f"look/{sys.argv[1]}.png"), np.vstack(im))
