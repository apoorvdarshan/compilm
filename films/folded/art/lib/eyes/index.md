# eyes: ten extreme close-ups, open / half / shut

See `sheet.jpg` (rows per eye: open, pin, half, shut) and `eyes_test.mp4` (7.5 s: eyes opening one after another, then his snap).

Every plate is a full 9:16 picture, 1152x2048, golden light from the left, nose on the right.
**Same registration:** within one eye, everything outside the lids is pixel-identical between states, so you can cut between them on
any frame. Across eyes, the iris sits at the same place and size for the seven calm ones, so person-to-person cuts are match cuts.

| name | who | open looks | notes |
|---|---|---|---|
| `her_calm` | the clerk | at us, sleepy | teal iris; s02, s06 start, s14 |
| `her_wide` | the clerk | at us, terror, pupil already a point | same plate as `her_calm`: cut calm -> wide directly (s06). half and shut are a tight, frightened blink |
| `his_flat` | the man, flat paper | at us, white all round | one vertical crease beside the iris, one horizontal across the cheek, glare band on the lens (s05) |
| `his_window` | the man, flat paper | rolled hard to our left | same plate as `his_flat`: `his_flat` -> `his_window` half (2 fr) -> open is the eye roll (s07) |
| `old` | old lady, plum hat | at us | best set for "eyes shut, then she opens them on us" (s09 end) |
| `girl` | green dress, curls | at us | chestnut iris |
| `post` | postman | at us | dark slate iris, cap peak; tiny mole |
| `straw` | farmer, straw hat | at us | amber iris, sun through the weave |
| `cook` | cook, white cap | at us | near-black iris, three beads of sweat |
| `suit` | gaunt man, wire spectacles | at us | **drawn from the OLD platform. He is not in `art/v2/bg_platform.png` (now a bowler hat and white beard): don't use him in s09, and he can be mistaken for the missing man** |

## Files
- `NAME_open.png`, `NAME_half.png`, `NAME_shut.png`: the plates.
- `NAME_pin.png`: open with the pupil shrunk to a point (not for `her_wide`, `his_window`: theirs is drawn small already).
- `cut/NAME_STATE.png`: the eye alone with a soft edge, 1152x720 with alpha, for a slit in a packet. Lies on the plate at x 0, y 584.
- `iris.json`: iris centre and half axes (`cx cy rx ry`), pupil centre and radius (`px py pr`), in plate pixels.
- `eyes.py`: `pupil(img, name, radius)`, `saccade(img, name, dx, dy)`, `snap(name)`, `plate`, `cut`. Open plates only for the first two.

## Timing that works (24 fps)
- Snap open: shut 6, half 1-2, open 3, then pupil 26, 17, 11, 8.5 px on twos, hold. `eyes.snap('his_flat')` yields exactly that.
- Slow polite opening: shut 8, half 4, open. Half is low (only the bottom of the iris shows): never hold it more than 4 frames.
- Life in a hold: `saccade` 2-3 px, a jump, not a drift, every 8-14 frames. Over 6 px the iris edge starts to stretch.

## Weak points
- Half shows no pupil: the lash line covers it.
- Shut keeps a sliver of the pink inner corner on most of them.
- Iris jumps are for small moves only; there is no big gaze change except `his_window`.
- `post` and `cook` have low lids, so their pupils can hardly grow (capped in code).

Rebuild from the raw drawings in `work/` (from `films/folded`, with numpy and opencv-python-headless):
`align.py`, `comp.py`, `fix.py`, `export.py`, in that order. 21 images drawn, no video.
