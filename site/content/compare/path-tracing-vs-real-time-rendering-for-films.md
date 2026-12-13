---
title: "Path tracing vs real-time rendering for short films"
description: "blink and satellite were path-traced in Cycles; seed was drawn in real time with WebGL. How the two ways of rendering differ in look, noise, speed and effort."
path: /compare/path-tracing-vs-real-time-rendering-for-films/
section: compare
h1: "Path tracing vs real-time rendering"
summary: "How path tracing and real-time rendering differ for a short film, from rendering blink, satellite and seed."
published: 2026-12-13
updated: 2026-12-13
related: [/how/rendering-in-cycles/, /how/seed-sub-frame-blending/, /compare/blender-python-vs-threejs-for-films/]
sources:
  - title: "Cycles, Blender Manual"
    url: https://docs.blender.org/manual/en/latest/render/cycles/introduction.html
---

A path tracer follows rays of light as they bounce around a scene. A real-time renderer draws triangles with lighting rules fast enough to play live. Compilm has rendered films both ways, which makes the trade-offs concrete.

## Side by side

| | Path tracing (Cycles) | Real time (WebGL) |
|---|---|---|
| Light | Bounces, soft shadows, reflections come naturally | Each effect designed and approximated |
| Noise | Present; needs samples and denoising | None |
| Time per frame | Seconds | Milliseconds per draw |
| Motion blur and focus | Built in | Built from blended sub-frames |
| Best for | Realism | Designed, stylised looks |

## What the films took

[blink](/films/blink/) rendered in Cycles at 20 samples with adaptive sampling and denoising, about 7 seconds a frame, just under four hours for 2,016 frames. [satellite](/films/satellite/) took about 6 seconds a frame, 3 hours 23 minutes. [seed](/films/seed/) was drawn in WebGL, each frame a blend of 24 to 48 sub-frames, about half an hour for all 2,160 frames. All three ran on an Apple M4 laptop.

## The middle way

[four](/films/four/) renders in Cycles but uses no lights: every material computes its own flat light, so frames have no noise and take about a second. See [anime shading with no lights](/how/four-toon-shading-without-lights/).

## Effort

Path tracing gives realistic light for free but costs render time. Real time costs design effort: shadow maps that do not crawl, haze with light beams, motion blur from sub-frames. See [cartoon light in seed](/how/seed-cartoon-lighting/) and [sub-frame blending](/how/seed-sub-frame-blending/).

## Choosing

Choose by the look. Realism favours path tracing; a drawn or graphic style favours real time or emission-only shading, both of which are far faster to render.
