---
title: "Building the lift in four: steel, glass and seven segments"
description: "four's lift is built from flat rectangles in Python: brushed steel that darkens away from one lamp, a mirror with bands of light, doors and a seven-segment display."
path: /how/four-the-lift-set/
section: how
summary: "How four's lift is made from flat rectangles with brushed steel, a glass sheen, sliding doors and a floor display built from seven segments."
published: 2026-12-13
updated: 2026-12-13
related: [/how/four-colour-ramps/, /how/four-the-mirror/, /how/building-a-city-in-code/, /films/four/]
faq:
  - q: "Why is the lift made of flat rectangles?"
    a: "Anime backgrounds are graphic. Flat panels with a few ink lines and a fall of light read as a drawn set, and they keep the attention on her face."
  - q: "How does the display show a number?"
    a: "Seven rectangles, one per segment. Each digit lists the segments it lights; lit ones get a glowing red material and the rest a dark red one."
---

The lift in [four](/films/four/) is 1.9 metres wide, with a mirror on the back wall, a handrail, a floor display and a pair of sliding doors. It is built in `scene/lift.py` from flat rectangles, each with its own material.

![The girl in the lift with the floor display beside her showing a red 1 on a dark plate](/images/four/still-60.jpg)

## Brushed steel under one lamp

The walls use `mat_steel`, which turns position into darkness. It gets darker further down the wall and toward its edges, away from the lamp overhead. Fine upright streaks are made from noise hashed on columns about a millimetre wide, coarser streaks from wider columns, and soft upright bands from two slow sine waves, where the panels throw the lamp back. The brushing belongs to the panel itself, so on a door leaf it slides with the door.

## The mirror

The glass on the back wall is a holdout, a hole in the picture to be filled by the mirror layer (see [the mirror](/how/four-the-mirror/)). A sheet just in front of it carries slanting bands of the lamp's light, nearly transparent, so the glass reads as a surface. The bands fade when the lamp fails. A thin bevel of light on two edges of the frame finishes it.

## Doors, built twice

The door wall is built twice: once in front of her, for the mirror's view, and once behind her, for shots taken from the mirror's side. Each has two leaves with an ink line and a lit edge, and a dark gap behind them that is deep blue at the floor and black higher up. Opening the doors moves both leaves apart by 96 percent of their width.

## Seven segments

The floor display is a dark plate in a steel bezel with seven rectangles, one per segment, and a small triangle for the arrow. Each digit lists its segments: a 4 lights f, g, b and c. Lit segments get a glowing red material that ignores the film's light, so the number stays bright when the lamp fails. The arrow goes dark when the lift arrives.

## Read the code

The whole set is [films/four/scene/lift.py](https://github.com/apoorvdarshan/compilm/blob/main/films/four/scene/lift.py) and the steel and glass materials are in `scene/look.py`.
