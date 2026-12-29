# score_b: no tune until the end

`pick_score_b.wav`: 48 kHz, 24 bit, stereo, exactly 1062 frames (44.25 s). Place it at frame 0.
`stems/glass.wav`, `breath.wav`, `sub.wav`, `radio.wav` add up to it exactly, at the same level.

## The idea
One old song, folded in half. Bowed glass climbs its first half over the whole film, a note at a time (A B C D E). The radio
in s14 plays the second half (E F, then down D C B G#). The title shuts on the beat where the last note, A, belongs. That A is the
first sound of s01, so the loop finishes the song.

Every fold is a straight edge in the sound: what rang before is cut there, echo included, and one low note sits under it.

| frames | what the score does |
|---|---|
| 0-60 | A on glass, one breath in and out with the packet |
| 78, 168 | B rubs against A as she looks up; C when the flap clicks over (first tiny low note) |
| 188, 216 | two unfolds: D, then D with every earlier note under it. Cut dead at 255 |
| 255-257 | nothing, then one very high E while the pupil is a point |
| 285-314 | a chord pulled backwards into a stop; empty from 315 for her "え……？" |
| 338-440 | he speaks: a low hum, very quiet. Empty 442-453, so the cicadas stop into nothing |
| 454-488 | one ruled pitch crosses left to right with the line of light |
| 488, 512 | sky, then hills: a wide chord on each side of the crease. First loud moment |
| 540-592 | six people, six voices; each fold removes one |
| 604-642 | chopped, off-pitch glass for the wrong folds; stops at the grip |
| 678-706 | the ruled pitch again, quieter; the hand tips over on a soft low note, then silence to 732 |
| 732, 762 | one E for her face; at the slip it becomes two halves, 11 cents apart, beating slowly |
| 802-882 | nine folds: fewer voices, narrower, drier; low notes E1 A1 E2 A2 E3 A3 E4 A4 E5. Second loud moment |
| 888-1050 | the radio, already holding that same E. From 958 it opens from a small speaker to the full recording |
| 958-1012 | small glass notes for the eyes, breaths drawn in; all breath stops when the hand touches the packet |
| 1050 | shut: tune cut on its last beat, one short low note, silence |

## For the mixers
- -22.6 LUFS on its own, peak -3 dBFS, loudest around frame 831. It is meant to sit under voice, folds and foley.
- If the fold recordings already have deep bottoms, lower `sub.wav`; don't stack two.
- Please keep the silences empty of music: 255-256, 315-337, 442-453, 726-731, and after 1050.
- The song runs at 80 BPM, so one beat is 18 frames. Beats fall on 906, 924, 942 ... 1050: good places for the bell ding (924 or 942).
- Fold frames match `sound/folds/cues.json`. If a shot is retimed, change `cues.json` here and run `uv run sound/score_b/score.py`.
  If the title shuts anywhere but 1050, the tune moves with it.

## Where it comes from
- Glass, breath and drum: ElevenLabs sound effects (`gen1.sh`), retuned and shaped in `score.py`. Low notes are synthesised there.
- Song: ElevenLabs music, take `raw/tune_b.mp3` (`gen_music2.sh`), asked for as an original tune; its last bars are used.
- `check.py` makes the numbers and picture in `look/`; `zoom.py` the close-ups.

## Not known
Nobody has listened to this: it was judged by measured pitch, level, timing and spectrograms only. The song was not compared with
existing songs. On a phone speaker the lowest notes will be heard mostly through their overtones.
