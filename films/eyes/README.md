# Eyes

She scratches an itch in her palm, and it opens and looks at her. Then the walls do. Then the street. Then the sky.

[Watch Eyes on YouTube](https://www.youtube.com/shorts/7yLATkzsqY4) · [Stills and credits](https://compilm.com/films/eyes/)

A [Compilm](../../README.md) original directed by Apoorv Darshan. **46 seconds · 1080 × 1920 · 30 fps · stereo · no dialogue · loops.** Every picture is drawn in code with Three.js and GLSL: there are no image files or models in this folder. The sound is synthesized in Python. The [direction sheet](BOARD.md) has the story and timing.

Horror, with nothing bloody in it. It has flashing pictures at 6.2, 16.9, 25.2 and 35 seconds, never more than three flashes a second.

## Draw a few frames

Use macOS with the Xcode command line tools, WebKit with WebGL 2, Node.js, npm and FFmpeg. The Swift helper draws into a windowless `WKWebView`. It doesn't need a running browser or a web server.

From this directory:

```sh
npm ci
node render.mjs --t=6.5,9,17,24.9,27.5,34,35.2,45 --scale=.5 --samples=4 --sheet --out=out/stills
```

Open `out/stills/sheet.jpg`. `--t` takes seconds, rounded to frame numbers. Use `--frames=1050,1051,1052` for individual frames or `--range=1040-1070` for an inclusive range. `--shot=sky` builds one shot alone (without the overlays unless you add `--over=fx,title`), which starts faster while you work on it.

## Render the film

The full take needs about 6 GB of disk space. Use `--workers=1` on a smaller machine. `--resume` skips existing frames, so use a fresh output directory or redraw affected frames without that flag after editing a shot.

```sh
node render.mjs --samples=12 --png --workers=3 --out=out/sequence --resume
```

For sound, use `uv` and an FFmpeg build with `ebur128`.

```sh
uv run sound/score.py
uv run sound/foley.py
uv run sound/mix.py
node encode.mjs
```

The result is **`out/eyes.mp4`**. The encoder uses FFmpeg with libx264 and AAC, and checks the frame count, dimensions, stream start times and duration before replacing the previous movie. The PNGs, WAVs and movie stay under the ignored `out/` directory.

## Inside the shots

- [The clock](src/story.js) holds every cut, every beat and every heartbeat in seconds. The shots, the overlays and all three sound scripts read it, so nothing is timed twice.
- [The eye](src/kit/eye.js) is one quad. Its fragment shader cuts the almond opening, traces a ball behind it, turns the iris toward the gaze and inks the lids. A crowd of thousands is a single instanced draw: each eye works out when to open, where to look and when to blink from the clock in the vertex shader. There are eight kinds of pupil.
- [The palm](src/shots/palm.js) and [the ending](src/shots/inside.js) are cel animation without a single drawing: hands, nails, creases, ink lines and the rooms behind them are distance shapes in fragment shaders, and the eye is drawn inside the hand's shader so its lids can push the skin about. [Her eyes](src/shots/face.js) and the [four inserts](src/shots/inserts.js) are painted the same way.
- [The girl](src/kit/girl.js), [her bedroom](src/kit/bedroom.js), [the corridor](src/shots/door.js), [the street](src/shots/street.js) and [the sky](src/shots/sky.js) are 3D sets with cel shading from [one light set-up](src/kit/toon.js). [The scatter](src/kit/scatter.js) lays eyes over their surfaces from a seeded generator and times the waves that open them.
- [The finishing pass](src/kit/finish.js) averages 12 exposures over a short shutter that never crosses a cut, inks the solid things from their depth, then adds depth of field, glow, a lens, a grade and grain. [The impact frames](src/over/fx.js) and [the title](src/over/title.js) are drawn over it.
- [The score](sound/score.py) and [the effects](sound/foley.py) are synthesized, apart from five short recordings from Compilm's earlier film [four](../four) in [sound/src](sound/src). [The mix](sound/mix.py) is 24-bit, 48 kHz, about −14 LUFS, with digital silence in the black.

Code: [MIT](../../LICENSE). Film, music and artwork: [CC BY 4.0](../../LICENSE-FILMS.md), credit **Compilm, compilm.com**.
