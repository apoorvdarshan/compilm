"""man_face.py: put a mouth and an eye state on the flat man.

    from man_face import face
    frame = face('close', mouth='a', eye='wide')        # BGR uint8, 2160x3840, the close plate
    frame = face('flat',  mouth='stuck', eye='shut')    # 1152x2048, art/man_flat.png itself
    frame = face('close', mouth='e', left='open', right='shut')   # one eye at a time (left/right as seen in the picture)

Mouths: closed pressed a a_wide i u e o stuck base.  Eyes: shut half open wide pin window_half window empty.
Every overlay is a full-size RGBA PNG at position 0,0 of its plate, so ffmpeg `overlay` or any editor works just as well."""
import cv2, numpy as np
from functools import lru_cache
from pathlib import Path
HERE=Path(__file__).resolve().parent
@lru_cache(64)
def _part(plate,name):
    im=cv2.imread(str(HERE/plate/f'{name}.png'),cv2.IMREAD_UNCHANGED); ys,xs=np.where(im[...,3]>0); s=(slice(ys.min(),ys.max()+1),slice(xs.min(),xs.max()+1))
    return s,im[s][...,:3].astype(np.float32),im[s][...,3:].astype(np.float32)/255
@lru_cache(2)
def _plate(plate): return cv2.imread(str(HERE/'close/base.png' if plate=='close' else HERE.parents[1]/'man_flat.png'),cv2.IMREAD_COLOR)
def face(plate='close',mouth=None,eye=None,left=None,right=None,on=None):
    """on: your own picture in the plate's framing (for example a relit or repainted plate) instead of the plate"""
    out=(on if on is not None else _plate(plate)).astype(np.float32)
    names=[f'mouth_{mouth}'] if mouth else []
    if eye and not (left or right): names.append(f'eye_{eye}')
    else: names+=[f'eye_{e}_{s}' for e,s in ((left or eye,'L'),(right or eye,'R')) if e]
    for n in names: s,c,a=_part(plate,n); out[s]=out[s]*(1-a)+c*a
    return out.round().clip(0,255).astype(np.uint8)
