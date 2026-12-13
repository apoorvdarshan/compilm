---
title: "The mirror in four: a reflection made from camera maths"
description: "four's mirror is two renders: her true reflection is the scene seen from the mirrored camera and flipped, and a disobedient one is simply her, posed differently."
path: /how/four-the-mirror/
section: how
summary: "How four's mirror works: a second camera behind the glass for a true reflection, and a second pose for a reflection that stops obeying her."
published: 2026-12-13
updated: 2026-12-13
related: [/how/four-layered-rendering/, /how/four-story-clock/, /how/four-grading-in-ffmpeg/, /films/four/]
faq:
  - q: "Why not use a real mirror material?"
    a: "A reflective surface can only show the same pose. The story needs the reflection to lag, freeze and then face her, so the reflection has to be a separate render of her with its own pose."
  - q: "Why is the reflection blurred and tinted?"
    a: "Glass in a lift is never as clear as the room in front of it. The mirror layer is flipped, softened slightly and made cooler and dimmer before it goes under the main picture."
---

The mirror is the main character of [four](/films/four/). For the first few seconds it behaves. Then it tilts its head a beat late, stays still when she looks over her shoulder, and finally faces her and speaks. None of that is possible with a reflective material, which can only copy. So the mirror is a separate render.

![Her reflection fills the frame, facing out of the mirror and looking straight at the camera](/images/four/still-430.jpg)

## A true reflection

For a true reflection, the scene is rendered a second time from the camera's mirror image: the same camera, reflected through the plane of the glass. In `story.py` that is `mirror_back`: the camera's distance in front of the mirror wall becomes the same distance behind it. The picture from that camera shows the back of her head, as a mirror behind her would, and once it is flipped left to right it lines up with the main picture.

In this render the lift is built the other way round, with the door wall behind the camera visible and the mirror wall hidden, because that is what a mirror on the back wall sees.

## A reflection that disobeys

When the reflection stops copying her, it is simply her again, rendered with a different pose: `head_refl` returns its own angles, a beat late in shot 2, frozen in shot 3, facing out in shot 4. To look the right size and depth, it is rendered from a camera moved back by the distance the glass would add (`mirror_front`). In the shot where it comes up to the glass, that distance shrinks over three seconds, so it grows larger in the mirror while she stands still.

A small detail sells it: her true reflection breathes with her, and a disobedient one does not breathe at all.

## Putting it in the frame

The main picture is rendered with a hole where the glass is: the mirror's quad uses a holdout material, which renders as transparent. The mirror layer goes underneath, flipped, softened with a small blur and tinted cooler and dimmer than the lift. The details of that step are in [layered rendering](/how/four-layered-rendering/). A thin sheet with slanting bands of light sits on the glass in the main picture, so it reads as a surface and not a window.

## Read the code

The two camera functions and every reflection pose are in [films/four/scene/story.py](https://github.com/apoorvdarshan/compilm/blob/main/films/four/scene/story.py).
