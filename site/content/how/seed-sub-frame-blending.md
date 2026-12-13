---
title: "Sub-frame blending in seed: blur, focus and smooth edges"
description: "Each frame of seed is a blend of 24 or more sub-frames. Spreading them through time and across the lens gives motion blur, soft focus and smooth edges at once."
path: /how/seed-sub-frame-blending/
section: how
summary: "How blending 24 to 48 sub-frames into each frame gives seed its motion blur, depth of field and smooth edges."
published: 2026-12-13
updated: 2026-12-13
related: [/films/seed/, /how/seed-frame-by-number/, /how/seed-ink-lines/, /how/rendering-in-cycles/]
faq:
  - q: "How many sub-frames does a frame use?"
    a: "The film was rendered with 24 a frame; the close shots ask for up to twice that."
  - q: "Why not use a motion blur effect?"
    a: "Blending real sub-frames gets blur right where effects struggle: spinning leaves, a key turning, overlapping motion. It also gives depth of field and smooth edges from the same samples."
---

A single draw of a WebGL scene is sharp everywhere and frozen in time: jagged edges, no motion blur, everything in focus. Film looks nothing like that. [seed](/films/seed/) gets its filmic look by drawing each frame many times and blending the results.

![A maple key spinning down through the gold leaves of the crown, blurred by its own motion](/images/seed/still-1880.jpg)

## Many draws per frame

Each frame of seed is the blend of several sub-frames. The film was rendered with 24 per frame, and the close shots, where blur and focus matter most, ask for up to twice that. Each sub-frame is drawn at a slightly different moment within the frame's shutter time, from a slightly different point on the lens, with the pixel grid shifted by a fraction of a pixel.

## Three effects from one trick

Spreading sub-frames through time gives motion blur: a key spinning down blurs along its real path, curves and all. Spreading them across the lens, all aimed at the focus point, gives depth of field: what is at the focus distance stays sharp and everything else blurs naturally. Shifting the pixel grid smooths every edge. One technique replaces three separate effects.

## The cost, and why it is fine

Twenty-four draws per frame is 24 times the work of a single draw. On the graphics card of an Apple M4 laptop the whole film still rendered in about half an hour, because each draw of a cartoon scene is fast. A quick preview uses four sub-frames at half size.

## Ink and blur together

The ink lines are found from the shapes in each frame and then softened where the lens is out of focus (see [ink lines](/how/seed-ink-lines/)), so lines and blur agree.

## Read the code

The blend is the first step in [films/seed/three/src/post.js](https://github.com/apoorvdarshan/compilm/blob/main/films/seed/three/src/post.js), and `render.mjs` takes the number of sub-frames as `--samples`.
