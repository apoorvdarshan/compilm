---
title: "The light of the moment: phone, doors and lamp in four"
description: "four's changing light is a few numbers every material reads: her phone on her chin, a cold band through the doors, a lamp that fails."
path: /how/four-light-of-the-moment/
section: how
summary: "How four's phone glow, cold door light and failing lamp are a few scene values that every material reads after its colour ramp."
published: 2026-12-13
updated: 2026-12-13
related: [/how/four-colour-ramps/, /how/four-toon-shading-without-lights/, /how/four-grading-in-ffmpeg/, /films/four/]
faq:
  - q: "How does the phone light only her face?"
    a: "It is computed from distance and direction: points near the phone, below the frame, that face toward it get a pale blue tint. Her chin and mouth catch most of it, her eyes less, her brow none."
  - q: "Why does the lamp stay dim after it fails?"
    a: "Once it has failed at 48 seconds it never quite comes back: a floor of 14 percent dimming is kept for the rest of the film, so the lift feels wrong from then on."
---

The light in [four](/films/four/) changes with the story. Her phone lights her face in the opening. When the doors open, a band of cold light falls through them. The lamp stutters when the lift shudders, fails when something comes in, and gives way to a red emergency light. None of this is a lamp in the scene. It is a handful of numbers that every material reads in its last step.

![Cold blue light from the open doors falls across her face in a dark lift](/images/four/still-745.jpg)

## The last step of every material

After a material has read its colour off its ramp, it passes through `emit` in `look.py`, which applies the light of the moment. The values come from the scene: `at_phone` for the phone, `at_band` and `at_cold` for the door light, `at_dim` for the lamp. The renderer sets them for every layer from the film's clock.

## Her phone

While she looks at her phone, a pale blue light comes from a point just below the frame where she holds it. A surface catches it if it is within about 40 cm of that point and faces toward it, so her chin and mouth light up most, her eyes less and her brow not at all. The brightness flickers slightly every half second as she scrolls, and fades out when she looks up at seven seconds. Ink lines and her dark top ignore it.

## The doors

When the doors open, a vertical band as wide as the gap falls across the lift. Anything inside the band is shifted toward blue and darkened: red and green are cut, a little blue is added. The band's edges are softened over about a tenth of its width so it does not look like a cut-out.

## The lamp

`dim(t)` in the clock says how dark the lamp is: a short stutter at 13 seconds when the lift shudders, a hard flicker at 48 when the doors close, then out completely at 51.6. While the doors are open the lamp gives way by 40 percent to the light from outside. After the first failure it never quite recovers, and what the lamp loses, the door light keeps. At 51.88 seconds the red emergency light takes over, which is a grade on the finished frame (see [grading in ffmpeg](/how/four-grading-in-ffmpeg/)).

## Read the code

`emit` and the phone constants are in [scene/look.py](https://github.com/apoorvdarshan/compilm/blob/main/films/four/scene/look.py); `dim`, `doors` and `phone` are in `scene/story.py`.
