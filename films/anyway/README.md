# …anyway

**A 21-second anime meme made entirely in code by Claude Opus 5.5.** A [Compilm](../../README.md) film. [Watch it on
YouTube](https://www.youtube.com/shorts/zEweAdBwwMc) · [About the film](https://compilm.com/films/anyway/).

A meteor falls on a seaside town at sunset and hits a giant ape in the shoulder. A crystal takes hold of him: cyan veins
crawl up his neck, his eyes go blank white, and he screams. He powers up like the hero of a fighting anime, with a gold
aura, lightning, cars floating off the ground and hair that spikes up and turns gold. At the edge of the frame stands a
giant lizard, bored. It flicks its tail once. The ape flies out to sea, becomes a twinkle and splashes down far away.
Close on the lizard, deadpan: "…anyway." Then it wanders off.

Both monsters are our own designs, made for this film.

| | |
|---|---|
| Length | 21 s, 30 fps, 630 frames, 1080×1920 (vertical, 9:16), and a 16:9 version at 1920×1080 |
| Code | About 20,000 lines of JavaScript and GLSL for the picture (not counting the alternative takes) and 3,000 for rendering and sound; [Three.js](https://threejs.org) 0.187, drawn by Chrome on the graphics card |
| Sound | 27 ElevenLabs sound effects, the line and the score: 42 sound events in all, mixed on the film's clock |
| Made by | Claude Opus 5.5, as 82 AI agents working in parallel, directed by [Apoorv Darshan](https://apoorvdarshan.com) |

## The story, beat by beat

Every time below comes from `src/story.js`, which the picture and the sound both read.

| Time | Shot | What happens |
|---|---|---|
| 0.0–2.6 s | A | A narrow lane in the town at sunset. A cyan meteor streaks over the rooftops and hits the ape's left shoulder (2.15 s). |
| 2.6–4.4 s | B | Close on the ape. A crystal glows in his shoulder, cyan veins crawl up his neck, his eyes go blank white (3.25 s). Two anime zoom punches (3.3 s, 3.85 s). |
| 4.4–7.2 s | C1 | He starts to scream (4.6 s). A gold aura erupts (5.0 s), the ground cracks, cars and rocks float up (from 5.6 s). |
| 7.2–9.4 s | C2 | The camera circles him through lightning and rising debris. At 8.4 s his hair spikes up and turns gold in a huge flash. |
| 9.4–12.0 s | C3 | The whole town, the power-up at full blast. At the edge of the frame the giant lizard stands watching, bored, eyes half shut. |
| 12.0–13.0 s | D | The lizard glances at the camera (12.05 s) and flicks its tail (12.3 s). Contact at 12.6 s: four impact frames. |
| 13.0–16.0 s | E | The ape tumbles out to sea, shrinks to a twinkle (14.6 s) and splashes down far away (15.3 s). The floating debris drops back down and a little house lands upside down. |
| 16.0–19.4 s | F | Close on the lizard, deadpan: "…anyway." (16.9 s). It turns and wanders off (18.4 s). |
| 19.4–21.0 s | G | The end card over the bay at sunset: "…anyway." |

## How it is made

JavaScript builds the whole film in a web page with Three.js, and the page can draw any frame from its number alone.
Nothing is modelled, painted or animated by hand: the town, the sea, the two monsters and every effect are built by code
when the page loads, and every move is a function of the film time. Downloaded: surface textures from Poly Haven (CC0),
open fonts and the Three.js library.

Claude Opus 5.5 made it as a team of 82 agents working in parallel, each owning its own files, to the rules in
[`CONTRACT.md`](CONTRACT.md): a lead wrote the clock, the film, the page and the renderer; each piece below had its own
agent; several pieces were built in competing takes and the best one kept; and review agents checked the timing, the
determinism and the render speed.

- **The clock** (`src/story.js`): the time of every beat (`T`), the eight shots and the end card, where everything
  stands (`LAYOUT`), the ape's flight path, the light, and `state(t)`, which turns a film time into what every piece
  needs: how far the meteor has come, how white his eyes are, the power level, the gold, the flashes and their colour,
  the camera shake, the number on the power meter. Nothing is carried from one frame to the next, so frames can be drawn
  in any order and the motion-blur sub-frames can step backwards in time.
- **The film** (`src/film.js`): loads each piece as its own module and keeps them apart: a piece that fails to load or
  throws is reported and skipped, and the film still renders. It sets the sun, the sky light and the fog from the story
  and chains the picture: the scene in linear HDR (WebGL2, a reversed depth buffer for a world 20 km deep, 4×
  multisampling), then the finish, the anime layer and the lettering. Each frame is a blend of sub-frames spread over a
  180° shutter, which gives the motion blur.
- **The sky** (`src/env/sky.js`): a painted magic-hour gradient from a hot gold horizon to a deep blue zenith, towering
  cumulus ray-traced per pixel with flat bases, scalloped edges and silver linings, high cirrus, and the ring of storm
  cloud that turns above the ape during the power-up. It also lights the scene (its environment map).
- **The sea** (`src/env/sea.js`): the bay and the open sea to a horizon 20 km out, with a planar reflection (the scene
  drawn again from the mirrored camera), waves filtered by the size of each pixel, the sun's glitter path, shore foam,
  and ring ripples after the splash.
- **The shore** (`src/env/shore.js`): the beach, a stepped seawall, the promenade with lanterns, benches, black pines
  and vending machines, the coastal road, tetrapods, and a fishing harbour with quays, cranes, boats and two
  lighthouses. Wet patches and puddles mirror the sky and the lamps.
- **The town** (`src/env/city.js`): a coastal town and the green hills behind it, made by a seeded generator. One facade
  shader draws every building's windows, balconies, shop fronts, signs and weathering; laundry, air conditioners, poles,
  tangled wires and a forest fill it in.
- **The lane** (`src/env/street.js`): shot A's narrow street: two-storey tiled houses, block walls, cedar fences, gates
  with lanterns, concrete poles with wires, a vending machine, a red post box, bicycles and wet asphalt.
- **Trees and plants** (`src/env/foliage.js`): garden trees, Japanese black pines, street trees, shrubs, hydrangeas,
  potted plants and weeds, scattered by the thousand as instances.
- **Life** (`src/env/life.js`): crows and pigeons bursting off the roofs at the impact and at the scream, gulls,
  townsfolk who flinch and run, traffic that brakes, a commuter train on a viaduct and a fishing boat heading out.
- **Vehicles** (`src/props/vehicles.js`): kei cars and kei trucks, sedans, vans, taxis, box trucks, buses, fishing
  boats, a ferry and a yacht, at real size, their bodies made from signed-distance shapes.
- **The ape and the lizard** (`src/chars/ape.js`, `src/chars/lizard.js`): signed-distance shapes, meshed once with
  narrow-band surface nets (the heads at a finer grid, for the close-ups), skinned to a bone rig and posed in closed
  form from the film time. The ape has tufts of fur, shader eyes, lids, brows, teeth, gold hair spikes, the crystal and
  its veins; the lizard has a 78 m tail whose swing keeps its speed through the hit. Both use one cel shader
  (`src/chars/toon.js`): flat tones for light, shade and cast shadow, with a coloured shade, a hard warm rim from the
  low sun, a cool fill rim, and ink outlines.
- **Effects** (`src/fx/`): the meteor, its fireball and vapour trail (`meteor.js`); the gold flame aura drawn from the
  ape's silhouette (`aura.js`); branching lightning (`lightning.js`); the floating cars, lamps, houses and vending
  machines and the glowing cracks in the ground, all falling back at the end (`debris.js`); cel-shaded dust and smoke
  (`dust.js`); and the twinkle and the far-off splash (`splash.js`).
- **The cameras** (`src/cam/shots.js`): one camera per shot, composed for the 9:16 frame, with handheld drift and the
  story's shake as smooth noise of the film time, and a sun-shadow box fitted to each shot.
- **The finish** (`src/look/post.js`, `src/fx/anime2d.js`, `src/hud/text.js`): bloom, halation, a filmic tone curve, the
  magic-hour grade, a vignette and grain (`look/post.js`); the anime layer: focus lines redrawn every other frame like
  drawn cels, zoom punches, the flashes and the impact frames (`fx/anime2d.js`); and every word on screen: the scream,
  the power meter, the subtitle, the end card and the watermark (`hud/text.js`).
- **The sound** (`audio/`): every sound was generated once with the ElevenLabs API and is kept in `audio/clips/` with
  the request that made it: 27 sound effects, the line (voice Callum, Eleven v4, pitched down 1.2 semitones) and the
  power-up score (Eleven Music, one composition plan). `audio/build.mjs` places them on the times in `src/story.js`, so
  a retimed story re-times the sound; it cuts the whole power-up (scream, score, rumble, wind, electricity) dead on the
  tail slap, adds a synthesised thump under each footstep and masters the mix to -14 LUFS. Takes were chosen by their
  level shape and by ElevenLabs speech to text. `audio/CUES.md` lists every cue and every prompt.

### Opt-in pieces

These pieces are in the repository, but `MODULES` in `src/film.js` marks them opt-in: the film draws them only when they
are named with `--with=`, for example `node render.mjs --with=far,haze,rays`.

- **Far away** (`src/env/far.js`): everything far off, drawn in layers like an anime background: four ridgelines that
  grow paler with distance, two headlands with sea cliffs closing the bay, an island tied to one of them by a suspension
  bridge, islands on the horizon and wind turbines turning on the ridges.
- **Haze** (`src/env/haze.js`): banks of haze lit gold toward the sun and rose-lavender away from it, sea mist on the
  horizon, shafts of light through the lane and over the bay, dust motes near the camera and smoke from two harbour
  chimneys.
- **Air** (`src/env/air.js`): an airliner climbing away over the lane with a pink-gold contrail, another crossing the
  end-card sky with its lights blinking, a small blimp with a blank glowing screen, and birds in loose V formations.
- **Gags** (`src/env/gags.js`): a cat on the lane wall that follows the meteor and puffs up at the impact, a news
  helicopter circling the ape with a searchlight, a man on a balcony slurping cup noodles who freezes when the house
  lands, a seagull that shrugs after the splash, and a tourist taking a selfie on the lizard's head.
- **Crystals** (`src/fx/crystals.js`): cyan crystals that punch out of the ground round the ape's feet and spread along
  the cracks, flare gold at 8.4 s and shatter at the hit.
- **Sparkles** (`src/fx/sparkles.js`): four-point star glints on the sun's path across the sea, on the wet lane, on the
  crystal and on the chrome of the floating cars, and a "ting" in the lizard's eye when it glances at the camera.
- **The hit** (`src/fx/hit.js`): shock rings at the point of contact, speed ribbons and a corkscrew trail behind the
  tumbling ape, sonic-boom rings and dizzy stars.
- **Sun rays and flares** (`src/look/rays.js`): crepuscular rays and lens flares, drawn on the HDR picture before the
  finish.

### Takes

Some pieces were built in more than one take, by different agents at the same time. The takes are listed in `ALTS` in
`src/film.js` (files ending in `_b`, `_c` or `_d`), and `--pick=ape:ape_b` puts one in place of its piece.

The film as released uses the second lizard take and three opt-in pieces: far away, air and the hit. To draw it
that way, add `--pick=lizard:lizard_b --with=far,hit,air` to `render.mjs` or to `./build.sh render`.

## Build it yourself

You need Node.js, Google Chrome (it draws the frames without a window, on the graphics card) and ffmpeg. Run everything
from this folder:

```sh
git clone https://github.com/apoorvdarshan/compilm.git && cd compilm/films/anyway
npm install
node render.mjs --t=2,8.5,16.9 --scale=0.5 --out=out/stills --sheet    # stills at film times (seconds), and a contact sheet
node render.mjs --scale=0.5 --out=out/preview                          # the whole film, small and quick
node audio/build.mjs                                                   # the soundtrack -> out/mix.wav
./build.sh render                                                      # every frame: 630 PNGs at 1080x1920 -> out/frames
./build.sh render --wide                                               # the 16:9 version at 1920x1080 -> out/frames_wide
./build.sh encode                                                      # frames and sound -> out/anyway_9x16.mp4, out/anyway_16x9.mp4
./build.sh check                                                       # frames, length, loudness, black or frozen stretches -> out/check/
```

`render.mjs` draws frames by film time (`--t=`), by frame number (`--frames=`, 1 is the first) or as a range
(`--range=1-630`, `--step=`), at a fraction of the full size (`--scale=0.5`), blending `--samples=n` sub-frames a frame
for motion blur. `--wide` draws 1920×1080 instead, and the cameras adapt their lens to keep the subject in frame.
`--test=ape` draws a piece's own test scene (`tests/ape.js`), `--with=` adds opt-in pieces and `--pick=` swaps in a
take. Also `--jpeg`, `--workers=n` (pages at once), `--resume` (skip frames already drawn) and `--sheet` (a contact
sheet). At most ten renders run on the machine at once (`RENDER_SLOTS` changes it); the others wait for a free slot.

`./build.sh render` (`tools/render.mjs`) shares the whole film between four `render.mjs` processes, 4 sub-frames a
frame, skips frames already drawn, renders again any that went missing and never mixes frames of different sizes in one
folder. `encode` writes H.264 (CRF 16, BT.709) with the mix as AAC at 320 kbit/s. `./build.sh all` renders, encodes and
checks both versions in one go, `--detach` runs it in the background and `./build.sh status` shows how far it has got.
`./build.sh preview` makes a looping GIF for a README, `./build.sh thumbs` takes stills at film times, and `./build.sh
test` runs the whole chain on a tiny case.

`audio/build.mjs` runs offline from the clips in `audio/clips/`. A missing clip is generated with the ElevenLabs API;
the key is read from the `ELEVENLABS_API_KEY` environment variable and never stored in the repository.

To watch it live with its sound, serve this folder and open the page:

    python3 -m http.server 8000        # then http://localhost:8000/

Space pauses, the arrow keys step a frame (with shift, a second), and `?t=8.4` opens it paused at that time. `?pick=`
and `?with=` work here too.

## Where things are

| Folder | What it holds |
| --- | --- |
| `src/story.js`, `src/film.js`, `src/main.js` | The clock, the film that loads every piece and draws a frame, the page |
| `src/env/` | Sky, sea, shore, town, the lane, trees and plants, life; far away, haze, air and gags (opt-in) |
| `src/chars/` | The ape, the lizard, their shared cel shader, and stand-ins with the same interface |
| `src/fx/` | Meteor, aura, lightning, debris, dust, splash, the anime layer; crystals, sparkles and the hit (opt-in) |
| `src/cam/`, `src/look/`, `src/hud/` | The cameras, the finish, the lettering |
| `src/lib/`, `src/props/` | Signed distance fields and the surface-nets mesher; vehicles |
| `build.sh` | Render, encode and check both versions; the README preview and thumbnails |
| `tests/` | Each piece's own test scene: which pieces to load, stand-ins, a camera |
| `tools/` | The whole-film renderer, the frame and film checkers, the determinism test, the profiler, dailies, YouTube thumbnails, a helper that starts long renders in the background |
| `audio/` | The soundtrack: ElevenLabs requests and clips, the mixer, the cue sheet |
| `assets/` | Textures, fonts and their licences |

## Credits

Textures from [Poly Haven](https://polyhaven.com), under CC0:

| Texture | By | Used in |
| --- | --- | --- |
| [Asphalt 02](https://polyhaven.com/a/asphalt_02) | Rob Tuytel | `src/env/shore.js`, `src/env/street.js`, `src/fx/debris.js`, and takes |
| [Coast Sand 01](https://polyhaven.com/a/coast_sand_01) | Rob Tuytel | `src/env/shore.js`, and takes |
| [Concrete Block Wall 02](https://polyhaven.com/a/concrete_block_wall_02) | Charlotte Baglioni | `src/env/street_b.js` (a take) |
| [Concrete Wall 004](https://polyhaven.com/a/concrete_wall_004) | Dario Barresi and Charlotte Baglioni | `src/fx/debris.js` |
| [Excavated Soil Wall](https://polyhaven.com/a/excavated_soil_wall) | Amal Kumar | `src/fx/debris.js`, and takes |
| [Grey Roof Tiles](https://polyhaven.com/a/grey_roof_tiles) | Rob Tuytel | `src/env/street_b.js` (a take) |
| [Japanese Cedar Planks](https://polyhaven.com/a/japanese_cedar_planks) | Charlotte Baglioni and Rico Cilliers | `src/env/street.js`, `src/fx/debris.js`, and takes |
| [Painted Plaster Wall](https://polyhaven.com/a/painted_plaster_wall) | Amal Kumar | `src/env/gags.js`, `src/env/street.js`, and takes |
| [Rock Face](https://polyhaven.com/a/rock_face) | Greg Zaal and Dario Barresi | `src/fx/debris.js`, and takes |
| [Rough Concrete](https://polyhaven.com/a/rough_concrete) | Dimitrios Savva | `src/env/shore.js`, and takes |
| [Square Concrete Pavers](https://polyhaven.com/a/square_concrete_pavers) | Amal Kumar | `src/env/shore.js`, and takes |
| [White Plaster Rough 01](https://polyhaven.com/a/white_plaster_rough_01) | Rob Tuytel | `src/fx/debris.js`, and takes |
| [Citrus Orchard Road (Pure Sky)](https://polyhaven.com/a/citrus_orchard_road_puresky) (HDRI) | Dimitrios Savva and Jarod Guest | `src/env/sky_b.js` (a take) |

Fonts, under the SIL Open Font License 1.1 (each licence is next to its font in `assets/fonts/`):

| Font | Copyright | Used for |
| --- | --- | --- |
| Dela Gothic One | 2020 The Dela Gothic Project Authors | The scream; the thumbnails |
| Bangers | 2010 The Bangers Project Authors | The scream, as a fallback; the thumbnails |
| Chakra Petch | 2018 The Chakra Petch Project Authors | The power meter; the thumbnails |
| Outfit | 2021 The Outfit Project Authors | The subtitle and the end card; the thumbnails |
| JetBrains Mono | 2020 The JetBrains Mono Project Authors | The last line of the end card and the watermark |
| Cinzel | 2020 The Cinzel Project Authors | The `src/hud/text_b.js` take |
| Fira Sans | 2012–2015 The Mozilla Foundation and Telefonica S.A. | The `src/hud/text_b.js` take |
| Knewave | 2010 Tyler Finck | The `src/hud/text_b.js` take |
| Orbitron | 2018 The Orbitron Project Authors | The `src/hud/text_b.js` take |
| Oswald | 2016 The Oswald Project Authors | The `src/hud/text_b.js` take |
| Share Tech Mono | 2012 Carrois Type Design, Ralph du Carrois | The `src/hud/text_b.js` take |

The sound effects, the voice and the score were generated with ElevenLabs. Three.js (MIT licence) is installed by npm
and is not part of this folder.