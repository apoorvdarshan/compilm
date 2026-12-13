# …anyway — sound cues

Built by `node audio/build.mjs` → `out/mix.wav`. Every time comes from `src/story.js` (T); this file is written by the build.

Master: 21.000 s, 48000 Hz, 2 ch, 24-bit · -14 LUFS integrated · true peak -1.4 dBTP · sample peak -1.5 dBFS · LRA 11.5 LU.

## Cue list

| in | out | bus | cue | clip |
|---:|---:|---|---|---|
|  0.00 |  3.35 | fx | evening ambience: higurashi cicadas, distant waves | `amb_evening` |
|  0.10 |  2.34 | fx | a crow, far off to the left | `crow` |
|  0.50 |  2.10 | fx | meteor whoosh, rising | `meteor_2` |
|  1.62 |  2.10 | fx | meteor shriek arriving | `meteor` |
|  2.15 |  4.35 | fx | IMPACT boom | `impact` |
|  2.17 |  5.55 | fx | crystal ring | `crystal_ring` |
|  2.45 |  4.85 | fx | eerie crystal hum | `crystal_hum` |
|  2.63 |  4.58 | fx | low growl (pitched down) | `growl_2` |
|  2.63 |  4.58 | fx | growl, an octave under | `growl` |
|  3.21 |  4.09 | fx | anime zoom whoosh-hit 1 | `zoom_hit_2` |
|  3.84 |  4.72 | fx | anime zoom whoosh-hit 2 | `zoom_hit` |
|  3.94 |  4.60 | fx | a huge breath in | `inhale` |
|  4.26 | 12.90 | power | SCORE: epic anime power-up (choir, drums); its hit at 4.14 s on the gold flash | `score` |
|  4.60 |  8.52 | power | APE SCREAM (rising) | `scream_2` |
|  4.70 | 12.70 | power | ground rumble | `rumble` |
|  4.98 |  7.46 | power | golden aura ignites | `aura_ignite` |
|  5.00 | 12.70 | power | power wind, swirling | `wind` |
|  5.00 | 12.70 | power | crackling electricity | `electric` |
|  5.60 | 12.70 | power | roar body, pitched down | `roar_power` |
|  5.60 | 12.70 | power | debris creaking, cars lifting | `creaks` |
|  8.38 | 12.68 | power | APE SCREAM, second wind (rising) | `scream` |
|  8.39 | 11.87 | power | GOLD FLASH: BWOOM | `gold_bwoom` |
| 10.20 | 12.70 | power | second scream layer (climax) | `roar_power_2` |
| 12.46 | 13.14 | fx | tail swish | `tail_swish` |
| 12.60 | 13.45 | fx | THWACK (tail slap) | `thwack_3` |
| 12.60 | 13.58 | fx | thwack body | `thwack_2` |
| 12.70 | 15.30 | fx | cartoon whistle, flying away | `whistle` |
| 13.00 | 21.00 | fx | crickets | `crickets` |
| 13.60 | 16.08 | fx | debris crashing down | `debris_thuds` |
| 14.38 | 16.14 | fx | the house lands upside down: CRUNCH | `house_crunch` |
| 14.60 | 15.78 | fx | twinkle ding | `twinkle` |
| 15.30 | 17.75 | fx | distant splash | `splash` |
| 16.56 | 18.01 | fx | "…anyway." (deep, bored, deadpan, dry); the word starts 0.36 s into the take | `voice_callum` |
| 18.45 | 19.05 | fx | footstep 1 (walking away) | `footsteps` |
| 18.45 | 18.95 | fx | footstep 1: sub thump | `synth` |
| 19.20 | 19.80 | fx | footstep 2 (walking away) | `footsteps_2` |
| 19.20 | 19.70 | fx | footstep 2: sub thump | `synth` |
| 19.50 | 21.00 | fx | end sting | `end_sting` |
| 19.95 | 20.55 | fx | footstep 3 (walking away) | `footsteps` |
| 19.95 | 20.45 | fx | footstep 3: sub thump | `synth` |
| 20.65 | 21.00 | fx | footstep 4 (walking away) | `footsteps_2` |
| 20.65 | 21.00 | fx | footstep 4: sub thump | `synth` |

The **power** bus (scream, score, rumble, wind, electricity, creaks, aura, BWOOM) rises from 4.6 s to 12.6 s and is cut dead at 12.6 s (2 ms); only the tail-slap THWACK sounds on the cut.

## Timing check (the master's sharpest level jump within ±80 ms of each hit)

