---
title: "Introducing satellite, our second film"
description: "satellite is an 86-second film made in code: a satellite listens as the world's lights go out. What it is, how it was made and where to watch it."
path: /blog/introducing-satellite/
section: blog
summary: "satellite, the second Compilm film: a satellite alone over a darkening Earth, made entirely in code in Blender."
published: 2026-12-13
updated: 2026-12-13
related: [/films/satellite/, /how/satellite-blackout-wave/, /how/satellite-atmosphere-per-ray/]
---

satellite is the second Compilm film. It is 86 seconds long, and it went up on YouTube on 11 December 2026. Like [blink](/films/blink/), it was made entirely in code by Claude Opus 5.5 and directed by Apoorv Darshan.

![A communications satellite over the night side of the Earth](/images/satellite/still-400.jpg)

## The story

A communications satellite hangs over the night side of the Earth, its dish turned down to the cities. Then the lights go out, one country after another, until it is alone. It keeps searching, turning its dish one way and the other, until it passes into the Earth's shadow. In the dark, far below, one light comes on.

There is no dialogue. The score is one Eleven Music composition, and nine ElevenLabs sound effects are placed as 49 sound events.

## What is new in it

blink stayed on a desk and over a city. satellite needed a planet. Its Earth is built at true scale, 400 km below the satellite: continents from warped noise, thousands of separate city lights, and an atmosphere computed for every camera ray, with the thin green airglow line that astronauts photograph above the night horizon. See [the Earth at true scale](/how/satellite-earth-at-true-scale/) and [an atmosphere for every ray](/how/satellite-atmosphere-per-ray/).

The blackout is one number on the film's clock. Every town has its own moment to fail, set by a wave from the first city and the region it sits in, so the dark spreads raggedly, with the flicker of failing grids. See [the blackout wave](/how/satellite-blackout-wave/).

## The numbers

About 2,000 lines of Python driving Blender 5.3. 2,064 frames at 1920 by 818, rendered in Cycles on an Apple M4 laptop in 3 hours 23 minutes. The only downloaded asset is a font.

## Watch it

[Watch satellite on YouTube](https://youtu.be/k1YNxWAPgLI), read [the film's page](/films/satellite/), or [read the code on GitHub](https://github.com/apoorvdarshan/compilm/tree/main/films/satellite).
