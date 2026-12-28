# lib/crease: exact creases and folds, in code

`crease.py` draws a dead-straight crease growing across any picture. `fold.py` folds any picture along any line: rigid flat
panels, real perspective, light per panel, pen hatching in the shade, paper thickness, projected cast shadows. `sheet.jpg` shows
all of it; `examples.py` is the code that made it (copy from there). Clips: `examples/*.mp4`.

    uv run --with numpy --with opencv-python-headless python yourscript.py

```python
import sys; sys.path.insert(0, "art/lib/crease")          # run from films/folded
import cv2
from crease import crease, light_line, slip, extend
from fold import Paper, Panels, Camera, Light, fold, play, write, ease_fold, paper_back
```

Pictures are cv2 arrays, uint8, BGR or BGRA. Points are (x, y) in **picture pixels** (our plates: 1152x2048). BGRA = a cut-out: only
the figure folds, its shadow has its shape. Output is 1080x1920 whatever the picture size; at rest it is the plate, unmoved.

## Creases
| call | does |
|---|---|
| `crease(img, p0, p1, t=1)` | the crease; `t` 0-1 = how much has drawn itself. `width` (half width in px; 2.5-4 to read on a phone in a wide shot), `strength`, `grow="p0"/"p1"/"mid"`, `valley=False` for a ridge, `mask=` to keep it on a wrist or a face, `seed` |
| `light_line(img, p0, p1, t)` | the line of light across the sky (s08), with a bright running tip; `fade` 1-0 to let it die |
| `slip(img, p0, p1, px)` | the two halves slide `px` along the line (s12: 3-8 px); `side=1/-1` which half, `gap=` a dark slit. Do `slip` first, then `crease` on top |
| `extend(p0, p1, w, h)` | the same line stretched to the borders |

Same arguments, same crease: it never shimmers between frames.

## One sheet, folded again and again: `Paper`
```python
p = Paper(town, under=what_is_behind, thickness=3)          # under: picture below it, same pixels; without it: black
p.fold((0, 846), (1152, 846), side="below")                 # step 0. side: "left" "right" "above" "below" or a point (x, y)
p.fold((576, 0), (576, 846), side="right")                  # step 1, on the already folded sheet
img = p.frame(0, 70)                                        # step 0 at 70 degrees (0 flat, 180 shut)
img = p.frame(0, 0, draw=0.4)                               # before it moves: 40 % of the crease has drawn itself
write(play(p, [(12, 14, 6), (8, 10, 12)]), "out.mp4")       # per step: frames drawing, folding, resting; on twos by default
```
- Unfold = play it backwards: `write(list(play(...))[::-1], ...)`. `toward=False` folds away from us, behind the sheet.
- `Paper(pic).halves(5, outside=True)` folds in half five times down to a packet with the picture (coat cloth, uniform) on the outside;
  without `outside` the cream back shows. `p.bounds()` gives the packet's box. An `under` larger than the picture is centred on it.
- `frame(..., track=1, cam=Camera(zoom=1.5))` keeps the shrinking packet centred.
- `frame(..., alpha=True)` returns BGRA with the cast shadow in it, to lay over anything. `write(..., "x.mov")` keeps alpha.
- `fold(pic, p0, p1, deg, side, under=...)` = one fold, one frame, one line.

## Many hinged panels at once: `Panels` (the room, a box, a fan of sky)
```python
r = Panels(room, under=...)
r.add("back", [four corners])
r.add("floor", [corners], hinge=((x0, y0), (x1, y1)), on="back", layer=1)    # layer: landing order when all fold flat
img = r.frame({"floor": 60, "left": 100})                                    # degrees; + towards us, - away
```
A panel carries whatever is hinged on it. Corners in order, convex shapes only (cut an L into two). The office cut into panels is in
`examples.py`, ready to use.

## Look
- `back=` the reverse side: a picture (see `art/lib/paper_back/` when it lands), a BGR tuple, or nothing = cream paper with the ink bleeding
  through, made from your picture.
- `light=Light(toward=(-0.55, -0.45, 0.72), hatch=0.7, soft=5, through=0.3)`: direction TO the light (window upper left). `through=0.8`
  makes a backlit flap glow amber. `shade`, `warm`, `shadow` are BGR multipliers.
- `Camera(center, zoom, dist=2.2, pitch, yaw, roll)`: `dist` 1.5 = dramatic, 5 = almost flat; `pitch=35` looks across the counter.
- `ink=0` removes the drawn edge lines, `thickness` is in picture px (2 paper, 5-8 cloth).

## Speed and limits
- About 1 s a frame on a quiet machine, 10 s when everybody renders. Try with `size=(540, 960)`, or `ss=1` (rough edges), then render full.
- Dead flat panels only, on purpose. A fold passing 90 degrees shows the back. Panels that cross each other cut through one another: stagger
  their angles (ceiling first, then walls).
- Cut-out edges are hard: for soft hair lay your own hair layer on top.
- `man_cut.png`: `art/man_flat.png` cut along his outline (BGRA, same pixels), ready for `Paper`.
