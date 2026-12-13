---
title: "City lights from orbit: thousands of points in a shader"
description: "satellite's night side is lit by thousands of separate points: dense in cities, thinning through suburbs, traced along coasts, with dark country between. No blobs."
path: /how/satellite-city-lights-from-orbit/
section: how
summary: "How satellite draws city lights the way they look from orbit: separate points placed by a population field, never a smooth glow."
published: 2026-12-13
updated: 2026-12-13
related: [/films/satellite/, /how/satellite-blackout-wave/, /how/satellite-earth-at-true-scale/, /how/building-a-city-in-code/]
faq:
  - q: "Why separate points instead of a glow?"
    a: "Photographs of the Earth at night from orbit show cities as clusters of tiny lights strung along roads, not soft blobs. A smooth glow reads as fake immediately."
  - q: "Are the cities real places?"
    a: "No. The continents are made from noise, and so are the cities. The pattern follows real rules, such as people living along coasts, without copying any real map."
---

At night, cities seen from orbit are not glowing patches. They are thousands of separate lights, dense in the centre, thinning through the suburbs, strung along highways, with wide dark country between. [satellite](/films/satellite/) draws them that way, entirely in a shader.

![The Earth's night side from orbit, cities as clusters of tiny lights along the coasts](/images/satellite/still-600.jpg)

## A field that says where people live

The night-side material in `scene/earth.py` starts with a population field: a noise over the planet that says how likely any tiny point is to be lit. People live on coasts, so a band just inland of every shore is added to it, and the lights trace the coastlines the way they do in photographs.

## Towns as points

Towns come from Voronoi cells at several scales. Each cell has a random radius, cubed so there are a few big towns and many small ones. Inside a town, density falls off from the centre. Then a very fine pattern decides, point by point, whether each tiny light is on, with the density as its chance. Nothing is a smooth blob: zoom in and every town is grains of light.

## Lit from below, seen from above

The lights are emission, so they glow on the night side regardless of the sun. Where the day side begins they fade out, and the land takes over with its own colours. The atmosphere, computed separately, adds its thin blue and orange edge at the horizon and the green airglow above it.

## Ready to go out

Every town carries a key: the moment in the blackout when its grid fails. That is what lets the lights go out region by region later in the film, described in [the blackout wave](/how/satellite-blackout-wave/).

## Read the code

The population field, towns and lights are in the Earth material in [films/satellite/scene/earth.py](https://github.com/apoorvdarshan/compilm/blob/main/films/satellite/scene/earth.py).
