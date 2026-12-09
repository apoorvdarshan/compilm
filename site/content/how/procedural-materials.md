---
title: "Procedural materials in blink: node graphs, no textures"
description: "How every surface in blink is a Blender node graph written in Python: walnut, brushed aluminium, rain on glass and a glowing cursor, with no image textures."
path: /how/procedural-materials/
section: how
summary: "Walnut grain, brushed metal and rain on glass, each built node by node in Python, with no image textures."
published: 2026-12-09
updated: 2026-12-09
related: [/how/the-laptop-in-code/, /how/building-a-city-in-code/, /how/blender-python-film/, /films/blink/]
faq:
  - q: "Does blink use any image textures?"
    a: "No. Every surface is built from Blender's procedural nodes, such as noise, wave, Voronoi and brick textures and maths nodes. The only files the build loads are two JetBrains Mono font files."
  - q: "How does the animation change a material?"
    a: "Materials read custom properties through Attribute nodes. The animation keys a value such as `glow` on an object, and any material on that object that reads it follows along."
  - q: "Can I use these materials in my own Blender scripts?"
    a: "blink's code is MIT licensed, so you can copy `scene/materials.py` into your own project as long as you keep the licence notice. It builds materials through Blender's Python API, so it runs inside Blender."
---

No surface in [blink](/films/blink/) comes from a photograph or a painted texture map. The first line of `scene/materials.py` says so:

```python
# Material library. Everything is procedural: no image textures are downloaded or painted.
```

Every material is a Blender node graph, built node by node in Python from noise, wave, Voronoi and brick textures, colour ramps and maths. This page shows how the library is written and takes apart some of its materials.

![The glowing cursor leans beside a teal mug on the walnut desk, its reflection caught in the glaze](/images/blink/still-589.jpg)

## A small helper for node graphs

Building a node tree through Blender's API is wordy: create a node, set its inputs, link its sockets, repeat. `materials.py` wraps that in a class called `G`, and every material starts with `new()`:

```python
def new(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    return m, G(m)
```

With `g` in hand, `g.math('MULTIPLY', a, 0.6)` adds a Math node, sets its operation, wires `a` into the first input and types 0.6 into the second. `g.ramp()` builds a colour ramp from a list of stops, and `g.bsdf()` creates a Principled BSDF with short names for its inputs, so `rough=` means Roughness and `coat=` means Coat Weight.

`build_library()` returns the materials in one dictionary, and the rest of the build asks for them by name. A few materials that belong to a single module are made where they are used, with the same `new()` helper: the city's plain concrete and apartment glow, the flat cursor on the screen, the screen ripple and the end-title lettering.

## Walnut desk

The desk is walnut veneer under a satin varnish, in thirteen lines:

```python
    m, g = new('wood_desk')
    co = g.mapping(g.coords('Object'), scale=(1.0, 14.0, 1.0))
    wave = g.node('ShaderNodeTexWave', Scale=3.2, Distortion=9.0, Detail=6.0, _wave_type='BANDS', _bands_direction='Y')
    g.link(co, wave.inputs['Vector'])
    fine = g.noise(g.mapping(g.coords('Object'), scale=(60, 3, 60)), scale=8, detail=8, rough=0.6)
    grain = g.math('MULTIPLY_ADD', wave.outputs['Fac'], 0.75, g.math('MULTIPLY', fine.outputs['Fac'], 0.35))
    col = g.ramp(grain, [(0.15, (0.045, 0.022, 0.010)), (0.55, (0.115, 0.058, 0.026)), (0.95, (0.20, 0.11, 0.05))])
    rough = g.ramp(fine.outputs['Fac'], [(0.3, (0.32, 0.32, 0.32)), (0.7, (0.48, 0.48, 0.48))])
    smudge = g.noise(g.coords('Object'), scale=14, detail=3)
    rough2 = g.mix(g.math('MULTIPLY', smudge.outputs['Fac'], 0.6), rough, (0.22, 0.22, 0.22))
    nrm = g.bump(grain, 0.05, 0.002)
    b = g.bsdf(base=col, rough=rough2, normal=nrm, coat=0.35, coat_rough=0.12)
    g.output(b)
```

A wave texture in band mode makes stripes. Scaling its coordinates 14 times across the depth of the desk packs those bands into many thin stripes running along its length, and a distortion of 9.0 makes them wander like grain. A much finer noise adds variation within the grain. Their sum, `grain`, picks between three browns on a ramp. Roughness comes from the fine noise, and large soft smudges pull patches of it towards 0.22, a little shinier than the rest. The same `grain` drives a faint bump, and a clear coat at 0.35 is the varnish.

## Brushed aluminium

The laptop is "lightly brushed space grey", in the words of the code's comment:

