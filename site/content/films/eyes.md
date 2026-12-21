---
title: "Eyes: an anime horror short drawn in Three.js and GLSL"
description: "Watch Eyes, a 46-second anime horror short. A girl scratches her palm and an eye opens there. Every picture is drawn in code, with no image files."
path: /films/eyes/
section: films
h1: "Eyes"
summary: "She scratches an itch in her palm, and it opens and looks at her. A 46-second anime horror short that loops, drawn in Three.js and GLSL."
vertical: true
published: 2026-12-19
updated: 2026-12-21
related: [/films/four/, /films/freefall/, /films/anyway/, /how/animation-functions-of-time/]
video: WcqhOe35-3s
short: true
released: "2026-12-19T12:53:21Z"
uploaded: "2026-12-21T07:53:24Z"
duration: PT47S  # YouTube's reported duration for the 46.000-second master
image: /images/eyes-1920.jpg
alt: "The moon has opened into a huge blue eye in a sky crowded with smaller eyes, seen through power lines. Beside it is the title Eyes."
length: "46 seconds"
model: "Claude Fable 5.2"
language: "JavaScript, GLSL and Python"
stack: "Three.js on WebGL 2 in WebKit, sound synthesised in Python, and FFmpeg"
code: https://github.com/apoorvdarshan/compilm/tree/main/films/eyes
synopsis: "A girl scratches an itch in her palm, and an eye opens there and looks at her. Then eyes open on her bedroom walls, in the corridor, on a neon street in the rain and across the whole sky."
credit: "Directed by Apoorv Darshan. Anime horror with no dialogue and nothing bloody. Every picture is drawn in code. It has flashing images."
faq:
  - q: "Who made Eyes?"
    a: "Apoorv Darshan directed the film for Compilm. Claude Fable 5.2 made it, working with a team of parallel AI agents. Twenty of them worked in the first wave."
  - q: "Is Eyes bloody, and does it flash?"
    a: "Nothing in it is bloody. The seam in the palm is a closed eyelid. The film does have flashing images, at 6.2, 16.9, 25.2 and 35 seconds, so take care if flashing pictures affect you."
  - q: "Are there really no image files?"
    a: "None. There are no drawings, textures or 3D models in the film's folder. The hands, the girl, her room, the street and every eye are shapes worked out by JavaScript and GLSL when a frame is drawn."
  - q: "Can I render a shot myself?"
    a: "Yes. On a Mac, follow the [render instructions](https://github.com/apoorvdarshan/compilm/tree/main/films/eyes#draw-a-few-frames). You can draw single frames, a range of frames, or one shot on its own."
  - q: "Can I use the film or its music?"
    a: "The film, its pictures and its score are available under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Credit Compilm (compilm.com), link to the licence and say what you changed. The code is under the MIT licence."
---

It starts with an itch. She scratches the middle of her left palm twice, and the line across it turns out to be an eyelid.

## What looks back

The eye in her palm rolls into view, looks left, looks right and finds her. After that they open everywhere: on her bedroom walls, in the peepholes along the corridor, in the signs and puddles of a neon street in the rain, and across the whole sky. The moon is an eye too, and it pins her in a beam of light. She squeezes her eyes shut. The film loops, so that is not the end of it.

![An open hand in lamplight with an amber eye in the middle of the palm and a tear running from it.](/images/eyes/still-205.jpg)
![The moon has opened into a blue eye in a red sky packed with eyes, above a small figure on a stairway.](/images/eyes/still-1038.jpg)
![A giant eye in the sky holds the girl in a cone of light as she crouches with her arms over her head.](/images/eyes/still-1071.jpg)

Eyes is horror with nothing bloody in it and no dialogue. It has flashing images at 6.2, 16.9, 25.2 and 35 seconds.

## One quad for every eye

[Each eye](https://github.com/apoorvdarshan/compilm/blob/main/films/eyes/src/kit/eye.js) is a single flat rectangle. Its fragment shader cuts the almond opening, traces a ball behind it, turns the iris towards whatever the eye is looking at and inks the lids. There are eight kinds of pupil, among them a slit, a keyhole, a star and a pupil that is itself an eye.

A sky of thousands is one instanced draw. Each eye works out when to open, where to look and when to blink from the film's clock, so nothing is animated one eye at a time. Detail follows size: an eye under about 25 pixels wide is a flat white, a disc, a dot and one highlight, and the veins only appear on eyes 100 pixels wide or more.

## Cel animation with no drawings

[The palm](https://github.com/apoorvdarshan/compilm/blob/main/films/eyes/src/shots/palm.js) and [the ending](https://github.com/apoorvdarshan/compilm/blob/main/films/eyes/src/shots/inside.js) look hand-drawn, but nobody drew them. The hands, nails, creases and ink lines are distance shapes in fragment shaders, and the eye is drawn inside the hand's own shader so that its lids can push the skin about. The girl, her bedroom, the corridor, the street and the sky are 3D sets, all cel shaded from one light set-up.

A [finishing pass](https://github.com/apoorvdarshan/compilm/blob/main/films/eyes/src/kit/finish.js) averages 12 exposures for each frame over a short shutter that never crosses a cut. It inks the solid things from their depth, then adds depth of field, glow, a lens, a grade and grain.

## One clock, one heartbeat

[One file](https://github.com/apoorvdarshan/compilm/blob/main/films/eyes/src/story.js) holds every cut and every beat in seconds. The shots and all three sound scripts read it, so nothing is timed twice. Her heartbeat starts at her gasp at 72 beats a minute, climbs to 160 at the moon and stops with the picture. The corners of the frame pulse with it and the sound plays it.

The [score](https://github.com/apoorvdarshan/compilm/blob/main/films/eyes/sound/score.py) is synthesised in Python. So are the [effects](https://github.com/apoorvdarshan/compilm/blob/main/films/eyes/sound/foley.py), apart from five short recordings reused from [four](/films/four/). The [direction sheet](https://github.com/apoorvdarshan/compilm/blob/main/films/eyes/BOARD.md) has the full story and timing.

## Credits

| Eyes | Production |
|---|---|
| Director | Apoorv Darshan, Compilm |
| Picture | Claude Fable 5.2 with a team of parallel AI agents, using Three.js 0.187.0 and GLSL |
| Artwork | Drawn in code. No image files or 3D models |
| Score | Synthesised in Python |
| Sound | Synthesised effects, with five short recordings from *four* |
| Format | 10 shots, 1,380 frames at 30 fps, 1080 × 1920, 9:16, stereo. It loops |
| Render | WebKit on macOS, 12 exposures per frame, encoded with FFmpeg |

[Watch on YouTube](https://www.youtube.com/shorts/WcqhOe35-3s) · [Get the code](https://github.com/apoorvdarshan/compilm/tree/main/films/eyes)
