---
title: "Code-made film vs motion graphics for a launch video"
description: "How a film written in code compares with motion graphics for a launch: how each is made, where each fits best, and the trade-offs in control and time."
path: /compare/code-made-film-vs-motion-graphics/
section: compare
h1: "Code-made film vs motion graphics"
summary: "What separates a film written in code from motion graphics, and when each is the better choice for a launch video."
published: 2026-12-09
updated: 2026-12-09
related: [/compare/code-made-film-vs-ai-video-generators/, /how/animation-functions-of-time/, /work/title-sting/, /films/blink/]
sources:
  - title: "Motion graphics software, Adobe After Effects"
    url: https://www.adobe.com/products/aftereffects.html
  - title: "Keyframes introduction, Blender 5.3 Manual"
    url: https://docs.blender.org/manual/en/latest/animation/keyframes/introduction.html
  - title: "Show more with app previews, Apple Developer"
    url: https://developer.apple.com/app-store/app-previews/
---

Many launch videos are motion graphics: animated type, shapes, logos and screens from the product. A code-made film is a different kind of thing: a short story with sets, lights and a camera, where every part is written as code and every frame is rendered. Both have a place in a launch. This page explains how each is made, where each is the better choice and what you trade between them.

## How motion graphics are made

Motion graphics are graphic design that moves. A designer animates type, icons, illustrations and product screenshots, usually on a timeline. Adobe's product page for After Effects, a familiar tool for this work, calls it motion graphics software.

Most of that movement is keyframed. Blender's manual describes a keyframe as a marker of time that stores the value of a property: set a position on frame 1 and another on frame 10, and the software works out every frame in between. The designer shapes the motion by placing those keys and choosing how the values move between them.

The strength of motion graphics is explanation. It is a natural way to show an interface, point at a feature and put a sentence on screen, and it can be built from the brand assets you already have.

## How a code-made film is made

In a code-made film, nobody models, paints or keyframes anything by hand. AI writes code for every set, every light and every camera move, and the renderer produces the frames one at a time.

Our first film, [blink](/films/blink/), is about 3,000 lines of Python, most of it driving Blender 5.3. Its materials are procedural node graphs with no image textures, every move is a function of time, and Cycles path-traces each of its 2,016 frames. The code still writes keyframes, but nobody places them: functions of time work out the values. [Animation as functions of time](/how/animation-functions-of-time/) shows how.

The strength of a code-made film is story and light: a character, a place and a camera moving through it, with depth of field and motion blur, rendered rather than drawn.

## Where motion graphics is the better choice

- **Explaining the product.** If viewers need to see the interface and learn how it works, step by step, show them the interface.
- **Building on an existing brand.** If you have illustrations, icons and a design system, motion graphics can use them directly.
- **App Store previews.** Apple says app previews demonstrate an app's features, functionality and interface using footage captured on device, and must show only content from within the app itself. That calls for a recording of the app, perhaps with simple graphics on top, not a Compilm film.

## Where a code-made film is the better choice

- **Giving people a reason to watch.** A story with a character can make people curious about a launch before they learn the details. blink is 84 seconds about a cursor, and it never explains a feature.
- **Speaking to people who write code.** Developers can read how the film was made. blink's code is public, and a commissioned film comes with the code that made it.
- **A lit, physical world.** Light from a laptop screen, a reflection in a mug, rain on a window, a city at night: path tracing produces these from the scene itself.
- **Changing it later.** The film is text. A new name on screen or a beat moved by half a second is an edit to the code and a new render, and the change can be tracked in version control.

## The trade-offs

| Trade-off | Motion graphics | Code-made film |
|---|---|---|
| Control | Hands-on: a designer adjusts keys and timing by eye | Exact: every value is a number in the code, and changes go through the code |
| Consistency | Matches your brand assets and design system | One scene with one set of objects, built the same way every time |
| Editability | Edits happen in the project file, in the tool it was made with | Edits are changes to text files, readable as diffs |
| Cost | Depends on the scope and on who makes it | Our packages run from $149 for a title sting to $1,499 for a launch film; longer work is quoted |
| Time | Depends on the scope | 3 days for a title sting to 2 to 3 weeks for a launch film; blink took just under four hours to render |

## Using both

The two don't have to compete for the same slot. A launch film can carry the announcement while a motion graphics explainer sits on the features page. A [title sting](/work/title-sting/), the cursor from blink typing your product's name, can open or close a demo video you already have.

## How to choose

Ask what the video's job is. If it is to explain, use motion graphics. If it is to make people stop and watch, consider a film. If you're not sure, the title sting is the smallest way to try a code-made piece next to the video you have. For the other common alternative, see [code-made film vs AI video generators](/compare/code-made-film-vs-ai-video-generators/).
