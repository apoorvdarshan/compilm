"""The view from the window, in cel layers. See index.md.

    import sys; sys.path.insert(0, 'art/lib/town'); import town
    T = town.Town()                       # 1152x2048, sits exactly on art/bg_town.png
    T = town.Town('wide')                 # 2160x3840 with painted bleed all round; frame rect = town.RECT
    img = T.compose()                     # everything at rest, uint8 BGR
    img = T.compose(move={'03_cloud_mid': (12.5, 0)}, skip=['09_train'], t=1.25)   # t: seconds, glitter runs
"""
import cv2, numpy as np, os, functools
HERE = os.path.dirname(os.path.abspath(__file__))
STACK = ['01_sky', '02_cloud_far', '03_cloud_mid', '04_cloud_big', '05_sea', '06_hills', '07_town',
         '08_track', '09_train', '10_poles', '11_station', '12_window']
RECT = (216, 384, 1728, 3072)             # x, y, w, h of bg_town.png inside the wide canvas (about 1.5x)
HORIZON = {'frame': 846, 'wide': 1652}    # first row of the sea
GLITTER = 24                              # drawings in the glitter loop, one every 2 frames = 2 s


def read(path):
    """PNG to float32 BGRA, premultiplied (so moving, scaling and folding never makes fringes)"""
    a = cv2.imread(path, -1).astype(np.float32); a[..., :3] *= a[..., 3:] / 255; return a


def over(dst, src):
    dst *= 1 - src[..., 3:] / 255; dst += src[..., :3]; return dst


def shift(a, dx, dy, s=1.0, c=None):
    """sub-pixel move and scale about c (centre by default)"""
    if not dx and not dy and s == 1: return a
    h, w = a.shape[:2]; cx, cy = c or (w / 2, h / 2)
    return cv2.warpAffine(a, np.float32([[s, 0, cx - s * cx + dx], [0, s, cy - s * cy + dy]]), (w, h), flags=cv2.INTER_LINEAR)


class Town:
    def __init__(self, size='frame'):
        self.dir = os.path.join(HERE, size); self.size = size; self.get = functools.lru_cache(None)(self._get)

    def _get(self, name): return read(os.path.join(self.dir, name + '.png'))

    def compose(self, move={}, skip=(), only=None, t=None, extra={}):
        """move: {layer: (dx, dy[, scale])} in pixels; t in seconds swaps the still sea for calm sea + glitter drawing
        (frame size only); extra: {layer: premultiplied BGRA drawn right after that layer}"""
        h, w = self.get('01_sky').shape[:2]; out = np.zeros((h, w, 3), np.float32)
        for n in STACK:
            if n in skip or (only and n not in only): continue
            m = move.get(n, (0, 0))
            if n == '05_sea' and t is not None:
                over(out, shift(self.get('05_sea_calm'), *m)); over(out, shift(self.get(f'glitter/{int(t * 12 + 1e-6) % GLITTER:02d}'), *m))
            else: over(out, shift(self.get(n), *m))
            if n in extra: over(out, extra[n])
        return np.clip(out + .5, 0, 255).astype(np.uint8)
