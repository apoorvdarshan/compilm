---
title: "Loudness for launch videos on social platforms"
description: "Why a launch video's mix should be mastered by loudness, not peaks: integrated LUFS, true peak, quiet feeds, and a practical target for social video."
path: /guides/loudness-for-social-video/
section: guides
summary: "How to master a launch video's sound for platforms that normalise loudness, with a practical target."
published: 2026-12-13
updated: 2026-12-14
related: [/glossary/lufs/, /how/four-mixing-and-mastering/, /how/sound-cue-sheet/, /guides/youtube-upload-encoding/]
faq:
  - q: "What loudness should a launch video use?"
    a: "Somewhere around -14 to -18 LUFS integrated suits most online video. The Compilm films so far range from -14 LUFS (…anyway) to -18 (satellite, a quiet film); blink is -15, seed and four -16."
  - q: "Why not make it as loud as possible?"
    a: "Platforms that normalise loudness turn loud uploads down, so a squashed mix ends up at the same level but with less life in it."
sources:
  - title: "EBU R 128, Loudness normalisation and permitted maximum level of audio signals"
    url: https://tech.ebu.ch/publications/r128
  - title: "ebur128 filter, FFmpeg Filters Documentation"
    url: https://ffmpeg.org/ffmpeg-filters.html#ebur128-1
---

Many platforms measure the loudness of what you upload and turn loud videos down. A launch video mastered by peaks alone can end up too quiet, or squashed for nothing.

## Loudness, not peaks

Peak level says how high the waveform goes. Loudness says how loud it sounds, averaged over the whole piece. Two mixes with the same peak can sound very different. Loudness is measured in LUFS, following the EBU R 128 recommendation. See [LUFS](/glossary/lufs/).

## A practical target

The Compilm films so far are mastered by loudness: [blink](/films/blink/) to -15 LUFS integrated, [satellite](/films/satellite/) to -18 because it is a quiet film whose dark should stay dark, four to -16 and […anyway](/films/anyway/) to -14, all with true peaks kept near -1.5 dBFS. Leaving that headroom stops peaks distorting when platforms re-encode.

## How to get there

Measure the mix with a loudness meter, such as ffmpeg's ebur128 filter. Raise the gain toward the target, then use a limiter to keep peaks below the ceiling. [four](/films/four/)'s mix uses a look-ahead limiter written in numpy, so the gain is already down when a peak arrives: see [mixing four in numpy](/how/four-mixing-and-mastering/).

```sh
ffmpeg -i mix.wav -af ebur128=peak=true -f null -
```

## Dynamics still matter

A launch film is not a podcast. Quiet moments make loud ones land. four's loudness range is wide on purpose: a near-silent lift, then a sting. Mastering to a target sets the overall level without flattening the film.

## Check on a phone

Most people will hear the film through a phone speaker. Make sure dialogue and key sounds survive there.
