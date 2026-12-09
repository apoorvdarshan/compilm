---
title: "How blink is built by one Python script in Blender"
description: "How build.py turns an empty Blender 5.3 scene into blink: the nine scene modules, the order they run in, and the two files the build leaves behind."
path: /how/blender-python-film/
section: how
summary: "One script, nine scene modules and an empty Blender scene: how blink's build.py puts the whole film together."
published: 2026-12-09
updated: 2026-12-09
related: [/how/animation-functions-of-time/, /how/procedural-materials/, /how/rendering-in-cycles/, /films/blink/]
faq:
  - q: "Do I need Blender's interface to build blink?"
    a: "No. The build runs Blender in the background with `blender -b --factory-startup -P build.py`. You can open the blink.blend it writes afterwards to look around."
  - q: "Is the .blend file in the repository?"
    a: "No. The repository's `.gitignore` excludes `.blend` files, so the Python is the only source of the picture. Running build.py creates blink.blend."
  - q: "What do I need to build it myself?"
    a: "Blender 5.3 and ffmpeg for the picture, and an ElevenLabs API key for the sound. The steps are in the [film's README](https://github.com/apoorvdarshan/compilm/tree/main/films/blink)."
sources:
  - title: "Command Line Arguments, Blender 5.3 Manual"
    url: https://docs.blender.org/manual/en/latest/advanced/command_line/arguments.html
---

[blink](/films/blink/) has no project file that someone opened and edited. Its sets, lights, cameras and every keyframe come from running one Python script inside Blender 5.3. That script, `build.py`, starts from an empty scene, calls the nine modules in the `scene/` folder in a fixed order and saves two files: `blink.blend`, which is then rendered frame by frame, and `audio/cues.json`, the cue sheet the sound mix reads. This page walks through the script and how the modules fit together.

## One command

The whole build is a single line, run from the film's folder:

```sh
blender -b --factory-startup -P build.py                         # builds blink.blend and audio/cues.json
```

`-b` runs Blender in the background, without its interface. `--factory-startup` skips the startup file in the user's home folder, and `-P` runs the script. The script's first act is to clear the scene completely:

```python
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'
```

So no personal startup file and no leftover objects end up in the film. The second line makes new keyframes linear: Blender draws straight lines between keys instead of adding easing of its own, and all the easing lives in the Python.

## The order of the build

The heart of `build.py` is thirteen lines:

```python
    M = materials.build_library()
    cols = {k: U.collection(k) for k in ('room', 'laptop', 'city', 'character', 'cameras', 'title')}
    C = city.build(M, cols['city'])
    R = room.build(M, fonts, cols['room'])
    L = laptop.build(M, fonts, cols['laptop'])
    Ch = character.build(M, cols['character'])
    ch = anim.Choreo(L, R, C, Ch, M, fonts, cols['laptop'])
    ch.bake()
    shots.build(ch, cols['cameras'])
    title_times = shots.build_title(M, fonts, cols['title'])
    for i, t in enumerate(title_times):
        ch.cue(t, 'title_key')
    render_setup.setup()
```

Each step leans on the ones before it:

1. **Materials first.** `materials.build_library()` returns a dictionary of named materials, and every builder after it asks for materials by name, such as `M['aluminium']` or `M['glass_rain']`. See [procedural materials](/how/procedural-materials/).
2. **Six collections** (room, laptop, city, character, cameras and title) keep the scene organised.
3. **The sets.** The city, the room, the laptop and the characters come next. Each builder returns a dictionary of handles that later steps need: the laptop returns its keys, lid and terminal, the room its pencil and hallway light, the city its cars, buildings, beacons and lamps. See [the city](/how/building-a-city-in-code/) and [the laptop](/how/the-laptop-in-code/).
4. **The choreography.** `anim.Choreo` receives all of those, because the cursor's moves are measured from real geometry: it lands on the top of the A key and climbs the lid. `ch.bake()` then writes the keyframes. See [animation as functions of time](/how/animation-functions-of-time/).
5. **The cameras** come after the choreography because most of them aim at the cursor and focus on it, asking the choreography where it is at each moment. See [cameras in code](/how/cameras-in-code/).
6. **The end title** is built on its own black set. `build_title` returns the times its five letters are typed, and the build adds a key-click cue for each.
7. **Render settings last.** `render_setup.setup()` hides every light in the scene from the camera, so it has to run after the last light exists. See [rendering in Cycles](/how/rendering-in-cycles/).

