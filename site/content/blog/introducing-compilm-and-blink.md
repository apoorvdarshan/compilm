---
title: "Introducing Compilm and blink, our first film"
description: "Compilm is a film studio where AI makes every film. Our first, blink, is 84 seconds about a terminal cursor's night out, made entirely in code."
path: /blog/introducing-compilm-and-blink/
section: blog
h1: "Introducing Compilm and blink"
summary: "What Compilm is, what blink is, how it was made and how to commission a film of your own."
published: 2026-12-09
updated: 2026-12-14
related: [/films/blink/, /blog/why-make-films-in-code/, /how/blender-python-film/, /work/launch-film/]
---

Compilm is a film studio, and today we're releasing our first film, blink: 84 seconds about a terminal cursor and the one night it spends outside the laptop, made entirely in code. You can watch it on YouTube and read every line of its code on GitHub.

## What Compilm is

Every film AI-made. Every original open source. AI makes every Compilm film, with whichever tools give the best result: code, Blender, AI image and video models, ElevenLabs. AI models write the code, build the sets and characters, and make the images, video, voices and music. Every original film's source, from its code to its prompts and project files, is public on [GitHub](https://github.com/apoorvdarshan/compilm). The films are directed by Apoorv Darshan.

blink was made entirely in code. Nothing in it was modelled, painted or keyframed by hand: AI wrote the code that builds every set, light and camera move, and the frames were rendered one by one from that code. A film made this way can be read, changed and built again, like software. There's a longer post on [why we made films in code](/blog/why-make-films-in-code/), including where the approach falls short.

## blink

The story is simple. Once its programmer has gone to bed, a terminal cursor pushes its way out of the laptop screen. It explores the desk, squeezes out under the window and flies over the city at night, then has to race home before dawn. And when the programmer is back at the desk and types `git status`, the terminal shows something new.

The credit reads: made entirely in code by Claude Opus 5.5, directed by Apoorv Darshan. Claude Opus 5.5 wrote every line of blink's code in one conversation.

## How we made it, in short

**The picture.** About 2,700 lines of Python build the whole picture in Blender 5.3: the laptop and its backlit keyboard, the desk, the mug, the rain on the window, and a city with lit windows, wet streets and cars. Every material is a procedural node graph, with no image textures. The only thing downloaded is a font, JetBrains Mono.

**The motion.** Every move is a function of time. The film has 20 shots, each with its own camera, and every camera but the end title's pulls its own focus.

**The render.** Cycles rendered every frame on the GPU of an Apple M4 laptop: 20 samples with adaptive sampling and OpenImageDenoise, AgX colour, motion blur and lens bloom in the compositor. That took about 7 seconds a frame, just under four hours for all 2,016 frames.

**The sound.** The score is one Eleven Music composition, planned section by section, and the 46 sound effects come from the ElevenLabs sound effects API. The Blender build writes a cue sheet, and `audio/mix.py` places all 71 sound events on their frames with ffmpeg and normalises the loudness.

Each of these steps has its own page under [How it's made](/how/), starting with [making a film with Blender and Python](/how/blender-python-film/) and [rendering in Cycles](/how/rendering-in-cycles/).

## Watch it, read it, build it

- [Watch blink on YouTube](https://youtu.be/W0XzeUd7pP4)
- [Read the code on GitHub](https://github.com/apoorvdarshan/compilm/tree/main/films/blink), MIT licensed
- The film itself is under [CC BY 4.0](https://github.com/apoorvdarshan/compilm/blob/main/LICENSE-FILMS.md), so you can share and remix it with credit to Compilm
- [blink's page](/films/blink/), with stills, credits and the technical details

To render it yourself you need Blender 5.3 and ffmpeg, and the sound needs an ElevenLabs API key. The README in the film's folder lists the commands in order, from `build.py`, which builds the scene, to `encode.sh`, which writes the final video.

## Films for your launch

We also make films for other people's launches. There are four packages:

| Package | Price | Length | Ready in |
|---|---|---|---|
| [Title sting](/work/title-sting/) | $149 | 5 to 10 seconds | 2 days |
| [Teaser](/work/teaser/) | $499 | 15 to 30 seconds | 5 days |
| [Launch film](/work/launch-film/) | $1,499 | 60 to 90 seconds | 2 weeks |
| [Custom](/work/custom/) | Quote | Longer films or a series | Quoted |

Prices are in US dollars, and you pay 50% to start and 50% on delivery, except for the title sting, which is paid in full when you book. Every package comes with the finished film in the formats you need and the source files that made it, and a commission stays private unless you want it shown. The title sting is the smallest: the cursor from blink typing your product's name. The launch film is the largest: a film like blink, written for your launch.

If you're launching on [Product Hunt](/for/product-hunt/), shipping a [developer tool](/for/developer-tools/) or releasing an [open-source project](/for/open-source/), we've written about how a film fits each of those. All the details are on [the packages page](/work/#packages).
