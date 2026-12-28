# Five openings for frames 0-60 (hook_sound, job 80)

Nobody has listened to these. They were judged by measurement, by spectrogram and by Apple's offline sound classifier.
Compare them by ear first: `preview.mp4` plays 1 to 5 in a row over the director's test clip (0.5 s of black between them).

**My order: 4, 2, 3, 1, 5.**

| | file | the first half second | what stops the thumb | how it leaves s01 |
|---|---|---|---|---|
| 4 | `open4_reads_its_tag` | a whisper, on the first frame: "ひらかないで" | The packet says the line the viewer is reading ("don't unfold me"), so the tag is the subtitle. The voice opens up with the folds. | done by frame 25, a hold, then the breath goes out |
| 2 | `open2_bell_folded` | one clean desk-bell ding | At frame 14 the ring turns round and swells back into the bell, and at 28 it is gone. The film's idea in one second, no language needed. | near silence for 4 frames, then the breath |
| 3 | `open3_missing_note` | an old station chime climbs: E, G#, B, D# | The last note never comes. The bell shivers instead. | unresolved until s14, see below |
| 1 | `open1_breath` | a breath in, at your ear, already moving | It stops, and the evening goes quiet with it. | a second breath in is cut by the edit |
| 5 | `open5_string` | string under load: ticks, closer ticks, a squeal | It stops dead at frame 20, one breath before it snaps. | the string takes the strain again as we cut |

Why 4 first: a human voice on frame 0, tied to what is on screen, and it makes the clerk worse for unfolding him. The price:
it shows there is a man inside before s04. If you want to keep that for s04, take 2.

## Using them
- `openN_name.wav`: exactly 60 frames (120000 samples, 48 kHz, 24 bit, stereo) with a quiet higurashi and sea bed.
- `openN_name_fx.wav`: no bed, 96 frames, so tails run under the cut into s02. **Mixers want this one**, at frame 0 and 0 dB in a
  -15 LUFS mix. Take your own s01 breath, cloth and bell out, or they will play twice. `cues.json` lists every layer by frame.
- Different s01 timing (defaults are the events in `sound/mix_a/cues.toml`):
  `uv run --offline --with numpy --with scipy --with opencv-python-headless python sound/hook/src/make.py --swell 3 --shiver 20 --settle 34`
- 4 uses Daichi, the voice `sound/voice_man` picked for s07. `voices/` has the same opening with Masamune and Soichiro.
- 3 is tuned to the bell: the missing note is E6, 1317 Hz. If 3 is used, the ding in s14 must be `answer_for_s14_ding.wav`, or
  another bell on that note: it finishes the tune 37 seconds later.

## Measured
All five are set to the same loudness (loudest 400 ms = -20 LUFS, about 5 dB under the film's average), so none wins by being louder.

| file | samples | first | 0-4f | loudest 400 ms, LUFS | true peak, dBTP | on a phone | jump | mono | over bed |
|---|---|---|---|---|---|---|---|---|---|
| open1_breath | 120000 | 25 ms | -6.3 dB | -20.0 | -11.9 | -20.1 (-0.1) | f27: -7 dB | -0.1 dB | 17 dB |
| open2_bell_folded | 120000 | 0 ms | +3.0 dB | -20.0 | -7.3 | -20.3 (-0.3) | f27: -19 dB | -0.2 dB | 16 dB |
| open3_missing_note | 120000 | 0 ms | -5.0 dB | -20.0 | -13.0 | -20.0 (-0.0) | f20: -12 dB | -0.3 dB | 17 dB |
| open4_reads_its_tag | 120000 | 20 ms | -4.1 dB | -20.0 | -10.3 | -20.1 (-0.1) | f30: -10 dB | -0.1 dB | 18 dB |
| open5_string | 120000 | 0 ms | -5.3 dB | -20.0 | -8.4 | -20.3 (-0.3) | f27: -20 dB | -0.1 dB | 16 dB |

first = time until the sound is within 12 dB of its loudest moment. 0-4f = level of the first four frames against the loudest
400 ms. on a phone = same measure with nothing under 400 Hz. jump = biggest drop between neighbouring moments. over bed = 1-8 kHz.
Drawn in `sheet.jpg`. The classifier's full output is in `work/final_ears.txt`.

## Weak spots
- 4: the words were not checked by speech recognition (none for Japanese on this Mac). The two stops of hi-ra-**k**a-na-i-**d**e
  are visible in the spectrogram, and the classifier says "whispering" (0.92-0.95). A Japanese speaker should hear it once.
- 3: the classifier also hears a ringtone (0.81). That may catch an ear in a feed, or feel cheap.
- 5: the classifier is not sure what it is (coin 0.67, squeak 0.54). The creak alone, over the bed, scored squeak 1.00.
- 1: the most honest and the least surprising. Its loudest point is near frame 9, not at the top of the swell.
- No s01 pick had landed when these were made, so nothing is lined up with the final picture yet.

Sources: `raw/` (my takes; `ext_*` are copies from foley_1, ambience and folds), prompts in `src/`. 25 of 40 sounds used.
