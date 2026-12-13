---
title: "One voice, three performances: directing four's Japanese"
description: "All of four's dialogue is one Japanese ElevenLabs voice directed three ways with bracket tags: an urgent whisper, a cheerful call and a flat, cold promise."
path: /how/four-directing-japanese-voices/
section: how
summary: "How one ElevenLabs Japanese voice plays the girl, her reflection and the voice outside, with bracket tags and a corridor treatment in the mix."
published: 2026-12-13
updated: 2026-12-13
related: [/how/four-lip-sync-from-kana/, /how/four-mixing-and-mastering/, /how/four-subtitles-with-blender-text/, /films/four/]
faq:
  - q: "Why use one voice for every character?"
    a: "Because they are all her. The reflection and the voice outside are meant to be her own voice, so a single voice directed differently is the story, not a shortcut."
  - q: "How is the voice outside made to sound distant?"
    a: "In the mix: its high end is rolled off above about 2.6 kHz and a few delayed copies are added, the way a long corridor answers a voice."
sources:
  - title: "Eleven v3 audio tags, ElevenLabs documentation"
    url: https://elevenlabs.io/docs/best-practices/prompting/eleven-v3
---

[four](/films/four/) has five lines of dialogue and three speakers: the girl, her reflection and a voice outside the doors. All three are the same Japanese voice from ElevenLabs. That is the point of the story. The thing in the mirror and the thing in the corridor speak in her voice.

![The doors open on a dark corridor and cold light falls across her frightened face](/images/four/still-745.jpg)

## Direction in brackets

Each line was generated with ElevenLabs' newest model, Eleven v4, with a direction in square brackets at the start of the text. The reflection's warning is `[whispers, urgent]`. Her reply, "...What?", is `[startled, breathy]`. The voice outside, "This is your floor", is `[cheerful, bright, friendly]`, and its last line, "Then I'll come in", is `[flat, cold, slow]`. The second warning, a single "Don't", is `[whispers, sharp]`.

The cheerful line is the most frightening one in the film, because it is her own voice sounding pleased.

## Lengths that set the edit

The takes came back between 0.88 and 3.36 seconds long, with character timings for each. Those lengths set the edit: her "...What?" was moved half a second earlier to sit in its shot, and the subtitle for each line is shown from just before its first spoken character to well after its last.

## Two rooms

The lines spoken inside the lift get a short room: a handful of copies delayed by 9 to 42 milliseconds, the way steel walls answer a voice at once. The voice outside gets a corridor: its high end rolled off above about 2.6 kHz, and copies delayed by up to 0.37 seconds, so it sounds far down a hall. Every voice is then lightly saturated so whispers stay audible against the hum of the lift.

## What a script cannot judge

The voices were chosen and directed by reading timings and listening notes, not by ear. Whether a performance lands is a human judgement, and the director made it.

## Read the code

The mix, with the room and corridor treatments, is [films/four/audio/mix.py](https://github.com/apoorvdarshan/compilm/blob/main/films/four/audio/mix.py). The takes and their timings are in `voice/`.
