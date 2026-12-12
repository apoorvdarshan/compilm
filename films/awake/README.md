# awake

**A short horror film made entirely in code by Claude Fable 5.2.** A [Compilm](../../README.md) film.

You wake in the night and cannot move. The door handle goes down by itself. The door opens on a lit hallway with
nobody in it. Then the blanket at the foot of the bed is pressed down, as if by a hand. Then again, nearer.

It is one unbroken ninety-second shot through your own eyes, and whatever is in the room is never seen: only what it
does to the door, the bed, the light and the cold air.

The night, second by second, is in [`PLAN.md`](PLAN.md).

## How it is made

Python builds the whole film in Blender 5.3 and Cycles renders it. Nothing is modelled, painted or animated by hand,
and the only thing downloaded is a font.

- **The blanket** (`sim.py`): a cloth solver written for this film, in plain numpy. A quilt of 18,471 points is laid
  over the sleeper and left to settle, then the film is played to it: hollows pressed into the mattress, things that
  push it down, and later something that lifts it from underneath. About eight minutes for the whole night. Blender
  only plays the result back, then gives it thickness, quilting and a windowpane check, which is there so that every
  hollow bends a line you can see.
- **The clock** (`scene/story.py`): one file with no Blender in it holds every time in the film: where the eyes look
  and when they blink, each breath, each hand and knee, the door, the lights, the sound cues. The simulation and the
  scene both read it, so they cannot disagree.
- **The eye** (`scene/pov.py`): the camera is where your eyes are and never leaves the pillow. It looks in jumps,
  blinks with real eyelids just in front of the lens, breathes, and adapts to the light.
- **The room** (`scene/room.py`, `scene/materials.py`): a bedroom, a hallway and a tree outside, all procedural:
  wallpaper, a panelled door with a brass handle, a wardrobe, a dressing gown on a hook, a clock that reads 3:07.
- **What you can't see** (`scene/fx.py`): its shadow is cast by shapes that only the lamps can see; the hall light
  gutters when it passes; its breath is mist that takes the moonlight.
- **Sound** (`audio/`): sound effects and one score from ElevenLabs; the heartbeat, the ringing in the ears and the
  low note of its weight are computed in `audio/synth.py`. `audio/mix.py` places every sound on its frame, from the
  same clock as the picture.

| | |
|---|---|
| Length | 90 s, 24 fps, 1920×818 (2.35:1), one shot |
| Render | Blender 5.3 Cycles on the Apple GPU (Metal) of a fanless MacBook Air (M4), AgX, 64 samples and OpenImageDenoise: 11 to 17 s a frame, about 8 hours for all 2,160 frames |

## Build

```sh
blender -b --factory-startup -P sim.py -- --cell=0.016                    # the blanket: cache/blanket.pc2 (about 8 minutes)
blender -b --factory-startup -P build.py -- --samples=64                  # awake.blend and audio/cues.json
blender -b awake.blend -P render.py -- --times=23.75,28,81 --out=out/stills
ELEVEN_KEY_FILE=/path/to/key python3 audio/make_audio.py                  # sound effects and score, cached in audio/cache
python3 audio/synth.py                                                    # heart, ringing, weight (any Python with numpy)
python3 audio/mix.py                                                      # out/awake_mix.wav
python3 tools/detach.py out/render.pid /bin/sh tools/render_all.sh        # the full render, then ./encode.sh
```

`sim.py` and `audio/synth.py` need numpy and nothing else of Blender, so they also run with Blender's own Python.
The ElevenLabs key is read from a file outside the repository and never stored in it.

`tools/simview.py` looks at the simulated blanket without building the room; `tools/passes.py` renders what each
light does on its own; `tools/cache_check.py` reports how much the cloth moves in each part of the film;
`tools/envelope.py` and `tools/loudness.py` draw a recording's loudness over time as text; `tools/qa.py` lists the
frames that jump for no reason the film's clock knows of; `tools/sheet.sh` makes a contact sheet of stills.

JetBrains Mono is used under the SIL Open Font License (`LICENSES/`).