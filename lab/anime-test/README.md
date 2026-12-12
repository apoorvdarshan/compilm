# anime character test

A 10-second test for Compilm: one human anime character, built only from code, says one line.
Three shots, in colour (an earlier black-and-white ink version is kept as `preview/anime_test_bw.mp4`). The brief is in `BRIEF.md`; what was learned is in `REPORT.md`.

The finished clip: `preview/anime_test.mp4` (1920x818, 24 fps, H.264 + AAC).

## How it is made

Python drives Blender 5.3.1. There is no .blend file and there are no keyframes: `scene/film.py` builds the
scene once and sets it to any frame, and every frame is a pure function of its number.

- `scene/look.py`, `scene/nodes.py`: the look (colour ramps per material in `PAL`; `COLOUR = False` gives the ink look). Cycles on the CPU with emission-only materials: the shading is
  computed in the material (flat tones, round screentone in screen space, ray-cast shadows), so there is no noise
  and no light to bounce. Outlines are inverted hulls and real strokes.
- `scene/head.py`, `scene/face.py`, `scene/hair.py`, `scene/body.py`, `scene/room.py`, `scene/design.py`: the character and the room.
- `scene/acting.py`: the performance as functions of time. The character is animated on twos, the camera on ones.
- `scene/lipsync.py`: mouth shapes from the timings in `voice/line.json`.
- `audio/mix.py`: the voice (ElevenLabs Eleven v4) over a room ambience and a tension swell (ElevenLabs sound effects).
  `audio/make_audio.py` is the older mix for the ink version (a synthesised room tone and drone).

## Render it (macOS, Blender 5.3.1)

```sh
B=/Applications/Blender.app/Contents/MacOS/Blender
$B -b --factory-startup -P render.py -- --range=1-240 --out=out/frames --resume      # the 240 frames
$B -b --factory-startup -P render.py -- --frames=1,52,124,200 --out=out/test         # a few frames
$B -b --factory-startup -P tools/stills.py -- --out=out/stills --views=front,quarter # design stills
/Applications/Blender.app/Contents/Resources/5.3/python/bin/python3.13 audio/mix.py   # the sound (needs numpy, ffmpeg)
./encode.sh            # frames + sound -> preview/anime_test.mp4
tools/check.sh         # contact sheet, frame-to-frame change scan, loudness
```

On Linux without a graphics card the same code runs through the Python module:
`uv venv --python 3.13 .venv && uv pip install --python .venv bpy==5.3.1 numpy`, then `.venv/bin/python render.py ...`.

## Render time (1920x818, 24 samples, CPU only)

| Machine | Shots A and B | Shot C | All 240 frames |
|---|---|---|---|
| MacBook Air M4 | about 2 s a frame | 3.5 to 4.8 s | 11 min 46 s |
| Cloud VM, 4 vCPUs | about 4 s | 6.5 to 8 s | not finished there |
