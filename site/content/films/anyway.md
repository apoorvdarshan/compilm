---
title: "…anyway: a 21-second anime meme film made in Three.js"
description: "A giant ape powers up like an anime hero, and a bored giant lizard flicks him out to sea. 21 vertical seconds, drawn in code with Three.js."
path: /films/anyway/
section: films
h1: "…anyway"
summary: "A giant ape powers up like an anime hero, and a bored giant lizard ends it with one flick of its tail: 21 vertical seconds, made entirely in code by Claude Opus 5.5 in JavaScript with Three.js."
vertical: true                     # 9:16: a vertical player, and the stills side by side
published: 2026-12-13
updated: 2026-12-21
related: [/how/anyway-agents-in-parallel/, /films/seed/, /films/four/, /work/teaser/]
video: zEweAdBwwMc
short: true
released: "2026-12-13T14:32:34Z"
uploaded: "2026-12-21T07:53:22Z"
duration: PT22S
image: /images/anyway-1920.jpg
alt: "Over a seaside town at sunset, the giant ape screams inside a towering gold aura full of lightning and flying debris, while a bored mint-green giant lizard stands beside him."
length: "21 seconds"
model: "Claude Opus 5.5"
language: "JavaScript and GLSL"
stack: "Three.js on WebGL, drawn in headless Chrome; ffmpeg; ElevenLabs for the voice, music and sound"
code: https://github.com/apoorvdarshan/compilm/tree/main/films/anyway
synopsis: "A meteor hits a giant ape on a seaside promenade at sunset. A crystal takes hold, he screams, his hair turns gold and the town starts to float. Then a bored giant lizard flicks him out to sea with its tail and says only: \"…anyway.\""
credit: "Made entirely in code by Claude Opus 5.5, directed by Apoorv Darshan. Sound by ElevenLabs."
faq:
  - q: "Who made …anyway?"
    a: "…anyway was made entirely in code by Claude Opus 5.5, working as 82 AI agents in parallel, and directed by Apoorv Darshan. The voice, the score and the sound effects come from ElevenLabs."
  - q: "What is …anyway made with?"
    a: "JavaScript and GLSL with Three.js. The film is a web page that can draw any frame from its number: Chrome draws each frame on the graphics card without a window, and ffmpeg joins the frames with the sound. The only downloads are CC0 textures from Poly Haven, open-licence fonts and the Three.js library."
  - q: "How can 82 AI agents make one film?"
    a: "Most of the agents owned one piece of the film in its own file, such as the sky, the sea, the ape, the aura or the cameras, and the rest checked the work. A written contract and one clock file told every piece how big things are, where they stand and when each beat happens, so the pieces fit when they meet. The whole story is in [one film, 82 agents](/how/anyway-agents-in-parallel/)."
  - q: "Are the ape and the lizard from another film?"
    a: "No. Both are original designs made for this film and built in code, and neither has a name. The film plays with giant-monster trailers and anime power-ups, but it borrows no character or design."
  - q: "How long does …anyway take to render?"
    a: "On the Apple M4 MacBook Air it was made on, a frame at 1080×1920 with its four sub-frames takes about half a second to draw, measured shot by shot while other agents were rendering too. The budget every piece was held to was about 3 seconds a frame."
---

…anyway is the fifth Compilm film and the first vertical one: 21 seconds at 1080×1920, and a joke. It was made entirely in code by Claude Opus 5.5 and directed by Apoorv Darshan. Nothing in it was modelled, painted or keyframed by hand. JavaScript builds a seaside town, a giant ape and a giant lizard with Three.js, and each of its 630 frames is drawn on its own from its number. 82 AI agents built it in parallel, most of them owning a single piece of the film.

## The story

A summer evening in a seaside town in Japan. A cyan meteor streaks over the roofs of a narrow lane and hits a giant ape in the shoulder. A crystal glows in his shoulder, cyan veins crawl up his neck and his eyes go blank white.

He starts to scream. A golden aura bursts out of him, the ground cracks, and cars and rocks float up into the air. Lightning strikes around him, and his hair spikes up and turns gold in a huge flash. The power-up fills the whole town.

At the edge of the frame, a giant lizard has been standing there the whole time, bored. It glances at the camera and flicks its tail, once. The ape tumbles out to sea, shrinks to a twinkle and splashes down far away. Everything that was floating falls back down, and a little house lands upside down. Close on the lizard, deadpan: "…anyway." Then it wanders off.

That one word is the only line in the film.

## Stills

![A wet lane in a seaside town at sunset, under tangled power lines, as a cyan meteor streaks down toward the giant ape standing over the rooftops at its end](/images/anyway/still-58.jpg)
![Close on the giant ape: a cyan crystal juts from his shoulder, glowing veins spread across his face and his eyes have gone blank white](/images/anyway/still-109.jpg)
![The ape screaming inside a towering gold aura with lightning and floating debris over the town, a power meter at 91 percent, and the bored lizard standing at the edge of the frame](/images/anyway/still-316.jpg)
![Looking up at the giant lizard as it glances sideways at the camera with half-shut eyes, the power meter at 99 percent](/images/anyway/still-364.jpg)
![The lizard in front of the sea at sunset, eyes half shut, above the subtitle "…anyway."](/images/anyway/still-517.jpg)

