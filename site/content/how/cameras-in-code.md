---
title: "Cameras in code: 20 shots, each a function of time"
description: "How blink's 20 cameras are Python functions returning position, target, lens, f-stop and focus point, with seeded handheld drift and cuts made by markers."
path: /how/cameras-in-code/
section: how
summary: "Each of blink's 20 shots is a function that says where the camera is, what it looks at and what is sharp."
published: 2026-12-09
updated: 2026-12-09
related: [/how/animation-functions-of-time/, /how/rendering-in-cycles/, /how/the-laptop-in-code/, /films/blink/]
faq:
  - q: "How does each camera know where to focus?"
    a: "Each shot function returns a focus point, usually the cursor. The build measures how far that point is along the camera's line of sight and keys the result as the focus distance on every frame."
  - q: "Is the handheld shake random?"
    a: "No. It is seeded value noise, so it is the same in every build. Each shot sets its own amount, from up to 4 mm of drift in the wide desk shots to less than half a millimetre in the macro shots."
  - q: "How are the cuts made?"
    a: "With timeline markers. Each shot adds a marker on its first frame and binds its camera to it, so Blender switches cameras as it renders the frames in order. There is no separate edit."
sources:
  - title: "Markers: Bind Camera to Markers, Blender Manual"
    url: https://docs.blender.org/manual/en/latest/animation/markers.html
  - title: "Displays and Views (exposure), Blender Manual"
    url: https://docs.blender.org/manual/en/latest/render/color_management/displays_views.html
---

[blink](/films/blink/) has 20 shots, and each has its own camera. None was placed by hand. In `scene/shots.py`, a shot is a Python function of time that returns five things: where the camera is, the point it looks at, the focal length, the f-stop and the point that should be sharp. The build turns those into keyframes on every frame of the shot, and timeline markers switch between the cameras, so the film is cut before a single frame is rendered.

![The cursor stands in sharp focus on the laptop lid while the city's lit windows blur into soft discs behind the rainy window](/images/blink/still-901.jpg)

## The shot list

The shots are listed once, in `anim.py`, as a name, a start and an end in seconds:

```python
SHOTS = [  # (name, start, end)
    ('S01_desk', 0.0, 7.8), ('S02_screen', 7.8, 10.5), ('S03_macro', 10.5, 14.75), ('S04_landing', 14.75, 18.4),
```

Each name maps to a function in `shots.py`. Between them, they use lenses from 24 mm to 100 mm:

| Shot | Starts | Lens | f-stop | Sharp on |
|---|---|---|---|---|
| `S01_desk` | 0.0 s | 35 mm | f/2 | The screen |
| `S02_screen` | 7.8 s | 50 mm | f/4 | The cursor's home on the screen |
| `S03_macro` | 10.5 s | 100 mm | f/9 | Its home, then the cursor as it pops out |
| `S04_landing` | 14.75 s | 50 mm | f/4 | The cursor |
| `S05_hops` | 18.4 s | 35 mm | f/5.6 | The cursor |
| `S05b_text` | 20.25 s | 50 mm | f/5.6 | The word being typed |
| `S05c_off` | 21.45 s | 35 mm | f/5.6 | The cursor |
| `S06_mug` | 22.0 s | 50 mm | f/8 | The cursor, then a point between it and the mug |
| `S07_pen` | 27.05 s | 35 mm | f/9 | The pencil while it rolls, otherwise the cursor |
| `S08_climb` | 31.6 s | 32 mm | f/4 | The cursor |
| `S09_top` | 35.9 s | 32 mm | f/3.5 | The cursor |
| `S10_gap` | 40.55 s | 32 mm | f/3.2 | The cursor |
| `S11_ledge` | 43.4 s | 24 mm, then 28 mm | f/4, then f/2.8 | The cursor |
| `S12_roofs` | 50.0 s | 28 mm | f/2.8 | The cursor |
| `S13_dawn` | 58.8 s | 40 mm | f/4 | The cursor |
| `S14_race` | 63.0 s | 30 mm | f/2.8 | The cursor |
| `S15_home` | 67.55 s | 33 mm | f/4.5 | The cursor, then its cell on the screen |
| `S16_return` | 69.95 s | 35 mm, then 50 mm | f/2.2, then f/5.6 | The screen, then the `git status` output |
| `S17_wink` | 75.6 s | 100 mm | f/8 | The prompt |
| `S18_title` | 78.6 s | 50 mm | No depth of field | The title |

## From five values to a camera

For every frame of a shot, the build calls the shot's function and keys the result:

```python
        for f in range(f0, f1 + 1):
            t = (f - 1) / FPS
            pos, tgt, lens, fstop, focus = fn(t)
            cam.location = pos
            d = tgt - pos
            cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
            cam.data.lens = lens
            cam.data.dof.aperture_fstop = fstop
            cam.data.dof.focus_distance = max(0.003, (focus - pos).dot(d.normalized()))
```

The rotation points the camera's viewing axis at the target, with Y up. The focus distance is the subject's offset from the camera projected onto that axis, so it stays correct when the subject sits off-centre in the frame. Focal length and f-stop are keyed as well, which lets a shot change lens partway through: S11 starts on a 24 mm lens at f/4 on the window ledge and moves to 28 mm at f/2.8 once the cursor jumps. Each camera is keyed from one frame before its shot to one frame after it.

## Focus that follows the story

Because focus is a point rather than a distance, a focus pull is just a different point. In the pencil shot it is one line:

```python
        focus = pen if T['bump'] < t < T['fall'] + 0.1 else c
```

From the moment the cursor bumps the pencil until just after the pencil falls off the desk, focus rides on the pencil, then returns to the cursor. In S03, a 100 mm lens about 4 to 5 cm from the screen holds the cursor's home on the screen sharp until it pops out, then follows it into the room. In S15, focus stays on the flying cursor until it dives into the screen, then settles on the cell where it reappears as [the terminal's cursor](/how/the-laptop-in-code/).

