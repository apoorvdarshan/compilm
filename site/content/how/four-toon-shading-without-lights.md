---
title: "Anime shading with no lights: emission-only materials"
description: "four has no lamps in its scene. Each surface works out its own light and shadow as a number from 0 to 1 and reads its colour off a ramp, so renders have no noise."
path: /how/four-toon-shading-without-lights/
section: how
summary: "How four gets flat anime light from emission-only materials that compute their own light and shadow, with nothing to light and no render noise."
published: 2026-12-13
updated: 2026-12-13
related: [/how/four-ray-cast-shadows/, /how/four-colour-ramps/, /how/four-ink-lines/, /films/four/]
faq:
  - q: "Why not use real lights and a toon shader?"
    a: "Real lights in a path tracer bring noise, and noise in a flat anime image shows as crawling grain. Emission-only materials give exactly the same value on every sample, so a frame needs samples only for smooth edges."
  - q: "How is the direction of the light chosen?"
    a: "It is a vector stored on the scene, set per shot by the renderer. Each material reads it and compares it with the surface normal."
sources:
  - title: "Emission node, Blender Manual"
    url: https://docs.blender.org/manual/en/latest/render/shader_nodes/shader/emission.html
---

There is not a single lamp in [four](/films/four/). Every material in the film is emission only: it gives off its own colour and nothing in the scene lights it. The look of light, the bright side of a face and the dark side of a fringe, is computed inside each material, as a number.

![Close-up of the girl's face in the lift, lit softly from one side with flat bands of shadow under her fringe](/images/four/still-430.jpg)

## Darkness first, colour second

Each material in `scene/look.py` works out a darkness between 0 and 1 for every point it draws. 0 means the surface is in full light; 1 means its deepest shadow. A material for her top is mostly a single tone. Her hair adds a broken ring of light across the fringe, worked out lock by lock from the position of each strand. Her skin adds a flat shadow plane on the far side of the cheek and a cast shadow wherever her hair or head blocks the light.

Only at the end is the darkness turned into colour, by reading it off the material's own colour ramp (see [colour ramps per material](/how/four-colour-ramps/)). That split keeps the drawing and the palette apart: the shapes of light and shadow can be changed without touching a colour, and the palette of the whole film was changed from a pastel lift to a dark one without touching a shape.

## The light is a number

The direction of the light is a vector stored on the scene, `at_light`. The renderer sets it per layer: high and from the front for wide shots, lower and closer for faces, from straight above for the second girl at the end, whose eyes sink into shadow. When she turns away from the camera, the renderer swings the light round with her face so her features never fall into an ugly half-shadow.

A form shadow is simply the dot product of the surface normal with that vector, cut at a threshold, so the shadow has a hard edge like a drawn one. Cast shadows need one more step, a ray, described in [ray-cast shadows](/how/four-ray-cast-shadows/).

## Why it renders clean

Because nothing in a frame depends on random light paths, every sample of a pixel returns the same value. Cycles still takes 24 samples a pixel, but only to smooth the edges between shapes. There is no denoiser and no grain to chase. The same frame rendered twice is identical, which also makes it safe to copy frames whose state has not changed.

## Read the code

The shading kit is [films/four/scene/look.py](https://github.com/apoorvdarshan/compilm/blob/main/films/four/scene/look.py) and the node helpers are in `scene/nodes.py`, which lets a material be written as ordinary Python arithmetic that becomes a node graph.
