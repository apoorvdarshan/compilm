---
title: "Subtitles drawn by Blender: four's English captions"
description: "The ffmpeg build used for four had no text filters, so its English subtitles and end title are Blender text objects rendered on clear film and overlaid by time."
path: /how/four-subtitles-with-blender-text/
section: how
summary: "How four's English subtitles and end title are rendered as Blender text on transparent film and timed from the voice takes."
published: 2026-12-13
updated: 2026-12-13
related: [/how/four-lip-sync-from-kana/, /how/four-directing-japanese-voices/, /how/four-story-clock/, /films/four/]
faq:
  - q: "Why not burn subtitles in with ffmpeg?"
    a: "The ffmpeg build on the machine had neither the drawtext nor the subtitles filter, and adding them was more work than rendering six images in Blender."
  - q: "How long does each subtitle stay up?"
    a: "From a tenth of a second before the first spoken character to 0.7 seconds after the last, and never less than 1.4 seconds."
sources:
  - title: "Text objects, Blender Manual"
    url: https://docs.blender.org/manual/en/latest/modeling/texts/index.html
---

[four](/films/four/) is in Japanese with English subtitles. The subtitles are not a separate track. They are part of the picture, and they were drawn by Blender.

![A frame of four with the English subtitle Don't get off at four. at the bottom](/images/four/still-430.jpg)

## Text on clear film

`subs.py` builds an empty Blender scene with an orthographic camera that sees exactly 1,920 by 818 units of a thousandth each, so one unit is one pixel. For each line it adds a text object in Trebuchet MS Bold at 52 pixels, centred near the bottom, with a second, slightly offset copy behind it in near-black as an outline. It renders the scene on transparent film and saves a PNG. Six images in all: five subtitles and the end title.

The end title uses Futura: "four" at 150 pixels, a line saying it was made entirely in code, and a smaller line for the director and the sound. It fades in over the red 4 on the black title card.

## Timing from the voice

The subtitles are timed from the voice takes, not by hand. `tools/subtimes.py` reads each line's start time from the film's clock and the spoken span from its take's word timings. A subtitle appears a tenth of a second before the first spoken character and stays 0.7 seconds after the last, with a minimum of 1.4 seconds on screen so even a single "Don't." can be read.

## Laid on by encode.sh

`encode.sh` adds each PNG as a looped input and lays it over the frames with an `overlay` filter switched on only between its two times. The looped inputs are bounded to the film's length, so ffmpeg never waits on an endless image.

## Read the code

See [subs.py](https://github.com/apoorvdarshan/compilm/blob/main/films/four/subs.py), [tools/subtimes.py](https://github.com/apoorvdarshan/compilm/blob/main/films/four/tools/subtimes.py) and [encode.sh](https://github.com/apoorvdarshan/compilm/blob/main/films/four/encode.sh). The fonts are macOS system fonts and are not in the repository.
