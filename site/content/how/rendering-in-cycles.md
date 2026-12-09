---
title: "Rendering blink in Cycles on an Apple M4 GPU"
description: "blink's render settings in code: Cycles on Metal, 20 samples with adaptive sampling and OpenImageDenoise, AgX, motion blur, bloom and resumable frames."
path: /how/rendering-in-cycles/
section: how
summary: "The Cycles settings behind blink's 2,016 frames, and the 44-line script that renders them one at a time."
published: 2026-12-09
updated: 2026-12-09
related: [/how/encoding-for-social/, /how/cameras-in-code/, /how/blender-python-film/, /films/blink/]
faq:
  - q: "How long did blink take to render?"
    a: "About 7 seconds a frame on the GPU of an Apple M4 laptop, and just under four hours for all 2,016 frames."
  - q: "Can I render blink on a machine without an Apple GPU?"
    a: "`render_setup.gpu()` asks Cycles for Metal devices, which only Apple hardware has. On other hardware, change that function to your GPU's back end before rendering."
  - q: "What happens if a render stops halfway?"
    a: "Run the same command with `--resume`. render.py skips every frame whose PNG is already in the output folder and renders only the missing ones."
sources:
  - title: "Sampling, Blender Manual"
    url: https://docs.blender.org/manual/en/latest/render/cycles/render_settings/sampling.html
  - title: "Light Paths, Blender Manual"
    url: https://docs.blender.org/manual/en/latest/render/cycles/render_settings/light_paths.html
  - title: "Performance, Blender Manual"
    url: https://docs.blender.org/manual/en/latest/render/cycles/render_settings/performance.html
  - title: "Motion Blur, Blender Manual"
    url: https://docs.blender.org/manual/en/latest/render/cycles/render_settings/motion_blur.html
  - title: "Displays and Views, Blender Manual"
    url: https://docs.blender.org/manual/en/latest/render/color_management/displays_views.html
  - title: "Glare Node, Blender Manual"
    url: https://docs.blender.org/manual/en/latest/compositing/types/filter/glare.html
---

Every frame of [blink](/films/blink/) is path-traced by Cycles, Blender's path-tracing renderer, on the GPU of an Apple M4 laptop. The settings live in `scene/render_setup.py`, which the build runs as its last step ([how the build works](/how/blender-python-film/)), and the frames are rendered by `render.py`, a 44-line script. At these settings a frame took about 7 seconds, and all 2,016 frames took just under four hours.

The module's first line sums it up:

```python
# Render settings: Cycles on the Apple GPU, AgX colour, motion blur, a little lens bloom.
```

## The GPU

```python
def gpu():
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'METAL'
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == 'METAL'
    bpy.context.scene.cycles.device = 'GPU'
```

The compute device is chosen through Blender's preferences rather than the scene, so `render.py` calls this function every time it starts. It switches Cycles to Metal, Apple's GPU interface, enables every Metal device and sets the scene to render on the GPU.

## Samples and noise

```python
    c.samples = samples
    c.use_adaptive_sampling = True
    c.adaptive_threshold = 0.06
    c.adaptive_min_samples = 8
    sc.render.compositor_device = 'GPU'
    c.use_denoising = True
    c.denoiser = 'OPENIMAGEDENOISE'
    c.denoising_use_gpu = True
```

`setup()` defaults to 20 samples per pixel. With adaptive sampling on, Cycles stops early in parts of the image that are already less noisy than the threshold of 0.06, while every pixel still gets at least 8 samples. What noise is left is removed by Intel's Open Image Denoise, which the Blender manual describes as an AI denoiser, running here on the GPU.

## Light paths

```python
    c.max_bounces = 8
    c.diffuse_bounces = 3
    c.glossy_bounces = 4
    c.transmission_bounces = 8
    c.transparent_max_bounces = 8
    c.volume_bounces = 0
    c.sample_clamp_direct = 0.0
    c.sample_clamp_indirect = 6.0
    c.caustics_reflective = False
    c.caustics_refractive = False
    c.blur_glossy = 1.0
    c.use_light_tree = True
```

