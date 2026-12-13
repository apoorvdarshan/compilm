---
title: "Introducing seed, our third film"
description: "seed is a 90-second film made in code: a maple seed grows for a thousand years in a dead city. Our first film drawn as a cartoon in Three.js."
path: /blog/introducing-seed/
section: blog
summary: "seed, the third Compilm film: a maple outlives a city, drawn as a cartoon in Three.js."
published: 2026-12-13
updated: 2026-12-13
related: [/films/seed/, /how/seed-tree-through-a-thousand-years/, /how/seed-from-draft-to-cartoon/]
---

seed is the third Compilm film. It is 90 seconds long and went up on YouTube on 11 December 2026. It was made entirely in code by Claude Fable 5.2 and directed by Apoorv Darshan, and it is our first film drawn as a cartoon.

![The young maple in orange leaf under a storm sky at dusk](/images/seed/still-925.jpg)

## The story

A maple key spins down between the towers of a dead city and lands in a crack in the sidewalk. It grows through a thousand years of seasons and storms while the city crumbles around it, until the streets are a forest and a new key falls from its crown. There is no dialogue.

## Made twice

seed began as a draft built in Blender by Claude Opus 5.5. That draft settled the story, the timing and the sound. The picture was then made again from nothing as a cartoon, in JavaScript and GLSL with Three.js, keeping the draft's timing exactly so its score and sound effects still fit. See [from Blender draft to Three.js cartoon](/how/seed-from-draft-to-cartoon/).

## A film that is a web page

The film is a page that can draw any frame from its number. Chrome draws each frame without a window and blends 24 to 48 sub-frames into it, which gives the motion blur, soft focus and smooth edges. See [a film as a web page](/how/seed-frame-by-number/) and [sub-frame blending](/how/seed-sub-frame-blending/).

## One tree

The maple, about 2,300 branches and 50,000 leaves, is worked out once as it stands in its thousandth year. Every point remembers when the growing tip passed it, so the same object is the sprout, the sapling and the giant. See [one maple, a thousand years](/how/seed-tree-through-a-thousand-years/).

## Watch it

[Watch seed on YouTube](https://youtu.be/9URHbIkW48c), read [the film's page](/films/seed/), or [read the code](https://github.com/apoorvdarshan/compilm/tree/main/films/seed/three).
