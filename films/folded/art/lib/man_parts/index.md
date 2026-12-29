# man_parts: the flat man's mouths and eyes

Drawn overlays that fit `art/man_flat.png` to the pixel, plus the same face as a sharp close-up plate. See `sheet.jpg` (all states) and
`test_line.mp4` (the whole s07 line on twos, no sound: a fit test, not a take).

| folder | plate it lies on | size | use it for |
|---|---|---|---|
| `close/` | `close/base.png` | 2160x3840 | s05, s07: head and collar fill a 9:16 frame. Sharp enough for a 2x push in at 1080x1920. |
| `flat/` | `art/man_flat.png` | 1152x2048 | s04, s10: the whole flat man on the counter |

`close/base.png` is `man_flat.png` cropped to x 318-894, y 300-1324 and enlarged 3.75 times (redrawn: same lines, same place), so
`close = (flat - (318, 300)) * 3.75`. Every overlay is a full-size RGBA PNG: lay it at 0,0. Nothing outside its alpha changes.
`man_flat.png` has a slightly see-through alpha channel of its own: drop it (`convert('RGB')`, or `format=rgb24` in ffmpeg).

## Mouths (`mouth_*.png`)

| file | sound | shape name in `sound/voice_man/timing.json` |
|---|---|---|
| `closed` | silence, lips at rest | `rest` |
| `pressed` | m | `closed` |
| `a` | a, whispered: the normal one | `a` |
| `a_wide` | a, loud: too big for this line, only for a gasp | |
| `i` | i and ts | `i`, `ts` |
| `u`, `e`, `o` | u, e, o | `u`, `e`, `o` |
| `base` | slightly parted, as drawn in `man_flat.png` | `n`, `part` |
| `stuck` | e, but the paper panel right of the crease is still shut; the cut lies exactly on the crease. Good for his first word | |

## Eyes (`eye_*.png`, and `_L` / `_R` for one eye; L and R as seen in the picture)

`shut`, `half`, `open` (tired, gentle, big iris), `wide` (as in `man_flat.png`), `pin` (pupil shrunk to a point), `window_half` and `window`
(rolled to our left, where the window is), `empty` (no iris). For a snap open: `shut`, one drawing of `half`, `wide`, `pin`.
Spectacles and creases do not move between states, so cuts between them need no morph.

Any other gaze or pupil size: `look(dx, dy, iris, pupil, squash)` in `work/rig.py` returns the 2048 face plate with the iris moved behind his
own lids and under the creases. `rig/` holds the empty eyes, eye masks and irises it uses.

## In code

```python
import sys; sys.path.insert(0, 'art/lib/man_parts')
from man_face import face
frame = face('close', mouth='a', eye='wide')                     # BGR, ready to write
frame = face('flat', mouth='closed', left='open', right='shut')  # one eye at a time
frame = face('close', mouth='e', eye='window', on=my_plate)      # your own relit plate, same framing
```

## Know this

- The jaw does not move: he is ink on paper. For more life, move whole panels along creases, not the chin.
- `e`, `i` and `stuck` were bent in code from drawings that smiled, and their lower lip line is re-inked. Fine at 1080 wide; look before going
  closer.
- `close/base.png` is crisper than `man_flat.png`. Do not cut between the two inside one shot.
- Rebuild from `films/folded`: `work/build.py`, `work/rig.py`, `work/fix.py`, in that order.
