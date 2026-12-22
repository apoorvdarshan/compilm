# Roster

## Characters
1. **moon** (`src/assets/moon.js`): THE star. Big soft cream sphere, slightly squashed, a few flat craters, sleepy lids with short lashes, tiny nose bump, blush cheeks, small mouth, drool bubble when asleep (`opts.bubble`). Adorable at every face() value; preview asleep, one eye open, yawn, smile. Glow halo.
2. **moon rival** (`src/assets/moon_b.js`): same interface, your own bolder design: hand-drawn face as flat shapes hugging the surface, crescent shadow, more grumpy-baby attitude.
3. **girl** (`src/assets/girl.js`): oversized red helmet with goggles, bob hair poking out, mustard jacket, denim shorts, chunky boots; face is dots, tiny mouth, blush. Reads from behind and at 150 px. All poses, clean transitions.
4. **girl rival** (`src/assets/girl_b.js`): same interface, your own design: rounder, cream helmet with a painted star, raincoat, scarf that trails.
5. **scooter** (`src/assets/scooter.js`): small rounded retro scooter, original design, teal and cream, round headlight with a visible beam (`light`), rear rack with crate, hitch, spinning wheels, number plate with shapes only. Hangs well upside down or by the hitch.
6. **frog + shot s04** (`src/assets/frog.js`, `src/shots/s04.js`): deadpan fat frog, `{root, blink(frame), croak(frame)}`; then the close shot of it on top of the moon.
7. **cat** (`src/assets/cat.js`): chubby orange cat, unimpressed, poses sit, ride, look_up; `{root, pose(frame,name), tail(frame,x)}`. Also a 3/4 view and one from behind.
8. **villagers** (`src/assets/villagers.js`): `opts.who` in granny, shopkeeper, kid, tall: simple charming figures seen from behind or silhouette, `{root, lookUp(frame, 0..1)}`; kid holds a paper lantern.

