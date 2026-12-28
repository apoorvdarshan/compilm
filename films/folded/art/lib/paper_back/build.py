"""Builds the finished plates in this folder from raw/ (drawn) and the film's masters. Run from films/folded:
uv run --with numpy --with opencv-python-headless python art/lib/paper_back/build.py"""
import sys
from pathlib import Path
import cv2
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parent))
from back import load, make_back, save

P = Path(__file__).resolve().parent
ART = P.parent.parent
raw = lambda n: load(P / "raw" / f"{n}.png")[..., :3].astype(np.float32) / 255
plain = raw("plain2")
MEAN = plain.reshape(-1, 3).mean(0)


def ghost(drawn, power, clean=97):
    """What the drawn back has on its paper, as a multiplier: 1 = clean paper."""
    white = np.percentile(drawn.reshape(-1, 3), clean, axis=0)
    return np.clip(drawn / white, 0.3, 1.04) ** power


def level(a, sigma=260, amount=0.8):
    """Take out slow brightness drift (dark corners), keep every mark and the colour."""
    l = a @ np.float32([0.299, 0.587, 0.114])
    low = cv2.GaussianBlur(l, (0, 0), sigma, borderType=cv2.BORDER_REFLECT)
    return a * (1 + (low.mean() / low - 1) * amount)[..., None]


def registered(front, drawn, power=0.38, blank=(), **kw):
    b = make_back(load(ART / front)[..., :3], (plain * 255 + 0.5).astype(np.uint8), blank=blank, **kw).astype(np.float32) / 255
    return b * (ghost(raw(drawn), power) if drawn else 1)


def calm(g, sigma=45, power=0.5):
    """Weaken big blotches, keep the fine lines and tide marks in them."""
    low = cv2.GaussianBlur(g, (0, 0), sigma)
    return low ** power * np.clip(g / low, 0, 1.12)


def man():
    d = raw("man")                                   # drawn back lying on the counter, registered to man_flat.png
    m = ((d[..., 2] > 0.27) & (d[..., 1] > 0.43)).astype(np.uint8)      # paper has blue in it, the lit wood has none
    m[:318] = 0                                      # above his hair: the bell
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    m = (lab == 1 + np.argmax(st[1:, 4])).astype(np.uint8)
    n, lab, st, cen = cv2.connectedComponentsWithStats(1 - m, connectivity=4)
    for i in range(1, n):                            # only the loops of his curls (upper left) are real holes
        curl = cen[i][0] < 460 and cen[i][1] < 600 and st[i, 4] > 40
        if st[i, 4] < 200000 and not curl:
            m[lab == i] = 1
    loops = np.zeros_like(m)                         # keep those loops while the outline is healed and smoothed
    n, lab, st, _ = cv2.connectedComponentsWithStats(1 - m, connectivity=4)
    for i in range(1, n):
        if st[i, 4] < 200000:
            loops[lab == i] = 1
    m = cv2.morphologyEx(m | loops, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (25, 25)))
    m = (cv2.GaussianBlur(m.astype(np.float32), (0, 0), 3) > 0.45).astype(np.uint8) & (1 - loops)
    a = np.clip(cv2.GaussianBlur(m.astype(np.float32), (0, 0), 1.1) * 1.8 - 0.55, 0, 1)
    white = np.percentile(d[a > 0.9], 90, axis=0)    # lift the drawn paper to the colour of the other plates
    rgb = d * (0.3 + 0.7 * (np.percentile(plain.reshape(-1, 3), 70, axis=0) / white))
    # clean colour out past the edge, so filtering never picks up counter
    solid = (a > 0.98).astype(np.float32)[..., None]
    fill = cv2.GaussianBlur(rgb * solid, (0, 0), 4) / np.maximum(cv2.GaussianBlur(solid[..., 0], (0, 0), 4), 1e-3)[..., None]
    rgb = np.where(solid > 0, rgb, np.where(a[..., None] > 0, fill, fill))
    return np.dstack([np.clip(rgb, 0, 1), a])


def inside(a, m=100):
    """Crop away the drawn sheet's own border, so marks run off all four edges. Only used on ghosts: the paper stays sharp."""
    h, w = a.shape[:2]
    my = int(m * h / w)
    return cv2.resize(a[my:h - my, m:w - m], (w, h), interpolation=cv2.INTER_CUBIC)


PLATES = {
    "plain_back": lambda: plain,
    "town_back": lambda: registered("bg_town.png", "town"),
    "room_back": lambda: registered("bg_office_wide.png", "room", blank=[(.855, .32, .995, .515), (.465, .445, .545, .497), (.48, .388, .52, .42), (.553, .405, .59, .425)]),
    "platform_back": lambda: registered("bg_platform.png", None, blank=[(.872, .17, .945, .29)]),
    "skin_back": lambda: level(raw("skin")) ** 0.86,
    "cloth_navy_back": lambda: plain * ghost(inside(level(raw("cloth_navy"))), 0.9),
    "sky_back": lambda: raw("sky2"),
    "cloth_check_back": lambda: raw("cloth_check2"),
    "man_back": man,
}

if __name__ == "__main__":
    for n in sys.argv[1:] or PLATES:
        a = PLATES[n]()
        save(P / f"{n}.png", a.astype(np.float32))
        print(n, a.shape, "mean", (a[..., :3].reshape(-1, 3).mean(0) * 255).round())
