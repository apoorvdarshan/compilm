---
title: "Ink lines from shapes: how seed outlines its world"
description: "seed draws ink lines after each frame, wherever depth breaks, a surface turns sharply or one part meets another, thinning with distance and fading out of focus."
path: /how/seed-ink-lines/
section: how
summary: "How seed finds its ink lines in a pass after drawing, from depth, the way surfaces face and where parts meet."
published: 2026-12-13
updated: 2026-12-13
related: [/films/seed/, /how/seed-cartoon-lighting/, /how/four-ink-lines/, /how/seed-sub-frame-blending/]
faq:
  - q: "How is this different from four's outlines?"
    a: "four puts its lines in the 3D scene as inverted hulls. seed finds them in 2D after the frame is drawn, from what each pixel says about its depth, direction and part."
  - q: "Why do lines fade out of focus?"
    a: "A sharp black line on a blurred background looks pasted on. seed thins and fades its lines where the lens is out of focus, so they blur with what they outline."
---

The outlines in [seed](/films/seed/) are not part of any model. They are found after each frame is drawn, by looking at the shapes on screen. The result is a line that follows every edge of the city and the tree from any camera, without a single line being placed by hand.

![From above, the maple in gold among roofless towers covered in green](/images/seed/still-1490.jpg)

## A pass that says what each pixel is

Before the ink is found, the scene is drawn once more in a special pass. In it, a material does not compute colour. It only says which way its surface faces and which part of the scene it belongs to. Together with the depth of each pixel, that is all the line finder needs.

## Three reasons for a line

`src/post.js` draws a line wherever one of three things happens between neighbouring pixels: the depth breaks, meaning one object is in front of another; the surface turns sharply, as at the corner of a building; or one part meets another, such as a lamp post against a wall of the same depth. Each catches edges the others miss. Depth alone would miss a window frame; part changes alone would miss the fold of a roof.

## Weight by distance and focus

Lines thin out and fade with distance, so the far towers do not turn into a black tangle. They also fade where the lens is out of focus, so a blurred background keeps soft edges instead of hard black outlines laid on top of a blur.

## After the ink

The same file then finishes the frame: the sub-frames are blended (see [sub-frame blending](/how/seed-sub-frame-blending/)), then bloom, the colour grade, a vignette, grain and, at the end, the title.

## Read the code

The ink and the finishing passes are in [films/seed/three/src/post.js](https://github.com/apoorvdarshan/compilm/blob/main/films/seed/three/src/post.js), and the special pass's material code is in `src/glsl.js`. For a different approach to the same job, see four's [inverted-hull ink lines](/how/four-ink-lines/).
