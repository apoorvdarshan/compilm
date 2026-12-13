# sfx_b — alternative takes of the key comedic sound effects

Every sound here was generated with the ElevenLabs sound-effects API (`POST /v1/sound-generation`, model
`eleven_text_to_sound_v3`, requested as `wav_48000`, so nothing was resampled or MP3-coded). The prompts are my own, written
fresh for this pass, and are listed at the bottom. The `*_mix*` files are layered from these same generations; nothing comes from anywhere else.

## What's in the folder

- `<cue>_<n>.wav` are the processed takes: 48 kHz, 24-bit stereo with TPDF dither, a 20 Hz high-pass, and sample peak at **-1 dBFS**.
  Each file starts **4 ms before its first sound** (10 ms for whooshes) with a short fade-in. The silent tail is cut and the end fades out.
  Loudness still differs from take to take, so re-level them in the mix.
- `whistle_<n>_fit.wav` lasts exactly 2.60 s (12.7 → 15.3). The whole glide was varispeeded to fit and ends in a 0.25 s fade.
- `meteor_whoosh_7_fit.wav` and `meteor_whoosh_mix_*.wav` last exactly 1.65 s and end on their loudest moment. Place them at 0.50 s.
- `zoom_4_fit.wav` has its build cut to ≤ 0.42 s and its tail to ≤ 0.55 s, so two zooms can sit 0.55 s apart.
- `raw/` holds the API answers (16-bit 48 kHz WAV) with a `.json` beside each: prompt, settings, request id. No key is stored.
- `review/<cue>.png` (and `<cue>_2.png`) are spectrogram sheets of the takes, stacked on one time scale.
  `review/designs.png` covers the mixes, `review/analysis.json` has every measurement, and `review/stt.json` is a speech-to-text check: no speech in any pick.
- Scripts: `gen.mjs` (generate, needs the key; cached), `process.mjs` (trim/level/measure), `design.mjs` (the layered mixes),
  `listen.mjs` (speech-to-text check). Re-run with `node audio/sfx_b/process.mjs && node audio/sfx_b/design.mjs` (offline).

**Placing a file:** start it at **cue time − sync**. The sync value is the offset inside the file of the moment that must land on the cue.

## Picks (best first)

