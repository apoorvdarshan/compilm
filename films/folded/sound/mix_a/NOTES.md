# mix A

`mix.wav`: the finished sound, 48 kHz, 24-bit stereo, exactly 1062 frames. `stems/`: the same mix split into voice, folds, foley,
ambience and score, at the level they have in it (they add up to it, apart from the rounding-off of the tallest cracks).

    uv run sound/mix.py --stems                  from films/folded; reads cues.toml, writes everything here
    uv run sound/mix.py --take s09=b             refit to another take
    uv run sound/mix.py --without score          no music
    uv run sound/mix_a/see.py s09 b              where that take's picture really moves, with a labelled sheet
    uv run sound/ambience/build.py --stop 454 --out sound/mix_a/amb      the evening, stopped on another frame

## The idea
One dry crease that starts as a fingernail and ends as a building, inside an ordinary evening that is taken away piece by piece.
- The packet breathes from the first sample.
- s06: the air pull takes the insects with it, so her "え……？" stands almost alone.
- s08: the evening goes on for ten frames after the cut, then stops dead on the crease of light. It never comes back inside the story.
- s11: her hand tips over at a whisper. s13 is the loudest thing in the film, and each fold is smaller, closer and in a smaller room.
- After the last square there is nothing at all, then a music box.
- s16: under the black, the first second and a half of the film plays towards itself, so the loop has no seam.

## Retiming
Every sound hangs on a named event in `cues.toml`. Change the event, not the sounds. When takes of one shot differ, put the
difference in a `[take.sNNx]` table: the mixer picks the table of whichever take `src/picks.json` names (or, without it, the
first take that has a pick, the same rule as `tools/cut.py`). `event = false` means it doesn't happen in that take.
The score keeps its own frame list (`CUES` in `sound/score_a/score.py`): when a fold moves by more than 2-3 frames, move it there too.

## Reading report.txt
`over` is how far a sound stands above everything else at its loudest moment, in dB, whole band and in the band a phone plays.
Nobody has listened to this mix. It was balanced from these numbers, the spectrogram and the cue timings only.
