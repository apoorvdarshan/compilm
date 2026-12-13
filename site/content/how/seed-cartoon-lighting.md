---
title: "Cartoon light in seed: two tones and a coloured shade"
description: "Every surface in seed shares one lighting model: two flat tones with a wobbling edge, a coloured shade filled by the sky, and a rim of light."
path: /how/seed-cartoon-lighting/
section: how
summary: "The single lighting model every surface in seed shares: two flat tones, a brush-like edge, coloured shade and the sun's beams in the haze."
published: 2026-12-13
updated: 2026-12-13
related: [/films/seed/, /how/seed-ink-lines/, /how/seed-sub-frame-blending/, /how/four-toon-shading-without-lights/]
faq:
  - q: "Why does the shade have colour?"
    a: "In painted backgrounds the shade is lit by the sky, never grey. seed fills the side away from the sun with sky light and tints it with the colour plan of each part of the story."
  - q: "How are the sun's beams made?"
    a: "For each pixel the shader measures how much of the air between the eye and the surface is in sunlight, using the shadow map. Air in the sun glows, so beams appear between the towers."
---

[seed](/films/seed/) looks painted rather than rendered, and most of that comes from one function shared by every surface in the film. Buildings, cars, grass and the maple all light themselves the same way, which keeps the picture consistent from the dead city to the forest.

![The young maple in orange leaf under a storm sky at dusk, between dark towers](/images/seed/still-925.jpg)

## Two flat tones

The lighting model in `src/glsl.js` has two tones: in the sun and out of it. There is no smooth gradient across a surface. The edge between the tones wobbles a little, like a brush line, instead of being geometrically perfect. A brighter band sits on the part facing the sun most directly, the highlight an illustrator would add.

## Shade with colour

Out of the sun, a surface is filled by the sky, so its shade is coloured, never grey. Thin things such as leaves let light glow through them. Surfaces that turn away from the camera catch a rim of sky light along their edge. Each part of the story has its own colour plan in `src/look.js`, so the dawn street, the storm and the forest morning each have their own shade colours.

## Two shadow maps

The sun's shadows come from two shadow maps: a sharp one close to what the shot is about and a wide one for everything else. The maps are moved by whole texels only, so shadows do not crawl as the camera moves. Clouds drifting over the ground cast their own moving shadows, and snow lies on surfaces by how much they face up, with an uneven edge.

## Light in the air

Haze is thicker near the ground and glows towards the sun. For each pixel the shader also asks how much of the air between the eye and the surface is in sunlight, sampling the wide shadow map along the way. Where the air is lit, it glows, and the sun's beams appear between the towers.

## Read the code

The lighting model, shadows, snow and haze are in [films/seed/three/src/glsl.js](https://github.com/apoorvdarshan/compilm/blob/main/films/seed/three/src/glsl.js). four solved the same problem in Blender with materials that light themselves: see [anime shading with no lights](/how/four-toon-shading-without-lights/).
