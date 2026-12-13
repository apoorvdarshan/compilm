# music_b: alternative score candidates for "…anyway"

These are two alternative music beds. Each one is **48 kHz, stereo, 24-bit WAV, exactly 21.000 s long**. Drop it in at film t = 0.
Nothing outside this folder was touched (the main mix in `out/mix.wav` and the other agent's `audio/` files are untouched).

| file | what it is |
|---|---|
| `music_b2.wav` | **Recommended.** A hybrid of orchestra and shonen rock (taiko, wordless choir, racing strings, brass, distorted guitars). It has a real key-change lift at 8.4. The button is a deflating muted-trombone "wah-wahhh". |
| `music_b1.wav` | Pure orchestra (taiko, choir, strings, brass) with a 3+3+2 taiko groove. The intro is a long crescendo. The button is a single soft high "plink". |
| `music_b1_button.wav`, `music_b2_button.wav` | Each button alone, at the same level as in the full file, in case the lead wants to slide it. |
| `build.mjs` | Rebuilds both WAVs from `raw/`: `node audio/music_b/build.mjs` (needs ffmpeg, makes no API calls). |
| `el.sh` | Wrapper for ElevenLabs calls. It reads the key from Bitwarden at run time and sends it only in the `xi-api-key` header, passed to curl on stdin. The key is never on disk or in a URL. |
| `raw/` | The exact requests (`b1_request.json`, `b2_request.json`, `button_*_request.json`), the untouched generations (`b1.mp3`, `b2.mp3` at 48 kHz/320 kbps, plus `button_b1.wav` and `button_b2.wav`), the response headers (song IDs), and the free plan probe. |

## How they were made
- **Music API:** `POST /v1/music?output_format=mp3_48000_320`, model `music_v2_5`. Each take used a 4-chunk composition plan (chunks have no lyrics), with `store_for_inpainting: true`. The songs can therefore be inpainted or extended later by song ID:
  - b1: song-id `vPULOht2goyTgvxVLtNw`, seed 4604
  - b2: song-id `nkelva70TD4yKOIc85Ms`, seed 8412
- **Chunk plan (both takes):**

  | chunk | length | adherence | b1 styles (orchestral) | b2 styles (hybrid) |
  |---|---|---|---|---|
  | [Intro] | 4600 ms | high | anime film score; warm magic-hour synth pad; celesta/harp shimmer; high string harmonics; low ominous cello drone; reverse-cymbal swell; no drums | warm analog pad; soft felt piano; distant wind chimes; deep sub drone; tense riser; no drums or guitar |
  | [Power-Up] | 3800 ms | medium | explosive hit with taiko and choir on beat 1; over-the-top epic anime battle music; 126 BPM; pounding taiko; huge wordless choir; staccato string ostinato; heroic brass stabs; relentless crescendo | explosive impact; over-the-top shonen power-up battle music; distorted power chords; taiko; wordless choir; racing strings; blaring brass |
  | [Golden / Super Transformation] | 4200 ms | high | crash with choir and brass burst; key change up; maximum intensity; double-time taiko; soaring brass; rolling timpani; keeps building, no ending | crash and choir; key change up; shredding guitar lead; full orchestra and choir fortissimo; double-time drums; keeps rising, no ending |
  | [Comedic Button] | 4000 ms | low | abrupt silence, then a single soft piano plink | abrupt silence, then a short deflating brass wah-wah |

- **What came back:** music_v2_5 kept the chunk lengths, but it moved each section change to the next bar line of its own grid (b1 ran at 122.06 BPM, b2 at 120 BPM, not the 126 BPM asked for). As a result:
  - The power-up hit landed at 6.78 s (b1) and 6.24 s (b2) instead of 4.6.
  - b2's lift landed at 10.24 instead of 8.4.
  - Both takes stopped cold at about 12.6 s.
  - Neither take produced its comedic button: chunk 4 came back as silence or reverb tail.
- **The fix, in `build.mjs`:**
  1. One varispeed so that 2 bars last 3.8 s: b1 ×1.0349 (+0.59 semitones), b2 ×1.0526 (+0.89 semitones). This is resampling, so there are no stretch artefacts; the pitch only rises a little.
  2. Slide each take so the hit lands on 4.6. The model's own hit-to-lift distance of 2 bars then puts the lift on 8.4.
  3. Repeat the lift bar from 10.3 to 12.2, then play its downbeat once more from 12.2 to 12.6. Every splice is a 15 ms equal-power crossfade that ends right on a downbeat, where the hit masks it.
  4. Gain ramp up to the cut: b2 +2 dB over 10.3–12.6. b1 +3 dB over 8.4–12.6, because b1 has no key change of its own.
  5. Hard cut at 12.600 with a 6 ms fade, then digital silence (peak exactly 0) until the button.
- **Buttons:** the Music API did not produce them, so each one is a single cheap call to the Sound Effects API (`/v1/sound-generation`, `eleven_text_to_sound_v2`, `wav_48000`).
  - b1: a soft high plink at about 1 kHz, placed at **19.50** (when the title starts to appear).
  - b2: two muted-trombone notes with the second one drooping down, sped up ×1.04 to fit, placed at **19.40** (the cut to the end card). Its second "wahhh" lands at about 20.1, when the title is fully up.
- **Credit use:** 2 music generations of 16.6 s each, 2 sound effects of about 1.7 s each, and 1 free plan call.

## Measured timing (onset detection on the final WAVs)
| event | target | b1 | b2 |
|---|---|---|---|
| quiet pad | 0–4.4 | fades in over 0.8 s, then a slow crescendo from about 2.3 s (follows the meteor at 2.15) | fades in over 1.0 s, flat quiet pad; riser from 4.0 to 4.6 |
| power-up hit | 4.6 | 4.6 (a swell arrival on the downbeat; the 3+3+2 groove hits at 5.30/5.54, bar 2 at 6.50) | **4.600** (sharp, +17 dB onset), then triplet drive every 0.158 s |
| lift (gold) | 8.4 | **8.398** | **8.396** (brass/choir chord enters, key change) |
| repeat downbeats | — | 10.296, 12.196 | 10.296, 12.196 |
| hard cut | 12.6 | 12.600 | 12.600 |
| silence | 12.6–19.4 | digital zero | digital zero |
| button | 19.4–21 | plink at **19.502**, decays by 20.98 | wah-wah at **19.404**, ends by 20.98 |

## Loudness (ffmpeg ebur128, true peak)
Both files are normalised to **−16.0 LUFS integrated**.

| section | b1 LUFS / TP | b2 LUFS / TP |
|---|---|---|
| whole file | −16.0 / −1.6 dBTP, LRA 14.5 | −16.0 / −4.2 dBTP, LRA 18.9 |
| intro 0–4.4 | −27.3 / −9.8 | −35.7 / −18.5 |
| riser 4.0–4.6 | −18.7 / −4.9 | −27.5 / −8.2 |
| power-up 4.6–8.4 | −16.7 / −3.6 | −18.3 / −6.3 |
| lift 8.4–11.0 | −15.1 / −2.8 | −14.6 / −5.9 |
| peak 11.0–12.6 | −14.0 / −1.6 | −13.7 / −4.2 |
| button 19.4–21 | −23.2 / −13.6 | −25.7 / −13.2 |

Both rise steadily from section to section and peak at 11–12.6, as asked. Under the scream, roar and impact SFX, the bed probably wants about −4 to −6 dB in the mix.

## Recommendation
**Use `music_b2.wav`.** It follows the brief most closely:
- The pad stays quiet until 4.0.
- A riser leads into a real hit exactly on the scream at 4.6.
- The drive is relentless.
- A clearly audible key-change lift lands exactly on the gold flash at 8.4.
- It peaks at the 12.6 hard cut.
- The deflating trombone button suits the deadpan "…anyway.".

b1 is the backup. It is more classical and darker, but its 4.6 arrival is a swell rather than a hit, its 8.4 lift is only a groove and gain change, and its intro starts building at about 2.3 s, so it is not strictly "quiet" until 4.4.
The buttons can be swapped between takes: `music_b1_button.wav` and `music_b2_button.wav` are separate files.

The varispeed makes both takes slightly sharp of concert pitch. This only matters if another musical element is layered on top.
