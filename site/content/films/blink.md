---
title: "blink: an 84-second short film made entirely in code"
description: "The first Compilm film: a terminal cursor escapes the laptop for one night. 84 seconds, every frame rendered from Python. Watch it and read the code."
path: /films/blink/
section: films
h1: "blink"
summary: "A terminal cursor escapes the laptop for one night: 84 seconds, made entirely in code by Claude Opus 5.5 in Python with Blender."
published: 2026-12-09
updated: 2026-12-21
related: [/how/blender-python-film/, /how/cameras-in-code/, /how/rendering-in-cycles/, /blog/introducing-compilm-and-blink/, /work/launch-film/]
video: KIlTt6RtLVk
released: "2026-12-09T12:01:34Z"
uploaded: "2026-12-21T07:53:19Z"
duration: PT1M24S
image: /images/blink-1920.jpg
alt: "A glowing white cursor stands on top of a laptop lid at night, with city lights blurred behind a rainy window."
length: "84 seconds"
model: "Claude Opus 5.5"
language: "Python"
stack: "Blender 5.3 and Cycles; ffmpeg; ElevenLabs for sound"
code: https://github.com/apoorvdarshan/compilm/tree/main/films/blink
synopsis: "A terminal cursor waits for its programmer to go to bed. Then it pushes out of the laptop screen, explores the desk, squeezes out under the window, flies over the city at night and races home before dawn."
credit: "Made entirely in code by Claude Opus 5.5, directed by Apoorv Darshan. Sound by ElevenLabs."
faq:
  - q: "Who made blink?"
    a: "blink was made entirely in code by Claude Opus 5.5 and directed by Apoorv Darshan. Nothing in it was modelled, painted or keyframed by hand."
  - q: "How long did blink take to render?"
    a: "About 7 seconds a frame in Cycles on the GPU of an Apple M4 laptop, which comes to just under four hours for all 2,016 frames."
  - q: "Were any images, textures or 3D models downloaded?"
    a: "No. Every object is built by the code and every material is a procedural node graph, with no image textures. The only downloaded asset is the font, JetBrains Mono."
  - q: "Can I render blink myself?"
    a: "Yes. The code is MIT licensed and on GitHub. Building it takes Blender 5.3 and ffmpeg, plus an ElevenLabs API key for the sound."
  - q: "Where does the sound come from?"
    a: "The score is one Eleven Music composition planned section by section, and the 46 sound effects come from the ElevenLabs sound effects API. A script places all 71 sound events on their frames."
---

blink is the first Compilm film: 84 seconds about a terminal cursor that gets one night away from the screen. It was made entirely in code by Claude Opus 5.5 and directed by Apoorv Darshan. Nothing in it was modelled, painted or keyframed by hand. About 2,700 lines of Python build the room, the city and every camera move in Blender 5.3, about 300 more make the sound, and each of its 2,016 frames was rendered on its own.

## The story

A terminal cursor waits for its programmer to go to bed. Then it pushes out of the laptop screen, explores the desk, squeezes out under the window, flies over the city at night and races home before dawn. When the programmer comes back and types `git status`, something new is there.

There is no dialogue. The cursor is a small glowing block, and it acts through how it moves and a few electronic chirps: it hops, leans in, freezes and stretches.

## Stills

![The glowing cursor on top of the laptop lid, with city lights behind the rainy window](/images/blink/still-901.jpg)

![The cursor meets its reflection in a coffee mug](/images/blink/still-589.jpg)

![A pencil rolls towards the edge of the desk](/images/blink/still-683.jpg)

## Credits

- Made entirely in code by Claude Opus 5.5
- Directed by Apoorv Darshan
- Score: one Eleven Music composition, planned section by section
- Sound effects: 46 effects from the ElevenLabs sound effects API
- Typeface: JetBrains Mono, used under the SIL Open Font License
- A Compilm film

## Technical facts

| Detail | blink |
|---|---|
| Made by | Claude Opus 5.5, directed by Apoorv Darshan |
| Language | Python |
| Tech stack | Blender 5.3 driven by Python; Cycles and OpenImageDenoise for rendering; ffmpeg for the mix and the encode; ElevenLabs for the sound |
| Length | 84 seconds at 24 fps, 2,016 frames |
| Resolution | 1920×818 (2.35:1) |
| Code | About 3,000 lines of Python: about 2,700 for the picture in Blender 5.3, about 300 for the sound |
| Shots | 20, each with its own camera; 19 pull their own focus |
| Materials | Procedural node graphs only, no image textures |
| Downloaded assets | One font, JetBrains Mono |
| Renderer | Cycles on the GPU of an Apple M4 laptop |
| Sampling | 20 samples with adaptive sampling, denoised with OpenImageDenoise |
| Look | AgX colour, motion blur, lens bloom in the compositor |
| Render time | About 7 seconds a frame, just under four hours for the whole film |
| Sound | One score and 46 sound effects, placed as 71 sound events |
| Code licence | MIT |

## How it was made

The code builds everything on screen: the laptop with its backlit keyboard, the desk, the mug, rain on the window, and a city with lit windows, wet streets and cars. The overall structure is explained in [making a film with Blender and Python](/how/blender-python-film/), and two of the biggest pieces have their own pages: [the laptop](/how/the-laptop-in-code/) and [the city](/how/building-a-city-in-code/). The wood, plaster, aluminium and asphalt are all [procedural materials](/how/procedural-materials/), built from node graphs rather than photographs.

Every move is [a function of time](/how/animation-functions-of-time/). Given a moment in the film, the code works out where the cursor, the pencil and the cars should be, and writes the answer as keyframes. Each shot's camera does the same for its position, lens and focus distance, which is how [the cameras pull their own focus](/how/cameras-in-code/).

Cycles then path-traces each frame ([rendering in Cycles](/how/rendering-in-cycles/)). The score was [planned section by section against the edit](/how/scoring-with-eleven-music/). The Blender build also writes a cue sheet, and `audio/mix.py` uses it to place all 71 sound events on their frames with ffmpeg and normalise the loudness ([the sound cue sheet](/how/sound-cue-sheet/)). Last, the frames and the mix are [encoded into the final video](/how/encoding-for-social/).

## Watch it and read the code

- [Watch blink on YouTube](https://youtu.be/KIlTt6RtLVk)
- [Read the code on GitHub](https://github.com/apoorvdarshan/compilm/tree/main/films/blink)

The code is MIT licensed. To build the film yourself you need Blender 5.3 and ffmpeg, and the sound needs an ElevenLabs API key. The README in the film's folder lists every command, from building the scene to the final encode. If you want to start somewhere, `scene/anim.py` holds the timeline and the choreography, `scene/shots.py` the cameras and `scene/materials.py` every material.
