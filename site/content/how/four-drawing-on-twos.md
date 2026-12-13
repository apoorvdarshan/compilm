---
title: "Drawn on twos: animating four like hand-drawn anime"
description: "four's character changes pose every second frame and breathes on fours, as anime is drawn, and a layer that hasn't changed is copied instead of rendered again."
path: /how/four-drawing-on-twos/
section: how
summary: "Why four's character moves on twos and breathes on fours, and how that halves the rendering by copying frames that did not change."
published: 2026-12-13
updated: 2026-12-13
related: [/how/four-hair-follow-through/, /how/four-layered-rendering/, /how/four-rendering-on-a-macbook-air/, /films/four/]
faq:
  - q: "What does on twos mean?"
    a: "A new drawing every second frame. At 24 frames a second, the character changes pose 12 times a second, which is common in drawn animation and gives it its rhythm."
  - q: "Do the cameras move on twos too?"
    a: "No. Cameras that move do so on every frame, which keeps a push-in smooth while the character keeps a drawn rhythm."
---

Hand-drawn anime rarely changes the drawing on every frame. A character is usually drawn on twos, a new pose every second frame, and slow motion may be held even longer. [four](/films/four/) follows that rhythm on purpose, which makes it read as drawn animation, and also saves a great deal of rendering.

![Her reflection in the mirror, facing out, still as a held drawing](/images/four/still-430.jpg)

## Pose time

`pose_time(frame)` in `story.py` returns the time of the drawing shown on a frame. Counted from the start of the shot, every pair of frames shows the same moment. All of her acting, the head angles, the blinks, the eyes and the mouth, is read at pose time, never at the frame's own time.

Cameras do not follow it. A camera that moves is placed at the frame's own time, so a slow push-in is smooth while the girl inside it keeps the drawn rhythm.

## Breathing on fours

Her breathing lifts her shoulders and head by a couple of millimetres. It is drawn on fours, a new breath position every fourth frame. The rate changes with the story: slow at the start, quicker after the reflection speaks, quick and shallow once the doors open, held when she sees the second girl. Her true reflection breathes with her. A reflection that has stopped obeying her does not breathe at all.

## Copy when nothing changed

Drawing on twos means half the frames of any layer are identical to the one before. The renderer makes a signature for each layer on each frame: its camera, its pose, the state of the lift, and the head's angles a fraction of a second earlier, which drive the hair. If the signature matches the previous frame's, the image is copied instead of rendered. Cameras that stand still copy even more.

In the full render of the polished cut, 1,673 layer images were rendered and 1,241 were copied.

## Read the code

`pose_time`, `breath` and `layers` are in [scene/story.py](https://github.com/apoorvdarshan/compilm/blob/main/films/four/scene/story.py); the signature and copy step are in [render.py](https://github.com/apoorvdarshan/compilm/blob/main/films/four/render.py).
