"""tint: the gentleman's packet takes the grey of his own jacket, its band the dark red of his tie"""
from pathlib import Path
import cv2
import numpy as np
A = Path(__file__).resolve().parent.parent
C = A / "work" / "cut"
f = cv2.imread(str(C / "gent_f.png"), -1)
src = C / "gent_p_brown.png"
if not src.exists():
    src.write_bytes((C / "gent_p.png").read_bytes())
p = cv2.imread(str(src), -1)
lab = lambda im: cv2.cvtColor(im[..., :3].astype(np.float32) / 255, cv2.COLOR_BGR2LAB)
h, w = f.shape[:2]
J = lab(f)[int(h * .22):int(h * .42), int(w * .18):int(w * .30)].reshape(-1, 3)      # plain tweed of the jacket front
J = J[(J[:, 0] > 22) & (J[:, 0] < 60)]
P = lab(p); a = p[..., 3] > 200
band = cv2.GaussianBlur(np.clip((P[..., 1] - 27) / 7, 0, 1).astype(np.float32) * a, (0, 0), 1.5)
ys = np.where(band.mean(1) > .25)[0]; keep = np.zeros_like(band); keep[max(ys[0] - 40, 0):ys[-1] + 40] = 1
band = cv2.morphologyEx(band * keep, cv2.MORPH_CLOSE, np.ones((9, 9)))
sun = np.clip((P[..., 2] - 32) / 14, 0, 1)                                            # the amber rim stays amber
cl = a & (band < .1) & (sun < .1) & (P[..., 0] > 22) & (P[..., 0] < 60)
mj, mp = np.median(J, 0), np.median(P[cl], 0)
print("jacket Lab", mj.round(1), "packet Lab", mp.round(1), "band rows", ys[0], ys[-1])
k = ((1 - band) * (1 - sun))[..., None]
Q = P + (mj - mp) * k
T = Q.copy(); T[..., 0] = P[..., 0] * .80; T[..., 1] = P[..., 1] * .86; T[..., 2] = P[..., 2] * .62
Q = Q * (1 - band[..., None]) + T * band[..., None]
o = p.copy(); o[..., :3] = np.clip(cv2.cvtColor(Q.astype(np.float32), cv2.COLOR_LAB2BGR) * 255, 0, 255)
cv2.imwrite(str(C / "gent_p.png"), o)
