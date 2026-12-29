"""eyes: ten extreme close-ups in exact registration, with small life done in code.

  import sys; sys.path.insert(0, 'art/lib/eyes'); import eyes
  img = eyes.plate('his_flat', 'open')            # BGR uint8, 1152x2048
  img = eyes.pupil(img, 'his_flat', 9)            # pupil radius in px (drawn: about 36, pinned: 8-10, wide: up to 55)
  img = eyes.saccade(img, 'his_flat', 3, 0)       # iris jumps a few px (keep it within 6), lids stay
  for img in eyes.snap('his_flat'): ...           # shut, half, open, pupil shrinking to a point; one image per film frame

pupil() and saccade() are for the OPEN plates only. Needs numpy and opencv-python-headless.
"""
import json
from pathlib import Path
import cv2, numpy as np

HERE = Path(__file__).resolve().parent
NAMES = ['her_calm', 'her_wide', 'his_flat', 'his_window', 'old', 'suit', 'girl', 'post', 'straw', 'cook']
IRIS = json.loads((HERE / 'iris.json').read_text())
# px from the pupil centre up to the shadow of the upper lashes in the open plate: nothing above it may move
LID = dict(her_calm=62, her_wide=150, his_flat=105, his_window=60, old=78, suit=70, girl=88, post=46, straw=58, cook=42)
PIN = 8.5
_yy, _xx = np.mgrid[0:2048, 0:1152].astype(np.float32)


def plate(name, state='open'):
    return cv2.imread(str(HERE / f'{name}_{state}.png'))


def _remap(img, mx, my):
    return cv2.remap(img, mx.astype(np.float32), my.astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)


def pupil(img, name, radius):
    """Redraw the pupil at `radius` px: the ink strokes of the iris stretch or shorten with it, the rest is untouched."""
    i = IRIS[name]; dx, dy = _xx - i['px'], _yy - i['py']; r = np.hypot(dx, dy) + 1e-6
    up = np.maximum(-dy / r, 1e-3)
    lim = np.maximum(np.minimum(.84 * min(i['rx'], i['ry']), LID[name] / up), i['pr'] + 4)
    if name not in ('her_wide', 'his_flat', 'his_window'):   # leave the window glint (left, slightly up) alone
        t = np.degrees(np.arctan2(-dy, -dx)); g = np.clip((42 - np.abs(t - 20)) / 14, 0, 1); lim = lim * (1 - g) + np.minimum(lim, 82) * g
    k = np.minimum(float(np.clip(radius, 3, min(56, LID[name] - 4))), lim - 6)
    src = np.where(r < k, r * i['pr'] / k, i['pr'] + (r - k) * (lim - i['pr']) / (lim - k))
    src = np.where(r < lim, src, r) / r
    return _remap(img, i['px'] + dx * src, i['py'] + dy * src)


def saccade(img, name, dx, dy=0):
    """Move the iris by a few px. Falls off to nothing at the lids and in the white."""
    i = IRIS[name]; q = np.hypot((_xx - i['cx']) / i['rx'], (_yy - i['cy']) / i['ry'])
    w = np.clip((1.30 - q) / .26, 0, 1) * np.clip((_yy - (i['py'] - LID[name])) / 22, 0, 1); w = w * w * (3 - 2 * w)
    return _remap(img, _xx - dx * w, _yy - dy * w)


def snap(name, shut=6, half=2, open_=3, shrink=(26, 17, 11, PIN), hold=20):
    """One image per 24 fps film frame: shut, half, open, pupil down to a point on twos, then a hold with two tiny jumps."""
    s, h, o = (plate(name, x) for x in ('shut', 'half', 'open'))
    yield from [s] * shut + [h] * half + [o] * open_
    for r in shrink:
        if r < IRIS[name]['pr']:
            yield from [pupil(o, name, r)] * 2
    p = pupil(o, name, PIN) if PIN < IRIS[name]['pr'] - 1 else o
    a = saccade(p, name, 3, 1); b = saccade(p, name, -2, 0)
    for f in range(hold):
        yield p if f < 8 else a if f < 14 else b


def cut(name, state):
    """BGRA of the eye alone (lids and lashes, soft edge), 1152x720; its top left corner lies on the plate at x 0, y 584."""
    return cv2.imread(str(HERE / 'cut' / f'{name}_{state}.png'), cv2.IMREAD_UNCHANGED)