| cue | film time | pick | sync (s) | why |
|---|---:|---|---:|---|
| THWACK | 12.60 | **`thwack_mix_a.wav`** | 0.010 | take 3's clean slap + deep 60–100 Hz thump (one transient, a 59 dB jump), with take 5's very crisp crack on top (HP 320 Hz, -3 dB). The sharpest and heaviest of the set. |
|  |  | 2 `thwack_3.wav` | 0.010 | the same slap + thump without the extra crack. Speech-to-text hears "[punch]". |
|  |  | 3 `thwack_mix_b.wav` | 0.004 | take 2's brighter, leathery slap (its little wind-up blip cut off) + take 3's low end (LP 180 Hz). |
|  |  | 4 `thwack_2.wav` | 0.065 | a natural slap + boom with a 60 ms wind-up "blip" before it (sounds like the tail arriving). |
|  |  | layer `thwack_5.wav` | 0.031 | an ultra-crisp crack with little low end (crest 20 dB). Good as a top layer. |
| whistle | 12.70–15.30 | **`whistle_1_fit.wav`** | 0 | a real slide whistle gliding 1490 → 370 Hz (two octaves down, a smooth exponential curve) that fades as it goes. The fit plays it 1.10× (+1.7 st). |
|  |  | 2 `whistle_2_fit.wav` | 0 | a purer tone, 1990 → 800 Hz, an even glide. Speech-to-text hears "[falling sound]". |
|  |  | 3 `whistle_3_fit.wav` | 0 | a gentle glide, 1000 → 520 Hz. Less comic. |
| twinkle | 14.60 | **`twinkle_4.wav`** | 0.014 | a two-strike glint (partials at 2.1 / 4.5 / 10 kHz) with a shimmering 1.2 s ring: the classic cartoon "ting". |
|  |  | 2 `twinkle_2.wav` | 0.011 | a clean two-note "ti-ting" at 2.6 / 3.4 kHz, very tonal. |
|  |  | 3 `twinkle_3.wav` | 0.010 | one triangle ding (2.9 / 6 / 9 / 13 kHz) with a soft knock. |
| splash | 15.30 | **`splash_2.wav`** | 0.010 | a muffled far-off whump, then spray and a hiss that dies away. Reads as big but very far. |
|  |  | 2 `splash_1.wav` | 0.207 | a light, far-away splash over a faint sea bed (the bed starts 0.2 s early). |
|  |  | 3 `splash_3.wav` | 0.010 | a tiny cartoon "plop" with drops. Bright, so low-pass it to push it far. |
|  |  | 4 `splash_4.wav` | 0.059 | a dull far thud and a rush. Can read as a distant boom. |
| house lands | 14.40 | **`house_crunch_3.wav`** | 0.010 | a big wooden CRUNCH, then loose tiles clatter down at about +1.5 s and +1.95 s (a comic afterthought). |
|  |  | 2 `house_crunch_2.wav` | 0.010 | the heaviest: a low impact, beams splintering, debris settling ("[wood breaking]"). |
|  |  | 3 `house_crunch_1.wav` | 0.010 | lighter, with a glass/tile crack at about +1.25 s. |
| zoom 1 | 3.30 | **`zoom_mix_1.wav`** | 0.279 | take 3's rising zip cut at its top, slamming into take 8's metallic shing + boom. |
| zoom 2 | 3.85 | **`zoom_mix_2.wav`** | 0.316 | the same zip slowed to 0.88×, into take 2's deep whump + take 1's ring (-7 dB): the bigger one. zoom 1's tail runs under it, so fade zoom 1 at 3.80 if it gets muddy. |
|  |  | alt `zoom_7.wav` | 0.030 | natural: a rising whoosh and a boom together, hitting almost at once. |
|  |  | alt `zoom_4_fit.wav` | 0.420 | natural: a long swell into a big boom (the build is cut to 0.42 s). |
|  |  | alt `zoom_1.wav` | 0.010 | a pure metallic "shing" ring, no boom (an accent). |
| gold BWOOM | 8.40 | **`gold_bwoom_mix.wav`** | 0.004 | take 1's massive low BWOOM body + take 2's bright golden energy burst (-4 dB), onsets aligned. It carries in the mids too, so it survives phone speakers. |
|  |  | 2 `gold_bwoom_1.wav` | 0.004 | the deep braam-like BWOOM alone, about 1.1 s of sustain. |
|  |  | 3 `gold_bwoom_2.wav` | 0.010 | an energy blast with a roaring aura and a 2–5 kHz sizzle that rings to 2 s ("[explosion]"). |
|  |  | 4 `gold_bwoom_4.wav` | 0.010 | an orchestral hit (timpani, brass, cymbals). It may double the score's own hit at 8.4. |
| meteor whoosh | 0.50 → 2.15 | **`meteor_whoosh_mix_a.wav`** | end (1.65) | take 7's natural crescendo, which keeps building to its last sample, + take 3's burning crackle reversed into the peak (HP 500 Hz). Adds top end for phones. |
|  |  | 2 `meteor_whoosh_7_fit.wav` | end (1.65) | take 7 alone: a roar that rises in pitch and level all the way. Rumble-heavy (centroid about 140 Hz). |
|  |  | 3 `meteor_whoosh_mix_b.wav` | end (1.65) | take 1 played backwards from its peak: a smooth reverse-whoosh swell. |
| meteor impact | 2.15 | **`meteor_impact_2.wav`** | 0.004 | a concussive thud with a sharp glassy crystal crack and crackling sparks, then a 2.6 s rumble that fits the crystal. |
|  |  | 2 `meteor_impact_3.wav` | 0.004 | a punchy crack with a fast downward sweep and a glass-shard shimmer. Shorter (1.8 s). |
|  |  | 3 `meteor_impact_4.wav` | 0.004 | a big cinematic explosion with a long crackling tail. |

Not recommended:
- `thwack_1` (about 0.5 s of smeared noise), `thwack_4` (a double hit), `thwack_6` (a whooshy slap, no low end).
- `whistle_4` (its tone cracks at 1.9 s), `twinkle_1` (messy 9 kHz sparkle), `house_crunch_4` (a low thud, hardly any crunch).
- `zoom_2/3/5/6/8` alone (no build or no hit; their best parts are inside the mixes).
- `gold_bwoom_3` (a sub drop at 40–150 Hz, inaudible on phone speakers).
- `meteor_whoosh_1–6, 8` (they peak mid-way like fly-bys rather than building into the hit).
- `meteor_impact_1` (almost all sub boom).

