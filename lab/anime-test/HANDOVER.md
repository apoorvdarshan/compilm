# Handover: anime character test, stopped part way

Stopped on request before the clip was finished. Nothing is running any more.
There is **no** `preview/anime_test.mp4`, no `README.md` and no `REPORT.md` yet.
Everything below "not looked at" really was not looked at: do not trust it until you render it.

## Where things stand

- Blender: `bpy 5.3.1` from PyPI on Python 3.13.18, numpy 2.5.5, Ubuntu 24.04, 4 CPU cores, no GPU.
- Every run here was through the Python module (`.venv/bin/python`). **Nothing was ever run inside the Blender app or on macOS.** `render.py` and `tools/stills.py` are written to work with `Blender -b -P`, untested.
- Rendering: Cycles on the CPU, emission-only materials, 24 samples, no lights.
- Frame time here at 1920x818: about 4 s in shot A (54 frames measured, 3.9 to 4.3 s), about 4 s in shot B, 6.5 to 8 s in shot C (three frames measured).
- Whole clip at half size, 12 samples: 3 min 55 s.

## Finished (rendered and looked at)

- Pipeline proof: `tools/sphere_test.py`, `preview/pipeline_sphere.png`.
- The look kit: `scene/nodes.py` (shader maths as Python), `scene/look.py` (paper, ink, round screentone snapped to whole pixels, ray-cast shadows, inverted-hull outline), `scene/geo.py`, `scene/render_setup.py`. Test: `tools/look_test.py`.
- The head as a lofted surface: `scene/head.py`. Design numbers: `scene/design.py`.
- The face: `scene/face.py` (lids, lash mass, brows, nose tick, mouth, tone patches, eye and mouth materials).
- Three design rounds of the bald head, with stills and notes: `preview/rounds/` (see its `README.md`).
- Round 1 critique by three independent critics: `preview/rounds/round1_critique.md` (scores 3, 3, 3.5 out of 10).
- Hair, neck, torso, collar, room: `scene/hair.py`, `scene/body.py`, `scene/room.py`. Seen in stills and in test frames of all three shots.
- Per-frame renderer with no keyframes and no .blend: `render.py`, `scene/film.py`, `scene/acting.py`.
- Character on twos, camera on ones: `acting.pose_time()`.

## Half done

- **Full render.** Stopped at frame 54 of 240. Those frames are in `out/` (not in git) and I looked at none of them.
- **Hair** (`scene/hair.py`, `HAIR` in `scene/design.py`). Works, but only judged in stills and a few frames.
  - White pen strokes, the temple cover, the extra temple lock: seen in frames 1, 36, 52, 124 only.
  - Follow-through of the hair during the head lift and turn: seen only as a half-size sheet of every second frame. Not checked for pops or for hair passing through the shoulders.
- **Eye material rewrite** (`mat_eye`, `set_eye_pose` in `scene/face.py`): iris drawn in the screen plane, dark at rest, pale in fear. Seen in stills and in frames 52 and 124. In shot C it was seen only at thumbnail size.
- **Mouth shapes** (`VISEMES` in `scene/face.py`): redesigned after the critics. Seen once as stills. The last fix (no bumps on the round shapes U and O) was not looked at.
- **Lip-sync** (`scene/lipsync.py`): the only sheet I studied was made with the old mouth shapes on the bald head. It read as speech there. Not re-checked.
- **Breathing** (`rise` in `Character.pose`, `acting.breath`): added last. Not looked at in motion at all.
- **Sound** (`audio/make_audio.py`): runs and writes `out/anime_test_mix.wav`. Its own printout: true peak -3.73 dBFS, voice -20.2 dBFS RMS, bed -33.9 dBFS under the voice, silent after 9.5 s. Never listened to, no loudness measurement, not joined to the picture.
- **Round 2 critique**: two of three critics finished (`preview/rounds/round2_critique.md`, scores 4 and 4.5 on the bald head). The third was stopped.
- **Design tournament**: three designers were to redesign the face in private copies, then be judged blind. Two had started editing, none finished, no judging happened. Their unfinished code is committed as it was in `out/explore/a/` and `out/explore/b/`. I have not read or run it. Delete it with `git rm -r lab/anime-test/out` if unwanted.
- `tools/stills.py --bald=1` (head without hair or body): not run since the hair went in.

## Not started

- `encode.sh`, `README.md`, `REPORT.md`, `preview/anime_test.mp4`, `preview/contact_sheet.jpg`, `preview/face_closeups.jpg`.
- All the checks of step 5 of the brief: frame-difference scan, measured beats, lip-sync plot, loudness.
- Stills of the face with hair were never saved as a round in `preview/rounds/` (rounds 1 to 3 are bald).
- The stills of rounds 1 to 3 were made with older code. Re-running `--round` will not reproduce them.

## What I was about to do next

