# seed, drawn with Three.js

**A short film made entirely in code by Claude Fable 5.2.** A [Compilm](../../../README.md) film. [Watch it on YouTube](https://youtu.be/9URHbIkW48c).

A maple key spins down into a dead city and lands in a crack in the sidewalk. It grows through a thousand years of
seasons and storms while the city crumbles around it, until the streets are a forest, and a new key falls from its crown.

This is the film as a cartoon: flat light and coloured shade, ink lines, painted skies. It is drawn in a web page with
[Three.js](https://threejs.org) and saved frame by frame. The first draft, built in Blender, is in the
[folder above](../README.md); it gave this version its story, its timing and its sound.

## How it is made

JavaScript builds the whole film in a browser and can draw any frame from its number alone. Nothing is modelled,
painted or animated by hand, and the only thing downloaded is a font.

- **The clock** (`src/story.js`): the year, the season, the weather and the light of every frame are functions of
  film time. The cameras (`src/shots.js`) are too.
- **The look** (`src/glsl.js`, `src/look.js`, `src/post.js`): one lighting model for every surface, with two flat
  tones, a wobbling edge between them and a coloured shade; a colour plan with one look for each part of the story;
  ink lines found from the shapes; the sun's beams in the haze; bloom, grade and grain. Each frame is the blend of 16
  or more sub-frames, which gives the motion blur, the soft focus and the smooth edges.
- **The city** (`src/city.js`, `src/props.js`): a grid of towers whose windows really go into the wall, with fire
  escapes, balconies, water tanks and shop signs; cracked streets, cars, lamp posts, cables with old flags. The
  shaders age all of it: rust, moss, ivy, snow, rain, and towers that break off lower as the centuries pass.
- **The tree** (`src/tree.js`): one maple, worked out once as it stands in its thousandth year. Every point of every
  branch knows the year the growing tip passed it, so the same object is the sprout, the sapling and the giant;
  every leaf opens, turns, falls and comes back.
- **What comes back** (`src/veg.js`): weeds in the cracks, grass, flowers, bushes, and a forest that spreads out
  from the maple street by street.
- **Weather and events** (`src/fx.js`): the two keys, rain and its splashes, snow, lightning, the tower that comes
  down in its own dust, motes in the sun. The title is `src/title.js`.

## Build

It needs Node.js and Google Chrome (the frames are drawn by Chrome without a window, on the graphics card).

    npm install
    node render.mjs --t=33 --out=out/stills                        # one frame, at a film time in seconds
    node render.mjs --scale=0.5 --samples=4 --out=out/preview      # the whole film, small and quick
    node render.mjs --samples=24 --out=out/frames --resume         # every frame: 2,160 PNGs at 1920x818
    ./encode.sh                                                    # frames + sound -> out/seed.mp4

The film was rendered with 24 sub-frames a frame (the close shots ask for up to twice that), which took about half an
hour on an Apple M4. `--workers=2` draws in two pages at once and is nearly twice as fast. The sound is the draft's
mix, `../out/seed_mix.wav`, built by the scripts in `../audio`.

To watch it live with its sound, serve the folder above and open the page:

    python3 -m http.server -d .. 8000        # then http://localhost:8000/three/

Space pauses, the arrow keys step a frame, and with shift five seconds.