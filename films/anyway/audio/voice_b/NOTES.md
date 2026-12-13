# voice_b: the lizard's "…anyway." (16.9 s), alternative takes

**Top 2 picks**
1. **`anyway_01_rick_exhale.wav`**: a small, tired exhale, then a low (66 Hz), falling "Anyway." in a raspy, half-asleep voice. Place the file at **16.07 s** so the word lands at 16.90.
2. **`anyway_02_hagen_bored.wav`**: the deepest natural bass (68 Hz), a clean, unhurried, falling 0.7 s word with no sigh. Place it at **16.78 s**.

If either sounds too human next to a 64 m lizard, use its `…b_…_big.wav` twin, shifted down 1.5 semitones.

Every file is 48 kHz mono 24-bit WAV, sample peak −3.0 dBFS, high-passed at 30 Hz, and trimmed: 20 ms before the first sound, 60 ms after the last, with an 8 ms fade in and a 50 ms fade out. ElevenLabs speech to text (scribe_v2) re-checked every final file and heard exactly one "Anyway" in each "anyway" file (and "[sighs] Anyway" in the exhale ones).

## Ranking

The ranking is by measurement plus the voice's own library description, **not by ear**: this agent could not listen. Please audition at least the top 4.
- **F0**: median pitch; lower means bigger.
- **range**: pitch spread (p10–p90) in semitones; lower means flatter.
- **fall**: pitch change from the first to the last third of the voiced part, in semitones; negative means a falling, unimpressed ending.
- **period.**: mean periodicity; lower means rougher, more gravel.
- **place at**: the film time to start the file so the word begins at 16.90 s. Word times come from speech to text and are good to about ±40 ms.

| # | file | voice | length | word in file | F0 | range st | fall st | period. | place at |
|---:|---|---|---:|---:|---:|---:|---:|---:|---:|
| 1 | `anyway_01_rick_exhale.wav` | Rick – Raspy Late Night Vibes | 1.64 s | 0.83–1.37 s | 66 Hz | 11.4 | -5.9 | 0.7 | 16.07 s |
| 2 | `anyway_02_hagen_bored.wav` | K. V. Hagen – Exceptionally Deep Bass | 1.14 s | 0.12–0.82 s | 68 Hz | 9.5 | -7.3 | 0.85 | 16.78 s |
| 3 | `anyway_03_jack_ultraflat.wav` | Jack – Slow, Monotone Sleep Narrator | 0.93 s | 0.11–0.63 s | 77 Hz | 4.6 | -3.9 | 0.72 | 16.79 s |
| 4 | `anyway_04_grumble_gravel.wav` | Gregory Grumble – Old Lovable Bedtime Bear | 1.04 s | 0.10–0.70 s | 76 Hz | 9.4 | -8.6 | 0.67 | 16.80 s |
| 5 | `anyway_05_hagen_low.wav` | K. V. Hagen – Exceptionally Deep Bass | 0.96 s | 0.10–0.66 s | 65 Hz | 9.5 | -8.1 | 0.73 | 16.80 s |
| 6 | `anyway_06_caelan_gravel.wav` | Caelan – V3 Cinematic Titan | 1.00 s | 0.13–0.67 s | 74 Hz | 4.7 | -2.4 | 0.72 | 16.77 s |
| 7 | `anyway_07_jack_deadpan.wav` | Jack – Slow, Monotone Sleep Narrator | 1.19 s | 0.10–0.80 s | 75 Hz | 5.1 | -4.6 | 0.82 | 16.80 s |
| 8 | `anyway_08_rick_plain.wav` | Rick – Raspy Late Night Vibes | 1.24 s | 0.11–0.81 s | 77 Hz | 8.4 | -4.7 | 0.79 | 16.79 s |
| 9 | `anyway_09_grumble_dry.wav` | Gregory Grumble – Old Lovable Bedtime Bear | 1.12 s | 0.16–0.76 s | 78 Hz | 9.8 | -7.8 | 0.71 | 16.74 s |
| 10 | `anyway_10_caelan_deadpan.wav` | Caelan – V3 Cinematic Titan | 1.12 s | 0.11–0.73 s | 74 Hz | 6.8 | -5.7 | 0.85 | 16.79 s |
| 01b | `anyway_01b_rick_exhale_big.wav` | Rick – Raspy Late Night Vibes | 1.78 s | 0.91–1.50 s | 60 Hz | 11.4 | -5.9 | 0.7 | 15.99 s |
| 02b | `anyway_02b_hagen_bored_big.wav` | K. V. Hagen – Exceptionally Deep Bass | 1.24 s | 0.13–0.89 s | 63 Hz | 9.5 | -7.3 | 0.85 | 16.77 s |

