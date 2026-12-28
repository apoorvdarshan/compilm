# voice_clerk_b: lower, tired voice; breaths follow the pictures

Voice: Mint, "Calm & Low" (ElevenLabs, eleven_v4), the lowest of the six Japanese voices cast. Every breath in the picks is the same
voice, so she stays one person. Nobody has listened to any of this: it was chosen by pitch, level, spectrograms and Apple's offline sound classifier.

- `stem_clerk_b.wav`: 44.25 s, stereo, 48 kHz, everything on its frame. Drop it in the mix at frame 0, gain 0.
- `pick_*.wav`: the same clips one by one (48 kHz, 24 bit, trimmed, faded, dry). `timing.json`: frame, level and mouth events for each.
- `look.png`: the stem drawn against the shots.

| frame | file | shot | picture |
|---|---|---|---|
| 64 | breath_curious | s02 | leans in; breath in through the nose, held as her eyes reach us |
| 119 | breath_tired | s03 | string slips off; tired air out |
| 155 | breath_held | s03-s04 | flap lifts; breath in, held through both unfolds; a little escapes at 221 |
| 279 | breath_sharp | s05-s06 | sharp breath in across the cut, loudest at 284 |
| 309 | **e** | s06 | "え……？" low and flat at 145 Hz, climbs to 258 Hz, then only air. Voice 315-323 |
| 396 | breath_shaking_low | s07 | in and out, trembling. **Placeholder position**: put it in the gap before "みつかる。" |
| 463 | breath_shaking | s08 | cicadas stop at 444; 19 frames of nothing; then this alone |
| 600 | breath_hurry | s10 | six short breaths; at 646 his hand closes and a breath in is stopped dead at 656 |
| 684 | breath_choke | s11 | shallow breath in, held; at 716, hand already flat, a little air falls out |
| 737 | breath_crying_split | s12 | breath in, in three hitches; after the crease (761) the breath out is two breaths, left and right, 45 ms apart |
| 798 | breath_cut | s13 | one breath per fold, each shorter; the last is shut off at 880 |
| 905 | breath_packet | s14 | through cloth, inside the packet, just before the eye opens |
| 1018 | breath_last | s15 | our hand pinches the corner: breath in, cut by the black at 1026 |

Left silent on purpose: s01 (she isn't there yet), s09 (she is far away, and six quiet folds are worse without her), 880-905.

The roster's six: curious, held, sharp in (`sharp`), shaking, crying quietly (`crying` in mono, or `crying_split`), last one cut off (`cut`).

Mixing: levels are already balanced against each other (the word -17 dBFS at its loudest, breaths -20 to -36). Under loud ambience lift
the breaths 4-6 dB, not the word. No reverb except s13. `breath_shaking` needs real silence around it.

To move a cue or fit the folds of the chosen s13, edit `CUES` or `FOLDS` in `src/build.py`, then `src/m src/build.py` and `src/m src/check.py`.

Alternates: `alt_e_small` (thinner, more creak), `alt_e_airy` (almost no voice), `alt_e_after_breath` (breath and word in one take),
`alt_breath_sharp_voiced` (a squeak in it; probably too much), `alt_breath_nose_long`.

Made by hand rather than performed: the trembling (uneven 5-8 Hz flutter added to a steady breath), the three hitches (three separate
breaths set close together), the cloth filter, the shortening in s13.
