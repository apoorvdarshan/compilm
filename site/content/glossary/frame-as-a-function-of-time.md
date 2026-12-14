---
title: "Frame as a function of time: a glossary entry"
description: "A film where every frame is worked out from its time alone, so any frame can be rendered on its own, in any order, with no saved state between frames."
path: /glossary/frame-as-a-function-of-time/
section: glossary
summary: "The idea that every frame of a film can be computed from its time alone, the principle behind every Compilm film so far."
published: 2026-12-13
updated: 2026-12-14
related: [/how/animation-functions-of-time/, /how/four-story-clock/, /glossary/procedural-animation/]
---

A film is built as a **function of time** when everything on screen, every position, colour and light, is computed from the frame's time and nothing else. There is no saved state carried from one frame to the next, no simulation that must run from the start.

## Why it matters

Any frame can be rendered alone, first, last or in any order. A stopped render can resume anywhere. One broken shot can be fixed and re-rendered without touching the rest. And because picture, sound and subtitles can all read the same clock, they cannot drift apart.

## In the Compilm films

- [blink](/films/blink/) moves its cursor and cameras as Python functions of time: see [animation as functions of time](/how/animation-functions-of-time/).
- [seed](/films/seed/) is a web page that can draw any of its 2,160 frames from its number: see [a film as a web page](/how/seed-frame-by-number/).
- [four](/films/four/) keeps its whole story in one file: see [one file as the film's clock](/how/four-story-clock/). Even its hair, which would usually need a simulation, is worked out from the head's motion alone: see [hair that follows through](/how/four-hair-follow-through/).

## Related terms

[Procedural animation](/glossary/procedural-animation/), [drawing on twos](/glossary/drawing-on-twos/).