### Why each one is funny
- `anyway_01_rick_exhale.wav`: A small, tired exhale, then a low, falling "Anyway." from a raspy, half-asleep voice. He can barely be bothered to breathe after punting a powered-up ape into the sea. The exhale fills the beat after the splash, so the word lands cold.
- `anyway_02_hagen_bored.wav`: The biggest natural voice in the set, with a clean, unhurried 0.7 s word and no sigh. The joke is the gap between how huge he sounds and how little effort he puts in. It reads as a giant creature and still sounds like a real person.
- `anyway_03_jack_ultraflat.wav`: The flattest take: the pitch barely moves (4.6 semitones) and the word is clipped short. Total indifference, as dry as a narrator reading a phone book. Funniest if the cut is fast.
- `anyway_04_grumble_gravel.wav`: The roughest texture (lowest periodicity) and a strong downward fall. A grumpy old bear of a lizard, more grumbly than sleepy.
- `anyway_05_hagen_low.wav`: The deepest median pitch of the main takes, with a short, gravelly 0.56 s word. A quick, mumbled throwaway.
- `anyway_06_caelan_gravel.wav`: A cinematic 'titan' voice delivering the most bored line in the film, flat (4.7 semitones) and gravelly. Trailer-voice size against nothing-to-see-here wording.
- `anyway_07_jack_deadpan.wav`: The monotone narrator again, a little longer (0.7 s) and less clipped than 03.
- `anyway_08_rick_plain.wav`: Rick without the exhale: sleepy and raspy, a little higher (77 Hz) and less weighty than 01.
- `anyway_09_grumble_dry.wav`: A short (0.6 s), dry, falling word from the old-bear voice. Fine, but less texture than 04.
- `anyway_10_caelan_deadpan.wav`: Caelan's plain deadpan reading: deep and steady, but the gravel version (06) has more character.
- `anyway_01b_rick_exhale_big.wav`: Take 01 with a tape-style shift down 1.5 semitones (pitch and formants, about 9% slower). It gives a bigger body and still sounds natural.
- `anyway_02b_hagen_bored_big.wav`: Take 02 with the same 1.5-semitone tape-style shift down: even more giant, a slower 0.76 s word.

## Extras
| file | voice | length | heard as | F0 |
|---|---|---:|---|---:|
| `extra_hmm_hagen.wav` | K. V. Hagen – Exceptionally Deep Bass | 1.01 s | Hmm. | 62 Hz |
| `extra_hmm_rick.wav` | Rick – Raspy Late Night Vibes | 1.05 s | Hmm. | 96 Hz |
| `extra_yawn_hagen.wav` | K. V. Hagen – Exceptionally Deep Bass | 2.18 s | [sighing] | 103 Hz |
| `extra_yawn_rick.wav` | Rick – Raspy Late Night Vibes | 2.36 s | [sighing] | 139 Hz |

- `extra_hmm_hagen.wav`: A very deep, bored "Hmm." (about 61 Hz). Could sit before "anyway" (around 16.2 s) as a beat of consideration, or during the turn.
- `extra_hmm_rick.wav`: Rick's "Hmm.": lighter and raspier.
- `extra_yawn_hagen.wav`: A small, lazy yawn, 2.2 s; speech to text hears it as "[yawning]". Could go during the walk-off (18.4 s and after), under the footsteps.
- `extra_yawn_rick.wav`: Rick's yawn, 2.4 s; speech to text hears it as "[sighs]", so it is more of a yawning sigh.

