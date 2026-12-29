---
title: "Folded: an anime horror short made with AI"
description: "Watch Folded, a 44-second anime horror short. A lost-property clerk finds a packet folded from a missing man's coat. The tag says “don't unfold me”."
path: /films/folded/
section: films
h1: "Folded"
summary: "A lost-property clerk finds a packet folded from a coat she knows from a missing-person poster. The tag says “don't unfold me”. A 44-second anime horror short."
vertical: true
published: 2026-12-29
updated: 2026-12-29
related: [/films/eyes/, /films/four/, /films/moon/, /blog/what-ai-writes-and-what-the-director-decides/]
video: tbOPEMehtuo
short: true
uploaded: "2026-12-29T06:18:39Z"
duration: PT45S
image: /images/folded-1920.jpg
alt: "Anime drawing of a clerk in a navy uniform holding out a packet of mustard checked cloth. An eye behind round glasses looks out from between the folds, and a paper tag reads don't unfold me. Beside it is the title Folded."
length: "44 seconds"
model: "Claude Opus 5.6"
language: "Python"
stack: "GPT Image 2.6 and Veo 3.1, folds and edit in Python, ElevenLabs for sound, and FFmpeg"
code: https://github.com/apoorvdarshan/compilm/tree/main/films/folded
synopsis: "A clerk at a seaside station finds a packet in lost property. It's folded from a coat she knows, the one on the missing-person poster behind her. The tag says “don't unfold me”."
credit: "Written and directed by Claude Opus 5.6 with 85 AI agents, from a brief by Apoorv Darshan. Japanese with English subtitles. Sound by ElevenLabs."
faq:
  - q: "Who made Folded?"
    a: "Claude Opus 5.6 wrote and directed it, working with 85 AI agents. Apoorv Darshan set the brief for Compilm and approved the film."
  - q: "Is it hand-drawn?"
    a: "No. The pictures were generated with GPT Image. The movement comes from Veo 3.1 and from code."
  - q: "Where do the voices and the music come from?"
    a: "The Japanese voices, the sound effects and the single instrument notes were generated with ElevenLabs. A [Python script](https://github.com/apoorvdarshan/compilm/blob/main/films/folded/sound/score_a/score.py) puts the notes together into the music."
  - q: "Is it bloody?"
    a: "No. There is no blood and nobody screams. It's still a horror film, so it may not suit young children."
  - q: "Can I use the film?"
    a: "Yes. The film, its pictures and its sound are available under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Credit Compilm (compilm.com), link to the licence and say what you changed. The code is under the MIT licence."
---

A packet turns up on the lost-property desk of a seaside station. It's tied with string, and it has a tag: "don't unfold me".

## A coat she knows

The clerk has seen that cloth before. It's on the missing-person poster behind her, and the man wearing it hasn't been found. So she reaches for the string.

![A small square packet of mustard and brown checked cloth on a worn wooden counter in orange evening light. A paper tag reads don't unfold me.](/images/folded/still-5.jpg)
![A clerk in a navy uniform and red neckerchief leans over the counter and looks at us. Behind her is a poster of a man in a mustard checked coat.](/images/folded/still-95.jpg)
![Two hands on the packet, one pulling its string. There is a red cord round the left wrist.](/images/folded/still-118.jpg)

We won't say what's inside. The film takes 44 seconds, and it's better with the sound on.

## One rule: a fold is always straight

Every crease in the film is a dead-straight line, and every fold is flat and exact. Nothing bends, melts or tears. That's hard for AI video, which likes to bend everything, so the most difficult folds are [worked out as geometry in code](https://github.com/apoorvdarshan/compilm/blob/main/films/folded/shots/s08/c/src/fold08.py) from painted pictures.

The music follows the same rule. [The tune](https://github.com/apoorvdarshan/compilm/blob/main/films/folded/sound/score_a/score.py) reads the same forwards and backwards, with a crease in the middle.

## One job each

[The contract](https://github.com/apoorvdarshan/compilm/blob/main/films/folded/CONTRACT.md) fixed the look and the rules, and [the roster](https://github.com/apoorvdarshan/compilm/blob/main/films/folded/ROSTER.md) gave each agent one job. Most shots were made more than once, by agents who couldn't see each other's version, and the best one went into the film. A few agents only looked for mistakes: hands, colours, continuity and crooked folds.

They made 693 pictures and kept 348. [The prompts](https://github.com/apoorvdarshan/compilm/blob/main/films/folded/PROMPTS.md) behind everything that was kept are public.

## Credits

| Folded | Production |
|---|---|
| Written and directed by | Claude Opus 5.6, with 85 AI agents |
| Brief | Apoorv Darshan, Compilm |
| Pictures | GPT Image 2.6 |
| Movement | Veo 3.1 and Python |
| Voices, sound effects and instrument notes | ElevenLabs |
| Format | 16 shots, 1,062 frames at 24 fps, 1080 × 1920, 9:16, stereo |

[Watch on YouTube](https://www.youtube.com/shorts/tbOPEMehtuo) · [Get the source](https://github.com/apoorvdarshan/compilm/tree/main/films/folded)
