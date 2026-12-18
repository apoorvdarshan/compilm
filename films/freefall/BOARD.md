# Free Fall • direction sheet

60 seconds, 30 fps, portrait 9:16. A sunlit high dive down the rooftops, terraces and back streets of a
fictional Mediterranean port. A fearless, very round little pigeon attempts his first flight. He has
no idea what he's doing. A ginger kitten thinks he's *brilliant*. No dialogue.

## The clock

- 0–2.2: Tight on Pip psyching himself up, feathers blowing, golden hour sky. Look down.
- 2.2–3.7: Dizzying downward POV past his toes to a tiny street. Little gulp at 3.3.
- 3.7–6.0: Back to the launch ledge. Shuffles back; run, squash at 4.78, leap at 5.05. Trailing feather.
- 6–8.5: Glorious airborne slow-mo wings wide. Open one eye at 7.18. Look down at 7.55. Gravity at 8.02.
- 8.5–11.5: Plunge down between the rooftops, squawk at 8.65, wings pinwheel. First tumble at 10.
- 11.5–16.5: Laundry. Socks whip by, 12.7 collision with line, polka-dot cloth stretches, snaps back at
  13.35, second line at 14.15, bird comes out wearing a sock like a floppy hat. Blink. Hat flies off at 16.
- 16.5–22: Rooftop wedding of two pigeons. A quiet beat, about to kiss; whistle, Pip plummets through the
  middle into the big cake at 18.65. Frosting, cherries, shocked couple, release through the bottom at 20.7.
- 22–28: Deli terrace. Close on tall sandwich, gleam at 22.7; beak snatches it at 23.9. Ingredients fly apart,
  he chases them down and chomps the last piece at 26.9, satisfied gulp at 27.55.
- 28–32: A dangling orange kitten clings to a balcony planter. Mew 28.65, loses a paw at 29.4. Pip spots
  her at 30.25 and sets his jaw 31.1. The last paw slips at 31.85.
- 32–36: Both tumbling apart in open sky; scared meow 32.45. He tucks into a dive at 33.25 and catches
  her at 35.55, she settles on his back.
- 36–40: Featherweight hero + heavyweight passenger. Oof! Eyes meet, then both scream at 37.8. Dive
  together toward the street, dizzying downward angle at 39.
- 40–44.5: The street rushes up. Focus on eyes at 41.2; hush 41.8, spread both wings hard at 42.35.
  Big gust of leaves; pull out inches above pavement at 43.05. Skim, lift off!
- 44.5–50: Soaring together over a sunlit market, exhilarated; arc past bright sea and sky. Happy coo 47.
- 50–53.5: He drops her safely on a broad ledge at 50.95. Little purr. He floats back, proud.
- 53.5–58: Kitten winds up, leaps back on him at 54.85, thump 55.45, both hold perfectly still.
  He looks straight at audience, one last little chirp at 56.5. DROP 56.95. A feather drifts down.
- 58–60: Hand-lettered end card, musical button. No voice-over.

## Image

A theatrical comedy in bright Mediterranean daylight. Chunky charming silhouettes, elastic poses, inked
details, bold colours, cel shading with textured gradients and reflected light. Pine and aubergine shadows,
vanilla highlights, vermilion accents, blue-green windows, buttery stucco, bougainvillea, deep turquoise sky,
peach clouds. Give every prop an artist's hand: curved, tapered shapes, little paint and material details.
Everything must read at phone size. Original characters and designs.

## Stage

ES modules importing from `three`, `three/addons/...`. In this directory, `src/paint.js` (lead)
exports `paint('#hex', options={})` returning a shared THREE material; options include `unlit:true`
(still receives fog), `side:THREE.DoubleSide`, `map:THREE.Texture`, `vertexColors:true`, `rim:0..1`,
`shade:0..1` (amount of shadow, default 1), `ink:true` (for drawn lines, unlit). Hex colours are
display sRGB, the upper lit tone. Use `paint` unless doing custom shaders or special effects.
Light is upper left, warm. Post provides a delicate outline at depth breaks; build contour details into
the model. Use normal depth, no scene lights needed with paint. Linear working space, standard sRGB output.

Stage units: X right, Y up, Z toward viewer. Orthogonal poses seen from +Z (a perspective camera, 32° vertical FOV).
All positions are local to a shot with centre (0,0,0). Width given by director at Z=0; height = width × 16/9.
Pip is upright length 2.0 (toes y=-1, crown y=1), width 1.55 folded. Character faces camera (+Z), +yaw turns
to screen right. His cream-and-ginger kitten is length 1.42. Rig and stage `root` transforms belong to director.
Animate via pure functions of absolute seconds; seeded and random-access, no per-frame randomness, no integration.
Build once, keep geometry shared, avoid per-frame allocation of materials / textures. Keep each small prop group
under ~160 draw calls, each set under ~450 where possible. Clip hidden shots in update. No external network runtime.

## Preview

The offline renderer will take `node render.mjs --test=pip --t=0,1,2 --scale=.4 --out=out/pip`
for `tests/pip.js` exporting `function setup(scene, camera) { ...; return (t) => { ... }; }`.
Default camera for tests at (0,0,9.3) looking along -Z; width 3, backdrop plain sky.
For a different width set camera.position.z = width * 3.1. Each time gives `out/pip/f00000.jpg` etc.
Use a distinct test filename per artist. The director supplies the renderer. No remote sites or browser automation.
