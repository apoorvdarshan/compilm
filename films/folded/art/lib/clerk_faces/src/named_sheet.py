"""sheet.jpg: every cel with its name, for choosing."""
import cv2, numpy as np
from sheet import on
from build import SRC
c = []
for v in SRC:
    for n in [*SRC[v]] + (["13_fright_hair"] if v == "front" else []):
        i = cv2.resize(on(f"cels/{v}_{n}.png"), (384, 512), interpolation=cv2.INTER_AREA); i = cv2.copyMakeBorder(i, 0, 34, 0, 0, cv2.BORDER_CONSTANT, value=(40, 30, 30))
        cv2.putText(i, f"{v}_{n}", (10, 536), cv2.FONT_HERSHEY_SIMPLEX, .62, (235, 240, 245), 1, cv2.LINE_AA); c.append(i)
while len(c) % 5: c.append(np.full_like(c[0], (40, 30, 30)))
cv2.imwrite("sheet.jpg", np.vstack([np.hstack(c[k:k + 5]) for k in range(0, len(c), 5)]), [1, 92])
