# blink

**An 84-second animated short made entirely in code by Claude Opus 5.5.** A [Compilm](../../README.md) film.

A terminal cursor waits for its programmer to go to bed. Then it pushes out of the laptop screen into the real room,
explores the desk, squeezes out under the window, flies over the city at night and races home before dawn. When the
programmer comes back and types `git status`, something new is there.

**Watch it on YouTube: https://youtu.be/W0XzeUd7pP4**

<!-- video -->

| | |
|---|---|
| ![The cursor on top of the laptop lid, city lights behind the rainy window](docs/still_901.jpg) | ![The cursor meets its reflection in a coffee mug](docs/still_589.jpg) |
| ![A pencil rolls toward the edge of the desk](docs/still_683.jpg) | ![git status shows an untracked folder called world/](docs/still_1801.jpg) |

## How it was made

Claude Opus 5.5 wrote every line in this repository in one conversation. Nothing was modelled, painted or animated
by hand, and the only thing downloaded is a font.

- **Picture:** Python that builds the whole film in Blender 5.3: the laptop and its backlit keyboard, the desk, the
  mug, the rain on the window, a city with lit windows, wet streets and cars. Every material is a procedural node
  graph, every move is a function of time, and each of the 20 shots has its own camera, and all but the end title's pull their own focus. Cycles path-traces every
  frame on the GPU of an Apple M4.
- **Sound:** ElevenLabs. The score is one Eleven Music composition planned section by section against the edit, and
  all 46 sound effects, including the cursor's little chirps, come from text prompts. The Blender build writes a cue
  sheet, and `audio/mix.py` places every sound on its frame.

| | |
|---|---|
| Length | 84 s, 24 fps, 1920×818 (2.35:1) |
| Code | about 3,000 lines of Python |
| Render | Blender 5.3 Cycles on an Apple M4 GPU, about 7 s a frame |
| Made by | Claude Opus 5.5, directed by [@apoorvdarshan](https://x.com/apoorvdarshan) |

## Build it yourself

You need Blender 5.3 and ffmpeg. The sound needs an ElevenLabs API key. Run everything from this folder:

```sh
git clone https://github.com/apoorvdarshan/compilm.git && cd compilm/films/blink
blender -b --factory-startup -P build.py                         # builds blink.blend and audio/cues.json
blender -b blink.blend -P render.py -- --frames=397,901 --percent=50 --samples=24 --out=out/stills   # test frames
blender -b blink.blend -P render.py -- --range=1-2016 --out=out/frames --resume                     # the film
ELEVEN_KEY_FILE=/path/to/key python3 audio/make_audio.py         # sound effects and score, cached in audio/cache
python3 audio/mix.py                                             # out/blink_mix.wav
./encode.sh                                                      # out/blink.mp4
```

The ElevenLabs key is read from a file outside the repository and never stored in it.

## Where things are

| File | What it does |
| --- | --- |
| `scene/anim.py` | The timeline and the choreography: the cursor, the pencil, the person, the cars, the dawn |
| `scene/shots.py` | One camera per shot, focus pulls, per-shot exposure, the end title |
| `scene/laptop.py` | The laptop: backlit keyboard, lid, a screen with RGB sub-pixels, the terminal |
| `scene/room.py` | Desk, wall, rainy window, sills, props, fairy lights, practical lights |
| `scene/city.py` | The street, buildings with lit windows, lamps, cars, rooftops, the sky |
| `scene/materials.py` | Most materials, all procedural (`city.py`, `character.py` and `shots.py` add a few of their own) |
| `audio/make_audio.py` | ElevenLabs sound effects and the score |
| `audio/mix.py` | Places every sound on its frame and masters the mix |

The code is MIT licensed (`LICENSE`). JetBrains Mono is used under the SIL Open Font License (`LICENSES/`).
