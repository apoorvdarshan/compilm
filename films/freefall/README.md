# Free Fall

Pip takes a running jump off a rooftop. Halfway down, a kitten decides he's the best pilot in town.

[Watch Free Fall on YouTube](https://www.youtube.com/shorts/2-w3-_KNskg) · [Stills and credits](https://compilm.com/films/freefall/) · [How the nine sandwich bites work](https://dev.to/apoorvdarshan/animating-nine-bites-of-a-sandwich-in-threejs-1fhc)

A [Compilm](../../README.md) cartoon directed by Apoorv Darshan. **60 seconds · 1080 × 1920 · 30 fps · stereo · no dialogue.** The 22 shots are animated in JavaScript with Three.js and GLSL. Four original AI-generated background paintings sit behind the moving sets. The [direction sheet](BOARD.md) has the story and timing.

## Draw a few frames

Use macOS with the Xcode command line tools, WebKit with WebGL 2, Node.js, npm and FFmpeg. The Swift helper draws into a windowless `WKWebView`. It doesn't need a running browser or a web server.

From this directory:

```sh
npm ci
node render.mjs --t=1.73,15.4,19.45,35.9,45.2 --scale=.5 --samples=4 --sheet --out=out/stills
```

Open `out/stills/sheet.jpg`. `--t` takes seconds, rounded to frame numbers. Use `--frames=1065,1066,1067` for individual frames or `--range=1050-1080` for an inclusive range. `--test=pip` and `--test=kitten` switch to the pose studies in [tests](tests); try `--t=0,1,2,3,4,5`.

## Render the film

The full take needs several GB of disk space. Use `--workers=1` on a smaller machine. `--resume` skips existing frames, so use a fresh output directory or redraw affected frames without that flag after editing the animation.

```sh
node render.mjs --samples=24 --png --workers=3 --out=out/sequence --resume
```

For sound, use `uv`, `curl` and an FFmpeg build with `ebur128`. Keep the other Compilm films in the checkout: the effects use eight clips from […anyway](../anyway/audio/clips) and [four](../four/audio/sfx). The orchestra downloads a pinned selection of CC0 instrument samples on the first run. See [score credits and sources](music/README.md).

```sh
uv venv out/music-work/env --python 3.12
uv pip install --python out/music-work/env/bin/python numpy==2.5.5 scipy==1.18.1 soundfile==0.14.0
out/music-work/env/bin/python -B music/library.py
out/music-work/env/bin/python -B music/score.py
uv run --python 3.12 sound/foley.py
uv run --python 3.12 sound/mix.py
node encode.mjs
```

The result is **`out/freefall.mp4`**. The encoder uses FFmpeg with libx264 and AAC, and checks the frame count, dimensions, stream start times and duration before replacing the previous movie. The PNGs, WAVs, downloads and movie stay under the ignored `out/` directory.

## Inside the shots

- [The clock](src/cues.js) drives the eyes, beaks, paws, camera and passing buildings from the same time in seconds. The [deli](src/deli.js) aims each sandwich layer at a point between Pip's moving beak halves. Each of the nine bites has a matching sound cue.
- [Pip](src/pip.js) and [the kitten](src/kitten.js) have deformable meshes. Their squash and stretch preserve volume. [The stage](src/film.js) attaches the sock to Pip's head and switches sets at the cuts.
- [The harbor](src/harbor.js) animates cloud drift, glints on the water and the plunging view of the street. [Façades](src/facades.js), [balconies](src/terrace.js) and [the market](src/flight.js) pass in front for parallax. The [painting record](art/plates.md) includes the prompts and reference sequence.
- [The shaders](src/paint.js) put warm light and lavender shadows on the models. [The finishing pass](src/finish.js) draws contours from depth, averages 24 samples over 0.325 of a frame, then adds glow, colour and grain. The shutter stops at every cut. [Reaction marks](src/accents.js) are drawn after the exposure to keep them sharp. [The title](src/title.js) uses custom letter shapes.
- [A Hat for the Captain](music/score.py) follows Pip from his first breath to the last feather. [The effects](sound/foley.py) synthesize the coos, mews, whistles and purr, with reworked ElevenLabs clips from the earlier films for breaths, impacts, ambience and movement. [The stereo mix](sound/mix.py) rides both stems and limits peaks across the two channels together. The master is 24-bit, 48 kHz, about −14.6 LUFS.

Code: [MIT](../../LICENSE). Film, music and artwork: [CC BY 4.0](../../LICENSE-FILMS.md), credit **Compilm, compilm.com**. The orchestral recordings retain their [CC0 dedication](music/README.md).
