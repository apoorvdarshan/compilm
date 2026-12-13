---
title: "Ageing a city in shaders: rust, moss, snow and collapse"
description: "In seed the city ages in its shaders: rust and moss spread with the years, snow settles in patches, windows go deep into walls and towers break off lower."
path: /how/seed-ageing-a-city/
section: how
summary: "How seed's city is built once and aged by its shaders through a thousand years, from rusting cars to towers sinking into a forest."
published: 2026-12-13
updated: 2026-12-13
related: [/films/seed/, /how/seed-tree-through-a-thousand-years/, /how/building-a-city-in-code/, /how/seed-cartoon-lighting/]
faq:
  - q: "How do the windows look deep without modelling rooms?"
    a: "The shader follows the eye's line through each window to the glass set back behind the wall, so a flat wall looks like it has depth and frames."
  - q: "Does the tower collapse use a physics simulation?"
    a: "No. It falls on the clock at 43 seconds over 3.4 seconds, as a function of time, with its own dust, so any frame of the fall can be drawn alone."
---

[seed](/films/seed/) takes a dead city through a thousand years. The city is built once, as a grid of towers with fire escapes, balconies, water tanks and shop signs, cracked streets, cars and lamp posts. Time does the rest, in the shaders.

![Roofless towers covered in green around the gold maple, seen from above](/images/seed/still-1490.jpg)

## Windows that go into the wall

A tower in `src/city.js` is a box, but its windows do not look painted on. The shader follows the eye's line through each window to the glass set back behind the wall, so frames have depth and glass sits in shadow. In later years, something grows in some of the windows.

## Time on every surface

The year from the clock reaches every material. Rust spreads over cars and metal, moss and ivy climb walls, and grass and weeds fill the cracks in the street. Snow settles in patches on surfaces that face up, with an uneven edge, and rain darkens them. Near the junction where the maple stands, walls get more detail: a fire escape, balconies, boxes under windows, awnings over the doors.

## A forest that spreads

`src/veg.js` brings the green back: weeds in the cracks first, then grass, flowers and bushes, then a forest that spreads out from the maple's street, street by street. By the thousandth year the streets are a forest and the lamp post on the corner is held in the giant's bark.

## Towers that sink

Over the centuries the towers break off lower and lower until they sink into the trees. One collapse is an event of its own: across the junction a tower gives way at 43 seconds and comes down over 3.4 seconds in its own dust, during the storm, all as a function of film time.

## Read the code

The city is [src/city.js](https://github.com/apoorvdarshan/compilm/blob/main/films/seed/three/src/city.js) and [src/props.js](https://github.com/apoorvdarshan/compilm/blob/main/films/seed/three/src/props.js), the plants are `src/veg.js` and the weather and the collapse are `src/fx.js`. blink's night city, built in Blender, is described in [building a city in code](/how/building-a-city-in-code/).
