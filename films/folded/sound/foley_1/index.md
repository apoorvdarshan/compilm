# foley_1: s01 to s07 (frames 0-444)

Nobody has listened to these. They were judged by spectrogram, level, sync and Apple's offline sound classifier.

- `pick_*.wav`: 33 finished sounds, dry, 48 kHz 24-bit stereo, peak at -3 dBFS.
- `cues.json`, `cues.toml`: film frame, sync point in the file, level, pan and room send. The `.toml` is in the format of `sound/mix.py`.
- `stem.wav`: everything in place, exactly 444 frames. `stem_dry.wav` and `stem_room.wav` are its two halves.
- `sheet.png`: the stem over film frames, one row per shot.
- `build.py`: cuts everything from `raw/`. Change a frame in `CUES` and run `uv run sound/foley_1/build.py`; then `check.py` and `sheet.py`.

Notes for the mix
- The bell stands on the LEFT of the picture (pan -0.45). Its partials are those of `sound/foley_2/pick_ding.wav`, so s01 and s14 are one bell.
- s05 is empty until the eye snaps at 255. s06 is cut dead at 314, just before her "e......?" at 315.
- The three `pick_mouth_*` line files follow the syllables in `sound/voice_man/timing.json`; run `build.py` again if the pick changes.
- `pick_paper_throat` is optional: drop it if his voice already has paper in it.
- `pick_grip` is an extra for s10 and is not in the stem.
- Creases, swell and breath belong to `sound/folds`; these sounds are the cloth, string, wood, brass, skin and air around them.
