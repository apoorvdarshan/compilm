# folds: the film's signature sound

One gesture at eight sizes: air leaves, a run of dry ticks races along a dead-straight line and tightens, a blink of
nothing, one flat snap, silence. Size changes pitch, length, weight and width, never the gesture. All material is cut from
AI-generated paper sound effects (`raw/`, 19 ElevenLabs prompts, see the ledger) plus filtered noise for the body of the snap
and, under sizes 5-8, a very short low push. No reverb, and no ringing tone found by `src/tones.py`.

48 kHz, 24-bit, stereo, safe in mono. **2000 samples = 1 film frame. The snap sits on a whole frame**: put the file at
(picture frame - sync frame). At unity gain the eight already sit in the right order of loudness; lift 1-4 over a loud bed.

| file | use | sync frame | peak dBFS | loudest 200 ms LUFS |
|---|---|---|---|---|
| `pick_1_fingernail.wav` | s03 flap, s12 halves slip, last square of s13 | 4 | -16 | -34.5 |
| `pick_2_letter.wav` | s10 | 8 | -13 | -33 |
| `pick_3_wrist.wav` | s10, s11 hand tips over | 10 | -11 | -30 |
| `pick_4_sheet.wav` | s13, s16 title shut | 12 | -9 | -27 |
| `pick_5_person.wav` | s09 commuters | 14 | -7 | -23 |
| `pick_6_wall.wav` | s08 horizon, s13 | 20 | -5 | -20 |
| `pick_7_hillside.wav` | s08 hills, s13 | 30 | -3 | -17.5 |
| `pick_8_building.wav` | s13 | 36 | -1.5 | -13.5 |
| `pick_swell.wav` | s01: swells 17 frames, holds 14, settles 17 with one small shut | 0 (start) | -11 | -29 |
| `pick_breath.wav`, `_in`, `_out` | paper lungs: s01, s07, s14 | 0 (start) | -12 | -24 |

- `takes/`: three more of each size, six more of the person, so no two folds in a shot are the same file.
- `open/`: unfolding (pop first on frame 2, ticks slow down, panel comes to rest): s04, s14.
- `lines/`: a crease drawing itself, no snap: s03 12 frames, s12 20, s11 26, s08 34.
- `layers/`: `_run` and `_set` apart (same sync), to stretch one against the picture. `7_tail` (far shore answers three
  times) and `8_tail` (the building's own walls) are optional space; the folds themselves stay dry.
- `seq/`: s09 (66 frames) and s13 (96 frames) ready made. s13 starts as a building and ends as a fingernail on frame 882.
- `stem_folds.wav`: all folds of the film, 1062 frames, timed from STORY.md and mix A's events, NOT from finished shots.
  When picks land, edit frames in `cues.json` and run
  `uv run --with numpy --with opencv-python-headless --with pillow python sound/folds/src/build.py --stem-only`.
- `reel_up_and_down.wav`: 25 s audition, sizes 1 to 8 and back.
- `measured.json`: numbers for every file. `src/check.py` tests format, snap timing and silence; `src/tones.py` looks for ringing.

Nobody has listened to these. They were judged by measurement and spectrogram only (`look/`).
