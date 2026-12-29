# Roster: 100 jobs

Shot jobs: `a` is the lead, `b` a rival with its own idea of the same beat (a different angle, size or trick, never a copy; do not look at
`a`'s folder). `c` jobs build the fold in code from painted plates. The director picks the winner in the edit, or mixes them.

## Shots
1. **s01a** Start from `art/look/hook.png` (or a better version of it). The packet BREATHES: folds swell and settle once, clear enough to see on a phone within the first second; tag stirs; bell trembles. This is the film's hook: the first half second decides everything.
2. **s01b** Rival hook: tighter, stranger. The slit between the folds holds a closed eyelid that twitches, or a fingertip that pulls itself back in. Tag must be readable.
3. **s02a** Start from `art/look/clerk.png`. Eyes drop to the packet, rise to us, head tilts.
4. **s02b** Rival: low angle from the counter, packet huge and soft in the foreground, her face leaning over it, poster sharp behind her; she notices the coat matches.
5. **s03a** Extreme close on fingertips, string slips, tag drops, first flap lifts with a hard straight edge. Perfect hands.
6. **s03b** Rival: side view at counter height, the flap rises like a sail against the window light, warm light comes through the cloth, and a shadow of fingers shows inside.
7. **s04a** Straight down: two crisp unfolds, use start and end frames; ends on the flat man with half a face, eye shut (`art/man_flat.png` for his body).
8. **s04b** Rival, in code: draw the opened flat man as one plate and fold/unfold him with exact geometry (homographies, light per panel, paper-edge shadow), her drawn hands moving the flaps as separate layers.
9. **s05a** Flat eye behind a flat lens snaps open, pupil shrinks to a point, finds us. A straight crease crosses the cheek. Speed: shut, 3 frames, open, hold.
10. **s05b** Rival: drawn as key poses (shut, half, open wide, pupil pinned) with perfect registration, assembled on exact frames in code with tiny life in the hold.
11. **s06a** Her reaction, close. Eyes widen, pupils shrink, hair lifts as if the air was pulled towards the counter. Restrained, not a scream.
12. **s06b** Rival: profile with the window behind her, the light itself steps one tone colder as she stops breathing.
13. **s07a** The flat man speaks, seen from above, close: mouth moves only in the plane of the paper. Uneven mouth shapes for "tanomu... tatande kure" (about 2.6 s), then the eye rolls to the window, "mitsukaru" (about 1 s). Deliver one continuous 4.5 s window.
14. **s07b** Rival: low angle along the counter: he is only a thin edge, his face foreshortened, eye and mouth moving, her out of focus behind.
15. **s08a** The sky creases: from `art/bg_town.png`, a straight line of light crosses the sky, then the horizon folds up along it. Start and end frames. Most beautiful shot of the film.
16. **s08b** Rival angle: from the platform's end or the roof: the whole bay folds towards us in three exact steps, train still on the rail that now runs up the sky.
17. **s08c** Same beat in code: `art/bg_town.png` (extend it if needed) split along exact creases, panels folding in perspective with light per panel, real shadows sweeping over the town, revealing the plain back of the paper (warm cream with the ink bleeding through).
18. **s09a** The platform: six commuters fold flat one by one, back to front, neat as shirts. The front one looks at us last.
19. **s09b** Rival: one commuter only, full figure, middle frame: she notices the crease across her own dress, smooths it politely with her hand, and folds along it in four exact moves, down to a square that stays standing on its edge for a moment.
20. **s10a** Frantic hands folding him back wrong; his flat hand closes round her left wrist, over the red cord.
21. **s10b** Rival: over her shoulder; he helps her fold him, his own flat hands pressing the creases, calm while she panics.
22. **s11a** Her raised forearm in sunlight: a dead-straight crease draws itself across the wrist, the hand tips over along it, flat and silent. Clean as paper.
23. **s11b** Rival in code: her drawn arm as a plate, crease and fold done with exact geometry, plus a drawn hold of her face reflected in the brass bell.
24. **s12a** Her face, frontal, very close: crease runs down the centre through one iris, the halves slip a hair, one tear follows the crease.
25. **s12b** Rival in code plus drawing: one perfect portrait plate, crease and slip exact to the pixel, living eyes and tear drawn as separate layers. Beauty first.
26. **s13a** The room folds in with her in the centre, from `art/bg_office_wide.png`. Start and end frames, maybe in three clips cut together.
27. **s13b** Rival angle: straight down from the ceiling: the room is a box unfolding and refolding like packaging, she stands at its centre looking up at us.
28. **s13c** Same beat in code: the wide plate cut into wall, floor, ceiling and window panels, folding inwards with exact perspective, light swinging, halving again and again down to one navy square that lands on the counter.
29. **s14a** From `art/packet_navy.png`: a teal eye opens between the folds and looks up at us. Tag readable. Same camera as s01.
30. **s14b** Rival: the last fold closes by itself (we see a strip of her face for four frames as it shuts), the neckerchief ties itself, then the eye.
31. **s15a** Pull back from the navy packet to the shelves full of packets (`art/bg_shelf_packets.png`), eyes opening one after another; a hand from below frame pinches the corner.
32. **s15b** Rival in code and drawing: one very large plate for an exact continuous pull-back, eyes opening in a wave, the hand as its own drawn layer, ending on the hook composition so it loops into s01.
33. **s16** Title card in `shots/s16/a/`: FOLDED in hand-cut letters on black, one crease through all six letters, folds shut exactly. Letters drawn, animation in code. Also `title_open.png` with clear background.

## Sound (`sound/`), measured, since nobody can hear it
34. **voice_man** `sound/voice_man/`: cast at least 5 suitable voices (list them through `tools/flow` only if possible; known voice ids are in `sound/VOICES.md`), Eleven v4, Japanese kana text with direction tags: "たのむ……" "たたんでくれ。" "みつかる。" Worn, polite, whispering. Trim, measure length and level, check with speech-to-text only if offline. Deliver `pick_*.wav` and `timing.json` with mouth events.
35. **voice_clerk** `sound/voice_clerk/`: "え……？" and six breaths (curious, held, sharp in, shaking, crying quietly, last one cut off).
36. **score_a** `sound/score_a/`: 44.25 s: nearly silent, one warm old station-chime tune on celesta and strings that folds back on itself, swelling at s08 and s13, music box at s14.
37. **score_b** `sound/score_b/`: rival: no tune until the end; bowed glass, breath, one low sub note per fold, then an old kayokyoku-like melody on a radio at s14-s15 (original).
38. **folds** `sound/folds/`: the film's signature: one dry exact paper crease in eight sizes, from fingernail to building; plus paper swell, paper breath.
39. **foley_1** `sound/foley_1/`: s01-s07: bell tremble, string, tag, cloth, flat eye snapping open, paper mouth, hair and air.
40. **foley_2** `sound/foley_2/`: s08-s16: sky crease, folding sea and hills, commuters folding, wrist crease, tear, room folding, last ding, hundred eyelids, title shut.
41. **ambience** `sound/ambience/`: seaside evening bed: cicadas, gulls, far train bell, room tone, station chime; a version that stops dead at 444 frames, and the empty, wrong silence afterwards.
42. **mix_a** `sound/mix_a/`: write `sound/mix.py` (numpy or ffmpeg): reads a cue sheet, places files at exact frames, ducks, limits to -1 dBFS, -15 LUFS, 48 kHz stereo, exactly 44.25 s. Works with placeholders until the others deliver; build the cue sheet from STORY.md, then use what lands in `sound/`.
43. **mix_b** `sound/mix_b/`: rival mix with its own script and cue sheet: bold, sparse, long silences, two loud moments only.

## Finishing
44. **cutter** `tools/cut.py`: joins the picks from `src/picks.json` (`{"s01": "a", ...}`, default a, falls back to any existing pick, else a labelled still) using each `pick.json` (in, len, speed, step), scales and crops to 1080x1920, 24 fps, exactly the frame counts in STORY.md, adds a sound file, writes `out/rough-N.mp4` plus a contact sheet. Lossless in between. Also `--a-b sNN` for a side-by-side.
45. **finish** `tools/finish.py`: one pass that makes all shots look like one film: matches colour to `art/look/clerk.png` per shot (gentle), cleans video-model shimmer in flat areas without hurting ink lines, upscales with sharp lines, adds subtle paper grain and gate weave, soft glow in highlights. Before/after sheets on whatever clips exist.
46. **subs** `tools/subs.py`, `sound/subs/`: English subtitles as clean drawn PNG overlays with exact in/out frames (anime fansub feel, but elegant; readable on a phone, y about 72-78 %): "Please..." / "fold me back." / "It'll find me."
47. **qc** `tools/qc.py`: checks a film file: size, fps, exact 1062 frames, black or frozen frames, jumps that are not cuts, flash rate over 3 per second, mean luma per shot, loudness, key action near app buttons. Prints a short verdict.
48. **cover** `out_cover/` (folder `cover/`): three different finished covers with title FOLDED: 9:16 at 1080x1920 or more, plus 16:9 and 4:3 of the best. The image that makes someone tap.
49. **continuity** `notes/continuity.md`: every few minutes look at new `key.png`, `pick_sheet.jpg` files across `shots/`; compare with the masters (cord on the left wrist, buttons, spectacles, coat check, bell side, light direction, tag text) and write short dated notes per shot: file, problem, exact fix. Work until every shot folder has a pick, or 90 minutes.
50. **critic** `notes/critic.md`: the harshest viewer: judge the story and each delivered pick for a stranger scrolling YouTube Shorts: is the first second impossible to skip, is each beat understood without explanation, where is it cheap, which rival wins each shot and why. Work until every shot folder has a pick, or 90 minutes; final ranking at the end.

## Third takes (`d`): real key-pose animation
Same beat as the shot's line in STORY.md, but animated the way TV anime is: a few superb drawings, exactly aligned, timed on twos and threes in code with
smears or holds where they belong, small layers (hair, dust, light) moving over them. No video model. Up to 30 images. Deliver to `shots/sNN/d/` like any shot job. Quality of drawing first, then timing.
51. **s01d** the packet breathing: 6-8 drawings of swell and settle, tag and bell on their own layers.
52. **s02d** eyes to packet, blink, eyes to us, head tilt: 6 drawings, hair strands as a moving layer.
53. **s03d** string slips, tag drops, flap lifts: 8 drawings, perfect hands.
54. **s04d** two unfolds: 8-10 drawings from straight above, body from `art/man_flat.png`.
55. **s05d** shut, half, open, pupil pinned: 5 drawings, pixel-aligned.
56. **s06d** her fright: 5 drawings, hair lifting as a second layer, slow push in code.
57. **s07d** the flat man talking: 6 mouth drawings plus 3 eye drawings, timed to "tanomu... tatande kure" then "mitsukaru".
58. **s08d** the sky folds: 6-8 full paintings of exact fold stages, held like a picture-scroll, light sweeping between them.
59. **s09d** commuters folding: 8 drawings, one person per beat.
60. **s10d** his flat hand closes on her wrist: 6 drawings.
61. **s11d** crease draws itself, hand tips over: 6 drawings.
62. **s12d** crease through her face, halves slip, tear: 6 drawings, the most beautiful portrait of the film.
63. **s13d** the room folds in: 8 paintings of exact stages down to one square.
64. **s14d** teal eye opens in the navy packet: 5 drawings, same camera as s01.
65. **s15d** pull back and hundred eyes: 4 large drawings plus eye layers, then the hand.

## Shared libraries (deliver within your first 25 minutes, others will pick them up; `art/lib/NAME/` with an `index.md`)
66. **lib_clerk_faces** 12 expressions of the clerk, front, same size and registration, clear background, plus 6 three-quarter.
67. **lib_hands** 14 drawings of her hands (left with red cord, right without) and 6 of his flat paper hand, clear background, perfect anatomy.
68. **lib_man_parts** his flat face: 8 mouth shapes, 5 eye states, as aligned overlays on `art/man_flat.png`.
69. **lib_dust_light** code: loopable 1080x1920 layers with alpha: dust motes in a beam, sweeping window light, soft glow; PNG sequences or ProRes 4444, 96 frames.
70. **lib_crease** code: `art/lib/crease/crease.py`: draws a dead-straight crease growing across any picture (hairline highlight, hairline shadow, tiny ink breaks), and `fold.py`: exact folding of any picture along any line with perspective, light per panel, paper thickness and cast shadow. Clean functions, examples, a sheet.
71. **lib_paper_back** the plain back of folded things: warm cream paper with ink bleeding through, for sky, town, room, skin, cloth: 8 plates at 2K.
72. **lib_town_layers** `art/bg_town.png` split into clean layers (sky, clouds x3, sea, hills, town, train, window frame) with painted-in backs, plus a 6 s test with drifting clouds and glittering sea.
73. **lib_packets** 40 different folded packets, clear background, each a person you can guess from the cloth; 12 of them with an eye in the slit in open, half and shut states.
74. **lib_eyes** 10 extreme close-ups of eyes (hers, his, commuters) in open, half and shut, same registration.
75. **lib_hair** her loose strands as separate ink layers in 8 drawn wind phases, looping, clear background.

## More sound
76. **score_c** `sound/score_c/`: rival: a wordless hummed lullaby by one woman, very close, that skips a beat at every fold; choir of folded people at s15.
77. **folds_b** `sound/folds_b/`: rival fold family from bones of real sounds: starched linen, playing cards, roof tin, sail canvas.
78. **voice_man_b** `sound/voice_man_b/`: rival casting: older, almost kind; and one version doubled with paper rustle.
79. **voice_clerk_b** `sound/voice_clerk_b/`: rival: lower, tired voice; breaths follow the pictures in STORY.md frame by frame.
80. **hook_sound** `sound/hook/`: only the first 60 frames: five different openings that stop a thumb without being loud.
81. **end_sound** `sound/end/`: s14 to s16: five endings; the loop back to the first frame must feel seamless.
82. **mix_c** `sound/mix_c/`: rival mix: warm, close, cinematic; own script and cue sheet, uses the best of what lands.

## Edits
83. **edit_35** `edits/e35/`: a 35 s cut of the story (which shots go, exact frames, why), built from picks with your own ffmpeg script, rough mp4 in `out/`.
84. **edit_28** `edits/e28/`: a 28 s cut; brutal pace; same delivery.
85. **edit_order** `edits/order/`: test three other openings (start on the eye, start on the poster, start on the shelves) as rough clips; recommend one.
86. **loop** `edits/loop/`: make the s15 -> title -> s01 loop perfect: matching composition, light and motion; deliver the exact frames.
87. **timing** `edits/timing.md`: read every shot against film grammar: where to hold, where to cut on motion, exact frame advice, updated as picks land.

## More eyes
88. **anatomy** `notes/anatomy.md`: checks every picked frame at full size for hands, fingers, eyes, teeth, buttons, cord side. File, frame, fix.
89. **colour** `notes/colour.md` and `art/colourscript.png`: colour script of the film from the picks, mean luma and palette per shot; who is off and by how much.
90. **stranger** `notes/stranger.md`: never read STORY.md: look only at the picks in order and write what you think happens. Then read it and list every beat that failed.
91. **fear** `notes/fear.md`: is it frightening, and beautiful? For each shot one concrete change that makes it more so, cheap to do.
92. **geometry** `notes/geometry.md`: checks that every fold is straight, flat and exact, frame by frame, and says which takes cheat.

## Around the film (drafts only: nothing is posted, deployed or sent)
93. **readme** `README.md`: short human README for the film folder: what it is, how it was made, how to rebuild, credits (AI-drawn with GPT Image, video by Veo 3.1, voices and sound by ElevenLabs, directed by Claude Opus 5.6). Facts only from the files.
94. **prompts** `tools/prompts.py`, `PROMPTS.md`: turn `out/ledger.jsonl` into a readable record: every kept picture and clip with its prompt and references. Never include local absolute paths or ids.
95. **texts** `launch/texts.md`: draft titles, descriptions and hashtags for YouTube Shorts, X, Instagram, LinkedIn: plain, short, curious. Truthful about AI.
96. **captions** `sound/subs/`: Japanese and English `.srt` files from the final timings; line breaks; coordinate names with job 46 (use suffix `_srt`).
97. **moving_cover** `cover/moving/`: 4 s silent loops at 4:3 and 1:1 from the best shots for the website.
98. **stills** `cover/stills/`: the 8 best frames, full size, checked for flaws, with one line each.
99. **title_b** `shots/s16/b/`: rival title: the word FOLDED is the tag's handwriting on a paper tag that folds itself shut.
100. **hands_doctor** `shots/_fixes/`: repairs: takes the worst hand or face problems listed in `notes/anatomy.md` and redraws those key frames with the same framing; hands fixed frames to the director.
