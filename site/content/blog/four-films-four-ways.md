---
title: "Four films, four ways of making a film in code"
description: "blink, satellite, seed and four were each made in code differently: path-traced Blender, a planet at true scale, a Three.js cartoon and emission-only anime."
path: /blog/four-films-four-ways/
section: blog
summary: "How each of the four Compilm films so far was built differently in code, and what each method was good for."
published: 2026-12-13
updated: 2026-12-13
related: [/compare/blender-python-vs-threejs-for-films/, /compare/path-tracing-vs-real-time-rendering-for-films/, /films/]
---

Compilm has released four films, and each was made in code in a different way. Here is what each method was, and what it was good for.

## blink: realistic light in Blender

[blink](/films/blink/) is about 3,000 lines of Python that build a desk, a laptop and a city at night in Blender, with every material a procedural node graph. It was path-traced in Cycles with motion blur and lens bloom, about 7 seconds a frame. The method suited a realistic world at night: light from screens, rain on a window, bokeh. See [how blink is built](/how/blender-python-film/).

## satellite: a planet at true scale

[satellite](/films/satellite/) used the same engine for a much larger subject: an Earth built at true scale 400 km below the camera, with an atmosphere computed per ray and thousands of city lights that go out region by region. See [the Earth at true scale](/how/satellite-earth-at-true-scale/).

## seed: a cartoon in a browser

[seed](/films/seed/) left Blender for Three.js. The film is a web page that draws any frame from its number, with one cartoon lighting model shared by every surface and each frame blended from many sub-frames. It rendered in about half an hour. See [a film as a web page](/how/seed-frame-by-number/).

## four: anime with no lights

[four](/films/four/) came back to Blender but gave up its lighting entirely. Every material computes its own flat light, so frames have no noise and render in about a second. A character acts, speaks Japanese and argues with her own reflection. See [anime shading with no lights](/how/four-toon-shading-without-lights/).

## What stayed the same

In all four, every frame is a function of its time, the whole film lives in readable code, and nothing was modelled, painted or keyframed by hand. The sound in each comes from ElevenLabs and is placed by code on the film's own clock.

## Choosing a method

The method follows the look. Realistic light points to path tracing; a drawn look points to real-time or emission-only shading. The comparisons are in [Blender with Python vs Three.js](/compare/blender-python-vs-threejs-for-films/) and [path tracing vs real-time rendering](/compare/path-tracing-vs-real-time-rendering-for-films/).
