---
title: "An orbit on the clock: timing satellite's 86 seconds"
description: "satellite's clock keys, for every frame, how far the satellite has flown, where the sun is, how much of the Earth is lit and the light on the satellite itself."
path: /how/satellite-orbit-clock/
section: how
summary: "How satellite's clock turns 86 seconds into an orbit: the ground sliding by, the sun behind the satellite, the blackout and the slide into shadow."
published: 2026-12-13
updated: 2026-12-13
related: [/films/satellite/, /how/satellite-blackout-wave/, /how/four-story-clock/, /how/animation-functions-of-time/]
faq:
  - q: "How fast does the ground move?"
    a: "At the rate of a real low orbit: one orbit every 92.6 minutes, applied to the globe beneath the satellite."
  - q: "How many shots are there?"
    a: "Eleven, including the title: from the night side from orbit to the one light coming on in the dark."
---

[satellite](/films/satellite/) is 86 seconds of a single orbit. Its clock, `scene/story.py`, says for every frame how far the satellite has flown, where the sun is, how much of the Earth is still lit and what light falls on the satellite itself. Every value is a function of film time, keyed per frame into Blender.

![A satellite against the black Earth, its foil catching the last light](/images/satellite/still-1681.jpg)

## Eleven shots

The film is eleven shots. The night side from orbit, with cities sliding beneath and the airglow over the horizon. The satellite over the lit Earth with the sun behind it on the gold foil. The dish pointed down at the cities, then the dish's own view straight down as the first city goes dark. Region after region going out toward the horizon, then a long lens on the last city as it flickers and dies. The satellite alone, searching. Its slide into the Earth's shadow. One light. The title.

## The orbit

The ground moves at a real orbital rate, 360 degrees every 92.6 minutes, so in the wide shots the planet turns beneath the satellite at the speed it would. The camera never needs to fly to show motion: the Earth does the moving.

## The sun

The sun starts behind and to the left of the satellite, 12 degrees below its horizon, which lights the foil from behind and leaves the planet below in night. As the orbit carries the satellite toward the Earth's shadow, the clock moves the sun until the light on the satellite goes orange, then red, then out.

## One clock for picture and sound

The same clock that drives the picture writes the cue sheet: one Eleven Music score and nine ElevenLabs sound effects, placed as 49 sound events. The film rendered in 3 hours 23 minutes in Cycles on an Apple M4 laptop, about six seconds a frame.

## Read the code

The clock is [films/satellite/scene/story.py](https://github.com/apoorvdarshan/compilm/blob/main/films/satellite/scene/story.py), the cameras are `scene/shots.py` and the satellite itself is `scene/satellite.py`.