1. Let the full render finish and look at every shot at full size.
2. Have `render.py` write the screen position of eyes and mouth per frame (for the checking tools).
3. Write the checks: contact sheet, face close-ups, `tblend` + `signalstats` scan, eye-region brightness before and after the shadow lifts, the reflection in shot C, mouth opening from the frames against the word timings, loudness and peak.
4. Write `encode.sh` (H.264 + AAC, no filters) and make the mp4.
5. Fix what the checks and the round 2 critics found, render again.
6. Save a round with hair to `preview/rounds/`, write `README.md` and `REPORT.md`.

## Commands

From `lab/anime-test/`. Set up once:

```sh
uv venv --python 3.13 .venv && uv pip install --python .venv bpy==5.3.1 numpy
```

A still (views: front, quarter, side, low, eyes, eyes_q, wide, blink, half, tight, bust, bust_q, bust_low, thing25..thing100, mrest mA mI mU mE mO mMBP mFV, qA ...):

```sh
.venv/bin/python -W ignore tools/stills.py --out=out/stills --views=front,quarter,low,eyes --wall=0.22
.venv/bin/python -W ignore tools/stills.py --out=out/stills --views=front --percent=50 --samples=16     # quick
```

Frames of the clip (numbered 1 to 240; any order, any subset):

```sh
.venv/bin/python -W ignore render.py --frames=1,52,124,200 --out=out/test
.venv/bin/python -W ignore render.py --range=1-240 --out=out/frames --resume
.venv/bin/python -W ignore render.py --range=1-240 --percent=50 --samples=12 --out=out/preview     # quick
```

On the Mac (untested):

```sh
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P render.py -- --range=1-240 --out=out/frames --resume
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P tools/stills.py -- --out=out/stills --views=front,quarter
```

Sound: `python3 audio/make_audio.py` (needs numpy and ffmpeg).

## Faults in the face I still wanted to fix

Seen by me in the last frames:

- Shot A opens almost entirely black: hair plus the head's shadow on the chest. Only nose, mouth, chin and a scrap of collar are lit. The dark top with a pale collar hardly reads.
- The brows are mostly under the fringe in shot B. "Her brows tighten" may not read. Never confirmed.
- Long hair is one flat black sheet. Clumps only read at the tips of the fringe and the side locks.
- Side locks and back hair hang as straight vertical bands.
- The loose strand on her right is a nearly straight line beside the hair edge.
- The neck shadow in shot B has a bite where a side lock's shadow crosses the jaw.
- The collar is two long points, larger than "a pale collar". The torso is a bust with no arms and a very heavy outline.
- Shot B leaves empty wall on both sides of her.
- The cheek tone on the shadow side is still in the skin material (`mat_skin` in `scene/character.py`). Never judged against the hair's real shadows.
- The face is still close to mirror-symmetric apart from the beauty mark, the fringe and the stroke seeds.

From the critics, not yet applied:

- Resting eye: the lid hides only about 14% of the iris and the irises sit dead centre. Asked: lid over the top quarter, irises slightly converged on the lens.
- Fear eye: brows should tilt (inner ends up), not lift in parallel. Iris ring broken into arcs. Three short tension strokes under the lower lid.
- Highlight: asked for a small lozenge that touches neither lash nor pupil. Mine is larger on purpose (it carries the reflection) and still cuts into the pupil.
- Level of detail by size on screen: under about 100 px of iris, draw only hood, ring, one flat band, highlight. Not done; the strokes just blur.
- Close-up detail: a second fine line on the lower lid, a notch at the tear duct, longer uneven lash wedges, the crease over the middle 55% of the lid.
- Line minimum: clamp every stroke to about 1.6 px on screen and drop strokes that would be thinner, instead of letting them go grey. Grey hairlines remain, the nose line above all.
- Nose: still three different noses (front tick, hull line in three-quarter, an L when the head is lowered). Asked: draw it with strokes keyed to the turn of the head.
- Three-quarter and lowered views: the far cheek is still a straight run with a knuckle at the mouth and a knob of chin. Asked: a cheek corrective driven by the turn. I removed the lip bump and narrowed the chin afterwards but did not re-check.
- Mouth "A": only the chin slides down ("ventriloquist dummy"). The jaw line should move from higher up (`Character.pose`, the chin-drop code).
- Mouth: a closing line under the upper teeth, a small ink triangle at the shadow-side corner of "I", rounded corners.
- Ink pools at junctions: wing root, shadow-side mouth corner, under the nose tip, jaw into chin.
- Shadow-side brow heavier, lit-side lower lid shorter. Brow inner end as short wedges, not a cut.
- Eyes are still small for the face: about 1.5 eye-heights of empty cheek between lower lid and nose.
- Present her asymmetrically: a few degrees of head tilt, one brow higher, one lid lower.
- A thin paper edge between the figure and any background tone, and a different screen for the background.
- Profile: lips as one bump, eye on the profile line, no jaw corner. Not a film angle, left alone.
- Skull under the hair: pinch at the crown, flat top, no jaw angle. Partly addressed, not re-checked.

## Not in git

`out/` is ignored: the 54 rendered frames, the half-size preview (made before the last hair changes), the audio mix, all working stills. They stay on this machine. The frames and the mix can be made again with the commands above.
