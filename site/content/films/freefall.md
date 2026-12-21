---
title: "Free Fall: a pigeon’s first flight, animated in Three.js"
description: "Watch Free Fall, a one-minute cartoon about a pigeon’s first flight and a kitten who wants a lift. See the animation, background art and score."
path: /films/freefall/
section: films
h1: "Free Fall"
summary: "Pip has never flown before. The kitten doesn’t know that. A 60-second cartoon in Three.js, with an original orchestral score."
vertical: true
published: 2026-12-19
updated: 2026-12-21
related: [/films/anyway/, /films/seed/, /how/animation-functions-of-time/, /guides/sound-design-for-launch-videos/]
video: 2-w3-_KNskg
short: true
released: "2026-12-19T06:47:36Z"
uploaded: "2026-12-21T07:53:25Z"
duration: PT1M1S  # YouTube's reported duration for the 60.000-second master
image: /images/freefall-1920.jpg
alt: "Pip, a blue pigeon in a red scarf, flies under a bright sky with a ginger kitten on his back. Beside them is the title Free Fall."
length: "60 seconds"
model: "GPT-6.3 Astra Fast"
language: "JavaScript, GLSL and Python"
stack: "Three.js on WebGL 2 in WebKit, AI-generated backgrounds, a Python score and FFmpeg"
code: https://github.com/apoorvdarshan/compilm/tree/main/films/freefall
synopsis: "Pip takes a running jump off a rooftop. On the way down he crashes a wedding, eats a sandwich and picks up a passenger. Now would be a good time to learn to fly."
credit: "Directed by Apoorv Darshan. An original cartoon with no dialogue and an orchestral score written in Python."
faq:
  - q: "Who made Free Fall?"
    a: "Apoorv Darshan directed the film for Compilm. GPT-6.3 Astra Fast worked with twelve parallel AI agents on the characters, sets, backgrounds, animation, lettering and sound."
  - q: "Can I render a shot myself?"
    a: "Yes. On a Mac, follow the [render instructions](https://github.com/apoorvdarshan/compilm/tree/main/films/freefall#draw-a-few-frames). You can ask for individual frames or a range of times without rendering the whole minute."
  - q: "Can I use the film or its music?"
    a: "The film, artwork and original score are available under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Credit Compilm (compilm.com), link to the licence and indicate any changes. The code is under the MIT licence. Third-party materials retain their own licences."
---

For a moment after take-off, Pip looks like a natural. Then he opens one eye.

## On the way down

The street is a long way below the roof. Between the two are a washing line, a wedding cake and a very tall sandwich. Pip gets through all three. Then a kitten loses her grip on a balcony planter, and for the first time he aims straight down.

![Pip looks up at a striped sock that has landed on his head.](/images/freefall/still-451.jpg)
![Pip sits in the middle of a wedding cake between two startled pigeons.](/images/freefall/still-583.jpg)
![Pip and the kitten open their mouths in alarm as the street rushes up beneath them.](/images/freefall/still-1138.jpg)

## Nine bites in mid-air

The sandwich comes apart just as Pip reaches it. A slice of tomato has to find his mouth while his head turns, his beak opens and the camera rolls.

For each frame, [the animation](https://github.com/apoorvdarshan/compilm/blob/main/films/freefall/src/film.js#L68-L73) finds a point between the two halves of Pip’s beak. Each ingredient has a time to reach that point. The first arrives at 24.65 seconds, the last at 26.90. The gaps get longer towards the end, leaving Pip just enough time to chase the last mouthful.

The [sound effects](https://github.com/apoorvdarshan/compilm/blob/main/films/freefall/sound/foley.py#L388-L399) use the same nine times. You can [read the breakdown on DEV](https://dev.to/apoorvdarshan/animating-nine-bites-of-a-sandwich-in-threejs-1fhc) and try the shot yourself.

## The town and the music

Four [background paintings](https://github.com/apoorvdarshan/compilm/blob/main/films/freefall/art/plates.md) set the scene: the harbour, the sky, a narrow street seen from above and a waterfront market. The harbour painting served as a reference for the other three. Balconies, shutters and awnings move past the camera in 3D, close enough to see how fast Pip is falling.

Listen for three notes on the clarinet: C, F, A. At the wedding, four notes of Wagner’s *Bridal Chorus* sneak in. When Pip spreads his wings just above the pavement, the opening tune comes back on violin and flute.

## Credits

| Free Fall | Production |
|---|---|
| Director | Apoorv Darshan, Compilm |
| Animation | GPT-6.3 Astra Fast, using Three.js 0.187.0 and GLSL |
| Background art | Four still paintings generated with OpenAI image tools |
| Score | [A Hat for the Captain](https://github.com/apoorvdarshan/compilm/tree/main/films/freefall/music), written in Python with 266 CC0 orchestral samples from VS Chamber Orchestra: Community Edition |
| Sound | Synthesised coos, mews and whistles, with eight reworked ElevenLabs clips from *four* and *…anyway* |
| Picture | 22 shots, 1,800 frames at 30 fps, 1080 × 1920, 9:16 |
| Render | WebKit on macOS, 24 samples per frame, encoded with FFmpeg |

[Watch on YouTube](https://www.youtube.com/shorts/2-w3-_KNskg) · [Get the code, artwork prompts and score](https://github.com/apoorvdarshan/compilm/tree/main/films/freefall)
