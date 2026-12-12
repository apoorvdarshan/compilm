---
title: "Code-made film vs AI video generators: how they differ"
description: "Both use AI. A video generator makes the pixels from a prompt; in a code-made film, AI writes code that a renderer turns into frames. When each one fits."
path: /compare/code-made-film-vs-ai-video-generators/
section: compare
h1: "Code-made film vs AI video generators"
summary: "Both use AI, at different points: how a film written in code differs from a clip generated from a prompt, and when each fits."
published: 2026-12-09
updated: 2026-12-12
related: [/compare/code-made-film-vs-motion-graphics/, /blog/why-make-films-in-code/, /how/sound-cue-sheet/, /films/blink/]
sources:
  - title: "Veo, Google DeepMind"
    url: https://deepmind.google/models/veo/
---

AI video generators and code-made films both use AI, at different points. A generator makes the video itself: you describe a shot and a model returns the pixels. In a code-made film, AI writes code, and a renderer turns that code into frames. That one difference decides most of the rest: how much you control, how a change gets made and what each approach is good at.

## How an AI video generator works

You describe a shot in words, or give the model an image, and it generates a clip. Google's Veo is one example. Google says it generates video from text or images, with sound, and offers ways to steer the result: reference images to keep a character consistent across scenes, camera controls, and extending a clip into a longer video.

You iterate by changing the prompt or the references and generating again. Whatever you don't specify, the model decides.

## How a code-made film works

In a Compilm film, the AI's job is writing code: the code that builds the sets, places the lights and moves the camera. Nothing is modelled, painted or keyframed by hand, and the frames come from a renderer, one at a time. For [blink](/films/blink/), that code is about 3,000 lines of Python, most of it driving Blender 5.3, with Cycles rendering the frames.

The code is the source of the film. An object is where it is because a line of code puts it there. To change the film, you change the code and render again.

## We use generative AI too

The line isn't AI against no AI. blink's score is one Eleven Music composition, planned section by section against the edit, and its 46 sound effects, the cursor's chirps included, come from the ElevenLabs sound effects API. What the code controls is the picture and the timing: the Blender build writes a cue sheet, and a script places all 71 sound events on their frames. [Scoring with Eleven Music](/how/scoring-with-eleven-music/) and [the sound cue sheet](/how/sound-cue-sheet/) go into the detail.

## Where a generator is the better choice

- **Real-looking people, animals and places.** These are hard to build in code: blink never shows its programmer as more than a soft, out-of-focus silhouette.
- **Trying looks quickly.** Exploring many styles before committing to one.
- **Speed.** A generator returns a clip much sooner than a film can be written and rendered in code. Our shortest package takes 2 days.
- **Clips where small differences between versions don't matter.**

## Where a code-made film is the better choice

- **Exact words on screen.** Text is set in a real font from a string in the code. blink's terminal shows real commands typed in JetBrains Mono, and your product's name appears exactly as you write it.
- **One world across every shot.** In blink, the cursor is one object in one scene, so it is the same cursor in every shot it appears in.
- **Timing to the frame.** Every move is a function of time, and every sound lands on the frame the cue sheet gives it.
- **Small changes stay small.** Change one value and render again; everything else is built exactly as before.
- **A film you can read.** blink's code is public and MIT licensed, and a commissioned film comes with the code that made it.

## The trade-offs

| Trade-off | AI video generator | Code-made film |
|---|---|---|
| Control | You steer with prompts and references; the model fills in the rest | Every value is written in the code; nothing is filled in at render time |
| Consistency | Features such as reference images help hold a look across clips | One scene and one set of objects for every shot |
| Editability | Change the prompt, or use the tool's editing features, and generate again | Change the code and render again; the rest stays as it was |
| Cost | Set by each tool's own pricing | Packages from $149 to $1,499; longer work is quoted |
| Time | Each clip is quick to generate; the time goes into trying versions | 2 days to 2 weeks, depending on the package |

## Using both

A launch can use both: generated clips for quick posts, and a code-made film for the main announcement. They answer different needs, and neither replaces the other.

## Four questions to decide

1. **Does the video need real-looking people?** A generator, or a camera, will do that better.
2. **Must exact words appear, such as a name or a command?** Code sets them from the exact text you give it.
3. **Will you want to change it later, one detail at a time?** Code keeps each change small.
4. **Do you need it today?** Use a generator.
