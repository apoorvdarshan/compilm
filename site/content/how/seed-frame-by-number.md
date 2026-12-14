---
title: "A film as a web page: how seed draws any frame by number"
description: "seed is a web page that builds the whole film once with Three.js and can then draw any frame from its number. Headless Chrome saves each frame as an image."
path: /how/seed-frame-by-number/
section: how
summary: "How seed is built as a web page that draws any frame from its number, rendered frame by frame by Chrome without a window."
published: 2026-12-13
updated: 2026-12-13
related: [/films/seed/, /how/seed-sub-frame-blending/, /how/seed-tree-through-a-thousand-years/, /how/animation-functions-of-time/]
faq:
  - q: "Why render a film in a browser?"
    a: "WebGL in Chrome draws on the graphics card, and a page that can draw any frame on request is easy to automate. The whole film rendered in about half an hour on an Apple M4 laptop."
  - q: "Can you watch it live?"
    a: "Yes. Served locally, the page plays the film with its sound in real time, a little rougher than the rendered frames. Space pauses and the arrow keys step a frame."
sources:
  - title: "Playwright documentation"
    url: https://playwright.dev/docs/intro
  - title: "three.js documentation"
    url: https://threejs.org/docs/
---

[seed](/films/seed/) is a web page. Open it and JavaScript builds the whole film in the browser with Three.js: the city, the maple, the weather and the cameras. From then on the page can draw any frame of the film from its number alone. Rendering the film means asking the page for frame 1, then frame 2, and so on to frame 2,160.

![A seedling with gold leaves in a crack in the paving, rusted cars blurred behind it](/images/seed/still-440.jpg)

## Build once, draw any frame

`src/film.js` builds everything once. After that, a frame is a pure function of film time. `src/story.js` says what year the maple has reached, which season it is, what the weather is doing and how far the city has gone back to green. `src/shots.js` says where the camera is. Nothing depends on the previous frame, so any frame can be drawn first, last or alone.

## Chrome without a window

`render.mjs` starts a small local web server, opens the page in Chrome through Playwright with no window, at exactly 1920 by 818 pixels, and asks it for one frame at a time. Chrome draws the frame on the graphics card through WebGL and the script saves what the canvas shows as a PNG. A flag lets two pages draw at once, which is nearly twice as fast. Another skips frames that are already on disk, so a stopped render picks up where it left off.

ffmpeg then joins the 2,160 frames with the sound into the finished film.

## A clock with years in it

seed covers a thousand years in 90 seconds, so its clock does more than count seconds. Each shot maps film time to a year: three years in the eight seconds of the seasons shot, decades in the next six, centuries in the long rise over the junction. The year then drives everything else, from the height of the tree to how far each tower has broken off.

## Read the code

The page is [films/seed/three/index.html](https://github.com/apoorvdarshan/compilm/tree/main/films/seed/three), the film is built in `src/film.js` and the renderer is `render.mjs`. The same idea, a film whose every frame is a function of its time, runs through every Compilm film so far; for blink it is described in [animation as functions of time](/how/animation-functions-of-time/).
