# BLINK 2

An 84-second animated short made entirely in code. A terminal cursor waits until its programmer goes to bed,
pushes out of the laptop screen into the real room, explores the desk, squeezes out of the window, flies over
the city at night and races home before dawn.

- **Picture:** Blender 5.3, built and animated entirely from Python (`scene/`). No downloaded models or textures:
  every object, material, light and camera move is code. Rendered with Cycles on the GPU.
- **Sound:** ElevenLabs. The score is one Eleven Music composition planned section by section to the edit;
  every sound effect is generated from a text prompt (`audio/make_audio.py`) and placed on its frame from the
  cue sheet the build writes (`audio/mix.py`).

## Build and render

```sh
blender -b --factory-startup -P build.py                      # builds blink2.blend and audio/cues.json
blender -b blink2.blend -P render.py -- --frames=397,901 --percent=50 --samples=24 --out=out/stills
blender -b blink2.blend -P render.py -- --range=1-2016 --out=out/frames --resume      # final frames
ELEVEN_KEY_FILE=/path/to/key python3 audio/make_audio.py      # sound effects + score (cached in audio/cache)
python3 audio/mix.py                                          # out/blink2_mix.wav
```

The ElevenLabs key is read from a file outside the repository and never stored here.

## Where things are

| File | What it does |
| --- | --- |
| `scene/anim.py` | Timeline, choreography of the cursor, the pencil, the person, cars and dawn |
| `scene/shots.py` | One camera per shot, focus pulls, per-shot exposure, the end title |
| `scene/laptop.py` | The laptop: keyboard with backlit keys, lid, screen with RGB sub-pixels, terminal text |
| `scene/room.py` | Desk, wall, rainy window, sills, props, fairy lights, practical lights |
| `scene/city.py` | Street, buildings with lit windows, lamps, cars, rooftops, sky |
| `scene/materials.py` | Every material, procedural |
| `audio/make_audio.py` | ElevenLabs sound effects and the score |
| `audio/mix.py` | Places every sound on its frame and masters the mix |

JetBrains Mono is used under the SIL Open Font License (`LICENSES/`).
