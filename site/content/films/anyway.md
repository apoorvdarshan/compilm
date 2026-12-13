---
# DRAFT of the page for …anyway. While `draft: true` is set the build leaves this file out of the site entirely (no page,
# no home page slot, no hub card, no sitemap entry). Once it is removed, the build refuses to publish the page while any
# TODO, {MODEL} or {YOUTUBE_ID} is left (scripts/build.mjs). So: fill every TODO, delete each TODO comment, then delete
# the `draft: true` line, together with the one in content/how/anyway-agents-in-parallel.md (each page links to the other).
title: "…anyway: a 21-second anime meme film made in Three.js"
description: "A giant ape powers up like an anime hero, and a bored giant lizard flicks him out to sea. 21 vertical seconds, drawn in code with Three.js."
path: /films/anyway/
section: films
h1: "…anyway"
summary: "A giant ape powers up like an anime hero, and a bored giant lizard ends it with one flick of its tail: 21 vertical seconds, made entirely in code by {MODEL} in JavaScript with Three.js."
draft: true
vertical: true                     # 9:16: a vertical player, and the stills side by side
published: 2026-12-13              # TODO: the day the film goes public
updated: 2026-12-13                # TODO: the same day
related: [/how/anyway-agents-in-parallel/, /films/seed/, /films/four/, /work/teaser/]
video: "{YOUTUBE_ID}"              # TODO: the YouTube ID on the Compilm channel
uploaded: "2026-12-13T00:00:00Z"   # TODO: when it went public on YouTube (snippet.publishedAt); the newest upload takes the home page's big slot
duration: PT21S                    # TODO: confirm with the YouTube API (contentDetails.duration); YouTube can round up (four is 60 s and reads PT1M1S)
# TODO(hero): the home page and the film cards crop every film to 2.35:1, so the hero cannot be a vertical frame. Render a
# wide frame (node render.mjs --wide --t=<time> --samples=4 --out=out/hero; the cameras widen to keep their subject), crop
# it to 1920×818 as site/public/images/anyway-1920.jpg, scale that to 960×409 as anyway-960.jpg, and make a .webp of both.
image: /images/anyway-1920.jpg
alt: "TODO: what the hero still shows, in one sentence"
length: "21 seconds"
model: "{MODEL}"                   # TODO: the model credited for the code
language: "JavaScript and GLSL"
stack: "Three.js on WebGL, drawn in headless Chrome; ffmpeg; ElevenLabs for the voice, music and sound"
code: https://github.com/apoorvdarshan/compilm/tree/main/films/anyway   # TODO: check that the link works once films/anyway is on main
synopsis: "A meteor hits a giant ape on a seaside promenade at sunset. A crystal takes hold, he screams, his hair turns gold and the town starts to float. Then a bored giant lizard flicks him out to sea with its tail and says only: \"…anyway.\""
faq:
  - q: "Who made …anyway?"
    a: "…anyway was made entirely in code by {MODEL}, working as about 70 AI agents at the same time, and directed by Apoorv Darshan. The voice, the score and the sound effects come from ElevenLabs."
  - q: "What is …anyway made with?"
    a: "JavaScript and GLSL with Three.js. The film is a web page that can draw any frame from its number: Chrome draws each frame on the graphics card without a window, and ffmpeg joins the frames with the sound. The only downloads are CC0 textures from Poly Haven, open-licence fonts and the Three.js library."
  - q: "How can dozens of AI agents make one film?"
    a: "Each agent owned one piece of the film in its own file, such as the sky, the sea, the ape, the aura or the cameras. A written contract and one clock file told every piece how big things are, where they stand and when each beat happens, so the pieces fit when they meet. The whole story is in [one film, about 70 agents](/how/anyway-agents-in-parallel/)."
  - q: "Are the ape and the lizard from another film?"
    a: "No. Both are original designs made for this film and built in code, and neither has a name. The film plays with giant-monster trailers and anime power-ups, but it borrows no character or design."
  - q: "How long did …anyway take to render?"
    a: "TODO: the final render time for all 630 frames at 1080×1920 with 4 sub-frames, and on which machine. The budget every piece was held to was about 3 seconds a frame on an Apple M4 laptop."
