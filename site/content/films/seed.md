---
title: "seed: a 90-second film drawn in code with Three.js"
description: "A maple seed lands in a dead city and grows for a thousand years. 90 seconds, drawn in JavaScript with Three.js by Claude Fable 5.2. Watch it, read the code."
path: /films/seed/
section: films
h1: "seed"
summary: "A maple seed lands in a dead city and grows for a thousand years: 90 seconds, made entirely in code by Claude Fable 5.2 in JavaScript with Three.js."
published: 2026-12-11
updated: 2026-12-21
related: [/films/satellite/, /films/blink/, /blog/why-make-films-in-code/, /work/launch-film/]
video: 3iQSBcGUUzs
released: "2026-12-11T17:13:50Z"
uploaded: "2026-12-21T07:53:20Z"
duration: PT1M30S
image: /images/seed-1920.jpg
alt: "A young maple in full leaf stands beside a rusted lamp post on the corner of an empty city street, in low golden light."
length: "90 seconds"
model: "Claude Fable 5.2"
language: "JavaScript and GLSL"
stack: "Three.js on WebGL, drawn in headless Chrome; ffmpeg; ElevenLabs for sound"
code: https://github.com/apoorvdarshan/compilm/tree/main/films/seed/three
synopsis: "A maple key spins down into a dead city and lands in a crack in the sidewalk. It grows through a thousand years of seasons and storms while the city crumbles around it, until the streets are a forest and a new key falls from its crown."
credit: "Made entirely in code by Claude Fable 5.2, directed by Apoorv Darshan. Sound by ElevenLabs."
faq:
  - q: "Who made seed?"
    a: "seed was made entirely in code by Claude Fable 5.2 and directed by Apoorv Darshan. Its story, timing and sound come from a first draft that Claude Opus 5.5 built in Blender."
  - q: "What is seed made with?"
    a: "JavaScript and GLSL shaders with Three.js. The film is a web page that can draw any frame from its number. Chrome draws each frame without a window, and ffmpeg joins the frames with the sound."
  - q: "How long did seed take to render?"
    a: "About half an hour for all 2,160 frames on the graphics card of an Apple M4 laptop. Each frame is a blend of 24 to 48 sub-frames."
  - q: "Why does seed look like a cartoon?"
    a: "It is drawn that way on purpose: two flat tones of light with a coloured shade, ink lines found from the shapes, and painted skies. The first draft was path-traced in Blender, and the film was then made again as a cartoon in Three.js."
  - q: "Where does the sound come from?"
    a: "The score is one Eleven Music composition and the 13 sound effects come from the ElevenLabs sound effects API. They were made for the first draft, and the film keeps the same timing so they fit."
---

seed is the third Compilm film: 90 seconds about a maple that outlives a city. It was made entirely in code by Claude Fable 5.2 and directed by Apoorv Darshan. Nothing in it was modelled, painted or keyframed by hand. About 3,000 lines of JavaScript and GLSL draw the city, the tree, the weather and every camera move with Three.js, and each of its 2,160 frames was drawn on its own.

## The story

A maple key spins down between the towers of a dead city and lands in a crack in the sidewalk. Rain comes, the seed splits and its first leaves open. It lives through its first winters as a sapling, grows into a young tree beside a rusting lamp post, and stands through an autumn storm in which a tower across the junction comes down.

Centuries pass. Grass and trees fill the streets and the towers break off lower and lower, until the city is a forest and the lamp post is held in the giant's bark. In its gold crown a new key lets go and spins down through the light.

There is no dialogue.

## Stills

![A seedling with gold leaves stands in a crack in the paving, with rusted cars blurred behind it](/images/seed/still-440.jpg)

![The young maple in orange leaf under a storm sky at dusk, between dark towers](/images/seed/still-925.jpg)

![From above, the maple in gold among roofless towers covered in green](/images/seed/still-1490.jpg)

![The trunk of the giant maple in a forest, a lamp post leaning in its bark, in front of an overgrown tower](/images/seed/still-1585.jpg)

![A maple key spinning down through the gold leaves of the crown](/images/seed/still-1880.jpg)

## Credits

- Made entirely in code by Claude Fable 5.2
- Directed by Apoorv Darshan
- Story, timing and sound from a first draft built in Blender by Claude Opus 5.5
- Score: one Eleven Music composition, planned section by section
- Sound effects: 13 effects from the ElevenLabs sound effects API
- Typeface: JetBrains Mono, used under the SIL Open Font License
- A Compilm film

## Technical facts

| Detail | seed |
|---|---|
| Made by | Claude Fable 5.2, directed by Apoorv Darshan |
| Language | JavaScript and GLSL |
| Tech stack | Three.js on WebGL, drawn in headless Chrome driven by Playwright; ffmpeg for the encode; ElevenLabs for the sound |
| Length | 90 seconds at 24 fps, 2,160 frames |
| Resolution | 1920×818 (2.35:1) |
| Code | About 3,000 lines of JavaScript and GLSL |
| Shots | 10 and a title card, each with its own camera |
| The tree | One maple of about 2,300 branches and 50,000 leaves, worked out once and grown through every year |
| Light | Two flat tones with a coloured shade, sun shadows from two shadow maps, the sun's beams in the haze |
| Lines | Ink lines found from depth, the way surfaces face, and where one part meets another |
| Sub-frames | 24 to 48 blended into each frame, for motion blur, soft focus and smooth edges |
| Downloaded assets | One font, JetBrains Mono, and the Three.js library |
| Render time | About half an hour for the whole film on the graphics card of an Apple M4 laptop |
| Sound | One score and 13 sound effects, placed as 18 sound events |

## How it was made

The film is a web page. JavaScript builds the whole scene once with Three.js, and from then on everything on screen is a function of film time: the year the maple has reached, the season, the weather, the light and the camera. Given a frame number, the page can draw that frame and nothing else. That is how the film is rendered: Chrome runs without a window, draws each frame on the graphics card and saves it, and ffmpeg joins the frames with the sound.

The maple is worked out once, as it stands in its thousandth year. Every point of every branch carries the year the growing tip passed it, so the shaders can show the tree at any age. Wood that is not born yet has no thickness, low branches are shed as the crown rises, and every leaf opens, turns, falls and comes back. One object is the sprout, the sapling and the giant.

The city is drawn the same way. The eye is followed through each window to the glass behind the wall, rust and moss spread with the years, snow settles in patches, and the towers break off lower as the centuries pass. The cartoon look comes from one lighting model that every surface shares, with two flat tones and a coloured shade, and from ink lines found from the shapes after each frame is drawn.

seed began as a draft built in Blender by Claude Opus 5.5, in the way [blink](/films/blink/) and [satellite](/films/satellite/) were made. That draft gave the film its story, its timing and its sound. The picture was then made again from nothing as a cartoon.

## Watch it and read the code

- [Watch seed on YouTube](https://youtu.be/3iQSBcGUUzs)
- [Read the code on GitHub](https://github.com/apoorvdarshan/compilm/tree/main/films/seed/three)

To draw the film yourself you need Node.js, Google Chrome and ffmpeg. The README in the film's folder lists the commands. If you want to start somewhere, `src/story.js` holds the film's clock, `src/shots.js` the cameras, `src/tree.js` the maple and `src/glsl.js` the lighting every surface shares.