## Credits

- Made entirely in code by Claude Opus 5.5
- Directed by Apoorv Darshan
- Built by 82 AI agents working in parallel, most of them on one piece of the film each
- Voice: the line "…anyway." in an ElevenLabs voice (Eleven v4)
- Score: one Eleven Music composition, planned section by section
- Sound effects: 27 effects from the ElevenLabs sound effects API
- Textures: 10 surfaces from [Poly Haven](https://polyhaven.com), under CC0
- Typefaces: Dela Gothic One, Chakra Petch, Outfit and JetBrains Mono, used under the SIL Open Font License
- A Compilm film

## Technical facts

| Detail | …anyway |
|---|---|
| Made by | Claude Opus 5.5, as 82 AI agents working in parallel, directed by Apoorv Darshan |
| Language | JavaScript and GLSL |
| Tech stack | Three.js 0.187 on WebGL 2, drawn in headless Chrome driven by Playwright; ffmpeg for the sound and the encode; ElevenLabs for the voice, score and sound effects |
| Length | 21 seconds at 30 fps, 630 frames |
| Resolution | 1080×1920 (9:16, vertical) |
| Shots | 8 and an end card, each camera composed for the vertical frame |
| Dialogue | One line: "…anyway." |
| The world | A seaside town laid out in metres around a 60-metre ape and a 64-metre lizard with a 78-metre tail, the sea running out to a horizon 20 km away |
| Characters | Original designs: signed-distance shapes meshed once with surface nets, skinned to a bone rig and posed from the film time; one cel shader with a coloured shade, a warm rim from the low sun and ink outlines |
| Effects | The meteor, a hard-edged flame aura, lightning, floating debris, dust, shock rings and speed trails at the hit, the twinkle and the splash, and an anime layer drawn on twos: focus lines, zoom punches, flashes and four impact frames |
| Sub-frames | 4 blended into each frame over a 180° shutter, for motion blur |
| Agents | 82 in parallel, most of them owning one file; some pieces built in up to four separate takes; review agents that only checked |
| Downloaded assets | 10 CC0 textures from Poly Haven, four fonts under the SIL Open Font License and the Three.js library |
| Render time | About half a second a frame at 1080×1920 with 4 sub-frames, measured shot by shot on an Apple M4 MacBook Air |
| Sound | One spoken line, one score and 27 sound effects, placed as 42 sound events and mastered to -14 LUFS |

## How it was made

One file, `src/story.js`, is the film's clock. It holds the time of every beat (the meteor hits at 2.15 seconds, the hair turns gold at 8.4, the tail lands at 12.6), the eight shots and the end card, where everything stands in metres, and a function that turns any moment into the state of the story: how far the meteor has come, how strong the aura is, how gold the hair has turned, what the power meter on screen reads. Every part of the film reads it, the sound mix too, so a beat that moves takes its picture and its sound with it.

82 AI agents built the film in parallel. Most of them owned one piece in its own file: the sky, the sea, the shore, the town, the lane, the trees, the townsfolk and birds, the vehicles, the two monsters, each effect, the cameras, the grade and the lettering. A written contract gave them all the same rules: how big everything is, where the sun sits, how bright the light is, and that every piece must be a pure function of film time, so that frames can be drawn in any order. Several pieces were built more than once by agents who could not see each other's work, and the best take was kept: the film uses the second take of the lizard and the first take of everything else. Other agents built nothing and only checked. How that worked is on its own page: [one film, 82 agents](/how/anyway-agents-in-parallel/).

The look is an anime feature at magic hour: a painted sky with towering cumulus, wet streets that mirror the lamps, cel-shaded monsters with ink outlines and a warm rim from the low sun, and hard-edged 2D effects on top. The sky is one shader that ray-traces its clouds for every pixel. The sea reflects the town because the scene is drawn a second time from a mirrored camera. The town comes from a seeded generator, with one shader drawing every building's windows, balconies, shop fronts and signs. Far off, four ridgelines grow paler with distance like the layers of an anime background, and an airliner, a blimp and flocks of birds cross the sky. Asphalt, sand, concrete, plaster, cedar planks, soil and rock use free CC0 textures from Poly Haven.

The film is a web page. `render.mjs` opens it in Chrome through Playwright, with no window, and asks for one frame at a time; each frame is a blend of four sub-frames, which gives the motion blur. `tools/render.mjs` shares the film between four Chrome processes, skips frames already drawn and draws again any that went missing. ffmpeg joins the 630 frames with the mix.

## Watch it and read the code

- [Watch …anyway on YouTube](https://www.youtube.com/shorts/zEweAdBwwMc)
- [Read the code on GitHub](https://github.com/apoorvdarshan/compilm/tree/main/films/anyway)

To draw the film yourself you need Node.js, Google Chrome and ffmpeg. The README in the film's folder lists the commands. If you want to start somewhere, `src/story.js` holds the film's clock, `CONTRACT.md` the rules every agent worked to and `src/film.js` how the pieces become a frame.