For the meteor impact, the mixes start right at the hit. If the whoosh runs into the impact, a 30–50 ms gap before 2.15 makes the hit land harder.

## Prompts (verbatim; duration in s, prompt influence)

| take | s | infl. | prompt |
|---|---:|---:|---|
| `thwack_1` | 1.2 | 0.65 | a crisp cartoon slap: a giant tail smacks a huge ape across the face, one sharp loud skin-slap crack layered with a deep heavy bass thump, comedic anime impact, short, dry |
| `thwack_2` | 1.2 | 0.6 | one enormous comedic THWACK: a sharp leathery whip-crack slap with a big boomy low punch underneath, like a heavyweight cartoon punch, punchy and clean |
| `thwack_3` | 1 | 0.7 | a huge meaty slap on skin with a deep sub-bass doom thump at the same instant, cartoon impact sound effect, very short and punchy, dry |
| `thwack_4` | 1.4 | 0.55 | anime impact frame: a crisp high slap crack and a heavy low kick-drum thud hitting together, then a quick whoosh as the victim is sent flying, comedic |
| `thwack_5` | 1 | 0.7 | a single loud cartoon face slap: a sharp crisp SMACK of a big hand on a cheek, exaggerated and comedic, with a deep boomy thump underneath, one hit only, dry |
| `thwack_6` | 0.9 | 0.7 | a big cartoon whack: a crisp flat slap transient and a punchy deep bass drum boom at the same instant, short and tight, one single hit |
| `whistle_1` | 3 | 0.7 | a classic cartoon slide whistle gliding smoothly down from a very high note to a low note, slowly fading away into the distance, comedic, solo |
| `whistle_2` | 3 | 0.6 | a long descending cartoon whistle as a character is launched far away over the horizon: a high wheee falling steadily in pitch and getting quieter and quieter until it vanishes |
| `whistle_3` | 3 | 0.6 | a thin pure whistle tone sliding downward for three seconds like something falling far away, fading softly into the distance, cartoon comedy sound effect |
| `whistle_4` | 2.8 | 0.65 | a person whistling one long comedic descending glissando: a clean pure whistle falling from very high to low and fading out at the end |
| `twinkle_1` | 1.3 | 0.7 | a single bright anime star twinkle: one high clean glockenspiel ping with a shimmering sparkle tail, cute and tiny |
| `twinkle_2` | 1.2 | 0.65 | a quick magical sparkle glint: a tiny glittery chime sweep up into one high crystal bell ding, cartoon star twinkle sound effect |
| `twinkle_3` | 1.2 | 0.7 | one small high triangle ding with a soft sparkling shimmer, a star twinkling in the evening sky, clean and short |
| `twinkle_4` | 1.5 | 0.6 | a classic cartoon twinkle: a crisp high metallic ting and a short glistening sparkle as a character becomes a tiny star in the distant sky |
| `splash_1` | 2 | 0.65 | a small splash far away out at sea: a faint distant plop and soft water spray heard from very far across the water, quiet, outdoors |
| `splash_2` | 2.5 | 0.6 | a giant body splashing into the ocean miles away: a soft muffled distant whump and a faint hiss of falling water, very far, small and quiet |
| `splash_3` | 1.5 | 0.65 | a tiny comedic cartoon splash in the far distance: a little bloop plop and a few drops, quiet, open air |
| `splash_4` | 2.5 | 0.55 | something heavy hits the sea far off near the horizon: a dull low thud followed by a gentle rushing spray, faint and airy, distant |
| `house_crunch_1` | 2 | 0.6 | a small wooden house dropped from the sky lands upside down on the street: one heavy wooden crash, timber crunching and splintering, roof tiles shattering, a little glass breaking |
| `house_crunch_2` | 2.5 | 0.55 | a heavy crunching wooden impact: a little house slams down onto concrete, beams cracking, tiles and debris clattering and settling for a moment afterwards |
| `house_crunch_3` | 2.5 | 0.6 | comedic crash: a tiny house falls and lands with a big wooden CRUNCH, then a couple of loose roof tiles clatter down a second later |
| `house_crunch_4` | 2 | 0.65 | a wooden house hitting the ground hard: a deep thud, the splintering crunch of wood and plaster, rattling debris and dust, outdoors |
| `zoom_1` | 0.9 | 0.65 | anime dramatic zoom-in: a very fast rising swoosh that slams into a sharp punchy hit with a metallic ring, shock reveal, manga style |
| `zoom_2` | 0.8 | 0.65 | a quick whip-pan whoosh ending in a deep cinematic boom hit, dramatic camera zoom punch, short and tight |
| `zoom_3` | 0.7 | 0.7 | anime shock zoom sound effect: a short sharp shing sweep and a hard impact thud, intense, very short |
| `zoom_4` | 1 | 0.6 | a dramatic reveal stinger: a fast reverse whoosh sucking in, then a heavy hit with a bright crack, anime close-up zoom, punchy |
| `zoom_5` | 0.8 | 0.7 | a short anime zoom whoosh-hit: a quick rising swish lasting a fraction of a second, then one hard punchy boom with a bright crack, tight and dramatic |
| `zoom_6` | 0.7 | 0.7 | a fast whoosh that ends in a heavy cinematic slam, very short, dramatic zoom in on a face |
| `zoom_7` | 0.8 | 0.65 | a sharp whip whoosh straight into a deep thud with a metallic shing ring, anime shock moment |
| `zoom_8` | 0.8 | 0.65 | manga impact: a quick air swish followed instantly by a powerful low hit and a short ring, dramatic close-up |
| `gold_bwoom_1` | 3 | 0.6 | a massive deep cinematic BWOOM: a huge low brass braam with a sub-bass drop, an explosive bright energy burst and a long shimmering tail |
| `gold_bwoom_2` | 3 | 0.55 | anime super power-up transformation flash: an explosive golden energy blast, a thunderous deep boom with a roaring aura whoosh and crackling sparkles ringing out |
| `gold_bwoom_3` | 3 | 0.65 | a huge sub-bass boom drop with a bright metallic shockwave whoosh and a glittering shimmer tail, epic trailer hit |
| `gold_bwoom_4` | 3 | 0.6 | an enormous orchestral impact hit: timpani, low brass and crash cymbals all at once with a deep boom, then a shimmering ringing tail, epic and heroic |
| `meteor_whoosh_1` | 2.2 | 0.6 | a fiery meteor streaking in fast toward the listener: a rising roaring whoosh with crackling flames and a screaming high hiss, getting louder and louder, building to the very last moment |
| `meteor_whoosh_2` | 2.2 | 0.6 | an incoming fireball: a deep rumbling roar that grows into a piercing jet-like shriek as it rushes closer and closer, a swelling crescendo |
| `meteor_whoosh_3` | 2 | 0.65 | a glowing space rock tearing through the air: a crackling burning whoosh with a doppler rise in pitch, intensifying, approaching fast |
| `meteor_whoosh_4` | 2 | 0.55 | a magical comet streaking across the sky toward us: a shimmering sparkling whoosh with a rising airy roar, building to a peak |
| `meteor_whoosh_5` | 2 | 0.7 | a burning meteor approaching from far away: it starts faint and distant and grows steadily louder and louder for the whole duration, a roaring fiery whoosh with crackles and a rising shriek, loudest at the very end, ends abruptly |
| `meteor_whoosh_6` | 1.8 | 0.7 | one continuous crescendo: a fireball rushing in from the sky, a whooshing roar rising in pitch and volume until the final instant, then cut off |
| `meteor_whoosh_7` | 1.8 | 0.65 | the incoming whistle and roar of a falling meteor, rising in pitch and getting closer and louder until the very end |
| `meteor_whoosh_8` | 1.8 | 0.65 | a reverse whoosh swell: rumbling fire and rushing air building up from silence to a huge peak at the very end, sucked in, ending abruptly |
| `meteor_impact_1` | 3 | 0.6 | a glowing meteor slams into a giant creature's shoulder: a huge deep explosive boom with a sharp crack, a sub-bass thump and a short rumble |
| `meteor_impact_2` | 3 | 0.6 | a heavy meteor strike: a massive concussive thud with a sharp glassy crystal crack and a burst of crackling energy sparks, then a fading rumble |
| `meteor_impact_3` | 2.5 | 0.65 | a sci-fi energy impact: a crystal projectile hits with a punchy boom and a bright ringing shimmer of glass shards |
| `meteor_impact_4` | 3 | 0.55 | a cinematic impact explosion: a hard crunching hit with a deep boom, a flash of crackling fire and debris falling, powerful and punchy |
