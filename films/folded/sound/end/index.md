# Five endings, s14 to s16 (job 81, end_sound)

Every ending is exactly 174 frames (film frames 888 to 1062, 7.25 s, 48 kHz, 24 bit, stereo). Each one was laid on one strip together with
the first 60 frames of the film and only then cut at frame 1062, so the last sample of the film runs into its first.

| file | what happens | what crosses the cut into frame 0 |
|---|---|---|
| `end_1_held_breath.wav` | Every eye that opens breathes in. All of them catch their breath together and hold it while the hand comes. The title shuts; they let go. | The long breath out. It is still leaving when the packet moves in s01. |
| `end_2_bell_backwards.wav` | One ding, and nobody stops it: it rings alone over all the eyes. In the black it turns round and rings backwards. | The backwards ring ends on its own stroke, on frame 0, and becomes the bell shivering in s01. |
| `end_3_insects_are_eyes.wav` | Nothing has sung since the sky was creased. Now each eye that opens starts one evening cicada, until the wall sings. The hand comes and they stop dead. | After the title one cicada begins again. It is the one heard in the first frame, in the middle of its call. |
| `end_4_missing_note.wav` | A music box walks up to the bell and back down the same notes, slower, a tiny tine for each eye. It runs down one note before home; its clockwork ticks on in the black. | The home note lands on frame 0, with the bell. This one steps up at the cut on purpose. |
| `end_5_nothing.wav` | No tune, no room. Bell cut off with the picture. Eyes like hail, stopped. Silence with two fingers in it. The title shuts with the weight of a wall and it is evening again. | The evening, already at full level since frame 1050. |

**First choice: 3.** It gives the film a second meaning on the second viewing: the insects in s01 are the people in the shelves.
**Second: 2**, if the film should end on one single sound.

`demo_1.mp4` to `demo_5.mp4`: each ending over approved stills, running on into s01.

## Put one on a finished mix

    cd sound/end
    uv run --with numpy --with scipy --with opencv-python-headless python src/join.py FILM_MIX.wav 3 OUT.wav

`join.py` keeps the mix up to frame 888, lays the ending over the rest, adds the head at frame 0, matches the level of the evening it finds
in the film's first second, stays under -1 dBFS and prints the seam. Loudness should be checked again afterwards.

## Or by cue sheet

- `end_N_*.wav` at frame 888, and mute everything else from 888 (its own bell, eyelids, pinch, title shut, air and evening are inside).
- `end_N_*_head.wav` at frame 0, on top of what s01 already has. Endings 3 and 5 have no head: they leave nothing but the evening.
- Endings 2 and 4 bring their own bell shiver in the head: take the other shiver out of s01, or they double.
- `stems/N_*/` has every layer apart. `evening.wav` is the film's own evening (ambience job) coming back before the cut. If your bed is
  `ambience/pick_bed.wav`, which already returns under the title, use only one of the two.

## Retime it to the pictures

Frames are in `events.json`, counted from 888: eye 30, ding 48, eyelids 74 to 114, pinch 124, black 138, title shut 162. Change them, then
run `src/end.py` (and `src/check.py TAG` to see it). In 3 the insects stop one frame after `hand`: put `hand` on the first frame the hand
is visible.

## What they are made of

- The bell is one bell everywhere: partials and decay times measured on a real desk-bell take (`src/fit.py`), so it can be struck, shaken and
  rung backwards. The music box is tuned to it.
- The cicadas and the evening are the ambience job's; the crease, the line and the big snap are the folds job's; the pinch is foley_2's.
  Copies sit in `src/dep/`; `src/pull.sh` refreshes them.
- Breaths, eyelids and music-box notes were recorded with ElevenLabs (`src/prompts*.tsv`).

## Not known

In 1, the classifier hears the crowd's caught breath as a gasp when the breath stem is alone, but as nose-blowing in the full ending: listen
to that second first (4.0 to 4.8 s). Nobody has listened to any of these. They were checked by measurement, by spectrogram and with Apple's offline sound classifier. How large a gap
YouTube or Instagram leaves when a video restarts was not tested.
