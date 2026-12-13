---
title: "From Blender draft to Three.js cartoon: remaking seed"
description: "seed was first built in Blender by Claude Opus 5.5. That draft fixed its story, timing and sound; the picture was then made again from nothing as a Three.js cartoon."
path: /how/seed-from-draft-to-cartoon/
section: how
summary: "How seed's Blender draft gave the film its story, timing and sound, and why the picture was rebuilt from scratch as a cartoon in Three.js."
published: 2026-12-13
updated: 2026-12-13
related: [/films/seed/, /how/seed-frame-by-number/, /how/seed-cartoon-lighting/, /how/blender-python-film/]
faq:
  - q: "Why remake a film that already existed?"
    a: "The draft worked as a story but was path-traced in a realistic style. The finished film is drawn as a cartoon, which needed a different engine and a different way of building everything."
  - q: "What did the remake keep?"
    a: "The story, the shot timings and the sound. The cartoon keeps the draft's timing exactly, so the score and the sound effects made for the draft still fit."
---

[seed](/films/seed/) was made twice. The first version was a draft built in Blender by Claude Opus 5.5, in the same way as [blink](/films/blink/) and [satellite](/films/satellite/). The film that was released was made again from nothing, as a cartoon, in JavaScript with Three.js, by Claude Fable 5.2.

![A seedling with gold leaves in a crack in the paving, rusted cars blurred behind it](/images/seed/still-440.jpg)

## What the draft settled

A first draft is where a film's hardest decisions get made: what happens, in what order, and for how long. The Blender draft settled seed's eleven parts, from the dead street at dawn to the title, and the second each one starts. It also produced the sound: one Eleven Music score and 13 ElevenLabs sound effects placed as 18 sound events.

## Why start again

The draft was path-traced, in a realistic style. The film was to be a cartoon: two flat tones of light with a coloured shade, ink lines found from the shapes, painted skies. Rather than bend a realistic pipeline into a cartoon, the picture was rebuilt as a web page that can draw any frame from its number (see [a film as a web page](/how/seed-frame-by-number/)).

## Keeping the clock

The remake keeps the draft's timing exactly. Its clock in `src/story.js` uses the same shot boundaries, the key lands at the same moment and the tower falls on the same beat. Because of that, the draft's sound fits the new picture without changes: the cartoon is encoded with the draft's mix.

## What changed

Everything you see. The city was rebuilt with windows that go into the walls and shaders that age it. The maple was redesigned as one object grown through a thousand years. A single lighting model replaced realistic lighting, and each frame became a blend of many sub-frames.

## Read the code

The cartoon is in [films/seed/three](https://github.com/apoorvdarshan/compilm/tree/main/films/seed/three), and the Blender draft and the sound scripts are in the folder above it, [films/seed](https://github.com/apoorvdarshan/compilm/tree/main/films/seed).
