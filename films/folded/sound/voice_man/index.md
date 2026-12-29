# voice_man: the folded man (s07)

Nobody has listened to these. They were chosen from spectrograms, level and pitch measurements and an offline
speech-to-text test. Please play a, b and d before locking the film.

## Use this
| file | what | place |
|---|---|---|
| `pick_s07.wav` | the whole performance with its breaths, exactly 108 frames | start on film frame 336 |
| `pick_tanomu.wav` | たのむ…… | film frame 343 (s07 + 7) |
| `pick_tatande.wav` | たたんでくれ。 | film frame 377 (s07 + 41) |
| `pick_mitsukaru.wav` | みつかる。 | film frame 414 (s07 + 78) |
| `timing.json` | lines, eye-roll window (s07 frames 67-77), mouth events, mouth shape per frame and on twos | default is pick a; the others are under `picks` |

Use `pick_s07.wav` OR the three single lines, not both. The single lines have no breaths: `alt/breath_*.wav` are his too.

All files: 48 kHz, mono, 24 bit, lines at about -20 dBFS RMS (the last one a little lower), limited near -3 dBFS.
Only the dead air between phrases was shortened. Nothing is stretched or pitched. Dry: no room, no paper noise.

## The cast (8 voices tried, Eleven v4)
"Heard right" is how often Whisper small understood tanomu / tatande kure / mitsukaru in 16 rough playings of the whole
pick: clean to 10 dB noise, full range and phone-speaker range.

| pick | voice | median pitch | heard right | character |
|---|---|---|---|---|
| **a** | Soichiro | 130 Hz | 16 / 16 / 16 | more air than tone, crackling voice: paper in the throat. Breathes in before "fold me back" |
| b | Daichi | 103 Hz | 16 / 16 / 15 | lower, warmer, more voice: an ordinary kind man |
| c | Daichi, broken | 95 Hz | 16 / 12 / 14 | runs out of air: "tatande ... kure". Some of the misses in the middle are only a space in the transcript |
| d | Ren | 120 Hz | 16 / 16 / 16 | the most even and gentle; no breath in between |
| e | Xfun | 125 Hz | 16 / 13 / 16 | oldest and most composed; the n of tatande is weak (sometimes heard as "hit me") |
| f | Soichiro, whisper | none | 16 / 16 / 12 | pure breath; will vanish on a phone |

Not used: Yushi, Ken, Masamune (stutters or repeated lines), Rick (not a native speaker).

In pick a the word tanomu comes from another take by the same actor (c6), because alone it was understood 14 times in 16
instead of 3. Everything else is one unbroken take (c9).

## Rebuild
- `build.py`: all cuts, levels and mouth timing. `strip.py`: prints and checks the mouth strips.
- `check.py`, `zoom.py`, `nb.py`: pictures. `clarity.py`, `an.sh`: hearing test (`WHISPER_MODEL` = any multilingual ggml Whisper model).
- `raw/`: every take. `sheets/`: the lead close up, mouth marks over the sound, the hearing test.

Mouth marks were placed by eye on spectrograms, good to about 15 ms. The `open` values are a suggestion, not a measurement.
