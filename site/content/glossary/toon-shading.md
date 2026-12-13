---
title: "Toon shading: a glossary entry"
description: "Toon shading draws 3D scenes in flat bands of light and shadow like hand-drawn animation. How it works, and two different ways the Compilm films do it."
path: /glossary/toon-shading/
section: glossary
summary: "Rendering 3D scenes in flat tones with hard edges, so they look drawn rather than photographed."
published: 2026-12-13
updated: 2026-12-13
related: [/how/seed-cartoon-lighting/, /how/four-toon-shading-without-lights/, /glossary/inverted-hull/]
---

**Toon shading**, also called cel shading, renders a 3D scene in a few flat tones with hard edges between them, so it looks drawn or painted rather than photographed. It is usually paired with outlines.

## How it works

Ordinary shading lets light fall off smoothly across a surface. Toon shading cuts that falloff into steps: lit, shadowed, maybe a highlight. The steps can then be coloured by hand-picked palettes rather than by physics, so shadows can be blue or plum instead of grey.

## Two ways in the Compilm films

- [seed](/films/seed/) uses one lighting model in its shaders for every surface: two flat tones, an edge that wobbles like a brush line and a coloured shade. See [cartoon light in seed](/how/seed-cartoon-lighting/).
- [four](/films/four/) does it in Blender with emission-only materials that compute a darkness and read it off a colour ramp. See [anime shading with no lights](/how/four-toon-shading-without-lights/).

## Related terms

[Emission shading](/glossary/emission-shading/), [inverted hull](/glossary/inverted-hull/), [drawing on twos](/glossary/drawing-on-twos/).