## Handheld, but repeatable

Most shots add a little drift, as if the camera were held:

```python
    def hand(t, amp=0.002, seed=1, freq=0.6):
        return Vector((U.fbm(t * freq, seed) * amp, U.fbm(t * freq, seed + 5) * amp, U.fbm(t * freq, seed + 9) * amp * 0.6))
```

`fbm()` is fractal value noise from `util.py`: three octaves of smooth noise added together. Each axis has its own seed, vertical movement is kept to 60% of the rest, and each shot picks its own amount in metres and its own seed. The wide desk shots drift by up to 4 mm, the macro shots by 0.4 mm, and the chase shots over the city by 6 mm at a quicker rate. The noise is seeded, so the "operator" makes the same moves in every build.

## Chasing a flying cursor

For the flight, the camera's position comes from the cursor's own velocity:

```python
        pos = c - f * back + Vector((0, 0, up)) + r * side + hand(t, 0.006, seed, 1.5)
        return pos, c + f * lead, c
```

`f` is the cursor's direction of travel, so the camera sits `back` metres behind it, a little above and optionally to one side, and aims `lead` metres ahead of it. S12, over [the city's roofs](/how/building-a-city-in-code/), sways from side to side with `0.08 * math.sin(t * 0.7)` and lowers its aim by 16 cm, which the code explains as "keep the city in the frame, not just sky". S14 chases the cursor home, then eases into a fixed position outside the window between 66.6 and 67.25 seconds to watch it shoot back inside. The flight path itself is described in [animation as functions of time](/how/animation-functions-of-time/).

## Cuts are markers

```python
        m = sc.timeline_markers.new(name, frame=F(t0) if t0 > 0 else 1)
        m.camera = cam
```

Each shot adds a timeline marker on its first frame and binds its camera to it. Blender changes the active camera at every bound marker, so rendering frames 1 to 2,016 in order produces the cut film, with no separate edit. The 20th camera, for the end title, looks at a black set built 1,000 metres away from everything else and has depth of field switched off. The other 19 all pull focus.

## Exposure per shot

```python
    # per-shot exposure, like a camera operator would set it
```

Each shot keys the scene's exposure on its first and last frame, from -0.3 on the macro of the screen to 1.0 on the desk where the pencil rolls. Blender measures exposure in stops, so 1.0 doubles the brightness before the image is converted for display. Two practical details complete the cameras: the near clipping distance is 2 mm, so a camera a few centimetres from the screen still sees it, and every camera has a 36 mm sensor width.

Depth of field and motion blur are then rendered by [Cycles](/how/rendering-in-cycles/) in the same pass as everything else. The shot functions are in [shots.py on GitHub](https://github.com/apoorvdarshan/compilm/blob/main/films/blink/scene/shots.py).
