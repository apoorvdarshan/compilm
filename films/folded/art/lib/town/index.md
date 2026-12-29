# lib_town_layers: the view from the window, in cel layers

`art/bg_town.png` taken apart into 12 painted layers, each finished behind the one in front of it, so any layer can
drift, slide, fold or vanish and there is real painting underneath. Made for s08 (sky and horizon fold), useful for any
shot that looks out of the window.

- `frame/*.png` 1152x2048, straight alpha, lying exactly on `art/bg_town.png`. Start here.
- `wide/*.png` 2160x3840, the same layers at 1.5x with extra painting outside the frame on all four sides
  (frame = x 216, y 384, w 1728, h 3072). Use these for camera moves, push-ins and folds that show the edges.
- `sheet.jpg` all layers. `test/town_test.mp4` 6 s: clouds at three speeds, glittering sea.

| layer (back to front) | what it is | what is painted behind / beyond |
|---|---|---|
| `01_sky` | clear evening air, no cloud | goes on under the horizon (mirrored glow) |
| `02_cloud_far` | thin high wisps, flat streaks over the horizon | streaks run across the whole width |
| `03_cloud_mid` | the lower bank, left | continues behind the tower |
| `04_cloud_big` | the tall tower with its front puffs | |
| `05_sea` | open sea with sun glitter, from the horizon to the bottom edge | full width, no land |
| `06_hills` | far headland and the whole bare wooded hillside, nothing built | forest down to the bottom edge |
| `07_town` | near hillside with houses, harbour, lighthouse, boats | the town goes on down to the bottom edge |
| `08_track` | railway, stone wall, fence | runs unbroken behind posts and flowers |
| `09_train` | two cars, complete | side is whole where the post covered it |
| `10_poles` | two telegraph poles and wires | down to the ground |
| `11_station` | canopy, building, bench, platform, hydrangeas | platform goes on under the window sash |
| `12_window` | frame, open sash with reflections, sill | wall and lintel round it (wide only) |

Glitter: `frame/05_sea_calm.png` is the water without gleams, `frame/glitter/00.png` to `23.png` are 24 drawings of the
gleams to lay over it, one every 2 frames, a seamless 2 s loop.

## Use

```python
import sys; sys.path.insert(0, 'art/lib/town'); import town
T = town.Town()
img = T.compose()                                             # at rest
img = T.compose({'04_cloud_big': (8.5, 0)}, t=f/24)           # drift in px, glitter by time
img = T.compose(skip=['09_train', '12_window'])               # leave things out
bgra = T.get('06_hills')                                      # premultiplied float32, ready to warp
```

`T.moved(name, dx, dy, scale)` takes its edges from `wide/`, so nothing empty slides into frame. Without Python: ffmpeg
`overlay` in the order above works on the PNGs as they are. When you resize or warp a PNG yourself, premultiply first.

Horizon: first row of the sea is y = 846 in `frame/`, 1652 in `wide/`. It is dead level: fold along it.
Drift speeds that look right: far 2, big 4, mid 6.5 px per second.

Rebuild: `src/build.py` (plates in `work/` to `wide/`), then `src/export.py`, then `src/test.py out.mp4`.
