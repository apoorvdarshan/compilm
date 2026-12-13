---
title: "One maple, a thousand years: growing seed's tree in shaders"
description: "seed's maple is worked out once as it stands in its thousandth year. Every point remembers when the growing tip passed it, so shaders can show the tree at any age."
path: /how/seed-tree-through-a-thousand-years/
section: how
summary: "How one object in seed is the sprout, the sapling and the giant: each point of the tree knows the year it was born, and the shaders show any year."
published: 2026-12-13
updated: 2026-12-13
related: [/films/seed/, /how/seed-frame-by-number/, /how/seed-ageing-a-city/, /how/seed-cartoon-lighting/]
faq:
  - q: "How big is the tree?"
    a: "About 2,300 branches and 50,000 leaves in its thousandth year, 22 metres tall."
  - q: "How fast does it grow?"
    a: "Slowly at first, as a seedling does: 15 cm in its first year, 1.4 m by its fourth, 13.5 m at a hundred years and 22 m at a thousand."
---

The maple in [seed](/films/seed/) starts as a seed leaf a few millimetres long and ends as a 22 metre giant with a lamp post swallowed in its bark. It is one object the whole time. The tree is worked out once, as it stands in its thousandth year, and the shaders show it as it was in any year before that.

![The trunk of the giant maple in a forest, a lamp post leaning in its bark](/images/seed/still-1585.jpg)

## Every point knows its birthday

In `src/tree.js` every branch is a line of points, and every point carries the year the growing tip passed it. The leader's height follows a table: 15 cm after the first year, 1.4 m by the fourth, 5.4 m at twenty years, 13.5 m at a hundred, 22 m at a thousand. A point at 5 m was therefore born in about year eighteen.

When a frame is drawn, the shader knows the year. Wood born after that year has no thickness at all, so the branch simply is not there yet. Wood thickens with age, so the trunk widens through the centuries while the youngest twigs stay thin.

## Branches, shed and kept

A real maple loses its lowest branches as its crown rises. The tree does too: the young tree's branches each have a year of death and are shed, lowest first. The limbs that stay set out when the leader passes them and reach for the edge of the crown for centuries, inside an envelope that leans out over the street junction. Twigs grow in opposite pairs, each pair turned a quarter from the last, as maples grow. Roots rise out of the ground as the tree ages and heave the paving.

## Every leaf, every year

There are about 50,000 leaves, each with its own frame and stalk. Through each year a leaf opens in spring, turns gold in autumn, falls, drifting with the wind to the ground, and comes back the next spring. Bark goes from a green shoot to a brown twig to grey, furrowed bark. The first leaves of all are two narrow seed leaves, the first thing to open after the rain.

## Read the code

Everything above is in [films/seed/three/src/tree.js](https://github.com/apoorvdarshan/compilm/blob/main/films/seed/three/src/tree.js), about 400 lines.
