---
title: "Grading four in ffmpeg: calm, cold, sick and red"
description: "Each part of four has its own grade, applied by ffmpeg after compositing: calm, cold, sick and an emergency red, then a glow, dark corners and fine grain."
path: /how/four-grading-in-ffmpeg/
section: how
summary: "The four grades of four, from calm to emergency red, and the glow, vignette and grain added to every frame with ffmpeg."
published: 2026-12-13
updated: 2026-12-13
related: [/how/four-camera-stand/, /how/four-light-of-the-moment/, /how/four-colour-ramps/, /films/four/]
faq:
  - q: "Why is the red light a grade and not a lamp?"
    a: "A grade can keep three tones: pale where the light is strong, red in the middle and black in the dark. Lighting the scene red would have flattened everything into one red."
  - q: "Why add grain to a clean render?"
    a: "The soft gradients of the walls and vignette band visibly when compressed. A little moving grain breaks up the bands."
sources:
  - title: "colorchannelmixer and curves filters, FFmpeg Filters Documentation"
    url: https://ffmpeg.org/ffmpeg-filters.html#colorchannelmixer
---

The renders of [four](/films/four/) are clean and flat. The mood comes afterwards, in `compose.py`, where every frame passes through a grade chosen by the part of the story it belongs to.

![Extreme close-up of her eyes under the red emergency light: pale skin, red shadows, black lashes](/images/four/still-1380.jpg)

## Four grades

The `GRADE` table in `story.py` says which grade a shot uses, and from which second. Calm is used in the opening: shadows nudged toward blue, highlights a little warmer, a gentle contrast curve. Cold is for the mirror speaking and the open doors: shadows pushed further toward blue and a deeper curve. Sick follows the doors shutting: green pushed into shadows and midtones, highlights pulled down, so the lift feels unwell.

Red is the emergency light, from 51.88 seconds. It is a channel mix followed by separate curves per channel: bright areas stay pale, midtones go red, darks fall to black. The mirror's picture reaches this step already cooler and dimmer than the lift, so it gets its own, more open version of the red grade.

A grade begins on the frame nearest its time. An early version rounded that wrongly, and the red light never appeared in the full render, only in single test frames. The fix was to compare frame numbers instead of times.

## Glow

After the grade, the bright parts of the picture are pulled out with a curve, blurred by about 20 pixels and screened back over the frame at half strength. The floor display, the doors' light and highlights in her eyes bleed slightly into their surroundings, as they would through a lens.

## Dark corners and grain

A single picture, generated once, darkens the corners and the bottom of the frame. It is laid over every shot except the black title card. Last, a little temporal noise is added, which hides banding in the soft gradients when the film is compressed for YouTube.

## Read the code

`GRADES`, the glow and the vignette are in [compose.py](https://github.com/apoorvdarshan/compilm/blob/main/films/four/compose.py); `GRADE` and `GLOW` are in `scene/story.py`.
