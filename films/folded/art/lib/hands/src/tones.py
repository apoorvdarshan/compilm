"""Median skin and navy of every drawing (RGB)."""
import cv2, numpy as np, glob, os
def tones(im):
    c = im[..., :3][..., ::-1].astype(int); a = im[..., 3] > 250
    r, g, b = c[..., 0], c[..., 1], c[..., 2]
    skin = a & (r > 205) & (g > 140) & (g < 200) & (b > 115) & (r - b > 40) & (r - b < 130)
    navy = a & (b > r + 6) & (r + g + b > 90) & (r + g + b < 230)
    m = lambda k: np.median(c[k], 0).round().astype(int).tolist() if k.sum() > 4000 else None
    return m(skin), m(navy)
if __name__ == "__main__":
    for p in sorted(glob.glob("art/lib/hands/[LR]0*.png")): print(os.path.basename(p), *tones(cv2.imread(p, -1)))
