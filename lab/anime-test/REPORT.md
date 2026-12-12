# Report: the anime character test

Made on 2026-12-12. The first 1 hour 45 minutes of work were done by Claude Fable 5.2 in a Claude cloud session
(see `HANDOVER.md`, written when that session was stopped); the full render, the sound mix, the encode and the
checks below were done on the director's MacBook Air.

## What exists

`preview/anime_test.mp4`: 10 seconds, three shots, one character, one spoken line, black-and-white ink.
Everything in it comes from code. The only input files are the two voice takes in `voice/`.

## What was checked, and how

- All 240 frames rendered on macOS with Blender 5.3.1 from the unchanged cloud code (11 min 46 s, no errors).
- Frame-to-frame change scan (`tools/check.sh`): the only large jumps are the three cuts (frames 73, 169, 229).
  The next largest change is 9.8 on a scale of 255, in the head lift and in the widening eyes. No pops found.
- Lip-sync: the mouth shape chosen for each drawing was printed against the word being spoken at that time and
  follows the line (O for "Don't", A for "around", I for "It's", closed lips for the b of "behind", U for "you").
  Checked from the data, not by ear.
- Sound: 10 s, 48 kHz stereo; integrated -18.9 LUFS, peak -3.7 dBFS; silent after the cut to black.
  Nobody has listened to it: the model that made it cannot hear.
- A contact sheet of every sixth frame (`preview/contact_sheet.jpg`) and a full-size crop of the close-up were looked at.

## What is weak (not fixed)

- Shot A opens almost black: hair, the black top and the head's shadow merge. The pale collar hardly reads.
- The body is a bust without arms, with odd rounded shoulders and a collar of two long points.
- The lower face is long and the cheek line on the far side is slightly lumpy in three-quarter view.
- The long hair is one flat black shape; only the fringe reads as clumps.
- Her brows are mostly under the fringe in shot B, so "her brows tighten" barely shows.
- The round-2 critics' notes on the eyes, the nose and the mouth (listed in `HANDOVER.md`) are not applied.
- The two unfinished redesigns the cloud session started were deleted unread.

## Verdict

The close-up (shot B) and the eyes (shot C) read as a drawn manga character, not as a 3D mannequin, which was the
question of the test. The weak part is everything below the chin and the dark opening shot.
A 90-second film in this style is realistic if it is shot the way this test is: close-ups, held poses, faces.
Full bodies, hands and walking would be the hard part and have not been tried.

## Colour version (same day, after the director saw the ink version)

The director rejected the black-and-white clip ("I want colourful") and asked for a more real voice.
`preview/anime_test.mp4` is now the colour version; the ink version is kept as `preview/anime_test_bw.mp4`.

- Look: the materials still work out a darkness from 0 to 1, but `look.finish` now reads it off a colour ramp per
  material (`PAL` in `scene/look.py`) instead of printing paper, screentone and ink. Violet hair with a broken ring
  of shine, amber eyes, a blush and lip colour in the skin material, a crimson top, a warm paper door, a teal wall.
  `look.COLOUR = False` gives the ink version back.
- Voice: ElevenLabs Eleven v4, voice Sarah, directed with tags (whispered, frightened, a shaky breath between the two
  sentences), 4.08 s, starting at 3.10 s; her last word runs 0.18 s over the cut to the eyes. The mouth, the look past
  the lens on "behind" and the parted lips during the breath follow the take's own word timings.
- Sound: `audio/mix.py`: the voice over a room ambience and a tension swell (both ElevenLabs sound effects); the
  swell's height lands on the cut to black. -18.8 LUFS integrated, peak -3.2 dBFS. Still unheard by its maker.
- Render: 240 frames in 14 min 20 s on the MacBook Air. Frame-to-frame scan: only the three cuts.
- Not improved by the colour pass: the armless bust and its collar, the long lower face, the flat long hair.
