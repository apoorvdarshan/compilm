"""Everything on sheet.jpg and in examples/. Run from films/folded:
uv run --with numpy --with opencv-python-headless python art/lib/crease/examples.py [stills] [sky] [man] [letter] [room]"""
import os
import sys

import cv2
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from crease import crease, extend, light_line, slip  # noqa: E402
from fold import Camera, Light, Panels, Paper, ease_fold, play, twos, write  # noqa: E402

ART = os.path.join(HERE, "..", "..")
OUT = os.path.join(HERE, "examples")
SMALL = (540, 960)                                      # clips are half size; leave `size` out for 1080x1920
read = lambda *p: cv2.imread(os.path.join(ART, *p), cv2.IMREAD_UNCHANGED)
town, clerk, room = read("bg_town.png"), read("look", "clerk.png"), read("bg_office_wide.png")
man = read("lib", "crease", "man_cut.png")
desk = cv2.resize(read("look", "hook.png")[330:800, 420:684], (1152, 2048), interpolation=cv2.INTER_CUBIC)


def office(**kw):
    """The office (art/bg_office_wide.png) cut along its real corners. Fold the ceiling first: layers are landing order."""
    P = lambda *a: [(x * 1.024, y * 1.024) for x, y in a]
    r = Panels(room, thickness=3, **kw)
    r.add("back", P((275, 400), (895, 400), (895, 1705), (275, 1705)))
    r.add("ceiling", P((275, 400), (895, 400), (1120, 0), (30, 0)), P((275, 400), (895, 400)), "back", 1)
    r.add("floor", P((0, 1705), (1125, 1705), (1125, 2000), (0, 2000)), P((0, 1705), (1125, 1705)), "back", 2)
    r.add("left", P((0, 0), (30, 0), (275, 400), (275, 1705), (0, 1705)), P((275, 400), (275, 1705)), "back", 3)
    r.add("right", P((895, 400), (1120, 0), (1125, 0), (1125, 1705), (895, 1705)), P((895, 400), (895, 1705)), "back", 4)
    return r


def sky(size=(1080, 1920), **kw):
    """The bay folds up along the horizon, then the whole evening folds in half again."""
    p = Paper(town, thickness=3, size=size, bg=(96, 60, 70), light=Light(through=0.6), **kw)
    return p.fold((0, 846), (1152, 846), "below").fold((576, 0), (576, 846), "right")


def flat_man(size=(1080, 1920)):
    return Paper(man, under=desk, thickness=5, size=size).fold((564, 0), (564, 2048), "right") \
        .fold((0, 1090), (1152, 1090), "below")


def letter(size=(1080, 1920)):
    """Her portrait folded five times, down to a packet, picture outside."""
    wide = cv2.resize(desk, (1440, 2560), interpolation=cv2.INTER_CUBIC)      # a larger `under` is centred on the sheet
    return Paper(clerk[560:1840, 180:900], under=wide, thickness=2, size=size).halves(5, outside=True)


def face(t=1.0, px=0.0):
    a, b = (612, 590), (700, 1424)                      # through the iris
    return crease(slip(clerk, a, b, px), a, b, t, width=2.0)


def sheet():
    full = lambda im: cv2.resize(im, SMALL, interpolation=cv2.INTER_AREA)
    s, m, l, o = sky(SMALL), flat_man(SMALL), letter(SMALL), office(size=SMALL)
    far = Camera(zoom=0.72)
    line = (0, 560), (1152, 700)
    rows = [
        [("crease t=0.4", full(face(0.4))), ("crease t=1", full(face(1))), ("slip 8 px + crease", full(face(1, 8))),
         ("light_line t=0.35", full(light_line(town, *line, 0.35))), ("light_line t=0.8", full(light_line(town, *line, 0.8))),
         ("crease, width=4", full(crease(town, *extend((0, 846), (1, 846), 1152, 2048), width=4)))],
        [(f"Paper step {k}, {d} deg", s.frame(k, d)) for k, d in ((0, 35), (0, 75), (0, 110), (0, 160), (1, 70), (1, 150))],
        [(f"cut-out step {k}, {d} deg", m.frame(k, d)) for k, d in ((0, 0), (0, 50), (0, 125), (0, 165), (1, 70), (1, 160))],
        [(f"halves step {k}, {d} deg", l.frame(k, d, far)) for k, d in ((0, 60), (1, 50), (1, 130), (2, 60), (3, 70), (4, 60))],
        [("Panels " + n, o.frame(dict(ceiling=a, floor=b, left=c, right=d))) for n, a, b, c, d in
         (("rest", 0, 0, 0, 0), ("20", 30, 20, 12, 0), ("60", 75, 60, 45, 30), ("100", 130, 100, 80, 65),
          ("150", 180, 160, 130, 110), ("180", 180, 180, 180, 180))]]
    tall = []
    for r in rows:
        tiles = []
        for name, im in r:
            im = cv2.copyMakeBorder(im, 44, 6, 6, 6, cv2.BORDER_CONSTANT, value=(24, 18, 20))
            cv2.putText(im, name, (12, 31), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (235, 240, 245), 2, cv2.LINE_AA)
            tiles.append(im)
        tall.append(np.hstack(tiles))
    cv2.imwrite(os.path.join(HERE, "sheet.jpg"), cv2.resize(np.vstack(tall), None, fx=0.6, fy=0.6,
                                                            interpolation=cv2.INTER_AREA), [cv2.IMWRITE_JPEG_QUALITY, 90])


def room_clip():
    """The office closes round her: each panel starts a few frames after the last one."""
    r, n = office(size=SMALL), 44
    start, dur = dict(ceiling=2, floor=8, left=14, right=18), 20
    last = None
    for i in range(n):
        if i == twos(i):
            last = r.frame({k: 180 * ease_fold((i - s) / dur) for k, s in start.items()})
        yield last


def main():
    os.makedirs(OUT, exist_ok=True)
    want = sys.argv[1:] or ["stills", "sky", "man", "letter", "room"]
    o = lambda n: os.path.join(OUT, n)
    if "stills" in want:
        sheet()
    if "sky" in want:
        write(play(sky(SMALL), [(14, 18, 6), (6, 14, 14)]), o("sky.mp4"))
    if "man" in want:                                   # unfolding = the same frames backwards
        write(list(play(flat_man(SMALL), [(0, 14, 6), (0, 12, 10)]))[::-1], o("man_unfolds.mp4"))
    if "letter" in want:
        write(play(letter(SMALL), [(4, 12, 2), (4, 10, 2), (4, 10, 2), (2, 8, 2), (2, 8, 16)], cam=Camera(zoom=0.8),
                   track=0.8), o("letter.mp4"))
    if "room" in want:
        write(room_clip(), o("room.mp4"))


if __name__ == "__main__":
    main()
