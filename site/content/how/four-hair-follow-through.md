---
title: "Hair that follows through, with no simulation, in four"
description: "In four, each point of a clump of hair uses the head's angle from slightly earlier, scaled down with distance from the root. Any frame can be worked out on its own."
path: /how/four-hair-follow-through/
section: how
summary: "How four's hair swings and settles after a head turn without a physics simulation, so every frame can still be rendered on its own."
published: 2026-12-13
updated: 2026-12-13
related: [/how/four-drawing-on-twos/, /how/four-story-clock/, /how/four-toon-shading-without-lights/, /films/four/]
faq:
  - q: "Why not simulate the hair?"
    a: "A simulation has to run from the first frame to know the last. In four every frame is a function of its time, so the hair is too: it can be computed for frame 900 without frames 1 to 899."
  - q: "Why did the hair look like a cape in the first cut?"
    a: "The long hair was pushed out of the body forward, over her shoulders and chest. It is now swept behind the shoulders and lies on her upper back."
---

When the girl in [four](/films/four/) whips her head round to look over her shoulder, her hair follows a moment later and settles. There is no hair simulation. Each strand works out where it should be from the head's motion alone.

![The girl in the lift with long dark hair falling behind her shoulders; her reflection shows the back of her head](/images/four/still-60.jpg)

## Late, and less

The hair is made of clumps called blades: the fringe, the locks beside her face and the long hair down her back. Each blade has a centre line. Its root is fixed to the head. Every point further along uses the head's angles from a little earlier, and the further from the root, the earlier: the delay grows with the distance along the clump. The same points also care less about how the head is tilted and more about gravity, so the tips hang straight while the roots go round with the head.

That is the whole follow-through, and it needs only one thing: the head's angles at any past moment. The film's clock already provides those, so any frame can be computed on its own.

## Long hair behind the shoulders

In the first cut the long hair was pushed out of the body forward, so it lay over her shoulders and chest like a cape. The second cut sends it behind the shoulders: below the skull, each column of hair is drawn in toward the middle of her back and laid on the back of her top. Long hair also follows a head turn only partly, 45 percent, so when she looks over her shoulder the mass of hair stays behind her instead of swinging round her neck.

## A sheet, not strands

Behind her head the long hair is one sheet hung from ear to ear in 37 columns, each moving like a clump. Together they never part to show the scalp. Lighter locks and a few thin strands are painted into the sheet's material, and a duller ring of light crosses the back of her head, so in the mirror the back of her head reads as hair and not a shape.

## Painted where it is always covered

When she bows her head, the long hair hangs clear of her neck. The back of her neck and skull are painted the colour of her hair, so nothing pale ever shows between the clumps.

## Read the code

Blades, the follow-through and the long hair's path are in [films/four/scene/hair.py](https://github.com/apoorvdarshan/compilm/blob/main/films/four/scene/hair.py).
