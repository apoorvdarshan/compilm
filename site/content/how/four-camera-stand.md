---
title: "A 2D camera stand in ffmpeg: push-ins, jolts and a punch"
description: "four is photographed like drawn animation: after rendering, ffmpeg's zoompan moves a virtual camera stand over each shot, adding slow push-ins, jolts and a punch-in."
path: /how/four-camera-stand/
section: how
summary: "How ffmpeg adds a drawn-animation camera stand to four's finished frames: slow push-ins, jolts when the lift shudders and a punch-in on the scare."
published: 2026-12-13
updated: 2026-12-13
related: [/how/four-grading-in-ffmpeg/, /how/four-layered-rendering/, /how/cameras-in-code/, /films/four/]
faq:
  - q: "Why move the camera after rendering?"
    a: "Drawn animation is photographed under a camera stand that can push in, shake or jump. Doing that in 2D on the finished frame keeps the drawing still while the frame moves, which is the look of the form."
  - q: "Why scale the frame up three times first?"
    a: "zoompan rounds positions to whole pixels. Scaling up first makes small moves smooth instead of stepping by a pixel at a time."
sources:
  - title: "zoompan filter, FFmpeg Filters Documentation"
    url: https://ffmpeg.org/ffmpeg-filters.html#zoompan
  - title: "rgbashift filter, FFmpeg Filters Documentation"
    url: https://ffmpeg.org/ffmpeg-filters.html#rgbashift
---

In drawn animation, the drawings are photographed under a camera on a stand. The camera can creep in, shake when something hits, or jump closer in a single frame. [four](/films/four/) adds the same moves after rendering, in 2D, on the finished frames.

![The second girl leans against her reflection under red light, the frame pushed in close](/images/four/still-1300.jpg)

## Written down per shot

The moves are a small table, `POST`, in `story.py`. A shot can have a push, how much closer the frame is by the end of the shot; shakes, each a time and a size in pixels; a punch, a time and an amount to jump closer at once; and the point of the frame to close in on. Shot 3 pushes in by 2.2 percent and jolts when the lift shudders at 13.05 seconds. The ending pushes in slowly and punches in by 7.5 percent at the moment she sees the second girl.

## zoompan, three times larger

`compose.py` turns each entry into an ffmpeg `zoompan` filter. The frame is first scaled up three times, because zoompan works in whole pixels and small moves on the original size would step visibly. Zoom grows with the frame number for a push; a punch adds a step that completes over three frames. A jolt adds two sine waves at different speeds to the frame's position, each fading away with a short exponential decay, so it hits hard and settles.

Shots with a jolt are zoomed in by 1.4 percent from the start, so the shake never shows the edge of the picture.

## A split for the scare

At the punch-in the colours of the picture come apart for a quarter of a second: ffmpeg's `rgbashift` moves the red channel one way and the blue the other by five pixels. It is one of the few effects in the film that has no physical cause. It is there to make the cut hurt.

## Read the code

`POST` is in [scene/story.py](https://github.com/apoorvdarshan/compilm/blob/main/films/four/scene/story.py) and `stand` builds the filter in [compose.py](https://github.com/apoorvdarshan/compilm/blob/main/films/four/compose.py). blink, by contrast, moved real 3D cameras: see [cameras in code](/how/cameras-in-code/).
