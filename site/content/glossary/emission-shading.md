---
title: "Emission shading: a glossary entry"
description: "Emission-only shading means a surface gives off its own computed colour and nothing lights it. Why four uses it for clean, noise-free anime frames."
path: /glossary/emission-shading/
section: glossary
summary: "Surfaces that give off their own computed colour instead of being lit, used by four for noise-free anime shading."
published: 2026-12-13
updated: 2026-12-13
related: [/how/four-toon-shading-without-lights/, /glossary/toon-shading/, /how/four-rendering-on-a-macbook-air/]
---

**Emission shading** means a material emits its own colour instead of reflecting light from lamps. In a path tracer such as Blender's Cycles, an emission-only material returns the same value on every sample, so a frame has no lighting noise at all.

## Faking light with emission

If nothing is lit, where does shading come from? The material computes it. It compares its surface direction with a chosen light direction, fires a ray to check for shadow, and turns the result into a colour. The picture looks lit, but every tone was decided by the material.

## Why it suits anime

Anime shading uses a few flat tones with hard edges. Emission shading gives exactly that, with no grain to clean up and no denoiser smearing the edges. It also renders fast, which mattered for rendering [four](/films/four/) on a fanless laptop.

## In the Compilm films

[four](/films/four/) uses it for every surface: see [anime shading with no lights](/how/four-toon-shading-without-lights/), [ray-cast shadows](/how/four-ray-cast-shadows/) and [colour ramps per material](/how/four-colour-ramps/).

## Related terms

[Toon shading](/glossary/toon-shading/), [inverted hull](/glossary/inverted-hull/).
