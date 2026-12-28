"""Turn a painting of a held pose into exact panel textures, and draw any fold angle from them.

A painting never lands on the construction lines to the pixel, so `register` moves it there first: every measured
crease row goes to its exact row (straight pieces in between) and the rail to the exact centre.
"""
import cv2
import numpy as np
import world as w


def register(img, rows_found, rows_exact, cx_found=None, tilt=None):
    """rows_*: matching image rows, top to bottom. cx_found: (row, x) samples of the rail centre. tilt: slope per crease."""
    h, wd = img.shape[:2]
    rf = np.array([0 - 1e-3] + list(rows_found) + [h], np.float64)
    re = np.array([0 - 1e-3] + list(rows_exact) + [h], np.float64)
    ys = np.arange(h) + 0.5
    src_y = np.interp(ys, re, rf)
    dx = np.zeros(h)
    if cx_found:
        r, x = zip(*sorted(cx_found))
        dx = np.interp(src_y, r, np.array(x) - w.CX)
    mx = np.repeat((np.arange(wd) + 0.5)[None], h, 0) + dx[:, None] - 0.5
    my = np.repeat(src_y[:, None], wd, 1) - 0.5
    if tilt:                                     # crease not perfectly level in the painting: y += slope * (x - cx)
        r, s = zip(*sorted(tilt))
        my = my + np.interp(src_y, r, s)[:, None] * (np.arange(wd)[None] + 0.5 - w.CX)
    return cv2.remap(img, mx.astype(np.float32), my.astype(np.float32), cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REFLECT)


class Panel:
    """Texture of one panel in (x, along) space, lifted from a registered painting."""

    def __init__(self, painting, state, idx, ppu, half_width):
        self.ppu, self.hw, self.idx = ppu, half_width, idx
        n, m = int(round(w.LEN[idx] * ppu)), int(round(2 * half_width * ppu))
        s = (np.arange(n) + 0.5) / ppu
        x = (np.arange(m) + 0.5) / ppu - half_width
        pts, dirs = w.joints(state)
        z = pts[idx][0] + s * dirs[idx][0]
        y = pts[idx][1] + s * dirs[idx][1]
        zz = np.maximum(z, 0.3)
        u = w.CX + w.F * x[None] / zz[:, None] - 0.5
        v = np.repeat((w.CY - w.F * y / zz)[:, None], m, 1) - 0.5
        self.tex = cv2.remap(painting, u.astype(np.float32), v.astype(np.float32), cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REFLECT_101)
        self.valid = (z > 0.5) & (v[:, 0] > 0) & (v[:, 0] < w.H - 1)
        self.pyr = [self.tex]
        while min(self.pyr[-1].shape[:2]) > 64:
            self.pyr.append(cv2.pyrDown(self.pyr[-1]))

    def draw(self, along, x, scale):
        """scale: texture pixels per image pixel in the squeezed direction, picks a blurred level so nothing sparkles."""
        lv = int(np.clip(np.floor(np.log2(max(scale, 1))), 0, len(self.pyr) - 1))
        t = self.pyr[lv]
        ky, kx = t.shape[0] / self.tex.shape[0], t.shape[1] / self.tex.shape[1]
        mx = ((x + self.hw) * self.ppu * kx - 0.5).astype(np.float32)
        my = np.repeat((along * self.ppu * ky - 0.5)[:, None], x.shape[1], 1).astype(np.float32)
        return cv2.remap(t, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT_101)


def draw_state(state, base, panels, light, ss=2, only=None):
    """Draw panels ({idx: Panel}) at a fold angle over `base`. Returns image (float BGR) and coverage per row."""
    pid, along, x, depth = w.cast(state, ss=ss)
    out = cv2.resize(base, None, fx=ss, fy=ss, interpolation=cv2.INTER_LINEAR).astype(np.float32)
    cov = np.zeros(len(pid), np.float32)
    for i, p in panels.items():
        if only is not None and i not in only:
            continue
        m = pid == i
        if not m.any():
            continue
        a = along[m]
        step = np.abs(np.gradient(a)).mean() if len(a) > 1 else 1.0
        img = p.draw(a, x[m], step * p.ppu * 0.7).astype(np.float32)
        out[m] = img * np.asarray(light.get(i, (1, 1, 1)), np.float32)
        cov[m] = 1
    out = cv2.resize(out, (w.W, w.H), interpolation=cv2.INTER_AREA)
    cov = cv2.resize(cov[:, None], (1, w.H), interpolation=cv2.INTER_AREA)[:, 0]
    return out, cov
