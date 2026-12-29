# dust_light: dust and light layers

Loops of 96 frames (4 s, 24 fps), made in code to match the paint in `art/look/`. Look at `sheet.jpg` first.
Light falls from the upper left to the lower right at about 38 degrees, as in the masters.

## Put them on your shot (one line, from `films/folded`)

```
D=art/lib/dust_light/dust_light.py
$D apply --in shots/s02/a/key.png --out x.mp4 --seconds 2.25 --layers beams:0.6,dust_close
$D apply --in x.mov --out y.mp4 --layers dust_beam                      # on a clip
$D apply --in key.png --out f/%04d.png --layers dust_beam               # as pictures, for your own edit
$D apply --in key.png --out x.mp4 --layers beams,dust_beam --mask figure.png --behind   # light goes behind her
$D apply --in key.png --out x.mp4 --layers dust_close --clear 0.5,0.58,0.22             # no motes on her face (x,y,radius)
$D apply --in key.png --out x.mp4 --layers dust_puff --at 0.36,0.605 --tilt 17          # puff along the packet's front edge
```

Layers are named bottom first; `:0.6` is the strength. In your own Python code:

```python
import sys; sys.path.insert(0, "art/lib/dust_light")
import dust_light as dl
frame = dl.comp(frame_bgr, f, "beams:0.6,dust_beam")        # uint8 BGR in, uint8 BGR out, any size
frame = dl.comp(frame_bgr, f, "dust_pull", clear=(.5, .58, .16), opts={"dust_pull": {"at": (.5, .92)}})
colour, alpha, mode = dl.layer("dust_beam", f, 1080, 1920)  # the bare layer
```

**Prefer this to laying the `.mov` files over your picture.** Here light multiplies the paint: grain and hatching stay, ink
stays black, mustard stays mustard, her navy, black hair and teal eyes keep their hue. An ordinary overlay turns ink milky. Motes also flare where your picture is sunlit
(`--lit off` stops that).

## Layers

| name | what | good for |
|---|---|---|
| `dust_beam` | gold motes and a few lint strokes gathered in the light | s01, s03, s04, s14 |
| `dust_close` | fewer and bigger motes, some out of focus | faces: s02, s06, s12 |
| `dust_fine` | many small ones | wide: s09, s13, s15 |
| `dust_pull` | the air is drawn to one point (`--at 0.5,0.8`), slow, then quick streaks | s06, first fold of s13 |
| `dust_puff` | something flat lands: a low puff from both ends of a line (`--at`, `--tilt`), once: starts on frame 4, thickest on 6-10, gone by 85 | s04, s09, s10, s13 last square |
| `beams` | shafts standing in the air, breathing | s02, s13, s15; behind people |
| `window_sweep` | the window's light with its bars passes once over the picture, empty at both ends | s08, s13, any change of time |
| `window_swing` | the same light swings round the window (`--at 0,0.1`) as if the wall turned | s13 |
| `ivy_shadow` | shadows of the hanging ivy, swaying; they show only where there is sun | s01, s02, s14: life in a still frame |
| `glow_window` | low sun round the window frame, from the left edge | s02, s06, s12 |
| `glow_spot` | soft round glow (`--at`, `--radius` as a share of the width) | bell, lamp, eye, lit edge of a fold |

## Good to know
- Slow layers are drawn on twos, quick ones on ones; `--step 1|2|3` changes that. `--start` picks another moment of the loop.
- `--at x,y` places the point layers (pull, puff, spot, swing); `--at beams=0.1,0` moves one other layer.
- `--angle` turns the light, `--count` and `--mote` change how many motes and how big, `--seed` gives another arrangement.
- Motes on skin look like blemishes: use `--clear` on every close-up of a face.
- Do not let `window_sweep` or `window_swing` cross the sky in the window: give a `--mask`.
- Use one or two layers, not five. Dust should be noticed second, after the subject.
- `finish.py` may add its own highlight glow, so keep `glow_window` under 0.5 unless the shot needs it.
- `NAME.mov`: the same layers as ProRes 4444 with straight alpha, 1080x1920, 96 frames, for plain ffmpeg:
  `ffmpeg -i shot.mp4 -stream_loop -1 -i art/lib/dust_light/dust_beam.mov -filter_complex "[0][1]overlay=shortest=1:format=gbrp" y.mp4`.
  Good for the dust layers; use `apply` for light. Git ignores them; `$D build` makes them again.
- `$D check` measures that every loop closes; `$D sheet` redraws `sheet.jpg`.
