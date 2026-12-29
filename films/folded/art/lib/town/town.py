"""The view from the window, in cel layers. See index.md.

    import sys; sys.path.insert(0, 'art/lib/town'); import town
    T = town.Town()                       # 1152x2048, sits exactly on art/bg_town.png
    T = town.Town('wide')                 # 2160x3840 with painted bleed all round; frame rect = town.RECT
    img = T.compose()                     # everything at rest, uint8 BGR
    img = T.compose({'03_cloud_mid': (12.5, 0)}, skip=['09_train'], t=1.25)   # t: seconds, glitter runs
"""
import cv2, numpy as np, os
HERE = os.path.dirname(os.path.abspath(__file__))
STACK = ['01_sky', '02_cloud_far', '03_cloud_mid', '04_cloud_big', '05_sea', '06_hills', '07_town',
         '08_track', '09_train', '10_poles', '11_station', '12_window']
RECT = (216, 384, 1728, 3072)             # x, y, w, h of bg_town.png inside the wide canvas (about 1.5x)
HORIZON = {'frame': 846, 'wide': 1652}    # first row of the sea
PAD = (144, 256)                          # painted bleed round the frame size, used automatically when a layer moves
# bg_town.png pixel -> wide canvas pixel (feature match: 288 inliers, median error 0.4 px)
MAP = np.diag([1.5, 1.5, 1]) @ np.array([[9.97226086e-01, -4.55813205e-04, 1.45529688e+02], [1.65574955e-03, 1.00064613, 2.54536271e+02], [1.30655192e-06, -4.74953567e-07, 1]])
GLITTER = 24                              # drawings in the glitter loop, one every 2 frames = 2 s


def read(path):
    """PNG to float32 BGRA, premultiplied (so moving, scaling and folding never makes fringes)"""
    a = cv2.imread(path, -1).astype(np.float32); a[..., :3] *= a[..., 3:] / 255; return a


def over(dst, src):
    dst *= 1 - src[..., 3:] / 255; dst += src[..., :3]; return dst


def move(a, dx=0., dy=0., s=1., size=None, pad=(0, 0)):
    """sub-pixel move and scale about the frame centre; pad = bleed already inside a"""
    w, h = size or (a.shape[1], a.shape[0]); cx, cy = w / 2, h / 2
    return cv2.warpAffine(a, np.float32([[s, 0, cx + dx - s * (cx + pad[0])], [0, s, cy + dy - s * (cy + pad[1])]]), (w, h), flags=cv2.INTER_LINEAR)


class Town:
    def __init__(self, size='frame'):
        self.size = size; self.dir = os.path.join(HERE, size); self._c = {}

    def get(self, name):
        """premultiplied float32 BGRA of one layer"""
        if name not in self._c: self._c[name] = read(os.path.join(self.dir, name + '.png'))
        return self._c[name]

    def moved(self, name, dx=0., dy=0., s=1.):
        """a layer moved in frame pixels; frame size takes the painted bleed from wide/, so no empty edge slides in"""
        if not dx and not dy and s == 1: return self.get(name)
        if self.size == 'wide' or not os.path.exists(os.path.join(HERE, 'wide', name + '.png')): return move(self.get(name), dx, dy, s)
        k = name + '+bleed'
        if k not in self._c:
            w, h = 1152 + 2 * PAD[0], 2048 + 2 * PAD[1]; m = MAP @ np.array([[.5, 0, -PAD[0]], [0, .5, -PAD[1]], [0, 0, 1]])
            self._c[k] = cv2.resize(cv2.warpPerspective(read(os.path.join(HERE, 'wide', name + '.png')), m, (2 * w, 2 * h), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE), (w, h), interpolation=cv2.INTER_AREA)
        return move(self._c[k], dx, dy, s, (1152, 2048), PAD)

    def flat(self, names):
        """several still layers as one premultiplied BGRA (for speed)"""
        names = tuple(names)
        if names not in self._c:
            out = np.zeros_like(self.get(names[0]))
            for n in names: a = self.get(n); out *= 1 - a[..., 3:] / 255; out += a
            self._c[names] = out
        return self._c[names]

    def sea(self, t):
        """calm water plus the glitter drawing for second t (frame size), premultiplied BGRA"""
        a = self.get('05_sea_calm'); g = self.get(f'glitter/{int(t * 12 + 1e-6) % GLITTER:02d}'); return a * (1 - g[..., 3:] / 255) + g

    def compose(self, moves={}, skip=(), only=None, t=None, extra={}):
        """moves: {layer: (dx, dy[, scale])}; t: seconds, makes the sea glitter (frame size); extra: {layer: BGRA premultiplied, drawn after it}"""
        out = np.zeros(self.get('01_sky').shape[:2] + (3,), np.float32)
        for n in STACK:
            if n in skip or (only and n not in only): continue
            if n == '05_sea' and t is not None: a = self.sea(t); a = move(a, *moves[n]) if n in moves else a
            else: a = self.moved(n, *moves.get(n, ()))
            over(out, a)
            if n in extra: over(out, extra[n])
        return np.clip(out + .5, 0, 255).astype(np.uint8)
