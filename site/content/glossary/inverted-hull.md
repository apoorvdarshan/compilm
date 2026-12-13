---
title: "Inverted hull outlines: a glossary entry"
description: "The inverted hull method draws outlines with a slightly larger, inside-out copy of a mesh. How it works, its weaknesses and how four weights its lines."
path: /glossary/inverted-hull/
section: glossary
summary: "An outline drawn by a slightly larger, inside-out copy of a mesh, used for four's ink lines."
published: 2026-12-13
updated: 2026-12-13
related: [/how/four-ink-lines/, /how/seed-ink-lines/, /glossary/toon-shading/]
---

An **inverted hull** is a way to draw outlines in 3D. Each mesh gets a shell a little larger than itself with its faces turned inside out. From the camera, the near half of the shell is invisible, and the far half shows only where it sticks out past the silhouette: a dark rim that follows the edge from any angle.

## Strengths and weaknesses

It is cheap and works in any renderer. Line weight can vary by painting the shell's thickness. Its weaknesses: it only outlines silhouettes and folds that face away, not edges inside a flat area, and where two halves of a shell meet edge-on it can draw a stray sliver.

## The alternative

Lines can also be found after rendering, from depth and surface direction. [seed](/films/seed/) does that: see [ink lines from shapes](/how/seed-ink-lines/).

## In the Compilm films

[four](/films/four/) draws its ink with inverted hulls weighted heavy on the jaw and light on the skull, and masks a stray line down the middle of the face: see [ink lines in four](/how/four-ink-lines/).

## Related terms

[Toon shading](/glossary/toon-shading/), [emission shading](/glossary/emission-shading/).
