---
title: "Introducing four, our first anime"
description: "four is a 60-second anime horror short made in code: a girl in a lift, and a mirror that stops copying her. Japanese with English subtitles."
path: /blog/introducing-four/
section: blog
summary: "four, the fourth Compilm film and the first anime: horror in a lift, in Japanese with English subtitles."
published: 2026-12-13
updated: 2026-12-13
related: [/films/four/, /how/four-the-mirror/, /blog/making-four-what-the-first-cut-got-wrong/]
---

four is the fourth Compilm film and our first anime. It is 60 seconds of horror in a lift, in Japanese with English subtitles, and it went up on YouTube on 13 December 2026. It was made entirely in code by Claude Fable 5.2 and directed by Apoorv Darshan.

![Two copies of the girl under a red emergency light in the mirror](/images/four/still-1300.jpg)

## The story

A girl rides a lift alone at night. In the mirror behind her, her reflection tilts its head a beat too late. When she looks over her shoulder, it stays still. Then it faces her and whispers: "Don't get off at four." The doors open on four, and a voice outside calls to her, in her own voice.

## A first for the studio

Our earlier films had no dialogue and no human characters. four has a face that acts, a mouth that speaks Japanese and a mirror that lies. Every part of it is code: the character, the lift, the colour, the ink lines, the lip-sync and the sound. There is no Blender file and no keyframe.

## How it works, briefly

Every surface lights itself, so frames render without noise. The mirror is camera maths: a true reflection is the scene from the mirrored camera, a disobedient one is simply her, posed otherwise. The mouth moves one beat per Japanese kana, timed from ElevenLabs' voice timings. The character is drawn on twos, like hand-drawn anime. All of it is explained in [How it's made](/how/), starting with [one file as the film's clock](/how/four-story-clock/).

## Its limits

She has no arms, so every shot is framed chest-up, and the story was written around faces and a mirror. What we learned making it, including everything wrong with the first cut, is in [making four: what the first cut got wrong](/blog/making-four-what-the-first-cut-got-wrong/).

## Watch it

[Watch four on YouTube](https://youtu.be/Gvf6IN4pFEA), read [the film's page](/films/four/), or [read the code](https://github.com/apoorvdarshan/compilm/tree/main/films/four).
