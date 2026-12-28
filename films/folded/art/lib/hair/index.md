# Her loose hair (lib_hair)

Her loose strands as separate ink layers on a clear background, 8 drawings per loop. The strand shapes were traced by eye
from the approved drawings, then bent by code: each strand keeps its length, its root never moves, and drawing 8 runs into
drawing 1. Look first at `preview_look_breeze.mp4` and `preview_front_gust.mp4`.

## Pick a head

| set | fits | size | strand-free head to put under it |
|---|---|---|---|
| `look/` | `art/look/clerk.png` (s02) | 1152x2048 | `look_clean.png`, the same frame with every stray hair painted out |
| `front/` | `art/lib/clerk_faces/cels/front_*` | 1536x2048 | `front_clean.png`, or any expression through `tidy.py` |
| `threeq/` | the three-quarter faces of clerk_faces | 1536x2048 | `threeq_clean.png`, or `tidy.py` |

Files: `<set>/<wind>/<layer>/p0.png` to `p7.png`, full canvas, straight alpha. Lay them on at 0,0.

- **Winds.** `breath`: almost still. `breeze`: the open window. `rise`: plays once, hair lifts as the air is pulled away
  (s06). `lift`: loop to hold after `rise`; `rise/p7` runs into `lift/p0`.
- **Layers.** `look` has `all`. `front` and `threeq` have `back` (put it under the head) and `front` (over it). `breeze` also
  has every lock alone: top, crown, side, temple, cheek, nape, fringe, `_L` and `_R` as seen in the picture. Start some locks
  a few drawings later than others and the loop stops looking like a loop.
- **Timing.** Hold each drawing 3 frames (a loop is 1 second), 4 for a sleepy evening, 2 for `rise`.

Use the strand-free head. Over a drawing that still has its painted strands you see both, one frozen and one moving.

## Any other head, size or crop

```python
import sys; sys.path.insert(0, "art/lib/hair")
from hair import load, save, over, place, render, blend, WINDS
import sets
from tidy import tidy

s = place(sets.strands("front"), sets.SETS["front"]["eyes"], ((410, 980), (760, 975)))   # her pupils in your picture
layer = render(s, (1080, 1920), t=3/8, wind="breeze", phase_id=3)                        # RGBA, drawing 3 of 8
frame = over(plate_rgb, layer)
face = tidy(load("art/lib/clerk_faces/cels/front_08_wide.png"), "front")                 # expression with tidy hair
```

- `place` redraws at the new size, so close-ups stay sharp. It handles position, size and tilt, not a turned head.
- `amount=1.5` is a stronger wind. `blend("breath", "lift", 0.5)` is half way. `dict(WINDS["pull"], to=(x, y))` drags every
  strand towards a point, for instance the packet.
- `sets.strands("front", ["temple_L"])` gives single locks.
- Run with `uv run --with numpy --with opencv-python-headless --with pillow python your.py`.

To paint the strands out of your own key frame, use `src/p_clean.txt` with your frame as the first `--ref`. All three heads here
came back in register on the first try (under half a pixel off).

## Know this
- Light comes from the left: strands there are gold, the right side is ink and dusty mauve. Do not flip a set.
- `tidy` keeps brows, eyes, nose and mouth. Sweat or tears low on the cheeks are lost; paint them back on top.
- Only the loose strands move. The fringe and the mass of hair are part of the head.
- `pull` is the weakest wind: it drags the crown hairs flat over the head. For s06 use `rise` then `lift`.
- `build.py` redraws every PNG, `preview.py` the previews and sheets.
