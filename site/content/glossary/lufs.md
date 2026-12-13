---
title: "LUFS and loudness: a glossary entry"
description: "LUFS measures perceived loudness across a whole programme. What integrated loudness and true peak mean, and how the Compilm films are mastered."
path: /glossary/lufs/
section: glossary
summary: "Loudness Units relative to Full Scale: how perceived loudness is measured, and how the Compilm films are mastered."
published: 2026-12-13
updated: 2026-12-13
sources:
  - title: "EBU R 128, Loudness normalisation and permitted maximum level of audio signals"
    url: https://tech.ebu.ch/publications/r128
related: [/how/four-mixing-and-mastering/, /how/sound-cue-sheet/, /glossary/aspect-ratio-2-35-1/]
---

**LUFS** (Loudness Units relative to Full Scale) measure how loud audio sounds to people, averaged over a whole programme, rather than how high its peaks go. The measure comes from the EBU R 128 recommendation and the ITU BS.1770 standard.

## Integrated loudness and true peak

Integrated loudness is the average over the whole piece, ignoring silence, written like -16 LUFS. True peak is the highest point of the waveform, including peaks between samples, written in dBTP or dBFS. A mix can be loud on average and still keep its peaks safely below zero.

## Why it matters online

Streaming platforms measure loudness and turn loud uploads down. Mastering to a sensible target keeps a film from being quieter than the videos around it, or squashed flat to win a loudness race it cannot win.

## In the Compilm films

[blink](/films/blink/)'s mix is normalised for loudness by its mixing script: see [the sound cue sheet](/how/sound-cue-sheet/). [four](/films/four/) is mastered to -16 LUFS with a look-ahead limiter keeping peaks near -1.3 dBFS: see [mixing four in numpy](/how/four-mixing-and-mastering/).

## Related terms

[Visemes](/glossary/visemes/), [aspect ratio 2.35:1](/glossary/aspect-ratio-2-35-1/).
