---
title: "The blackout wave: how satellite turns the lights off"
description: "In satellite the lights go out region by region: each town has a key, the moment its grid fails, set by a wave from the first city, its region and a flicker."
path: /how/satellite-blackout-wave/
section: how
summary: "How one number, the blackout, turns off satellite's cities region by region, with the flicker of a failing grid and one city held to the end."
published: 2026-12-13
updated: 2026-12-13
related: [/films/satellite/, /how/satellite-city-lights-from-orbit/, /how/four-story-clock/, /how/animation-functions-of-time/]
faq:
  - q: "How is the blackout animated?"
    a: "With one value on the clock that rises over the film. Each town goes dark when that value passes its own key, so the whole sequence is driven by a single number."
  - q: "Why do lights flicker before going out?"
    a: "Failing grids flicker. Near its key each town's light is jittered by a fast noise, so it stutters before it dies."
---

The central event of [satellite](/films/satellite/) is the world going dark: first one city, then the country around it, then region after region toward the horizon, until one last city flickers and dies. It is driven by a single number on the film's clock.

![The satellite alone over a black Earth after the lights have gone out](/images/satellite/still-1681.jpg)

## One number

The clock in `scene/story.py` keys a value called the blackout, which rises over the film. Every town on the planet has its own key, a moment in blackout units. A town is lit while the blackout is below its key and goes dark when it passes. Animating the whole sequence means animating one number.

## A key for every town

The key is built from three parts in `grid_key`. A wave spreads out from the first city: towns further from it fail later. The planet is split into regions about 1,000 km across, Voronoi cells, each with its own offset, so neighbouring regions go out at different moments rather than in a perfect circle. And the country right around the first city goes first, in the seconds after the city itself, whatever its region.

The first city has its own switch, keyed separately with its own flicker, and every town within 70 km of it goes with it at once. A marked last city is held on to the end.

## The flicker of a failing grid

Near its key, each town's light is jittered by a fast noise that changes over time, so it stutters on and off before it dies, the way a failing grid does. Each town is also nudged a little before or after its neighbours, so the edge of the darkness is ragged.

## Searching, then one light

After the last city dies, the satellite is alone over a black Earth. Its dish turns one way and then the other, searching. As it passes into the Earth's shadow the light on it goes orange, red and out. Then, far below in the dark, one light comes on.

## Read the code

`grid_key` and `alive` are in [films/satellite/scene/earth.py](https://github.com/apoorvdarshan/compilm/blob/main/films/satellite/scene/earth.py); the blackout curve is in `scene/story.py`.