## Settings of every delivered take
- `anyway_01_rick_exhale.wav` ← `raw/rick_exhale2_s77.wav`: Rick – Raspy Late Night Vibes (`wcATjh8zBDfepqUbl99V`); eleven_v4, `[small tired exhale] …anyway.`, stability 0.5, similarity 0.8, seed 77, previous_text "Well. That happened." (context only, not spoken)
- `anyway_02_hagen_bored.wav` ← `raw/hagen_bored_s21.wav`: K. V. Hagen – Exceptionally Deep Bass (`cQrSgU1CeOOz73lBM5Cb`); eleven_v4, `[bored, unimpressed] …anyway.`, stability 0.5, similarity 0.8, seed 21
- `anyway_03_jack_ultraflat.wav` ← `raw/jackslow_flat_s77.wav`: Jack – Slow, Monotone Sleep Narrator (`O4MtuMnH7ahDiPGxxIC7`); eleven_v4, `[completely flat, monotone] …anyway.`, stability 1, similarity 0.8, seed 77, previous_text "Well. That happened." (context only, not spoken)
- `anyway_04_grumble_gravel.wav` ← `raw/grumble_gravel_s77.wav`: Gregory Grumble – Old Lovable Bedtime Bear (`8TMmdpPgqHKvDOGYP2lN`); eleven_v4, `[low, gravelly voice, bored] …anyway.`, stability 0.5, similarity 0.8, seed 77, previous_text "Well. That happened." (context only, not spoken)
- `anyway_05_hagen_low.wav` ← `raw/hagen_flat_s77.wav`: K. V. Hagen – Exceptionally Deep Bass (`cQrSgU1CeOOz73lBM5Cb`); eleven_v4, `[completely flat, monotone] …anyway.`, stability 1, similarity 0.8, seed 77, previous_text "Well. That happened." (context only, not spoken)
- `anyway_06_caelan_gravel.wav` ← `raw/caelan_gravel_s77.wav`: Caelan – V3 Cinematic Titan (`482uNsgswFPs3grclyBu`); eleven_v4, `[low, gravelly voice, unimpressed] …anyway.`, stability 0.5, similarity 0.8, seed 77, previous_text "Well. That happened." (context only, not spoken)
- `anyway_07_jack_deadpan.wav` ← `raw/scr_jackslow.wav`: Jack – Slow, Monotone Sleep Narrator (`O4MtuMnH7ahDiPGxxIC7`); eleven_v4, `[bored, deadpan] …anyway.`, stability 0.5, similarity 0.8, seed 11
- `anyway_08_rick_plain.wav` ← `raw/scr_rick.wav`: Rick – Raspy Late Night Vibes (`wcATjh8zBDfepqUbl99V`); eleven_v4, `[bored, deadpan] …anyway.`, stability 0.5, similarity 0.8, seed 11
- `anyway_09_grumble_dry.wav` ← `raw/grumble_dry_s21.wav`: Gregory Grumble – Old Lovable Bedtime Bear (`8TMmdpPgqHKvDOGYP2lN`); eleven_v4, `[unimpressed, dry] …anyway.`, stability 0.5, similarity 0.8, seed 21
- `anyway_10_caelan_deadpan.wav` ← `raw/scr_caelan.wav`: Caelan – V3 Cinematic Titan (`482uNsgswFPs3grclyBu`); eleven_v4, `[bored, deadpan] …anyway.`, stability 0.5, similarity 0.8, seed 11
- `anyway_01b_rick_exhale_big.wav` ← `raw/rick_exhale2_s77.wav`: Rick – Raspy Late Night Vibes (`wcATjh8zBDfepqUbl99V`); eleven_v4, `[small tired exhale] …anyway.`, stability 0.5, similarity 0.8, seed 77, previous_text "Well. That happened." (context only, not spoken); then shifted -1.5 semitones (tape-style)
- `anyway_02b_hagen_bored_big.wav` ← `raw/hagen_bored_s21.wav`: K. V. Hagen – Exceptionally Deep Bass (`cQrSgU1CeOOz73lBM5Cb`); eleven_v4, `[bored, unimpressed] …anyway.`, stability 0.5, similarity 0.8, seed 21; then shifted -1.5 semitones (tape-style)
- `extra_hmm_hagen.wav` ← `raw/x_hagen_hmm_s42.wav`: K. V. Hagen – Exceptionally Deep Bass (`cQrSgU1CeOOz73lBM5Cb`); eleven_v4, `[bored] …hmm.`, stability 0.5, similarity 0.8, seed 42
- `extra_hmm_rick.wav` ← `raw/x_rick_hmm_s21.wav`: Rick – Raspy Late Night Vibes (`wcATjh8zBDfepqUbl99V`); eleven_v4, `[bored] …hmm.`, stability 0.5, similarity 0.8, seed 21
- `extra_yawn_hagen.wav` ← `raw/x_hagen_yawn2_s42.wav`: K. V. Hagen – Exceptionally Deep Bass (`cQrSgU1CeOOz73lBM5Cb`); eleven_v4, `[small, lazy yawn] …haaah.`, stability 0.5, similarity 0.8, seed 42
- `extra_yawn_rick.wav` ← `raw/x_rick_yawn2_s21.wav`: Rick – Raspy Late Night Vibes (`wcATjh8zBDfepqUbl99V`); eleven_v4, `[small, lazy yawn] …haaah.`, stability 0.5, similarity 0.8, seed 21

