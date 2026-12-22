# water_b (drawn water), agent 12

Pick it with `PICKS.water = 'water_b'`. It needs no probe, no ray tracing, no extra lights.

- **One line at the END of a paddy shot's `build`** gives the real mirrored moon (face, frog, pole and all), once the moon is loaded and keyed:
  `set.water?.mirror?.([moon, frog, pole])`   (handles from `K.asset`), or with no handle:
  `(await import('../assets/water_b.js')).mirror(K)`   (takes the moon and everything standing by the channel).
  Without that line the pond shows a simple painted moon under the real one, so nothing looks broken.
- It reflects the shot's own sky: load `sky` before `water` (`paddy_set` already does), or call `mirror`, which looks again.
- Rings come from `events` in `data/ripples.json`, 2-3x exaggerated, faded out before the rice. 14 can be on screen at once, strongest first.
  Extra ones: `water.ring(frame, [x, y], 0.1)` (0.04 drip .. 0.5 plop).
- All of it lies between z 0 and z 0.07. Keep muddy banks above that where they should cover the water.
- `opts.set: 'hill'` is a plain calm sheet (`area`, `z`), no rings, no shore line.
