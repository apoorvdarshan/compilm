---
title: "satellite: an 86-second film made entirely in code"
description: "The Earth's lights go out, one country after another, and one satellite is left listening. 86 seconds, built in Python with Blender by Claude Opus 5.5."
path: /films/satellite/
section: films
h1: "satellite"
summary: "The Earth's lights go out and one satellite is left listening: 86 seconds, made entirely in code by Claude Opus 5.5 in Python with Blender."
published: 2026-12-11
updated: 2026-12-21
related: [/films/seed/, /films/blink/, /how/blender-python-film/, /how/rendering-in-cycles/, /work/launch-film/]
video: k1YNxWAPgLI
released: "2026-12-11T08:11:51Z"
uploaded: "2026-12-21T07:53:19Z"
duration: PT1M26S
image: /images/satellite-1920.jpg
alt: "A communications satellite with two long solar wings hangs over the dark Earth, with a thin green line of airglow along the horizon."
length: "86 seconds"
model: "Claude Opus 5.5"
language: "Python"
stack: "Blender 5.3 and Cycles; ffmpeg; ElevenLabs for sound"
code: https://github.com/apoorvdarshan/compilm/tree/main/films/satellite
synopsis: "A communications satellite hangs over the night side of the Earth, listening to the world's radio voices. Then the lights go out, one country after another, until it is alone. It keeps searching. In the dark, far below, one light comes on."
credit: "Made entirely in code by Claude Opus 5.5, directed by Apoorv Darshan. Sound by ElevenLabs."
faq:
  - q: "Who made satellite?"
    a: "satellite was made entirely in code by Claude Opus 5.5 and directed by Apoorv Darshan. Nothing in it was modelled, painted or keyframed by hand."
  - q: "What is satellite made with?"
    a: "Python driving Blender 5.3. Cycles path-traces every frame, ffmpeg mixes the sound and encodes the film, and the sound itself comes from ElevenLabs."
  - q: "How long did satellite take to render?"
    a: "About 6 seconds a frame in Cycles on the GPU of an Apple M4 laptop, which comes to 3 hours 23 minutes for all 2,064 frames."
  - q: "Is the Earth a photograph?"
    a: "No. The continents come from warped noise, the city lights are thousands of separate points whose density follows towns, coasts and highways, and the atmosphere is computed for every camera ray."
  - q: "Where does the sound come from?"
    a: "The score is one Eleven Music composition planned section by section, and the nine sound effects come from the ElevenLabs sound effects API. The build writes a cue sheet, and a script places all 49 sound events on their frames."
---

satellite is the second Compilm film: 86 seconds about the last thing still listening. It was made entirely in code by Claude Opus 5.5 and directed by Apoorv Darshan. Nothing in it was modelled, painted or keyframed by hand. About 2,000 lines of Python build the Earth, the satellite and every camera move in Blender 5.3, and each of its 2,064 frames was rendered on its own.

## The story

A gold-wrapped communications satellite hangs over the night side of the Earth, its dish turned down to the cities, the world's radio voices coming up through it. Then the lights go out, one country after another, until the last city under the horizon flickers and dies.

The satellite is alone. It keeps working, keeps searching, until it passes into the Earth's shadow. In the dark, far below, one light comes on.

## Stills

![The satellite's dish and gold foil close up, above the dark Earth](/images/satellite/still-400.jpg)

![City lights on the night side of the Earth, seen from the satellite](/images/satellite/still-600.jpg)

![The satellite lit orange by the last of the sun, above a green line of airglow](/images/satellite/still-1681.jpg)

## Credits

- Made entirely in code by Claude Opus 5.5
- Directed by Apoorv Darshan
- Score: one Eleven Music composition, planned section by section
- Sound effects: nine effects from the ElevenLabs sound effects API
- Typeface: JetBrains Mono, used under the SIL Open Font License
- A Compilm film

## Technical facts

| Detail | satellite |
|---|---|
| Made by | Claude Opus 5.5, directed by Apoorv Darshan |
| Language | Python |
| Tech stack | Blender 5.3 driven by Python; Cycles for rendering; ffmpeg for the mix and the encode; ElevenLabs for the sound |
| Length | 86 seconds at 24 fps, 2,064 frames |
| Resolution | 1920×818 (2.35:1) |
| Code | About 2,000 lines of Python |
| The Earth | True scale, 400 km below the satellite, with continents from warped noise and thousands of separate city lights |
| Atmosphere | Computed for every camera ray, with a thin green airglow layer at 95 km |
| Downloaded assets | One font, JetBrains Mono |
| Renderer | Cycles on the GPU of an Apple M4 laptop, AgX colour |
| Render time | About 6 seconds a frame, 3 hours 23 minutes for the whole film |
| Sound | One score and nine sound effects, placed as 49 sound events |

## How it was made

Like [blink](/films/blink/), satellite is [Python driving Blender](/how/blender-python-film/). The code builds a planet at true scale 400 km below the satellite. The continents come from warped noise. The city lights are thousands of separate points whose density follows towns, coasts and wandering highways, and every town's lights carry the moment their grid fails: a wave out from the first city, an offset for each region, and a flicker as the dark arrives.

The atmosphere is computed from the geometry of every camera ray, including the thin green airglow that stands over the night horizon. The Earth turns under the satellite at the true orbital rate, and the colour of the sunset in the last act comes from the height at which the sunlight grazes the air.

The satellite is built the same way: a bus in gold and silver blanket, mirror-tiled radiators, two solar wings that turn to the sun, a dish on a boom. Cycles then path-traces each frame ([rendering in Cycles](/how/rendering-in-cycles/)). The score was [planned section by section against the edit](/how/scoring-with-eleven-music/), and the build writes [a cue sheet](/how/sound-cue-sheet/) that places every sound on its frame.

## Watch it and read the code

- [Watch satellite on YouTube](https://youtu.be/k1YNxWAPgLI)
- [Read the code on GitHub](https://github.com/apoorvdarshan/compilm/tree/main/films/satellite)

To build the film yourself you need Blender 5.3 and ffmpeg, and the sound needs an ElevenLabs API key. The README in the film's folder lists every command. If you want to start somewhere, `scene/earth.py` builds the planet, `scene/satellite.py` the satellite and `scene/story.py` holds the film's clock.