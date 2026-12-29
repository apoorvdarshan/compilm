# foley_2: s08 to s16

What the folded things are made of: water, roof tiles, six people's clothes, skin, a tear, a wooden room, a bell, eyelids, a title.
48 kHz, 24 bit, stereo, safe in mono. 2000 samples = 1 film frame. Nobody has listened to these: they were judged by numbers,
spectrograms and Apple's offline sound classifier.

- `pick_NAME.wav`: the whole sound, thing plus crease. The crease is the film's signature from `sound/folds` (copies in `crease/`), so it matches.
- `mat/NAME.wav`: the same sound without that crease, same length, same hit. **Use this one when `sound/folds` already plays the fold.**
- `slow/NAME.wav`: the six commuters again, slower: fold, fold (5 frames later), pat. For an s09 with three clear folds instead of six quick ones.
  Best three: cook (far), dress (middle), grandmother (close).
- `stem.wav`, `stem_mat.wav`: everything placed in 44.25 s (silent until frame 454), with and without creases.
- `cues.json`: for each file its film frame and `sync_seconds`, the moment inside the file that must land on it.
- Rebuild or retime: change `EVENTS` in `foley.py`, then `uv run sound/foley_2/foley.py` (about 25 s).

At unity gain the files already sit in the right order of loudness. Lift the quiet ones over a loud bed, not the loud ones.

| file | frame | sync | what happens in it |
|---|---|---|---|
| `sky_line` | 454 | start | light scored across the sky, left to right in 30 frames, then cut |
| `fold_sea` | 488 | hit | water rises for 18 frames and stops dead, 4 frames of paper only, one crack; the hills answer softly |
| `fold_hills` | 512 | hit | a hundred roofs tip together. Dry on purpose: nothing is left to answer |
| `person1..6` | 540 549 558 567 576 592 | hit | cook (starch), farmer (straw), postman (one buckle), dress (thin cotton), office man (latch), old lady (basket reeds). Far to near, right to left: already panned for `bg_platform` |
| `hands_wrong` | 602 | start | nine hurried presses in 35 frames; every one springs open again |
| `grip` | 638 | hit | paper lies down round a wrist, four fingers follow, one small squeeze. It asks, it does not grab |
| `wrist_line` | 678 | start | 26 frames, left to right, one tick at the end |
| `hand_tip` | 706 | hit | air and one flat pat, nearly nothing |
| `face_line` | 740 | start | 20 frames, dead centre, sinking; one wet instant where it crosses the iris (frame 8) |
| `face_slip` | 762 | hit | one tick heard twice, left then right |
| `tear` | 774 | hit | stick, slip, stick, slip for 17 frames, then it lands |
| `room1..8` | 802 820 834 846 856 864 870 875 | hit | the room halves eight times: higher, shorter, closer, and less space left to ring each time. 1 window side, 2 far wall, 3 shelves, 4 lamp |
| `square` | 880 | hit | one cloth square on old wood, no room round it; the neckerchief settles |
| `last_eye` | 918 | hit | a fold gives, a lid opens |
| `ding` | 936 | hit | the desk bell once: 1052, 2759, 5132 Hz (a C, nine cents sharp). `foley_1` and `end` use the same bell |
| `eyelids` | 962 | start | one, one, one, one, one, then all of them, outwards; they stop together at frame 40 and it is still |
| `pinch` | 1012 | hit | finger and thumb on wool, the corner starts to lift |
| `title_line` | 1027 | start | a letter a frame, six ticks on frames 2 to 7 (matches the finished `shots/s16/a`) |
| `title_shut` | 1053 | hit | a cover closing in the black, dry, over in 0.1 s |

Frames come from the events of `sound/mix_a` except s16, which follows the finished pick. No other shot from s08 on had a pick yet.

Sources: 39 ElevenLabs sound effects made for this job (`raw/`, prompts in `prompts*.tsv`), creases by job `folds`, and shaped noise for air,
weight and the smooth part of the drawn lines. `work/check.py` measures every file, `work/ear.swift` is the classifier.
