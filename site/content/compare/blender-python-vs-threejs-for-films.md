---
title: "Blender vs Three.js: which to use for films and animation"
description: "Blender for realistic light, Three.js for a stylised look or a film that plays live in a browser. A side-by-side from four films made with both."
path: /compare/blender-python-vs-threejs-for-films/
section: compare
h1: "Blender vs Three.js for films"
summary: "What Blender with Python and Three.js each do well for films made in code, from blink, satellite, seed and four."
published: 2026-12-13
updated: 2026-12-30
related: [/how/seed-frame-by-number/, /how/blender-python-film/, /how/four-toon-shading-without-lights/]
sources:
  - title: "Blender Python API documentation"
    url: https://docs.blender.org/api/current/
  - title: "three.js documentation"
    url: https://threejs.org/docs/
---

**Short answer:** use Blender when you want realistic light, reflections and depth of field in a finished video. Use Three.js when you want a designed, stylised look, or when the scene has to run live or react to people on a web page. They also work together: Blender can export a model as glTF, and Three.js can load it.

Compilm has built films with two very different engines. [blink](/films/blink/), [satellite](/films/satellite/) and [four](/films/four/) are Python scripts that drive Blender and render in Cycles. [seed](/films/seed/) is JavaScript with Three.js, drawn in a browser. Here is what each was like to make films with.

## Side by side

| | Blender + Python | Three.js in a browser |
|---|---|---|
| Rendering | Cycles path tracer (or emission-only shading) | WebGL rasterising on the graphics card |
| Realistic light | Built in: global illumination, depth of field | Has to be designed: shadow maps, haze, sub-frames |
| Stylised looks | Possible with custom node graphs | Natural: you write the lighting function |
| Speed per frame | blink about 7 s, four about 1 s | seed about 1 s with 24 sub-frames |
| Watching live | No, frames must render | Yes, the page plays the film |
| Tooling | Node graphs built from Python | Plain JavaScript and GLSL |

The main difference is what you end up with. Blender is a full 3D program: you model, animate and render in it, and the result is images or video. Three.js is a JavaScript library: you write code that draws 3D in a browser, and the result is a web page, which you can also record frame by frame.

## Where Blender shines

Physically based light. satellite's Earth with its atmosphere computed per ray, blink's city at night with motion blur and bokeh: Cycles does the hard part. Python scripts can build anything Blender can, and node graphs give fine control over materials.

## Where Three.js shines

Full control of the look and fast iteration. seed's cartoon light is one function every surface shares, and the page can play the film in real time while it is being made. See [a film as a web page](/how/seed-frame-by-number/).

## Stylised in Blender anyway

four shows Blender can do flat anime too, by giving up its lighting: every material is emission only and computes its own light. See [anime shading with no lights](/how/four-toon-shading-without-lights/).

## Choosing

Realistic light and complex optics point to Blender. A designed, stylised look, fast iteration or a film that should also run live in a page point to Three.js. Both produce code you can read and change.