---

…anyway is the fifth Compilm film and the first vertical one: 21 seconds at 1080×1920, and a joke. It was made entirely in code by {MODEL} and directed by Apoorv Darshan. Nothing in it was modelled, painted or keyframed by hand. JavaScript builds a seaside town, a giant ape and a giant lizard with Three.js, and each of its 630 frames is drawn on its own from its number. About 70 AI agents built it at the same time, each one owning a single piece of the film. <!-- TODO: confirm "about 70" against the final count -->

## The story

A summer evening in a seaside town in Japan. A cyan meteor streaks over the roofs of a narrow lane and hits a giant ape in the shoulder. A crystal glows in his shoulder, cyan veins crawl up his neck and his eyes go blank white.

He starts to scream. A golden aura bursts out of him, the ground cracks, and cars and rocks float up into the air. Lightning strikes around him, and his hair spikes up and turns gold in a huge flash. The power-up fills the whole town.

At the edge of the frame, a giant lizard has been standing there the whole time, bored. It glances at the camera and flicks its tail, once. The ape tumbles out to sea, shrinks to a twinkle and splashes down far away. Everything that was floating falls back down, and a little house lands upside down. Close on the lizard, deadpan: "…anyway." Then it wanders off.

That one word is the only line in the film.

## Stills

<!-- TODO(stills): render the chosen frames at 1080×1920 with the final settings and save them as site/public/images/anyway/still-<frame>.jpg (frame = round(t × 30) + 1).
Keep the images in ONE paragraph, with no blank line between them: on a `vertical: true` page they then sit side by side.
Rewrite each alt text from what the still really shows. Suggested: 61 (2.0 s), 109 (3.6 s), 259 (8.6 s), 316 (10.5 s), 421 (14.0 s), 520 (17.3 s). -->

![TODO: a cyan meteor streaking over the tiled roofs of a narrow lane toward the giant ape](/images/anyway/still-61.jpg)
![TODO: close on the ape, a crystal glowing in his shoulder, cyan veins up his neck and his eyes blank white](/images/anyway/still-109.jpg)
![TODO: the ape screaming inside a golden aura, his hair spiked and gold, cars floating around him](/images/anyway/still-259.jpg)
![TODO: the whole town in the power-up, the bored giant lizard standing at the edge of the frame](/images/anyway/still-316.jpg)
![TODO: the ape tumbling far out over the sea while the debris falls back onto the town](/images/anyway/still-421.jpg)
![TODO: close on the lizard, eyes half shut, saying "…anyway."](/images/anyway/still-520.jpg)

## Credits