```python
    brush = g.noise(g.mapping(g.coords('Object'), scale=(2.0, 400.0, 2.0)), scale=12, detail=2)
    rough = g.math('MULTIPLY_ADD', brush.outputs['Fac'], 0.12, 0.26)
    b = g.bsdf(base=(0.36, 0.37, 0.39), metal=1.0, rough=rough, aniso=0.6, normal=g.bump(brush.outputs['Fac'], 0.03, 0.0005))
```

Squeezing a noise texture 400 times along one axis turns it into fine parallel lines: the brushing. The lines vary the roughness between 0.26 and 0.38 and add a bump a fraction of a millimetre deep. The surface is fully metallic, with an anisotropy of 0.6 that stretches its highlights.

## Rain on the window

```python
    vor = g.node('ShaderNodeTexVoronoi', Scale=260.0, Randomness=1.0, _feature='SMOOTH_F1')
    vor.inputs['Smoothness'].default_value = 1.0
    g.link(g.mapping(co, scale=(1.0, 1.0, 0.75)), vor.inputs['Vector'])
    cov = g.noise(co, scale=6, detail=2)
    mask = g.math('GREATER_THAN', g.math('ADD', cov.outputs['Fac'], 0.0), 0.47)
    drops = g.math('MULTIPLY', g.math('POWER', g.math('SUBTRACT', 1.0, g.math('MULTIPLY', vor.outputs['Distance'], 2.2), clamp=True), 1.5), mask)
```

The glass itself is perfectly clear: full transmission, zero roughness, thin-walled, with an index of refraction of 1.33. The rain exists only in the surface normal. A Voronoi texture in smooth F1 mode turns its distance into a field of small rounded domes, one per drop. A larger noise, thresholded at 0.47, leaves patches of the glass dry. A second Voronoi at scale 900 adds a mist of much smaller droplets. The combined height goes into a Bump node, and the bent normals make each drop bend the lights behind the glass, which is what the comment above this material means by "refracts the city behind". The same material is on both panes of the sash window.

## A cursor that glows from inside

The hero of the film is a material too:

```python
    lw = g.node('ShaderNodeLayerWeight', Blend=0.35)
    edge = g.ramp(lw.outputs['Facing'], [(0.0, (1.0, 1.0, 1.0)), (0.55, (0.80, 1.0, 0.92)), (1.0, (0.45, 1.0, 0.78))])
    glow = g.attr('glow')
    em = g.node('ShaderNodeEmission')
    g.link(edge, em.inputs['Color'])
    g.link(g.math('MULTIPLY', glow.outputs['Fac'], 1.7), em.inputs['Strength'])
```

The Layer Weight node's Facing output runs a ramp from white to mint, so the block is white where it faces the camera and turns mint green towards its edges. The emission's strength is the cursor's `glow` times 1.7, and the same `glow` blends between that emission and a glossy, coated shell. When the cursor blinks off, it becomes a pale frosted block instead of vanishing. `character.py` puts a small point light inside it and stops the block casting shadows, "so its inner light can get out".

## Materials that listen to the animation

The cursor's `glow` is a custom property on the object, read by an Attribute node (`g.attr('glow')`), and `anim.py` keys it on every frame. The same pattern runs through the film:

- Key legends and the backlight ring under each key read `glow`, so a key lights up when the cursor lands on it. See [the laptop](/how/the-laptop-in-code/).
- Each of the 34 fairy-light bulbs has its own `glow` between 0.75 and 1.0, so the string isn't uniform.
- Buildings read `lights_off`, which the animation raises at dawn to dim their windows. See [the city](/how/building-a-city-in-code/).
- The screen reads `subpx` from the view layer: a scene property that switches on an RGB sub-pixel mask only for the extreme close-up.
- Every character of terminal text reads `glow`, and turns from transparent to lit on the frame it is typed.

One material can serve many objects, each with its own value, and no node tree needs editing while the film plays.

## Detail at any distance

The floor planks each get their own shade from the plank number:

```python
    shade = g.math('MULTIPLY_ADD', g.math('SINE', g.math('MULTIPLY', pid, 12.9898)), 0.15, 0.85)
```

The sine of the plank number times 12.9898 jumps about from plank to plank, which gives each one a brightness between 0.70 and 1.00. Elsewhere, very fine noise stands in for small detail: specks in the mug's glaze (noise at scale 420, thresholded at 0.72), the sharpened wood of the pencil (scale 900) and the cloth of the book covers (scale 600, with a sheen). These patterns are calculated wherever light lands rather than stored as pixels, so they hold their detail at any distance. That matters in a film whose lenses run from 24 mm to a 100 mm macro a few centimetres from the screen ([cameras in code](/how/cameras-in-code/)).

The full library is in [materials.py on GitHub](https://github.com/apoorvdarshan/compilm/blob/main/films/blink/scene/materials.py).