| cue | wanted | found | off (ms) | jump (dB) |
|---|---:|---:|---:|---:|
| IMPACT boom | 2.150 | 2.142 | -8 | 33.3 |
| anime zoom whoosh-hit 1 | 3.300 | 3.284 | -16 | 5 |
| anime zoom whoosh-hit 2 | 3.850 | 3.812 | -38 | 14.1 |
| APE SCREAM (rising) | 4.600 | 4.611 | 11 | 21.2 |
| APE SCREAM, second wind (rising) | 8.400 | 8.390 | -10 | 6.3 |
| golden aura ignites | 5.000 | 5.013 | 13 | 5.4 |
| GOLD FLASH: BWOOM | 8.400 | 8.390 | -10 | 6.3 |
| THWACK (tail slap) | 12.600 | 12.614 | 14 | 18.5 |
| cartoon whistle, flying away | 12.700 | 12.620 | -79 | 16.8 |
| debris crashing down | 13.600 | 13.597 | -3 | 10.9 |
| the house lands upside down: CRUNCH | 14.380 | 14.388 | 8 | 15.8 |
| twinkle ding | 14.600 | 14.604 | 4 | 5.3 |
| distant splash | 15.300 | 15.355 | 55 | 6 |
| "…anyway." (deep, bored, deadpan, dry); the word starts 0.36 s into the take | 16.920 | 16.875 | -45 | 9.5 |
| footstep 1 (walking away) | 18.450 | 18.456 | 6 | 24.8 |
| footstep 2 (walking away) | 19.200 | 19.198 | -2 | 22.9 |
| footstep 3 (walking away) | 19.950 | 19.983 | 34 | 21.8 |
| footstep 4 (walking away) | 20.650 | 20.650 | 0 | 35.8 |
| end sting | 19.500 | 19.490 | -10 | 8 |

## Sources (all generated with the ElevenLabs API; prompts verbatim)

