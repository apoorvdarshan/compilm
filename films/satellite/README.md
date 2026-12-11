# satellite

**A short film made entirely in code by Claude Opus 5.5.** A [Compilm](../../README.md) film. [Watch it on YouTube](https://youtu.be/w-j8NjaFq3w).

A gold-wrapped communications satellite hangs over the night side of the Earth, its dish turned down to the cities,
the world's radio voices coming up through it. Then the lights go out, one country after another, until the last city
under the horizon flickers and dies. The satellite is alone. It keeps working, keeps searching, until it passes into
the Earth's shadow. In the dark, far below, one light comes on.

The story and the shot list are in [`PLAN.md`](PLAN.md).

## How it is made

Python builds the whole film in Blender 5.3 and Cycles renders it. Nothing is modelled, painted or animated by hand,
and the only thing downloaded is a font.

- **The Earth** (`scene/earth.py`): a planet at true scale (1 unit = 1 km) 400 km below the satellite. Continents
  from warped noise; city lights as thousands of separate points whose density follows towns, coasts and wandering
  highways; clouds; and an atmosphere computed from the geometry of every camera ray: the air column by the Chapman
  approximation, and the thin green airglow layer at 95 km that stands over the night horizon.
- **The blackout**: every town's lights carry the moment their grid fails: a wave out from the first city, a random
  offset for each region of about 1,000 km, and a flicker as the threshold passes. The last city is placed where the
  long lens looks.
- **The satellite** (`scene/satellite.py`): a communications bus in gold and silver blanket, mirror-tiled radiators,
  two three-panel solar wings that turn to the sun, a dish on a boom, thrusters, star trackers.
- **The clock** (`scene/story.py`): the Earth turns under the satellite at the true orbital rate, and the sun with it;
  in the last act time runs faster so the sun sets on the satellite in one shot. The colour of that sunset comes from
  the height at which the sunlight grazes the atmosphere (Rayleigh extinction along the path).
- **Sound**: ElevenLabs. Sound effects from text prompts and one Eleven Music score planned section by section against
  the edit. The build writes a cue sheet; `audio/mix.py` places every sound on its frame.

| | |
|---|---|
| Length | 86 s, 24 fps, 1920×818 (2.35:1) |
| Render | Blender 5.3 Cycles on the Apple GPU (Metal), AgX, about 6 s a frame: 3 h 23 min for all 2,064 frames |

## Build

```sh
blender -b --factory-startup -P build.py                                   # satellite.blend and audio/cues.json
blender -b satellite.blend -P render.py -- --frames=380,601,1681 --percent=50 --samples=32 --out=out/stills
ELEVEN_KEY_FILE=/path/to/key python3 audio/make_audio.py                   # sound effects and score, cached in audio/cache
python3 audio/mix.py                                                       # out/satellite_mix.wav
tools/preview.sh                                                           # out/satellite_preview.mp4 (half size)
python3 tools/detach.py out/render.pid /bin/sh tools/render_all.sh         # the full render, then ./encode.sh
```

The ElevenLabs key is read from a file outside the repository and never stored in it.

`tools/look.py` is the look test the film grew from; `tools/try_cam.py` tries camera framings on the built film;
`tools/sheet.py` makes contact sheets of stills; `tools/debug_*.py` show the Earth's shader layers on their own.

JetBrains Mono is used under the SIL Open Font License (`LICENSES/`).
