---
title: "Layered rendering in four: one character, several passes"
description: "Because four's materials read scene-wide values, two poses of one character can't share a render. Each shot is built from layers and composited with ffmpeg."
path: /how/four-layered-rendering/
section: how
summary: "Each shot of four is made of separate renders of the one character, a holdout hole for the mirror, and an ffmpeg recipe that stacks them."
published: 2026-12-13
updated: 2026-12-13
related: [/how/four-the-mirror/, /how/four-drawing-on-twos/, /how/four-rendering-on-a-macbook-air/, /films/four/]
faq:
  - q: "Why not put two characters in one scene?"
    a: "Her face is driven by values stored on the scene, such as where her eyes look and how open they are. Two copies in one render would share them, so each pose is rendered on its own."
  - q: "What composites the layers?"
    a: "ffmpeg, from a recipe per shot written in story.py. A layer can be flipped, blurred and tinted before it is stacked."
sources:
  - title: "Holdout node, Blender Manual"
    url: https://docs.blender.org/manual/en/latest/render/shader_nodes/shader/holdout.html
  - title: "overlay filter, FFmpeg Filters Documentation"
    url: https://ffmpeg.org/ffmpeg-filters.html#overlay-1
---

Most shots in [four](/films/four/) show the girl twice: once in the lift and once in the mirror. The ending shows her three times. Yet there is only one character in the scene. Each appearance is its own render, and the shot is assembled afterwards.

![Two copies of the girl side by side in the mirror under red light, each one a separate render](/images/four/still-1300.jpg)

## Why layers

The face materials read values stored on the scene: where the eyes look, how wide they are, how far the lids close. That keeps the face cheap and exact, but it means two poses cannot share one render. So `story.layers(frame)` returns a list of layers for every frame. Each layer has a name, a camera, a pose (or none), the parts of the lift to show, and whether to render on transparent film.

A typical shot has two: `mir`, what the mirror shows, and `main`, the picture itself. The final scene has three: an empty background, the reflection and the second girl. Close-ups have a separate background layer so the wall behind her can be thrown out of focus.

## A hole for the glass

The main layer is rendered with transparent film, and the mirror's glass uses a holdout material, which leaves that area empty. When the layers are stacked, the mirror layer shows through exactly where the glass is, and her body still covers it where she stands in front.

## The recipe

`RECIPES` in `story.py` says, for each shot, which layers to stack from the bottom up and what to do to each first. The mirror layer is flipped, blurred by a little over a pixel and tinted cooler: `hflip,gblur=sigma=1.3` and a channel mix. Background layers in close-ups get a strong blur. `compose.py` turns a recipe into one ffmpeg command per shot with a chain of `overlay` filters, then finishes the frame: camera moves, grade, glow, vignette and grain.

## Rendering the layers

The renderer renders one kind of layer at a time across the whole film rather than one frame at a time, because switching between solid and transparent film makes the graphics card prepare its kernels again. More on that in [rendering on a MacBook Air](/how/four-rendering-on-a-macbook-air/).

## Read the code

See `layers` and `RECIPES` in [scene/story.py](https://github.com/apoorvdarshan/compilm/blob/main/films/four/scene/story.py) and the compositor in [compose.py](https://github.com/apoorvdarshan/compilm/blob/main/films/four/compose.py).
