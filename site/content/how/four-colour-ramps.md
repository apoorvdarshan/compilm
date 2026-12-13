---
title: "Colour ramps per material: how four's palette works"
description: "Every material in four reads its colour from its own ramp, from lit tone to deepest shadow. Changing the film from pastel to night meant editing ramps, not shapes."
path: /how/four-colour-ramps/
section: how
summary: "Each material in four has its own colour ramp from light to shadow, which made it possible to repaint the whole film without touching its drawing."
published: 2026-12-13
updated: 2026-12-13
related: [/how/four-toon-shading-without-lights/, /how/four-the-lift-set/, /how/four-grading-in-ffmpeg/, /films/four/]
faq:
  - q: "How does a material find its ramp?"
    a: "By its name. A table in look.py maps names such as skin, hair, lift_wall and ldoor to a list of stops, and a material named hair reads the hair stops."
  - q: "Why did the palette change?"
    a: "The first cut used warm beige walls and a pale blue mirror, which looked bright and pleasant. For horror the lift became dark steel under a cold lamp."
---

In [four](/films/four/), every material draws in two steps: it works out how dark each point is, from 0 in full light to 1 in its deepest shadow, and then it reads a colour for that darkness off its own colour ramp. The ramps are the film's palette, and they all live in one table.

![Two copies of the girl under a red emergency light: pale where the light falls, deep red in the shadows](/images/four/still-1300.jpg)

## A ramp is a short list of stops

Each entry in the `PAL` table in `scene/look.py` is a list of darkness values and colours. Her skin goes from a warm near-white in the light, through two pinks, to a muted plum in shadow. Her hair goes from a pale violet highlight to a deep blue-violet. The lift's walls go from a pale green where the lamp falls, through teal, to a near-black blue. A colour is read by sliding along the stops, so a material can use any darkness in between and get a matching tone.

Most materials use only a few darkness values, which is why the picture looks flat and drawn rather than shaded. The ramp decides what those few tones are.

## Repainting without redrawing

Because the drawing never mentions a colour, the palette can be changed in isolation. The first cut of four used a warm beige lift and a light blue mirror. It read as pleasant, which is wrong for horror. The second cut replaced the lift's ramps with steel under a cold lamp, pale green to deep blue, and the shapes of every highlight and shadow stayed exactly where they were.

## Light that is not on the ramp

Some light is not part of a material at all. The glow of the floor display is an emission colour that ignores the ramps, so it stays bright red in every shot. The cold light through the open doors, the phone in her hand and the failing lamp are applied after the ramp, as described in [the light of the moment](/how/four-light-of-the-moment/). The red emergency light at the end is not a ramp either: it is a grade applied to the finished frame, described in [grading in ffmpeg](/how/four-grading-in-ffmpeg/).

## Read the code

The `PAL` table and the `ramp` function are in [films/four/scene/look.py](https://github.com/apoorvdarshan/compilm/blob/main/films/four/scene/look.py). Colours are written as screen hex values and converted to scene-linear values before they reach the renderer.