| clip | how | prompt |
|---|---|---|
| `amb_evening` | sound effect (eleven_text_to_sound_v3), 10 s, influence 0.45, loop | a calm summer evening in a small Japanese seaside town: higurashi evening cicadas singing in the trees nearby, soft waves washing on a sandy beach in the distance, a gentle breeze, peaceful, no music, no voices |
| `crow` | sound effect (eleven_text_to_sound_v3), 2.5 s, influence 0.5 | one crow cawing three times in the distance at dusk, outdoors, a little echo from the houses, nothing else |
| `meteor` | sound effect (eleven_text_to_sound_v3), 2.6 s, influence 0.55, 2 takes | a fiery meteor streaking low across the sky straight toward the listener: a rising roaring whoosh with crackling fire and a high shriek, building louder and louder until it hits |
| `impact` | sound effect (eleven_text_to_sound_v3), 4 s, influence 0.5 | a huge meteor slamming into a giant creature: a massive deep explosive boom with a sharp crack on top, a sub-bass thump, debris, and a long rumbling tail |
| `crystal_ring` | sound effect (eleven_text_to_sound_v3), 3.5 s, influence 0.55 | a magical crystal ringing out after being struck: a pure shimmering glassy bell tone with eerie high harmonics and a long ringing sustain, sci-fi |
| `growl` | sound effect (eleven_text_to_sound_v3), 2.5 s, influence 0.5, 2 takes | a gigantic gorilla monster growling low and menacing: a deep guttural rumbling growl through clenched teeth, huge creature, very close, slowly intensifying |
| `crystal_hum` | sound effect (eleven_text_to_sound_v3), 4 s, influence 0.5, loop | an eerie alien crystal hum: a low pulsing dissonant drone with shimmering glassy overtones, unsettling sci-fi energy, no voices |
| `zoom_hit` | sound effect (eleven_text_to_sound_v3), 0.9 s, influence 0.6, 2 takes | anime dramatic zoom-in sound effect: a very fast swoosh that ends in a sharp punchy whip-crack hit, manga style shock zoom |
| `inhale` | sound effect (eleven_text_to_sound_v3), 0.9 s, influence 0.5 | a giant monster taking one huge sharp deep breath in, right before it roars |
| `scream` | sound effect (eleven_text_to_sound_v3), 8 s, influence 0.55, 3 takes | a gigantic enraged ape monster screaming with all its might: one enormous sustained roaring scream that keeps getting louder and more intense, raw, ragged, primal, kaiju movie |
| `roar_power` | sound effect (eleven_text_to_sound_v3), 6 s, influence 0.5, 2 takes | a giant beast powering up: a long furious sustained battle roar that rises in pitch and intensity like an anime hero transforming, huge, raw, distorted |
| `rumble` | sound effect (eleven_text_to_sound_v3), 10 s, influence 0.5, loop | a deep continuous earthquake rumble: the ground shaking violently, rocks grinding, a low frequency roar, no voices |
| `wind` | sound effect (eleven_text_to_sound_v3), 10 s, influence 0.5, loop | a powerful howling energy wind vortex swirling around: strong gusts rising, dust and debris blowing, no voices |
| `electric` | sound effect (eleven_text_to_sound_v3), 8 s, influence 0.5, loop | crackling electricity: arcs of lightning snapping and sparking around a glowing power aura, high-voltage buzzing and zapping, anime power-up, no voices |
| `creaks` | sound effect (eleven_text_to_sound_v3), 8 s, influence 0.5 | heavy metal and concrete creaking and groaning as cars and rocks slowly lift off the ground: asphalt cracking, debris rattling, steel straining |
| `aura_ignite` | sound effect (eleven_text_to_sound_v3), 2.5 s, influence 0.55 | anime golden power aura erupting: a fiery roaring whoosh burst of energy flaring up around a fighter, intense |
| `gold_bwoom` | sound effect (eleven_text_to_sound_v3), 3.5 s, influence 0.55, 2 takes | a massive deep cinematic BWOOM impact: a huge low brass braam boom with an explosive bright energy shockwave and a shimmering whoosh tail, anime super transformation |
| `tail_swish` | sound effect (eleven_text_to_sound_v3), 0.7 s, influence 0.6 | a giant tail swinging very fast through the air: one short heavy whoosh |
| `thwack` | sound effect (eleven_text_to_sound_v3), 1 s, influence 0.6, 3 takes | a comedic cartoon slap: a huge tail smacking someone hard in the face, one crisp loud THWACK with a funny comic punch, short, dry |
| `whistle` | sound effect (eleven_text_to_sound_v3), 2.8 s, influence 0.6, 2 takes | a cartoon slide whistle: a comedic falling whistle gliding slowly from high to low as a character flies far away into the distance, classic cartoon sound effect |
| `twinkle` | sound effect (eleven_text_to_sound_v3), 1.2 s, influence 0.6 | a tiny bright twinkle ding: a single sparkling star glint chime, anime style, high and clean |
| `splash` | sound effect (eleven_text_to_sound_v3), 2.5 s, influence 0.5 | a huge splash into the ocean heard from very far away: a distant muffled whoomp and water spray, faint |
| `crickets` | sound effect (eleven_text_to_sound_v3), 10 s, influence 0.5, loop | crickets chirping on a quiet summer evening, an awkward silence, only a few crickets, no other sounds |
| `debris_thuds` | sound effect (eleven_text_to_sound_v3), 2.5 s, influence 0.5 | heavy debris falling back to the ground: several cars, boulders and concrete slabs crashing down one after another, heavy thuds and metal crunches, outdoors |
| `house_crunch` | sound effect (eleven_text_to_sound_v3), 1.8 s, influence 0.55 | a small wooden house crashing down upside down onto the ground: wood crunching and splintering, roof tiles shattering, glass breaking |
| `footsteps` | sound effect (eleven_text_to_sound_v3), 3 s, influence 0.5, 2 takes | a gigantic monster walking slowly away: four heavy deep earth-shaking footstep thuds, the ground trembling, debris rattling with each step |
| `end_sting` | sound effect (eleven_text_to_sound_v3), 1.6 s, influence 0.55, 2 takes | a soft gentle comedic end sting: a light marimba and glockenspiel two-note button, warm, short, quiet |
| `voice_*` | text to speech (eleven_v4), voices brian, callum, bill, roger, george; used: **callum**, pitched down 1.2 semitones, dry | `[bored, deadpan, flat] …anyway.` |
| `score` | music (music_v2_5), composition plan, seed 4242 (take 2: seed 777); used: take 1 | [Power-up] 3.8 s: epic anime power-up battle score, huge orchestra, thunderous taiko and war drums, powerful wordless choir, driving string ostinato, starts at once at full intensity, rising tension, great production quality · [Transformation] 4.2 s: over-the-top heroic transformation climax, massive choir fortissimo, key change up, blazing brass fanfare, pounding drums, relentless rising, cymbal swells · [Beyond] 3 s: even bigger, maximum intensity, choir and brass at full power, still rising |

Takes were chosen by their level shape and by ElevenLabs speech to text (scribe_v2), which heard: screams "[screaming]", the slap "[slap]", the whistle "[whistling]", the sting "[outro jingle]", and each voice "Anyway" (Brian also sighed and said it twice, so it is not used).

