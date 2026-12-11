# seed

**A short film made entirely in code.** A [Compilm](../../README.md) film. [Watch it on YouTube](https://youtu.be/9URHbIkW48c).

A maple key spins down into a dead city and lands in a crack in the sidewalk. It grows through a thousand years of
seasons and storms while the city crumbles around it, until the streets are a forest, and a new key falls from its crown.

There are two versions. This folder is the first draft, built in Blender by Claude Opus 5.5. The film itself is the
cartoon in [`three/`](three), drawn with Three.js by Claude Fable 5.2; it keeps this draft's story, timing and sound.

## How it is made

Python builds the whole film in Blender 5.3 and Cycles renders it. Nothing is modelled, painted or animated by hand,
and the only thing downloaded is a font.

- **The tree** (`scene/tree.py`): one maple, generated once as a skeleton in which every point knows the year the
  growing tip passed it. A geometry-nodes tree builds it for any year: each branch cut to the length grown by then,
  thickened by the pipe model and its age, low branches shed as the crown rises, leaves that follow the seasons. The
  year is a keyed input, so a single object is the sprout, the sapling and the thousand-year giant.
- **The city** (`scene/city.py`, `scene/props.py`): towers of recessed windows with broken tops and rebar, cracked
  asphalt with faded markings, sidewalk slabs, rusted cars, bent lamp posts. Moss, snow, rain and decay are keyed
  values every material reads.
- **What comes back** (`scene/veg.py`): grass that takes the cracks first and the open ground later, the maple's
  children spreading out from it as a forest, and the towers snapped off lower and lower as the centuries pass.
- **The clock** (`scene/story.py`): every frame's year, season, weather and light is a function of film time.

## Build

    blender -b --factory-startup -P build.py                     # seed.blend
    blender -b seed.blend -P render.py -- --frames=625 --percent=50
    blender -b --factory-startup -P tools/look_tree.py           # the tree alone, at several ages