Diffuse light gets 3 bounces and glossy light 4. Transmission, which governs light through the rainy window glass, gets 8. Transparency gets 8 too, and it matters here: the terminal text, the block cursor on the screen and the screen ripple are all emission mixed with a Transparent BSDF, layered on top of the screen. There are no volumes in the scene, and volume bounces are 0.

The rest are noise controls, and the Blender manual explains each one. Clamping indirect light at 6.0 limits how much a single bounced sample can add to a pixel, which tames fireflies at some cost in accuracy; direct light is left unclamped. Reflective and refractive caustics are switched off, which the manual suggests when caustics are too noisy to be practical with path tracing. Filter Glossy at 1.0 blurs glossy reflections after blurry bounces, again trading a little accuracy for less noise. The light tree samples lights by their distance and estimated intensity, and this scene has 22 street lamps, six car headlight beams and a handful of lights in the room.

## Lights that don't show

```python
    for ob in bpy.data.objects:
        if ob.type == 'LIGHT':
            ob.visible_camera = False      # lights never show up as glowing shapes on camera
            ob.visible_transmission = False
            ob.visible_glossy = ob.data.type != 'AREA'
```

Every light is hidden from the camera and from rays passing through glass, and area lights are hidden from glossy rays as well, while point and spot lights keep theirs. The film's visible light sources, such as the lamp heads, the lit windows, the bulbs and the cursor itself, are emissive materials. The lights add illumination around them.

## Frame, motion and colour

The frame is 1920 by 818 pixels, a 2.35:1 frame, at 24 frames a second, saved as 8-bit RGB PNG files. Motion blur is on with a shutter of 0.5, which the manual defines in frames, so each frame blurs over half its length, 1/48 of a second. Persistent data is on: Blender keeps render data in memory after each render, which the manual says makes re-renders and animation renders faster at the cost of extra memory, and `render.py` renders every frame in one Blender session.

Colour goes through the AgX view transform with its "AgX - Medium High Contrast" look. The manual describes AgX as a tone mapping transform with 16.5 stops of dynamic range that desaturates very bright colours, the way film responds to light. The look is set inside a `try`, so the build still runs if that look name isn't available. Exposure is 0 here and set per shot in [the camera code](/how/cameras-in-code/).

## Bloom in the compositor

```python
    for key, val in (('Type', 'Bloom'), ('Quality', 'High'), ('Threshold', 1.0), ('Strength', 0.35), ('Size', 0.6), ('Saturation', 1.0)):
```

After rendering, a Glare node in Bloom mode adds the soft glow around bright areas that light scattering in a lens produces. Only areas brighter than the threshold of 1.0 contribute, and the strength of 0.35 keeps it to "a little lens bloom", in the module's words. Each input is set inside a `try`: if a name or value doesn't match, the code retries in upper case and otherwise prints a message instead of stopping the build. The compositor runs on the GPU. The vignette is not added here but at the encode ([encoding for sharing](/how/encoding-for-social/)).

## render.py

```python
skip_existing = bool(args.get('resume'))
t_all = time.time()
for i, f in enumerate(frames):
    path = os.path.join(out, f'f{f:05d}.png')
    if skip_existing and os.path.exists(path):
        continue
    sc.frame_set(f)
    sc.render.filepath = path
    t = time.time()
    bpy.ops.render.render(write_still=True)
    print(f'FRAME {f} {time.time() - t:.1f}s  ({i + 1}/{len(frames)})', flush=True)
```

The script takes a list of frames (`--frames=397,901`) or a range (`--range=1-2016`, with an optional `--step`), and can override the samples, the resolution percentage and motion blur for quick tests. Each finished frame is written as its own numbered PNG and its render time is printed. The film's README uses it twice:

```sh
blender -b blink.blend -P render.py -- --frames=397,901 --percent=50 --samples=24 --out=out/stills   # test frames
blender -b blink.blend -P render.py -- --range=1-2016 --out=out/frames --resume                     # the film
```

The first renders two test frames at half size. The second renders the film, and with `--resume` it skips any frame whose file already exists, so a stopped render carries on where it left off. The [code on GitHub](https://github.com/apoorvdarshan/compilm/tree/main/films/blink) includes both scripts.