Then the build writes its two outputs and reports what it made:

```python
    with open(os.path.join(ROOT, 'audio', 'cues.json'), 'w') as f:
        json.dump(sorted(ch.cues, key=lambda c: c['t']), f, indent=1)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'blink.blend'))
    print(f'BUILD OK in {time.time() - t0:.1f}s  objects={len(bpy.data.objects)}  frames={sc.frame_end}')
```

## Nine modules, one job each

| Module | What it builds |
|---|---|
| `util.py` | Easing curves, seeded noise, mesh and light helpers, keyframe helpers |
| `materials.py` | The material library, as node graphs |
| `city.py` | The street six floors down, the buildings, lamps, cars and sky |
| `room.py` | The desk, the wall with its rainy window, props, fairy lights and room lights |
| `laptop.py` | The base, the backlit keyboard, the lid, the screen and the terminal grid |
| `character.py` | The cursor and its light, the flat on-screen cursor, the screen ripple and the programmer's silhouette |
| `anim.py` | The timeline of beats, every moving thing and the sound cues |
| `shots.py` | The 20 cameras, focus, exposure per shot and the end title |
| `render_setup.py` | Cycles, colour management, motion blur and bloom |

`build.py` itself is 46 lines, and `anim.py` is the longest module at about 800. With `render.py`, the picture side comes to about 2,700 lines of Python; the three audio scripts bring the total to about 3,000.

The modules share numbers directly rather than copying them. The desk top is `DESK_TOP = 0.75` in `room.py`, the laptop's base sits at the same height, and `anim.py` imports `DESK_TOP` to put the cursor on the desk. `shots.py` imports the shot list and the table of beats from `anim.py`, so the film's timeline is written in one place.

## Modelling with numbers

Nothing is imported from a model library. Solid objects come from a handful of helpers in `util.py`: `box()`, `cylinder()`, `sphere()`, `plane()`, `lathe()` for turned shapes, `curve_tube()` for anything bent, and `text()`. Sizes are in metres. The mug, for example, is a profile of seven points turned around its axis:

```python
    mug_r, mug_h = 0.041, 0.096
    prof = [(mug_r * 0.93, 0.0), (mug_r, 0.006), (mug_r, mug_h - 0.003), (mug_r - 0.0015, mug_h), (mug_r - 0.004, mug_h - 0.002), (mug_r - 0.0045, 0.012), (0.0, 0.010)]
    mug = U.lathe('mug', prof, coll=coll, mat=M['mug'], loc=MUG_POS)
```

Read the points in order and they trace the outside wall up to the rim, back down the inside and across to the centre of the floor: a mug 82 mm wide and 96 mm tall. Its handle is a `curve_tube()` through four points, and the coffee is a thin cylinder. The only files the build loads from disk are two JetBrains Mono fonts, used for the terminal, the key legends and the title.

## Same code, same film

Nothing in the build calls a random number generator. Where something needs variety, such as which windows are lit, the rhythm of the typing or a camera's handheld drift, the code uses `hash1`, a small integer hash in `util.py`, fed with fixed numbers. So the same code builds the same city and the same performance every time it runs, and a change to the film is always a change to the code.

## What the build leaves behind

`blink.blend` goes to `render.py`, which renders it one frame at a time ([rendering in Cycles](/how/rendering-in-cycles/)). `audio/cues.json` goes to `audio/mix.py`, which places every sound on its frame ([the sound cue sheet](/how/sound-cue-sheet/)). The `.blend` file is not kept in the repository: `.gitignore` lists `*.blend`, along with the `out/` folder of renders and the audio cache. Anyone with Blender 5.3 can rebuild the picture from [the code on GitHub](https://github.com/apoorvdarshan/compilm/tree/main/films/blink).
