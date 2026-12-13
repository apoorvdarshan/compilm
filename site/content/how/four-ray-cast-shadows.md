---
title: "Ray-cast shadows in four: one ray per point, no noise"
description: "How four draws hard cast shadows with Cycles' Raycast node: one ray toward the light from each point, started just off the surface and kept short on purpose."
path: /how/four-ray-cast-shadows/
section: how
summary: "One deterministic ray toward the light from each point gives four hard, clean cast shadows without lamps or render noise."
published: 2026-12-13
updated: 2026-12-13
related: [/how/four-toon-shading-without-lights/, /how/four-colour-ramps/, /how/four-the-lift-set/, /films/four/]
faq:
  - q: "Why are the rays only 60 cm long?"
    a: "So only she shadows herself. With longer rays the walls of the lift caught her shadow too, and a glass panel placed in front of her for one shot even threw a shadow across her face."
  - q: "Does the Raycast node add noise?"
    a: "No. It fires one ray in a fixed direction, so it returns the same answer on every sample."
sources:
  - title: "Raycast node, Blender Manual"
    url: https://docs.blender.org/manual/en/latest/render/shader_nodes/input/raycast.html
---

Flat anime shading needs cast shadows: the dark band her fringe throws across her eyes, the shadow of her chin on her neck. In [four](/films/four/) they come from Cycles' Raycast node, used inside each material.

![The doors open and cold blue light crosses her face, with the shadow of her fringe lying hard across her forehead](/images/four/still-745.jpg)

## One ray, toward the light

For each point it draws, a material fires a single ray in the direction of the scene's light vector. If the ray hits something other than the object itself, the point is in shadow and its darkness jumps to the shadow value. The Raycast node reports both whether it hit and whether it hit the object it started from, so the code keeps only hits on other objects. A ray from her cheek that hits her own cheek does not count.

Because the direction is fixed and there is one ray, the answer is the same on every sample. There is no soft, noisy penumbra to clean up, just the hard edge a drawn shadow has.

## Started just off the surface

A ray that starts exactly on a surface tends to hit that surface again. The rays in `cast_shadow` start 3.2 mm out along the normal. That clears the ink-line shell around her head and the drawn features of her face, so only real casters are found: hair, head and body.

## Kept short on purpose

The rays are 60 cm long. That number came from two mistakes. First, longer rays let the lift's walls cast shadows on her, which no animator would draw. Later, a large sheet of glass placed in front of her for the shots that look straight into the mirror threw a shadow right across her face. The glass was moved to 85 cm away, beyond the reach of any ray, and the problem went away.

## A softer second edge

Some materials fire a second ray, tilted slightly down, and paint a lighter tone where only that ray is blocked. It gives a shadow a thin step at its edge, a common touch in anime shading, for the price of one more ray.

## Read the code

`cast_shadow` is a few lines in [films/four/scene/look.py](https://github.com/apoorvdarshan/compilm/blob/main/films/four/scene/look.py). The node itself is documented in the Blender Manual.
