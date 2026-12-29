# The clerk's voice (job 35)

Voice: Sara (Japanese/English), Eleven v4. Chosen from seven Japanese voices for a low, calm, adult pitch (about 200 Hz).
All files are dry, mono, 48 kHz, 24-bit, peak -6 dBFS and start at once. Frames, levels and mouth events: `timing.json`.
Everything already in place, film length: `clerk_stem.wav`. Rebuild: `uv run sound/voice_clerk/build.py`.

| file | shot | frames | what |
|---|---|---|---|
| pick_breath_curious | s02 | 64-86 | soft breath in through the nose |
| pick_breath_held | s03-s04 | 167-186 | breath in, throat shuts just before the first unfold (188) |
| pick_breath_sharp | s06 | 290-301 | one quick gasp |
| pick_eh | s06 | 318-334 | え……？ dips from 204 to 188 Hz, rises to 259 Hz, thins into breath |
| pick_breath_shaking | s10 | 600-641 (file runs to 661) | panicked, stuttering breath; stop it in the gap as his hand closes |
| pick_breath_crying | s12 | 741-791 | shivering breath, one tiny whimper on the tear |
| pick_breath_last | s13 | 838-882 | climbs and is cut dead; hang its END on the last fold |

s11 is left without breath on purpose.

Measured, not heard: vowel formants of "eh" (about 750 / 2200 Hz, a Japanese え), pitch, level, and Apple's offline sound classifier.
The classifier scores curious, shaking, crying and last at 0.93-1.00 for "gasp"; `held` and `sharp` score 0.78.
It also hears `curious` partly as nose blowing (0.78) and `eh` as a sigh, not speech. Earlier takes were dropped because it heard a burp or a hiss.
`crying` comes from the sound-effect model, not from Sara, lowered 12 % to sit with her voice. `alt_breath_crying_voice_only` is Sara throughout.
