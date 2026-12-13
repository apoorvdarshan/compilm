---
title: "Mixing four in numpy: placing sounds and mastering"
description: "four's sound is placed by code: each ElevenLabs effect is trimmed to its first sound or lined up on its loudest moment, then the mix is limited to -16 LUFS."
path: /how/four-mixing-and-mastering/
section: how
summary: "How four's mix places every sound by measuring it, and how a look-ahead limiter masters it to -16 LUFS."
published: 2026-12-13
updated: 2026-12-13
related: [/how/four-directing-japanese-voices/, /how/four-story-clock/, /how/sound-cue-sheet/, /films/four/]
faq:
  - q: "Why measure each sound before placing it?"
    a: "Generated effects often start with silence or peak in the middle. A door's thud may come two seconds into its file, so the file is placed so that the thud lands on the frame the doors close."
  - q: "How loud is the final mix?"
    a: "-16 LUFS integrated, with true peaks at about -1.3 dBFS, measured with ffmpeg's EBU R128 meter."
sources:
  - title: "EBU R 128, Loudness normalisation and permitted maximum level of audio signals"
    url: https://tech.ebu.ch/publications/r128
  - title: "Sound effects API, ElevenLabs API reference"
    url: https://elevenlabs.io/docs/api-reference/text-to-sound-effects/convert
---

[four](/films/four/) has five spoken lines and about a dozen generated sounds: the lift's hum, the floor beeps, the arrival chime, doors, button clicks, a lamp's buzz, a drone, a sting and one breath in the dark. They are placed on the film's clock by `audio/mix.py`, and none is placed by ear.

![The doors open on four: a dark corridor and cold light on her face](/images/four/still-745.jpg)

## Measure, then place

Each effect is decoded with ffmpeg into a numpy array and measured. Most are trimmed to their first sound: the point where the smoothed loudness first passes 6 percent of its peak. Some are lined up on their loudest moment instead. The doors-closing effect is placed so that its thud, wherever it falls in the file, lands at 47.6 seconds, the moment the doors meet in the picture.

The button clicks are cut from a recording of a few single clicks. Each of her six jabs at the button, listed in the clock, gets one click at the lowest point of the jab.

## Levels by loudness, not peaks

Long sounds such as the hum and the drone are set by their average loudness, measured only over their audible parts; short ones such as beeps and the sting are set by their peak. Long sounds are looped with a one-second cross-fade. The hum drops by almost half when the lamp stutters, and a very quiet version stays after the doors close: the lift is stopped, not dead.

## Mastering to -16 LUFS

The mix is measured with ffmpeg's EBU R128 meter, raised toward -16 LUFS and passed through a look-ahead limiter written in numpy. Wherever the signal would pass -1.5 dBFS, the limiter finds the lowest gain needed within a 12 millisecond window and smooths it over the same window, so the gain is already down when the peak arrives and nothing clicks. If the limiter takes back too much loudness, the gain is raised once more and the mix limited again.

At the black cut the whole mix stops in four milliseconds, and one breath is heard in the dark.

## Read the code

Everything is in [films/four/audio/mix.py](https://github.com/apoorvdarshan/compilm/blob/main/films/four/audio/mix.py). blink placed its sounds from a cue sheet written by the Blender build: see [the sound cue sheet](/how/sound-cue-sheet/).
