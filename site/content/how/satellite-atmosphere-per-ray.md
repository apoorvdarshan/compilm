---
title: "An atmosphere for every ray: satellite's sky from orbit"
description: "satellite's atmosphere comes from each camera ray's geometry: a column of air lit at its tangent point, and a green airglow layer near 95 km."
path: /how/satellite-atmosphere-per-ray/
section: how
summary: "How satellite computes its blue limb, orange terminator and green airglow line from the geometry of every camera ray."
published: 2026-12-13
updated: 2026-12-13
related: [/films/satellite/, /how/satellite-earth-at-true-scale/, /how/satellite-city-lights-from-orbit/, /how/procedural-materials/]
faq:
  - q: "What is airglow?"
    a: "A faint light emitted by the upper atmosphere, strongest in a thin layer around 90 to 100 km. Seen edge-on from orbit it shows as a green line floating above the night horizon."
  - q: "Why not use Blender's sky texture?"
    a: "The view is from inside space looking down at the limb of the planet. The film needed the glow to depend on how much air each ray passes through, so it is computed per ray."
---

From orbit, the atmosphere is a thin shell: blue on the day side, orange and red where day turns to night, and, on the night side, a faint green line floating just above the horizon. [satellite](/films/satellite/) computes all of it from the geometry of each camera ray.

![The curve of the night Earth with a thin glowing line of atmosphere along its edge](/images/satellite/still-400.jpg)

## The ray's closest approach

The atmosphere is a transparent shell around the planet, 115 km thick, drawn only on its near side. For each pixel the material knows the ray from the camera. It works out the ray's closest approach to the Earth's centre. Everything follows from that one distance: how much air the ray passes through, and where it passes closest to the ground.

## A column of air

The amount of air along the ray is estimated with the Chapman approximation, with an 8 km scale height, using a form that stays precise near the edge of the planet. Rays that just skim the limb pass through a lot of air and glow brightly; rays that look straight down pass through little.

The air is lit by the sun at the ray's tangent point, the place it passes closest to the ground. A colour ramp turns the sun's angle there into colour: blue by day, orange and red along the line between day and night, nothing at night. For rays that end on the ground, the sun on that ground is used instead.

## The green line

The airglow is a separate layer: a slab between 92 and 100 km that emits on its own, day or night. A ray that clears the planet crosses the slab twice, one that hits the ground once. The profile is sharpened so the edge-on peak dominates, which reproduces the way, in photographs from orbit, the green line stands clear of the ground with dark air under it.

## Read the code

`atmo_material` in [films/satellite/scene/earth.py](https://github.com/apoorvdarshan/compilm/blob/main/films/satellite/scene/earth.py) builds both layers as emission on the transparent shell.