Exact requests and ElevenLabs request ids are in `raw/<take>.json`; analysis is in `analysis/<take>.json`.

## Voices
All five are ElevenLabs Voice Library voices, used directly by voice ID through the text-to-speech API. None was added to the account, and no voice was designed or created. None of them is one of the base take's voices (brian, callum, bill, roger, george). They were chosen from about 330 library results (`library_search.json`), filtered to male English voices without custom rates. The screen used 16 voices, one take each (`raw/scr_*`), on `[bored, deadpan] …anyway.`. Measured screening pitch: Hagen 62 Hz, Austin 64, Potato 70, Caelan / Duck / Russell 74, Jack 75, Rick 77, Grumble 78, Sebastian 80, Marshal 90, Ortman 94, Chris 96, Ujjal 98, Kevin 101, Cavendish 111.

| voice | library id | library description (short) |
|---|---|---|
| Rick – Raspy Late Night Vibes | `wcATjh8zBDfepqUbl99V` | slow, mellow, slightly monotone, tired raspy texture, "like someone reading while half-asleep" |
| K. V. Hagen – Exceptionally Deep Bass | `cQrSgU1CeOOz73lBM5Cb` | rare, exceptionally deep, effortless bass register; calm and measured |
| Jack – Slow, Monotone Sleep Narrator | `O4MtuMnH7ahDiPGxxIC7` | deliberately boring narration, slow monotone |
| Gregory Grumble – Old Lovable Bedtime Bear | `8TMmdpPgqHKvDOGYP2lN` | gruff but lovable old bear, warm and gravelly |
| Caelan – V3 Cinematic Titan | `482uNsgswFPs3grclyBu` | massive gravelly resonance, deep sub-bass |

## Notes for the mix
- **Repeats**: Eleven v4 often answers a bare `…anyway.` with "[sighs] Anyway, anyway." (about a third of the plain takes here, the same problem the base take had with Brian). Every take generated with `previous_text: "Well. That happened."` (context only, never spoken; the seed-77 takes) said the word exactly once. Use that if more takes are needed.
- **Tags**: `[low, sleepy voice]` made Hagen's ending rise into a question-like squeak (two of three takes), so those were dropped. The `[exhales]` and `[small tired exhale]` tags both give a sigh of about 0.7–1.0 s; the "small" one is the shorter.
- **Yawns**: `[yawns]` alone is rejected by the API (the text is empty once tags are removed). `[small, lazy yawn] …haaah.` works.
- **Re-running**: `node gen.mjs jobs_takes.json` regenerates anything missing in `raw/` (seeded, but not guaranteed identical), `node analyze.mjs` measures it, and `node process.mjs` rebuilds the deliverables from `picks.json`. The key comes from Bitwarden via `lib.mjs` and is sent only in the `xi-api-key` header.
