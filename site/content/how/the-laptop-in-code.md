---
title: "The laptop in code: backlit keys and a live terminal"
description: "How scene/laptop.py builds blink's laptop: 77 bevelled keys, a backlight that wakes under the cursor, an 80-column terminal and RGB sub-pixels for one shot."
path: /how/the-laptop-in-code/
section: how
summary: "77 keys, a lid on a hinge, a screen with sub-pixels and a terminal where every typed character is its own object."
published: 2026-12-09
updated: 2026-12-09
related: [/how/procedural-materials/, /how/animation-functions-of-time/, /how/cameras-in-code/, /films/blink/]
faq:
  - q: "Is the terminal a screen recording or an image?"
    a: "No. Each line of output, and each character the programmer types, is a text object in JetBrains Mono on the screen, lit by an emission material and switched on at its moment."
  - q: "Can you really see the sub-pixels?"
    a: "Only in the extreme close-up as the cursor wakes. The screen multiplies its colour by red, green and blue stripes sized for a panel 2,880 pixels wide, and the build turns that mask on only between 10.5 and 14.75 seconds."
  - q: "Which keys light up?"
    a: "Only the keys the cursor lands on: A, then H, E, L, L and O as it hops. Each one dips 0.8 mm, lights up and fades out over two seconds, while the rest of the keyboard stays dark."
---

Most of [blink](/films/blink/) happens on, in and around one laptop. `scene/laptop.py` builds it in about 150 lines: an aluminium base, a backlit keyboard, a trackpad, a lid on a hinge, a glass screen and the terminal the cursor lives in. Every dimension is a number in the code, in metres:

```python
BASE = dict(w=0.310, d=0.215, h=0.0145)
POS = Vector((0.0, -0.02, 0.75))      # base centre on the desk
LID_TILT = math.radians(-18.0)        # lid leans back 18 degrees from vertical
SCREEN = dict(w=0.285, h=0.180, cz=0.111)  # display area, centre height on the lid
```

So the base is 310 by 215 mm and 14.5 mm thick, and the display is 285 by 180 mm.

![A close-up of the terminal: the git push output, then git status showing an untracked folder called world/ in red](/images/blink/still-1801.jpg)

## A keyboard from a table

The keyboard is a table of rows, each a list of keys with their widths in key units:

```python
    ('home', [('caps', 1.75)] + [(c, 1) for c in "ASDFGHJKL;'"] + [('enter', 1.75)]),
```

Six rows like this one, from the function keys to the space bar, add up to 77 keys, and every row comes to 14.5 units, the width of the keyboard well. A unit is 18.7 mm, a keycap is 15.8 mm across, and the function row is a shallower 10.6 mm. Each key becomes up to three objects: a bevelled box for the cap, a thin box just beneath it for the backlight that bleeds around its edges, and its legend as a text object parented to the key. Single characters are centred; longer labels such as `caps` and `enter` are smaller, in lower case and set in the corner.

## A backlight that wakes under the cursor

The legend and the ring beneath each key glow with the key's `glow` property: the legend emits at six times its value and the ring at 0.9 times. Every key starts at zero, so the keyboard is dark. When the cursor lands on a key, `anim.py` keys a short envelope for it:

```python
            for (dt, dz, gl) in ((-0.05, 0.0, 0.0), (0.0, -0.0008, 1.0), (0.18, -0.0006, 1.0), (0.45, 0.0, 0.7), (2.0, 0.0, 0.0)):
```

At the moment of landing the key drops 0.8 mm and lights up. After 0.18 seconds it is still 0.6 mm down, at 0.45 seconds it is back up and glowing at 70%, and after two seconds it is dark again. That happens on the A key when the cursor first lands, at 14.85 seconds, then on H, E, L, L and O as its hops type "hello" on the screen.

## Lid, glass and a faint glow

The lid is an empty object placed on the hinge and tilted 18 degrees back, and everything on it is parented to it: the aluminium shell, a black glass bezel, the screen, a webcam dot and the hinge bar. The screen's material adds two shaders together, an emission in dark navy for the terminal's background and a black glossy coat, so the screen glows and reflects at the same time. Just in front of it sits an area light the size of the display: "the terminal's faint light on the keyboard (a dark screen still glows a little)", as the code puts it. Like every light in the film, it is hidden from the camera ([rendering in Cycles](/how/rendering-in-cycles/)), so it lights the keys without being seen.

