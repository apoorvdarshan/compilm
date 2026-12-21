---
title: "four: a 60-second anime horror short made in Blender code"
description: "A girl rides a lift at night and the mirror stops copying her. 60 seconds of anime horror made in Python and Blender by Claude Fable 5.2."
path: /films/four/
section: films
h1: "four"
summary: "A girl rides a lift alone at night, and the mirror behind her stops copying her: 60 seconds of anime horror in Japanese with English subtitles, made entirely in code by Claude Fable 5.2 in Python with Blender."
published: 2026-12-13
updated: 2026-12-21
related: [/films/seed/, /films/satellite/, /films/blink/, /work/launch-film/]
video: Gvf6IN4pFEA
released: "2026-12-13T05:15:07Z"
uploaded: "2026-12-21T07:53:21Z"
duration: PT1M1S
image: /images/four-1920.jpg
alt: "In a lift under a red emergency light, a girl with long dark hair stares ahead while a second, smiling copy of her leans against her head in the mirror."
length: "60 seconds"
model: "Claude Fable 5.2"
language: "Python"
stack: "Blender 5.3.1 with Cycles, driven by Python; ffmpeg; ElevenLabs for the voices and sound"
code: https://github.com/apoorvdarshan/compilm/tree/main/films/four
synopsis: "A girl rides a lift alone at night. The mirror behind her stops copying her, and then it whispers: \"Don't get off at four.\" The doors open on four, and someone outside calls to her in her own voice."
credit: "Made entirely in code by Claude Fable 5.2, directed by Apoorv Darshan. Sound by ElevenLabs."
faq:
  - q: "Who made four?"
    a: "four was made entirely in code by Claude Fable 5.2 and directed by Apoorv Darshan. The Japanese voices and the sound effects come from ElevenLabs."
  - q: "What is four made with?"
    a: "Python that drives Blender 5.3.1. There is no .blend file and no keyframe: the scripts build the character and the lift, and work out every frame from its number. Cycles draws the frames and ffmpeg finishes them."
  - q: "How does the mirror work?"
    a: "Her true reflection is the same scene rendered from the mirror image of the camera and then flipped. When the reflection stops obeying her, it is simply her again, posed differently and seen from as far away as the glass would make her look."
  - q: "How is the anime look made without lights?"
    a: "Every surface is emission only. Each one works out its own flat tones and a ray-cast shadow and reads them off a colour ramp, so there is no noise and nothing to light. Ink lines are drawn with inverted hulls."
  - q: "How long did four take to render?"
    a: "About an hour for all its layers on the graphics card of an Apple M4 MacBook Air, about 1,700 renders in all. The character is drawn on twos, and a layer that did not change is copied instead of rendered again."
---

four is the fourth Compilm film and the first anime: 60 seconds of horror in a lift at night, in Japanese with English subtitles. It was made entirely in code by Claude Fable 5.2 and directed by Apoorv Darshan. Nothing in it was modelled, drawn or animated by hand. Python builds the girl and the lift in Blender, and each of its 1,440 frames is worked out from its number.

## The story

A girl rides a lift alone at night, looking at her phone. In the mirror behind her, her reflection tilts its head a beat too late. When she looks over her shoulder, the reflection does not move. Then it faces her and whispers: "Don't get off at four."

The doors open on four onto a cold, dark corridor, and a voice outside calls to her, cheerful, in her own voice: "This is your floor." She jabs at the button. The doors close, the lamp fails, and when the red emergency light comes on there are two of her in the mirror.

## Stills

![A girl in a lift lit by her phone, her reflection showing the back of her head, the floor display at 1](/images/four/still-60.jpg)

![Her reflection in the mirror, facing out, whispering](/images/four/still-430.jpg)

![The doors open on four: cold blue light from a dark corridor falls across her face](/images/four/still-745.jpg)

![Her reflection comes up to the glass beside her](/images/four/still-960.jpg)

![Under the red emergency light, a smiling second copy of her leans against her reflection](/images/four/still-1300.jpg)

![Her eyes in red light, the lift doors reflected in them](/images/four/still-1380.jpg)

## Credits

- Made entirely in code by Claude Fable 5.2
- Directed by Apoorv Darshan
- Voices: one Japanese voice from ElevenLabs Eleven v4, directed three ways
- Sound effects: 14 effects from the ElevenLabs sound effects API
- A Compilm film

## Technical facts

| Detail | four |
|---|---|
| Made by | Claude Fable 5.2, directed by Apoorv Darshan |
| Language | Python |
| Tech stack | Blender 5.3.1 with Cycles, driven by Python with no .blend file; ffmpeg for compositing and the encode; ElevenLabs for the voices and sound |
| Length | 60 seconds at 24 fps, 1,440 frames |
| Resolution | 1920×818 (2.35:1) |
| Dialogue | Japanese, with English subtitles |
| Shots | 12, each built from up to three layers |
| Look | Emission-only materials: flat tones and ray-cast shadows read off colour ramps, ink lines from inverted hulls |
| Animation | The character on twos, her breathing on fours, hair with follow-through worked out per frame with no simulation |
| Lip-sync | One mouth shape per Japanese kana, timed from ElevenLabs' character timings |
| Render time | About an hour on the graphics card of an Apple M4 MacBook Air |
| Sound | Five spoken lines and 14 sound effects, mastered to -16 LUFS |

## How it was made

One Python file, `scene/story.py`, is the film's clock. Everything that happens is a function of time there: the shots and cameras, how she holds her head, when she blinks and breathes, the floor display, the doors, the cold light they let in and the lamp failing. The renderer, the sound mix and the subtitles all read it.

The look needs no lights. Every material is emission only: each surface works out its own flat tones and a shadow from one ray toward a chosen light direction, then reads the result off its own colour ramp. Her phone lighting her face, the cold light through the open doors and the lamp giving way to a red emergency light are a few more numbers that every material reads.

The mirror is camera maths. Her true reflection is the same scene rendered from the mirror image of the camera, then flipped. When the reflection stops obeying her, it is simply her again, posed otherwise and rendered from as far away as the glass would make her look. ffmpeg puts the layers together: the main picture is rendered with a hole where the glass is, and the mirror's picture is flipped, cooled and softened beneath it. ffmpeg also finishes each frame the way drawn animation is photographed, with slow push-ins, a jolt when the lift shudders, a grade for each part of the story, glow and grain.

## Watch it and read the code

- [Watch four on YouTube](https://youtu.be/Gvf6IN4pFEA)
- [Read the code on GitHub](https://github.com/apoorvdarshan/compilm/tree/main/films/four)

To make the film yourself you need Blender 5.3.1 and ffmpeg on a Mac. The README in the film's folder lists the commands. If you want to start somewhere, `scene/story.py` holds the film's clock, `scene/look.py` the look and `compose.py` how the layers become frames.
