---
title: "Lip-sync from Japanese kana: how four's mouths move"
description: "four's lip-sync comes from ElevenLabs' character timestamps: each line is spoken from kana, and each kana becomes one beat of the mouth."
path: /how/four-lip-sync-from-kana/
section: how
summary: "How four turns ElevenLabs' per-character timings of Japanese kana into mouth shapes, one beat per kana."
published: 2026-12-13
updated: 2026-12-13
related: [/how/four-directing-japanese-voices/, /how/four-story-clock/, /how/four-subtitles-with-blender-text/, /films/four/]
faq:
  - q: "Why send the lines as kana rather than kanji?"
    a: "Each kana is roughly one mora, one beat of speech, and the timestamps come per character. Kana give one timing per beat, which maps straight onto the mouth."
  - q: "How many mouth shapes are there?"
    a: "Seven for speech, A, I, U, E, O, a closed MBP and FV, plus a wide SMILE used only by the second girl at the end. Shapes blend by weight."
sources:
  - title: "Text to speech with timestamps, ElevenLabs API reference"
    url: https://elevenlabs.io/docs/api-reference/text-to-speech/convert-with-timestamps
---

When the reflection in [four](/films/four/) whispers "Don't get off at four", its mouth moves in time with the Japanese line. Nobody animated the mouth. The timing comes from the voice itself.

![Her reflection, facing out of the mirror, mid-word with her lips parted](/images/four/still-430.jpg)

## Kana in, timings out

Each line was generated with ElevenLabs' text-to-speech with timestamps, which returns the audio and the start and end time of every character in the text. The lines were sent in hiragana: よんかいで、おりないで。 for "Don't get off at four". Kana are useful here because each one is roughly one beat of spoken Japanese, so one character timing is one beat of the mouth.

The direction tags at the start of the text, such as `[whispers, urgent]`, also come back as characters with times. The script skips everything between square brackets and keeps only the spoken characters.

## One beat per kana

A small table maps each kana to its vowel: か is an A, き an I, く a U and so on. Each vowel has a mouth shape with a weight: A at 0.85, I at 0.8, E mostly E with a little I. Kana from the m, b and p rows first close the lips with the MBP shape for about a third of their time, then open into the vowel. ん gets a barely open I, and a long-vowel mark holds the previous shape. Small つ and punctuation leave the mouth to close.

The result is saved with each take, in `voice/<line>.json`, as a list of events: a shape, a start and an end. The film's lip-sync reader places that list at the line's start time on the film's clock and blends between shapes as time passes.

## Mouth shapes

The shapes live in `scene/face.py`. Each is a set of numbers: half the width of the mouth, how far it opens, how much of the opening is above the resting line, how far the corners lift, how round the corners are, and how much teeth and tongue show. A closed MBP presses the lips together; SMILE widens the mouth and lifts its corners, and it is used only by the second girl in the last shot.

## Read the code

The kana table and event builder were part of the generation script; the events are stored in [films/four/voice](https://github.com/apoorvdarshan/compilm/tree/main/films/four/voice), and the shapes are `VISEMES` in [scene/face.py](https://github.com/apoorvdarshan/compilm/blob/main/films/four/scene/face.py).
