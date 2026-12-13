---
title: "The Earth at true scale: building satellite's planet"
description: "satellite's Earth is built at 1/1000 scale, 400 km below the camera and kept at a fixed offset, so it shows no parallax as the camera moves around the satellite."
path: /how/satellite-earth-at-true-scale/
section: how
summary: "How satellite builds the Earth at true scale 400 km below the camera, from warped noise continents to glinting oceans, with no parallax."
published: 2026-12-13
updated: 2026-12-13
related: [/films/satellite/, /how/satellite-city-lights-from-orbit/, /how/satellite-atmosphere-per-ray/, /how/procedural-materials/]
faq:
  - q: "Why build the Earth at real scale?"
    a: "So the curve of the horizon, the thickness of the atmosphere and the speed the ground slides by are right for an orbit 400 km up. A model Earth at the wrong scale looks like a model."
  - q: "Why does the Earth follow the camera?"
    a: "From 400 km up, moving the camera a few metres around the satellite would not shift the planet at all. Keeping the Earth at a fixed offset below the camera reproduces that."
---

[satellite](/films/satellite/) is set 400 km above the Earth, about the height of the International Space Station. The planet under it is built at true scale, as a procedural sphere with continents, oceans, clouds and cities, and nothing on it was painted or downloaded.

![A communications satellite over the night side of the Earth, cities glowing far below](/images/satellite/still-400.jpg)

## 1 unit is 1 km

In `scene/earth.py` the Earth is built at 1/1000 scale: one Blender unit is one kilometre, the radius is 6,371 units and the satellite flies at 400. The cloud layer is 9 km up and the atmosphere shell reaches 115 km, above the green airglow layer near 95 km (see [an atmosphere for every ray](/how/satellite-atmosphere-per-ray/)).

## No parallax

The camera moves a few metres around the satellite between shots. From 400 km, that would not shift the Earth by a visible amount, but in a scene with a modest clip range it could. So the Earth is kept at a fixed offset below the camera. It shows no parallax as the camera moves, exactly as the real one would not. What does change is which part of the planet lies under the orbit: the globe rotates beneath, at the rate of one orbit every 92.6 minutes.

## Continents from noise

The land is a warped fractal noise on the unit sphere: land wherever the noise rises over a sea level, with a narrow coast band. A second noise picks desert, scrub and forest colours; shallow seas are lighter along the coasts. A fine noise bumps the land so it has relief at a low sun. The oceans have a low roughness, so they glint where the sun reflects in them, and the land is rough and dull.

## The same planet everywhere

Every shader works in the globe's own space on the unit sphere, so a continent stays where it is while the Earth turns. Marked points, such as where the first city stands, are placed on the globe by script so the camera can find them.

## Read the code

The planet is [films/satellite/scene/earth.py](https://github.com/apoorvdarshan/compilm/blob/main/films/satellite/scene/earth.py) and the orbit is set in `scene/story.py`.