## World
9. **sky** (`blood/skyplate/`, `src/assets/sky.js`): Blood paints cloud and gradient plates (sunset and night, stylised cumulus with flat lit tops, hot rims, violet undersides, at least 2048 wide, written as PNG with Blood's image package into `data/`), mapped on a big backdrop dome and crossfaded by `dusk`, plus the light rig. This decides the film's beauty.
10. **sky rival** (`src/assets/sky_b.js`): same interface, no plates: gradient world plus real modelled puffy cumulus banks in cel shading, drifting, with the light rig.
11. **water** (`src/assets/water.js`): paddy water as a true mirror of sky and moon (try an EEVEE planar light probe or ray tracing), tinted, soft ripple distortion from `ripples` data, sparkle glints, mud edge.
12. **water rival** (`src/assets/water_b.js`): stylised: mirrored copies or painted reflection bands with drawn ripple rings, always readable and pretty, zero noise.
13. **rice** (`src/assets/rice.js`): lush rows of rice clumps, instanced, swaying with `wind`; `opts.silver` lets the silver wave pass over them (global `glow` and a scene position).
14. **paddy_set** (`src/assets/paddy_set.js`): whole field location: road with grass verge, dikes, leaning poles with wires, tiny shrine or bus stop, far hills, uses sky, water, rice, trees.
15. **house** (`src/assets/house.js`): 2-storey Japanese-style houses, `opts.variant` 0-5, tiled roofs, balconies, warm windows that light with global `glow` or `opts.lit`, planters, AC units; every house rich and different.
16. **shopfronts** (`src/assets/shop.js`): `opts.variant` 0-3: awnings, noren cloth, crates, lanterns, made-up shape signs.
17. **lane_set** (`src/assets/lane_set.js`): the village lane built from house, shop, props, trees; wires overhead, puddles, open lot at +X y 18..30; `lampWave(frame, y)` lights lamps as the moon passes.
18. **props** (`src/assets/props.js`): `opts.kind` in mailbox, vending, planter, bicycle, lamp_post, bench, crate, bucket, bamboo_pole, sign, lantern: small jewels.
19. **laundry** (`src/assets/laundry.js`): washing line with sheets, shirts, socks; `opts.mode` 'line' (hanging) or 'dragged' (trailing from the moon, uses `cloth`), one sheet as a sleeping cap on the moon.
20. **hill_set** (`src/assets/hill_set.js`): lookout with railing and one big tree, winding road with `road(u)`, valley of terraced fields and mirror paddies below, village lights, far mountains.
21. **trees** (`src/assets/trees.js`): `opts.kind` in pine, round, cherry, hydrangea, bush, reeds, sunflower: chunky cel foliage in layered clumps, gently swaying.
22. **distance** (`src/assets/distance.js`): `opts.set`: layered misty mountains, far village with lit windows, pylons, birds flying home, a tiny train with lit windows crossing. Depth by colour.
23. **nightfx** (`src/assets/nightfx.js`): `opts.fx` in stars, fireflies, silver, moonbeams, dust: stars pop on around the moon, fireflies glow, silver wave ring over fields, from Blood data.
24. **title** (`src/assets/title.js`): end title "the moon is late" and small "a compilm film", hand-drawn feel, letters built as geometry facing the camera, `show(frame)`; also a 9:16 cover layout.
25. **blanket** (`src/assets/blanket.js`): the moon pulls the pond's water up to its chin like a quilt: a thick glossy sheet of water with folds and drips, `pull(frame, 0..1)`. The film's most original image: make it clear and funny.

## Blood motion
26. **tow** (`blood/tow/`): `tow`, `climb`, `rise`: heavy sleepy balloon physics: 8 m rope, bounces at CUES.bounce with squash, scooter struggling; the climb; the lift and the dangling, swinging scooter. Bounces must be funny. Follow the set geometry above and road start/end; print a check of each cue.
27. **rope** (`blood/rope/`, `src/assets/rope.js`): Verlet rope for all four rope files (read tow data when it exists; s08: scooter near (3..9, 0, .5) to moon at (0,9,1.7), slack, then snaps taut at CUES.rope_snap with a twang), plus the rope asset that draws it with a knot.
28. **ripples** (`blood/ripples/`): 2D wave equation on the paddy channel, frames 1-576: rings from snoring, prods, roll-over, plop; 64x64 every 2nd frame.
29. **wind** (`blood/wind/`): gusts travelling over fields, 32x32 every 4th frame, 1-1200, loopable; also a gust strength curve.
30. **lights** (`blood/lights/`): `fireflies` (120 wandering, breathing glow, 1033-1200) and `stars` (1500: direction, size, hue, switch-on time spreading out from the moon at CUES.stars_on).
31. **cloth** (`blood/cloth/`): `cloth`: five laundry pieces trailing behind the moon, 673-792, 12x12 each, flapping, no self-intersection mess.

## Sound, all synthesised in Blood
32. **music** (`blood/music/`, stem `music.wav`): original cue: sleepy pizzicato and clarinet-like lead, tow section becomes a wobbling polka-like chase, yawn pause, then a wide warm waltz as it rises, a little comic full stop at scooter_seen and a soft last chord at title.
33. **music rival** (`blood/music_b/`, `music_b.wav`): your own: music box, plucked strings, soft choir pads, city-pop bass for the tow; same structure.
34. **moon voice** (`blood/moonvoice/`, `moonvoice.wav`): snores in and out with a whistle, grumble, blanket "mmm", big yawn, happy hum; formant synthesis, cute not creepy.
35. **scooter sound** (`blood/scootersnd/`, `scooter.wav`): two-stroke putter with pitch following the ride, brake squeak, footsteps back, horn, straining climb, wheel spin.
36. **ambience** (`blood/ambience/`, `ambience.wav`): evening insects, frogs, the croak, distant train, wind; village murmur; night hush with crickets, twinkles as stars come on.
37. **foley** (`blood/foley/`, `foley.wav`): prods, splash, roll, water blanket, rope creak, snap, twang, PLOP, boing roof bounces, laundry whip, cat meow, lift-off shimmer, footsteps at the end.
38. **mixer** (`blood/mixer/`): reads every stem that exists, gains and ducking per shot, soft limiter to about -14 LUFS, writes `out/mix.wav`; prints per-stem peaks and missing stems. Test with your own test tones first.

## Shots
39. **s01, s03** (`src/shots/s01.js`, `s03.js`): the opening and THE HERO FRAME (poster): low behind the girl, giant moon asleep in mirror water, burning sky.
40. **s02**: comic timing: rides by, empty beat, brake squeak, walks it back in, stares.
41. **s05**: the pole, the cheek wobble, the honk, no reaction. Deadpan wide.
42. **s06**: roll over and water blanket (uses `blanket`).
43. **s07**: villagers and cat look up at an empty sky; one lamp flickers.
44. **s08**: knot, throttle, wheelspin, snap, plop.
45. **s09**: the lane tow towards camera, the film's big funny shot.
46. **s10, s11**: laundry side-on with the cat landing on the moon; then the front close-up.
47. **s12**: the climb, rope tight, camera tracking beside and below.
48. **s13**: the waking close-up: the film's best acting.
49. **s14, s15**: the rise and silver wave from behind her; then straight up into the stars.
50. **s16, s17**: the wave, tilt up to the hanging scooter; the walk home and title.
