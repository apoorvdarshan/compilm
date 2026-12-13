---
title: "One file as the film's clock: how four is timed"
description: "In four, a single Python file holds every shot, pose, line of dialogue, door and lamp as a function of time, and the renderer, mix and subtitles all read it."
path: /how/four-story-clock/
section: how
summary: "Everything that happens in four is a function of time in one file, scene/story.py, read by the renderer, the sound mix and the subtitles."
published: 2026-12-13
updated: 2026-12-13
related: [/films/four/, /how/animation-functions-of-time/, /how/four-drawing-on-twos/, /how/four-mixing-and-mastering/]
faq:
  - q: "Why put the whole film in one file?"
    a: "So the picture, the sound and the subtitles can never drift apart. When a line of dialogue moves by half a second, the mouth, the subtitle and the voice in the mix all move with it."
  - q: "Does the clock use keyframes?"
    a: "No. Each value is worked out from the time when it is needed, with small helpers that ease between points. Nothing is stored in Blender."
---

[four](/films/four/) is 60 seconds long, and every second of it is written down in one Python file, `scene/story.py`. It is the film's clock. Given a time, it can say which shot is on, where the camera stands, how the girl and her reflection hold their heads, whether she is blinking, how far the lift doors are open, how bright the lamp is and which line of dialogue is being spoken. The renderer, the sound mix and the subtitle tool all import it.

![The girl looks down at her phone in the lift while the mirror behind her shows the back of her head and the floor display reads 1](/images/four/still-60.jpg)

## What the clock holds

The shot list is a list of names and start times: `s1` at 0 seconds, `s2` at 6, and so on to the black title card at 58.4. The dialogue is a second list: each line has an id, a start time, a speaker and its English subtitle. Then come the events of the lift itself: the floor display changes at 3, 9.5 and 26.9 seconds, the doors start to open at 28.6 and shut at 47.6, and a function called `dim(t)` says how far the lamp has failed at any moment.

Her acting lives in two kinds of function. `head_real(t)` returns three angles for her head: turn, nod and tilt. `face_real(t)` returns a dictionary of face values: how far her eyes are open, how wide, where she is looking, how small her pupils are and which mouth shape she is making. Each shot has its own branch, so the shot where she looks over her shoulder has one curve and the shot where she jabs at the button has another.

## Small tools, no keyframes

Most curves are made from three helpers. `ease(a, b, t)` rises smoothly from 0 to 1 between two times. `bump(a, b, t)` rises and falls back, which suits a flinch or a lamp stutter. `keys(points, t)` interpolates through a short list of time and value pairs, which is as close as the film gets to keyframes, but the points live in the code, next to the reason for them.

Because every value is computed on demand, any frame can be rendered on its own, in any order. That matters when one shot needs fixing: only its frames are rendered again.

## Everyone reads the same clock

The renderer asks the clock for the layers of a frame (see [layered rendering](/how/four-layered-rendering/)). The mixer in `audio/mix.py` reads the same door, lamp and dialogue times to place the sounds (see [mixing and mastering](/how/four-mixing-and-mastering/)). The subtitle tool reads the dialogue list together with each voice take's word timings to decide when each line appears. When the start of a line was moved from 23.4 to 22.9 seconds during the edit, one number changed and the mouth, the voice and the subtitle all followed.

## Read the code

The file is in the repository at [films/four/scene/story.py](https://github.com/apoorvdarshan/compilm/blob/main/films/four/scene/story.py). The same idea, applied to a camera and a cursor, is described for blink in [animation as functions of time](/how/animation-functions-of-time/).
