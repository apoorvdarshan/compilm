---
# DRAFT of a how-it's-made page for …anyway. Published together with content/films/anyway.md (they link to each other):
# fill every TODO, delete each TODO comment, then delete the `draft: true` line. See the note at the top of that file.
title: "…anyway: one film built by about 70 AI agents at once"
description: "About 70 AI agents built …anyway at the same time, each owning one piece of the film, held together by a written contract and one clock file."
path: /how/anyway-agents-in-parallel/
section: how
summary: "How …anyway was built by about 70 AI agents at the same time, each owning one file, with a written contract and one clock to make the pieces fit."
draft: true
vertical: true                     # the still on this page is vertical
published: 2026-12-13              # TODO: the day the film goes public
updated: 2026-12-13                # TODO: the same day
related: [/films/anyway/, /how/seed-frame-by-number/, /how/animation-functions-of-time/, /blog/what-ai-writes-and-what-the-director-decides/]
faq:
  - q: "Did the agents talk to each other?"
    a: "Not directly. They shared files: the contract, the clock in `src/story.js` and a few helpers anyone could import. A piece that needed another one asked for it by name, and until the real one existed it got a stand-in with the same interface."
  - q: "Why build the same piece more than once?"
    a: "Because trying is cheap in code and the results differ. Up to four agents built the ape, each without seeing the others' files, and the same went for the lizard, the sky, the aura, the cameras and the grade. Each take could stand in for its piece in the whole film, so the lead compared them in place and kept the best."
  - q: "What did the director decide?"
    a: "TODO: what Apoorv Darshan decided (the idea, the beats and their timing, the look, which takes were kept), or delete this question."
sources:
  - title: "three.js documentation"
    url: https://threejs.org/docs/
  - title: "Playwright documentation"
    url: https://playwright.dev/docs/intro
  - title: "Poly Haven license"
    url: https://polyhaven.com/license
---

[…anyway](/films/anyway/) is 21 seconds long, and about 70 AI agents built it at the same time on one Apple M4 laptop. <!-- TODO: confirm the final count and the machine --> Each agent owned one piece of the film in its own file: the sky, the sea, the town, the ape, the lizard, the golden aura, the lightning, the cameras, the grade. No agent made the whole film, and most never saw another agent's work. What held the pieces together was two files that every agent read first: a contract and a clock.

<!-- TODO(still): one vertical still where many pieces meet, for example frame 316 (10.5 s): the town, the aura, the floating debris and the lizard at the edge. Rewrite the alt text from the real still. -->

![TODO: the whole town in the power-up, the bored giant lizard standing at the edge of the frame](/images/anyway/still-316.jpg)

## A contract instead of meetings

`CONTRACT.md` is the brief every agent got. It tells the story with its exact times, from the meteor's impact at 2.15 seconds to the end card. It sets the art direction: painted magic-hour backgrounds, cel-shaded characters with clean outlines and rim light, and hard-edged anime effects. It lays out the world in metres: the beach and the sea on one side of the promenade where the ape stands, the town on the other, and two round plazas that must stay clear of buildings because the cracks and the floating debris live there.

It also fixes the technical rules every piece has to keep: the version of Three.js, a renderer setting that keeps depth precise across a world 20 km deep, light values in physical units, a render budget, and the names a GLSL shader will not accept as variables. Twice during the work the contract gained a new section as more agents joined, and every agent was told to read all of it before starting.

## One clock

`src/story.js` is the film's clock, and only the lead could change it. It lists the time of every beat, the nine shots including the end card, where each character stands, and a function, `state(t)`, that turns any moment into numbers: how far the meteor has flown, how white the ape's eyes are, how strong the aura is, how gold his hair has turned, how far the tail has swung.

The sky, the debris, the camera shake and the power meter on screen all read the same numbers. So when the tail connects at 12.6 seconds, the impact frames, the white flash, the camera shake and the ape's flight out to sea all start on the same frame, though they live in different files written by different agents.

## One file per piece

Every piece has the same shape: a class that builds itself once, and an `update(t, S)` that poses it from the film time and the story's state. Nothing may be carried from one frame to the next, and nothing may be random when a frame is drawn, because frames are drawn out of order and the sub-frames of one frame step backwards in time. Randomness comes from a hash of a number, which gives the same answer every time.

A piece that needs another one asks for it by name. The aura asks for the ape and gets points on his body, such as his shoulders, his chest and his head, to wrap its flames around. Before the real ape existed, it got a stand-in with the same joints, so the aura could be built while the ape was still being designed.

The film loads every piece on its own. A piece that fails to load is reported and left out, and an error in one piece while a frame is drawn is reported without stopping the others, so the film always renders. That is what let dozens of agents change dozens of files at once without breaking each other's work.

## A test scene for every piece

Each agent wrote a small test scene that loads only its own piece, plus the sky for context, with its own camera if it needs one. The render script draws stills of it at chosen times and puts them on a contact sheet, and the agent looks at the stills and fixes what it sees. The same script can draw the whole film with one piece swapped in, so a piece could be checked in every shot before it was handed in.

## Several takes, one kept

Some pieces were built more than once, at the same time, by agents who were told never to read another take of the same piece. There were up to four apes and four lizards, three skies, three auras, three sets of cameras and three grades. Each take stands in for its piece everywhere, so the lead could render the whole film with any of them and keep the best. <!-- TODO: check these counts against the takes that were finished, and say which ones made it into the film -->

## Sharing one laptop

About 70 agents and one graphics card need rules. A render takes one of ten slots, claimed by creating a folder, and when all ten are taken the next render waits. Test renders stayed small, at half size or less and a few frames at a time, until each agent's final check, and while the work went on only one agent, the one making dailies, rendered the whole film. There was a budget too: the whole film had to draw in about 3 seconds a frame at full size, with four sub-frames for motion blur, and every agent reported what its piece added to each frame. <!-- TODO: the real final render time -->

## Agents that only checked

Some agents built nothing at all. They read the code for mistakes, checked that a frame comes out the same however it is reached, measured how long each piece takes to draw, rendered dailies of the whole film, criticised the look, checked the timing of every beat and checked the film in a 16:9 version. They wrote their findings as reports and never changed the code. <!-- TODO: check this against the review, determinism, perf, dailies, critic, timing and wide reports -->

## Read the code

The contract is [films/anyway/CONTRACT.md](https://github.com/apoorvdarshan/compilm/blob/main/films/anyway/CONTRACT.md), the clock is `src/story.js`, and the loader that puts the pieces together is `src/film.js`. <!-- TODO: check that both links work once films/anyway is on main --> How a Three.js film can draw any frame from its number is described for seed in [a film as a web page](/how/seed-frame-by-number/).