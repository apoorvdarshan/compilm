---
title: "Code-made film vs AI video generators: when each fits"
description: "Two ways AI makes a film, and Compilm uses both: what each does well, how we choose per film, and what a directed studio adds over doing it yourself."
path: /compare/code-made-film-vs-ai-video-generators/
section: compare
h1: "Code-made film vs AI video generators"
summary: "Two ways AI makes a film, both used by Compilm: what each does well, how we choose per film, and when to make it yourself."
published: 2026-12-09
updated: 2026-12-14
related: [/compare/code-made-film-vs-motion-graphics/, /blog/why-make-films-in-code/, /how/sound-cue-sheet/, /films/blink/]
sources:
  - title: "Veo, Google DeepMind"
    url: https://deepmind.google/models/veo/
---

This page compares two ways AI can make a film's picture: it can write code that a renderer turns into frames, or a video model can generate the frames from a prompt. Compilm uses both. Our first five films were built entirely in code; for each new film we choose by what the story needs, and one film can use both. For a launch, the bigger choice is a different one: whether to make the film yourself or have a studio direct it.

## How an AI video generator works

You describe a shot in words, or give the model an image, and it generates a clip. Google's Veo is one example. Google says it generates video from text or images, with sound, and offers ways to steer the result: reference images to keep a character consistent across scenes, camera controls, and extending a clip into a longer video.

You iterate by changing the prompt or the references and generating again. Whatever you don't specify, the model decides.

## How a film built in code works

Here the AI's job is writing code: the code that builds the sets, places the lights and moves the camera. Nothing is modelled, painted or keyframed by hand, and a renderer makes the frames one at a time. For [blink](/films/blink/), the first Compilm film, that code is about 3,000 lines of Python, most of it driving Blender 5.3, with Cycles rendering the frames.

The code is the source of the film. An object is where it is because a line of code puts it there. To change the film, you change the code and render again.

## Where a generator is the better choice

- **Real-looking people, animals and places.** These are hard to build in code: blink never shows its programmer as more than a soft, out-of-focus silhouette.
- **Trying looks quickly.** Exploring many styles before committing to one.
- **Speed.** A generator returns a clip much sooner than a scene can be written and rendered in code.
- **Clips where small differences between versions don't matter.**

## Where code is the better choice

- **Exact words on screen.** Text is set in a real font from a string in the code. blink's terminal shows real commands typed in JetBrains Mono, and your product's name appears exactly as you write it.
- **One world across every shot.** In blink, the cursor is one object in one scene, so it is the same cursor in every shot it appears in.
- **Timing to the frame.** Every move is a function of time, and every sound lands on the frame the cue sheet gives it.
- **Small changes stay small.** Change one value and render again; everything else is built exactly as before.

## How we choose

We start from the story. Code suits a film that needs exact text, one consistent world or timing to the frame. Image and video models suit one that needs real-looking people, animals or places, or a look that is quicker to find by generating than by building.

Either way, AI makes the sound as well. blink's score is one Eleven Music composition, planned section by section against the edit, and its 46 sound effects, the cursor's chirps included, come from the ElevenLabs sound effects API. The code controls the timing: the Blender build writes a cue sheet, and a script places all 71 sound events on their frames. [Scoring with Eleven Music](/how/scoring-with-eleven-music/) and [the sound cue sheet](/how/sound-cue-sheet/) go into the detail.

## Making it yourself or commissioning it

The tools are open to anyone: you can describe a shot to a video model, or ask an AI model to write a Blender script. What a commission adds is direction and finish.

| | Making it yourself | Commissioning Compilm |
|---|---|---|
| Story | Yours to write | For a teaser or launch film, written for your launch and approved before anything is made |
| Tools | Whichever you can use | Whichever give the best result for the film, from code and Blender to image and video models |
| Sound | Yours to find or generate | Original music and sound in the teaser and the launch film |
| Changes | As many as your time allows | 1 round in a teaser, 2 in a launch film; an extra round is $99 |
| Cost | Set by each tool's own pricing | Packages from $149 to $1,499; longer work is quoted |
| Time | Each clip is quick to generate; the time goes into trying versions | 2 days to 2 weeks, depending on the package |
| What you keep | Your own files | The film in the formats you need, and the source files that made it |

## Open source, so you can check

Every Compilm original is open source. The code, prompts, project files and settings behind each one are on [GitHub](https://github.com/apoorvdarshan/compilm). The code is under the MIT licence and the films themselves under CC BY 4.0, so anyone may share and remix them with credit to Compilm. You can read how blink was made, line by line, before you commission anything, or build on it yourself. A commissioned film stays private unless you want it shown, and you still receive the source files that made it.

## Four questions to decide

1. **Does the video need real-looking people?** A generator, or a camera, will do that better than code.
2. **Must exact words appear, such as a name or a command?** Code sets them from the exact text you give it.
3. **Will you want to change it later, one detail at a time?** Code keeps each change small.
4. **Do you need it today?** Make it yourself with a generator. Our shortest package takes 2 days.