- Made entirely in code by {MODEL}
- Directed by Apoorv Darshan
- Built by about 70 AI agents working at the same time, each on one piece of the film <!-- TODO: final count -->
- Voice: the line "…anyway." in an ElevenLabs voice (Eleven v4)
- Score: one Eleven Music composition, planned section by section
- Sound effects: 27 effects from the ElevenLabs sound effects API <!-- TODO: confirm the final count -->
- Textures: 10 surfaces from [Poly Haven](https://polyhaven.com), under CC0 <!-- TODO: final count; add "and an HDRI sky" only if the sky_b take is kept -->
- Typefaces: Dela Gothic One, Bangers, Chakra Petch, Outfit and JetBrains Mono, used under the SIL Open Font License <!-- TODO: keep only the fonts that appear in the final film -->
- A Compilm film

## Technical facts

| Detail | …anyway |
|---|---|
| Made by | {MODEL}, as about 70 agents working at the same time, directed by Apoorv Darshan |
| Language | JavaScript and GLSL |
| Tech stack | Three.js 0.187 on WebGL 2, drawn in headless Chrome driven by Playwright; ffmpeg for the sound and the encode; ElevenLabs for the voice, score and sound effects |
| Length | 21 seconds at 30 fps, 630 frames |
| Resolution | 1080×1920 (9:16, vertical) |
| Shots | 8 and an end card, each camera composed for the vertical frame |
| Dialogue | One line: "…anyway." |
| The world | A seaside town laid out in metres around a 60-metre ape and a 64-metre lizard with a 78-metre tail, the sea running out to a horizon 20 km away |
| Characters | Original designs: signed-distance shapes meshed once with surface nets, skinned to a bone rig and posed from the film time; one cel shader with a coloured shade, a warm rim from the low sun and ink outlines |
| Effects | The meteor, a hard-edged flame aura, lightning, floating debris, dust and the splash, and an anime layer drawn on twos: focus lines, zoom punches, flashes and four impact frames |
| Sub-frames | 4 blended into each frame over a 180° shutter, for motion blur <!-- TODO: confirm for the final render --> |
| Agents | About 70 at once, each owning one file; some pieces built in up to four separate takes; review agents that only checked <!-- TODO: final numbers --> |
| Downloaded assets | 10 CC0 textures from Poly Haven, five open-licence fonts and the Three.js library <!-- TODO: final list --> |
| Render time | TODO: for all 630 frames, and on which machine |
| Sound | One spoken line, one score and 27 sound effects, placed as 42 sound events and mastered to -14 LUFS <!-- TODO: confirm with audio/CUES.md --> |

## How it was made

One file, `src/story.js`, is the film's clock. It holds the time of every beat (the meteor hits at 2.15 seconds, the hair turns gold at 8.4, the tail lands at 12.6), the eight shots and the end card, where everything stands in metres, and a function that turns any moment into the state of the story: how far the meteor has come, how strong the aura is, how gold the hair has turned, what the power meter on screen reads. Every part of the film reads it, the sound mix too, so a beat that moves takes its picture and its sound with it.

About 70 AI agents built the film at the same time. Each one owned one piece in its own file: the sky, the sea, the shore, the town, the lane, the trees, the townsfolk and birds, the vehicles, the two monsters, each effect, the cameras, the grade and the lettering. A written contract gave them all the same rules: how big everything is, where the sun sits, how bright the light is, and that every piece must be a pure function of film time, so that frames can be drawn in any order. Several pieces were built more than once by agents who could not see each other's work, and the best take was kept. Other agents built nothing and only checked. How that worked is on its own page: [one film, about 70 agents](/how/anyway-agents-in-parallel/).

The look is an anime feature at magic hour: a painted sky with towering cumulus, wet streets that mirror the lamps, cel-shaded monsters with ink outlines and a warm rim from the low sun, and hard-edged 2D effects on top. The sky is one shader that ray-traces its clouds for every pixel. The sea reflects the town because the scene is drawn a second time from a mirrored camera. The town comes from a seeded generator, with one shader drawing every building's windows, balconies, shop fronts and signs. Asphalt, sand, concrete, plaster, cedar planks and rock use free CC0 textures from Poly Haven. <!-- TODO: check this paragraph against the takes kept (sky_b uses a Poly Haven HDRI instead of the ray-traced clouds) and the final asset list -->

The film is a web page. `render.mjs` opens it in Chrome through Playwright, with no window, and asks for one frame at a time; each frame is a blend of four sub-frames, which gives the motion blur. `tools/render.mjs` shares the film between four Chrome processes, skips frames already drawn and draws again any that went missing. ffmpeg joins the 630 frames with the mix.

## Watch it and read the code

- [Watch …anyway on YouTube](https://youtu.be/{YOUTUBE_ID})
- [Read the code on GitHub](https://github.com/apoorvdarshan/compilm/tree/main/films/anyway)

To draw the film yourself you need Node.js, Google Chrome and ffmpeg. The README in the film's folder lists the commands. If you want to start somewhere, `src/story.js` holds the film's clock, `CONTRACT.md` the rules every agent worked to and `src/film.js` how the pieces become a frame. <!-- TODO: check that CONTRACT.md is kept in the published folder -->