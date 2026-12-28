# folds_b: one fold, eight sizes

A rival to `sound/folds/`. There is no paper in it: every file is cut and layered from 26 generated foley takes
(ElevenLabs sound effects) of starched linen, playing cards, roof tin and sail canvas. Takes in `raw/`, prompts in
`bones1-3.txt`.

**Nobody has heard these files.** They were built and judged by measurement and spectrograms (`check.py`, `look/`).

## The idea
Every fold is the same four moves:

1. **Draw**: friction runs along the crease, dead even, left to right, made of evenly spaced ticks from a riffled deck.
2. **Hold**: a few milliseconds of real silence.
3. **Click**: one playing card. The same card at the same pitch in all eight sizes, and at much the same level (variants a, b, c use three clicks of it).
4. **Lay**: the panel lands flat at full force, then nothing. No reverb.

So the building folds with the fingernail's click; only the world around the click grows.

| size | draw | click to landing | lay centred on | lay gone (-40 dB) after | for |
|---|---|---|---|---|---|
| 1 nail | 55 ms | 15 ms | 2100 Hz | about 17 ms | s03 fingernail, last square of s13 |
| 2 flap | 78 ms | 21 ms | 1560 Hz | 23 ms | s03 first flap |
| 3 letter | 110 ms | 30 ms | 1160 Hz | 34 ms | s10 hands |
| 4 sheet | 156 ms | 42 ms | 860 Hz | 52 ms | s10, s11 |
| 5 body | 220 ms | 60 ms | 635 Hz | 60-110 ms | s09, six variants a-f, one per commuter |
| 6 wall | 311 ms | 85 ms | 470 Hz | about 200 ms | s13, title |
| 7 hill | 440 ms | 120 ms | 335 Hz | about 340 ms | s08, s13 |
| 8 building | 622 ms | 170 ms | 255 Hz | about 730 ms | s08, s13 |

Times grow by the square root of 2 per step, like paper formats; the lay sinks three octaves over the eight sizes.

## Files
- `fold_N_name_a..f.wav`: the whole gesture. Three variants each, six of size 5.
- `land_N_name.wav`: only the landing, for when a lone draw has already made the crease.
- `draw_wrist.wav` (24 frames), `draw_face.wav` (22), `draw_sky.wav` (26): the crease draws itself. The click falls exactly
  that many frames after the first sample.
- `unfold_4_a.wav`, `unfold_4_b.wav`: the gesture the other way round: click, pull, sheet lands open with a breath of air.
- `breath_packet.wav`: s01, 60 frames, start at frame 0; the settle is on frame 36.
- `stem_film.wav`: all folds of the film on the frames of `sound/mix_a/cues.toml`, 44.25 s, folds only.
- `stem_s13_halving.wav`: the room as the family would time it: each wait is the last one divided by the square root of 2.
  Landings on frames 22, 43.2, 58.2, 68.8, 76.3, 81.6, 85.4, 88 of the shot.
- `ladder.wav`: all eight sizes in a row. Start here.
- `film_cues.toml`: mix_a's sheet with these folds in place of its own. Ran through `sound/mix.py` without errors.

## Using them
- `cues.json` gives for each file `hit_ms` (the click), `land_ms` (the landing) and `gain_db` (its level in the film; the files
  themselves all peak at -3 dBTP).
- **Put the landing, not the click, on the picture's landing.**
- Let each fold cut off the one before it at its own click. `family.py place` does this; in `film_cues.toml` it is `until`.
- s08 is one single fold spread over the shot: `draw_sky` clicks at 470, 18 frames of nothing, `land_8_building` at 488.
  Keep that gap empty. No echo comes back.
- In `stem_film.wav` the draw of the first room fold starts at 782, ten frames before the cut, under her tear. If that is
  unwanted, use `land_8_building` at 802 instead.

Retiming:

```
uv run --with numpy --with scipy python sound/folds_b/family.py place sound/folds_b/x.wav 96 8a@22 7a@43.2 6a@58.2:+1
```

Rebuild: `family.py`, then `stems.sh`, then `mix_sheet.py`. Check: `check.py`.

## Weak spots
- The three `unfold` and `breath` files are the least exact: cloth and air, not geometry. The rival's may be better there.
- On a phone speaker (nothing below 300 Hz) sizes 7 and 8 lose about 2 and 3 dB; the click and the upper body remain.
- Foley also has material layers for s08, s09 and s13 (`sound/foley_2/mat/`). With both at full level the hold is no longer silent;
  turn those layers down or cut them at the click.
