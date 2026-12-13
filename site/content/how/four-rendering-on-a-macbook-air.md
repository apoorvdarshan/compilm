---
title: "Rendering four on a fanless MacBook Air"
description: "How four's layers were rendered on an Apple M4 MacBook Air's GPU: about a second a frame, one kind of layer at a time, and copies wherever nothing changed."
path: /how/four-rendering-on-a-macbook-air/
section: how
summary: "What it took to render four on a MacBook Air: Metal in Cycles, one kind of layer at a time, and copying unchanged frames."
published: 2026-12-13
updated: 2026-12-13
related: [/how/four-layered-rendering/, /how/four-drawing-on-twos/, /how/rendering-in-cycles/, /films/four/]
faq:
  - q: "How long did four take to render?"
    a: "The full set of layers for the polished cut took 52 minutes: 1,673 renders and 1,241 copies. Fixing a flaw in the close-ups took another 493 renders in 18 minutes."
  - q: "Why render one kind of layer at a time?"
    a: "Switching between transparent and solid film made the graphics card prepare its kernels again, which cost about three seconds, more than a whole frame."
sources:
  - title: "GPU rendering, Blender Manual"
    url: https://docs.blender.org/manual/en/latest/render/cycles/gpu_rendering.html
---

[four](/films/four/) was rendered on an Apple M4 MacBook Air, a laptop with no fan. Cycles drew the layers on its graphics card through Metal, and the whole film rendered in under an hour.

![Her eyes in extreme close-up under red light, one of the slowest shots to render](/images/four/still-1380.jpg)

## About a second a frame

Because every material is emission only (see [shading with no lights](/how/four-toon-shading-without-lights/)), a frame needs samples only to smooth its edges. With 24 samples a pixel, a layer took about one second on the graphics card, about twice as fast as on the CPU. The extreme close-ups of her eyes were slower, three to five seconds, because the eye materials fill the frame.

## One kind of layer at a time

The first full render went frame by frame, rendering the mirror layer and then the main layer of each frame. It ran at about three seconds a render. The cause was the switch between transparent film, used for the main layer, and solid film, used for the mirror: each switch made Metal prepare its kernels again. The renderer was changed to plan the whole film first and then render all mirror layers, then all background layers, then the main layers. The same work ran at about a second a render.

## Copies and resuming

Drawing on twos means many layer images are identical to the one before (see [drawing on twos](/how/four-drawing-on-twos/)). The full render of the polished cut made 1,673 renders and copied 1,241 more, in 52 minutes. With `--resume`, a render that stops partway picks up where it left off, after deleting the last image of each layer in case it was half written.

## Rendering only what changed

When a flaw turned up in the frontal close-ups, only the affected layers of five shots were deleted and rendered again, 493 images in 18 minutes, and the film was recomposed and encoded in a few minutes more.

## Read the code

The renderer is [films/four/render.py](https://github.com/apoorvdarshan/compilm/blob/main/films/four/render.py): `--gpu=1` turns on Metal, `--resume=1` continues a stopped render. blink's render on the same kind of chip is described in [rendering in Cycles](/how/rendering-in-cycles/).
