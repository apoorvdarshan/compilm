---
title: "Rendering short films on a laptop"
description: "All four Compilm films rendered on Apple M4 laptops, from four hours for blink to under an hour for four. What made each fast or slow, and what we learned."
path: /blog/rendering-films-on-a-laptop/
section: blog
summary: "How long each Compilm film took to render on a laptop, and what made the difference."
published: 2026-12-13
updated: 2026-12-13
related: [/how/rendering-in-cycles/, /how/four-rendering-on-a-macbook-air/, /compare/path-tracing-vs-real-time-rendering-for-films/]
---

No Compilm film has needed a render farm. All four were rendered on Apple M4 laptops. How long each took depended far more on how it was made than on the machine.

## The times

| Film | Frames | Method | Render time |
|---|---|---|---|
| [blink](/films/blink/) | 2,016 | Path-traced in Cycles, about 7 s a frame | just under 4 hours |
| [satellite](/films/satellite/) | 2,064 | Path-traced in Cycles, about 6 s a frame | 3 hours 23 minutes |
| [seed](/films/seed/) | 2,160 | WebGL in Chrome, 24 to 48 sub-frames a frame | about half an hour |
| [four](/films/four/) | 1,440 | Emission-only Cycles, layers, about 1 s a render | 52 minutes for all layers |

## What makes path tracing slow

A path tracer follows light as it bounces, which needs many samples per pixel and a denoiser to clean up what is left. blink used 20 samples with adaptive sampling and denoising. The look is realistic, and every frame costs seconds. See [rendering in Cycles](/how/rendering-in-cycles/).

## What makes the others fast

seed draws each frame on the graphics card with designed lighting, so even 24 draws per frame are quick. four uses Cycles but no lights: every material computes its own flat colour, so a frame needs samples only for its edges. See [rendering four on a MacBook Air](/how/four-rendering-on-a-macbook-air/).

## Small things that mattered

four's render tripled in speed when the renderer stopped switching between transparent and solid film on every frame. Drawing on twos meant 1,241 frames of four's layers were copies, not renders. Every renderer can resume after a stop, so a long render never has to start over.

## Why it matters for clients

A film that renders in hours on one laptop can be changed and rendered again within a delivery window. That is part of why the packages have fixed times: see [the packages](/work/#packages).
