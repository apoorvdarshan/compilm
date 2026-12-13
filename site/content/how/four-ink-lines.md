---
title: "Ink lines in four: inverted hulls with painted weight"
description: "four's outlines are inverted hull shells whose thickness follows a painted weight: heavy on the jaw, light on the skull, fine on the nose."
path: /how/four-ink-lines/
section: how
summary: "How four draws its outlines with inverted hulls, weighted heavier on the jaw and lighter on the skull, and thinned as the camera moves away."
published: 2026-12-13
updated: 2026-12-13
related: [/how/four-toon-shading-without-lights/, /how/four-colour-ramps/, /how/four-ray-cast-shadows/, /films/four/]
faq:
  - q: "What is an inverted hull?"
    a: "A slightly larger copy of a mesh with its faces turned inside out. From the camera, the near half is invisible and the far half shows past the edge of the shape as an outline."
  - q: "What went wrong with the line in the first cut?"
    a: "In frontal close-ups the hull's two halves met edge-on down the middle of her face and drew a hair-thin vertical line. The material now leaves a narrow strip there undrawn, above the nose line."
sources:
  - title: "Solidify modifier, Blender Manual"
    url: https://docs.blender.org/manual/en/latest/modeling/modifiers/generate/solidify.html
---

The outline around the girl's face in [four](/films/four/) is not drawn afterwards on top of the picture. It is part of the 3D scene: an inverted hull, a thin shell around each mesh whose faces point inward.

![Extreme close-up of her eyes in red light, with a heavy ink line along the lids and a fine line on the nose](/images/four/still-1380.jpg)

## How the shell becomes a line

Each mesh that needs a line gets a shell a couple of millimetres larger than itself, with its faces flipped. Seen from the camera, the half of the shell between the camera and the mesh faces away, and the hull material makes back faces transparent. The other half shows only where it sticks out past the silhouette, as a thin dark rim. The rim moves with the shape, so the line is always where the edge is, from any angle.

## Painted weight

A drawn line is not the same thickness everywhere. In `scene/character.py`, each vertex of the head gets a weight that the shell's thickness follows. The line is heaviest along the jaw and chin, lighter over the skull, fine on the nose, and it stops partway up the bridge of the nose instead of fading. The cheek on the side of the light gets a lighter line than the cheek in shadow. The neck, top and collar get their own hulls with their own thickness.

## Thinner with distance

A line that looks right in a close-up is too heavy in a wide shot. The renderer scales the line with the camera's distance from her head before every frame, so the ink keeps a similar weight on screen whether the shot is a wide in the lift or her eyes filling the frame.

## A flaw found at full size

In the frontal close-ups of the first polished render, a hair-thin vertical line ran down the middle of her face. The two halves of the shell were meeting edge-on there and drawing a sliver. The hull material now leaves a strip about a millimetre wide down the centre of the face undrawn, above the point where the nose line is meant to appear. The close-ups were rendered again, and the line was gone.

## Read the code

The hull material is `mat_hull` in [films/four/scene/look.py](https://github.com/apoorvdarshan/compilm/blob/main/films/four/scene/look.py), and the weights are set in `scene/character.py`.
