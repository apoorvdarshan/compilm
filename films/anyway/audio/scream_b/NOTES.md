# scream_b: the ape's power-up scream (film 4.600–12.600 s)

## Deliverables (48 kHz, stereo, 24-bit WAV, exactly 8.000 s; −15 LUFS integrated; true peak ≤ −5.7 dBTP)
| file | character | true peak |
|---|---|---|
| `scream_b_v3_kaiju_max.wav` | **TOP PICK.** Monster roar body + giant "AAAAH" + a human anime scream that joins on the gold flash; strongest saturation, two short voice cracks and a wobble at the top | −5.9 |
| `scream_b_v2_anime.wav` | The silliest one: led by the voice (a war cry dropped ~9 semitones, then a human anime scream from the gold flash), lighter monster bed, bigger pitch climb (+3.5 st, +2.5 st step on gold) | −7.2 |
| `scream_b_v1_beast.wav` | The most animal: roar layers + growls + sub, the voice kept low, less pitch climb. Least funny, most "real kaiju" | −5.7 |

Put the clip at **4.600 s**. It already holds the second wind at 8.4 s, so it replaces both `scream_2` (4.60–8.52) and `scream` (8.38–12.68) in CUES.
Its last sample is at full level with a 2 ms ramp, so it stops dead at 12.600 with the power-bus cut. No tail; nothing needs trimming.

## Shape (seconds into the take → film time)
- 0.00 (4.60): a deep guttural growl starts at once, at about −10 dB under the top, and rises (it starts 1.2 st low and slides up).
- 0.40 (5.00, the aura ignites): the growl opens into the scream. The roar bed and the giant "AAAAH" come in and the level jumps about 6 dB within half a second.
- 0.4–3.8 (5.0–8.4): a held scream that keeps getting louder (about +3 dB), higher (the pitch climbs slowly) and brighter (a low-pass opens from about 1.3 kHz to 6.5 kHz, with a resonant peak climbing from 420 Hz toward 2.6 kHz).
- 3.80 (8.40, the gold flash): second wind. Pitch steps up +2 st in 0.2 s (+2.5 in v2, +1.5 in v1); a fresh roar burst comes in (+ a human scream in v2/v3); the saturation jumps; the low-pass leaps to 11 kHz; the level kicks about +4 dB.
- 3.8–8.0 (8.4–12.6): an unhinged sustain. It is still climbing, a 6–7 Hz pitch wobble and a light 9.5 Hz shake grow in, the parallel fuzz fades up, and (v2/v3) two short voice cracks jump up 2.5–3 st (v3 at 5.6 and 6.9 s into the take, film 10.2 and 11.5). It is loudest at the very end, then CUT.
Level in 0.25 s windows (v3, dBFS RMS): −28 −24 −22 −21 … −18 | gold −14 … −13 −13 (last 100 ms still −12 to −14).

## Raw candidates (12 files from 10 ElevenLabs requests; prompts and settings in `raw/*.json`)
| raw | what it is | used |
|---|---|---|
| `sfx_roar_bed_2` (sound effects v3, 8 s) | a sustained, dense monster roar, 0.3–6.7 s | **yes**, the monster body in all three (−5.7 st, looped) and the sub (−17.7 st, low-passed at 140 Hz) |
| `sfx_warcry_human` (SFX, 7 s) | a human battle cry held at ~400 Hz, heard by speech-to-text as "[screaming]" | **yes**, the giant "AAAAH" (−8.8 st, doubled ±5 cents, panned ±0.35) |
| `sfx_scream_rise_b` (SFX, 8 s) | a held tonal scream, heard as "[screaming]" | **yes**, the upper scream layer (−7.7 st) |
| `sfx_roar_bed` (SFX, 8 s) | a big roar burst, 0.5–2.9 s | **yes**, the gold-flash surge (−6.2 st) |
| `tts_harry_v4` (eleven_v4, Harry "Fierce Warrior", `[screaming…] RRRAAAAH`) | a growl and two screams, one held 3 s | **yes** (v2/v3): the human anime scream from the gold flash on (−8.8 st, doubled), and the rising scream before it |
| `tts_harry_v3` (eleven_v3, same text) | three growls, then three screams | **yes**, the growl at the opening (−7.2 st) |
| `sfx_growl_rise` (SFX, 2.5 s) | pulsing gorilla growl | **yes**, the second opening growl layer (−3.9 st) |
| `sfx_scream_rise_a` (SFX, 8 s) | heavy low roar with an odd steady tone | no: dropped in round 3 because the tone read as musical |
| `sfx_roar_bed` 2.9–8 s, `tts_caelan_v3`, `design_brute_1..3` (voice design, eleven_ttv_v3) | screams broken by gaps / chopped | no |

## Processing (`process.mjs`, pure Node DSP; ffmpeg only decodes, encodes and measures)
Every layer is read at a time-varying rate (varispeed with Hermite interpolation). The pitch drop also lowers the formants, which makes him a giant.
All layers share one pitch curve, so they climb together: a slow climb of +2.5 to +3.5 st, a step on the gold flash, a wobble, and cracks. The sustained part of each layer is looped with 140 ms equal-power crossfades, so none runs dry before the cut.
After that: glue compressor → tanh saturation with an asymmetric bias, its drive rising from 1.6 to 6 with a kick on gold → parallel hard fuzz (350 Hz–3.8 kHz) fading in → the rising filter sweep (a low-pass opening, a resonant peak climbing, a rising high-pass, a 3.2 kHz dip, a +2.5 to +3.5 dB low shelf at 110 Hz) → the shake → a gain ride → reverb (FFT convolution with a seeded synthetic outdoor IR: 35 ms pre-delay, early slaps and a 190/330/520 ms city echo, RT60 1.9 s; the send rises with the power) → a 3 ms fade-in and a 2 ms ramp at the cut → normalised to −15 LUFS, look-ahead limiter at −1.6 dBFS (it never engages at this level).

## Ear check (ElevenLabs speech to text, scribe_v2 audio events): inconclusive, needs a human listen
It hears the raw sources as "[screaming]" (war cry, scream_rise_b) and "[growling]" (roar bed). It hears all three finished takes as "[outro jingle]".
Ablations (`analysis/stt_*.json`) show the label does not come from the reverb, saturation, voice layers, pitch curve or EQ. The untouched raw roar bed gets the same "[outro jingle]" label just from being hard-cut at full level, and so does any pitched-down, looped 8 s version.
Read it as a quirk of the tagger on sustained, hard-ending sounds, not as proof of a musical sound. **The lead should still audition v3 against v2 by ear.**

## Rebuild
`node gen.mjs` (raw takes; skips existing files) → `node process.mjs [v1 v2 v3]` (about 4 s per take) → `node ana.mjs <wav>` (level/F0 table and `analysis/*.png` spectrograms) → `node stt.mjs <wav>` (speech-to-text ear check).
The ElevenLabs key is read from Bitwarden inside the process (`el.mjs`) and sent only in the xi-api-key header. It is never printed or saved.