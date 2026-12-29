# clerk_faces: the clerk, 12 front expressions + 6 three-quarter + 1 bonus

Look at `sheet.jpg` first, `test_faces.mp4` to see them move. All 1536x2048 PNG with real transparency, golden light from the LEFT, violet shadow right.

**Every cel of a view is the same drawing outside the eyes and the mouth, pixel for pixel** (checked: difference 0). Swap them on any frame: no jump, no boiling hair.

| cel | use | shots |
|---|---|---|
| `front_01_neutral` | polite, tired, looks at us | s02 |
| `front_02_down` | eyes on the packet | s02 |
| `front_03_half`, `front_04_shut` | blink: half 2 frames, shut 3, half 2 | any |
| `front_05_notice` | recognises the coat; lips part | s02 |
| `front_06_glance` | uneasy, eyes to the window (left) | s08 lead-in |
| `front_07_eh` | the small "eh...?" | s06 |
| `front_08_wide` | dread, pupils small | s06, s12 |
| `front_09_fright` | peak, pupils a point | s06, s12 |
| `front_10_panic` | wide eyes down at her hands, two drops of sweat | s10 |
| `front_11_tear` | still, brimming, one tear on the right side of the picture | s12 |
| `front_12_smile` | service smile, dead flat eyes | cover, extra |
| `front_13_fright_hair` | bonus: `09` with all her hair lifted. A whole drawing: collar and head line up to about 1 px, hair does not | s06 |
| `tq_01_neutral` | three-quarter, faces left to the window | s08 |
| `tq_02_down`, `tq_04_shut` | eyes to the counter / shut | s02, s10 |
| `tq_03_tous` | only the eyes turn to us | s02, s15 |
| `tq_05_dread` | sees the sky, amber glint in the eyes | s08 |
| `tq_06_fright` | peak | s08, s10 |

## Mix them
`parts/<view>_eyes_<name>.png` and `parts/<view>_mouth_<name>.png` are same-size overlays for `cels/<view>_01_neutral.png`: any eyes with any mouth of the same view.
```python
import sys; sys.path.insert(0, "art/lib/clerk_faces")
from faces import cel, over, timeline
f = over(bg, cel("front", eyes="02_down", mouth="07_eh"), scale=.72, x=540, y=860)   # x, y: the point between her eyes on a 1080x1920 BGR frame
```
`cel()` alone returns BGRA. In ffmpeg: `[bg][cel]overlay`.

## Good to know
- Scale up to 1.0 is sharp; at 0.70 the picture's full width is 1080. The shoulders run off the bottom and side edges of the cel: keep those edges outside the frame, or behind the counter.
- Do not mirror them: the light would come from the wrong side.
- As start or reference frames for a video model, lay them over a painted background first.
- `raw/` = drawings as delivered; not aligned, do not use. `src/` = prompts and build code.