## Sub-pixels for one shot

For the extreme close-up as the cursor wakes, the screen has pixels. `subpixel()` in `materials.py` multiplies a colour by an RGB stripe mask measured in the screen's own coordinates:

```python
    pitch = SCREEN['width'] / SCREEN['px']
    sub = g.math('MODULO', g.math('FLOOR', g.math('DIVIDE', g.math('ADD', sep.outputs[0], 10.0), pitch / 3.0)), 3.0)
```

With `SCREEN = {'width': 0.285, 'px': 2880}`, each pixel is about 0.1 mm wide and split into red, green and blue stripes. A thin dark gap separates the rows, and the mask is multiplied by 3.4 so its average stays close to the original colour. The comment above the function gives the intent: it "Averages to the plain colour at normal distances; visible in extreme close-ups." Its strength is a scene property, `subpx`, keyed by the animation:

```python
            sc['subpx'] = 1.0 if (10.5 <= t < 14.75) else 0.0
```

Those times are exactly the 100 mm macro shot, `S03_macro` ([cameras in code](/how/cameras-in-code/)). The terminal text uses the same mask, so the characters break into stripes too.

## An 80-column terminal

```python
COLS = 80
CHAR_W = 0.003375
FONT_SIZE = CHAR_W / 0.6
LINE_H = 0.0071
```

Eighty columns of 3.375 mm make 270 mm, leaving a 7.5 mm margin on each side of the 285 mm display. The font size is derived from the column width, so each character of the monospaced font sits in its own cell, and lines are 7.1 mm apart. `cell_local(col, row)` gives the centre of any cell on the screen, and `term_to_world()` turns that into a position in the room. The cursor uses them to grow out of its home cell, column 4 of row 12, and the cameras use them to focus on particular characters.

When the film starts, the terminal already holds some history: a `Last login` line dated Wed Dec 9, an `npm test` run reporting `# pass 42` and `# fail 0`, then `git add .`. The programmer types `git commit -m "fix"` at 15.5 characters a second and `git push` at 13, and each line of output appears on its cue. In the morning, `git status` is typed more slowly, at 9.5, and answers with `world/` in red. The "hello" that the cursor's hops typed is deleted again, last letter first, when it dives home.

Every character is its own text object, with a material that blends from transparent to emissive by its `glow`:

```python
        gx.link(gx.math('MINIMUM', gx.math('MULTIPLY', glow, 50.0), 1.0), mx.inputs[0])
```

At a glow of zero the character is fully transparent. The animation steps its glow from 0 to 1 between two neighbouring frames, so a letter appears on exactly the frame it is typed. Colours come from the same material function: a cyan `~` and a green `$` for the prompt, near-white for typed text, blue for output and red for `world/`.

## The flat cursor and the ripple

The terminal's block cursor, built in `character.py`, is a plane 98% of a cell in size. It sits at the insertion point, which moves as text is typed, and blinks on a 0.53-second rhythm. While the cursor is out exploring, the block stays dark: the terminal has lost its cursor. When the cursor pushes against the glass from inside, at 12.5 and 13.35 seconds, and again when it pops out and when it dives back, rainbow rings spread across the screen from that spot:

```python
    ring = g.math('MULTIPLY', g.math('SINE', g.math('MULTIPLY', d, 60.0)), g.math('SUBTRACT', 1.0, g.math('MULTIPLY', d, 2.0), clamp=True))
```

A sine of the distance from the centre makes the rings, fading towards the edge, and their colour cycles from pink through green to blue. The animation grows the plane and fades the rings over 0.9 seconds after each push. How those moments are timed is covered in [animation as functions of time](/how/animation-functions-of-time/), and the materials in [procedural materials](/how/procedural-materials/). The module is [laptop.py on GitHub](https://github.com/apoorvdarshan/compilm/blob/main/films/blink/scene/laptop.py).
