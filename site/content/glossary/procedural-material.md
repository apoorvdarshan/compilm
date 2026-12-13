---
title: "Procedural material: a glossary entry"
description: "A material whose colour and pattern are computed by a node graph or shader instead of read from painted images. How they work in the Compilm films."
path: /glossary/procedural-material/
section: glossary
summary: "A surface whose colour and pattern are computed from maths, with no painted image textures."
published: 2026-12-13
updated: 2026-12-13
related: [/how/procedural-materials/, /how/seed-ageing-a-city/, /glossary/emission-shading/]
---

A **procedural material** describes a surface with maths instead of pictures. Noise, gradients, cell patterns and arithmetic decide its colour, roughness and bumps at every point. No image texture is painted or downloaded.

## Why use them

They work at any resolution and never repeat visibly. They can change with time or story: rust can spread, a wall can darken as a lamp fails. And they live in the code, so they can be read and changed like the rest of the film.

## In the Compilm films

- Every material in [blink](/films/blink/) is a procedural node graph: see [procedural materials](/how/procedural-materials/).
- [satellite](/films/satellite/)'s Earth is noise all the way down, continents, coasts and cities: see [the Earth at true scale](/how/satellite-earth-at-true-scale/).
- [seed](/films/seed/) ages its city with shaders that grow rust, moss and snow: see [ageing a city in shaders](/how/seed-ageing-a-city/).
- [four](/films/four/)'s brushed steel lift is noise turned into streaks: see [building the lift](/how/four-the-lift-set/).

## Related terms

[Emission shading](/glossary/emission-shading/), [procedural animation](/glossary/procedural-animation/).
