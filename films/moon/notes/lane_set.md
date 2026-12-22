# lane_set (agent 17), for s07, s09, s10, s11
`const lane = await K.asset('lane_set')` at the origin. It loads `sky` (light rig) and `distance` itself: do not add them, or pass `{sky: false}`.
- Only what a shot's camera sees is built: the set reads the shot from `{shot: 's09'}` or from the running tools/bk job. Zones: s07 y 8-30, s09 y 30-60,
  s10 the -X side y 8-44 plus the lot, s11 y 0-22; beyond that light stand-in houses close the far end. New camera spot? Ask for a zone change here.
- Lane runs y -12..81 (buildings to y 76, so s09 starts with houses behind the moon). Paving is level at z 0.013, kerbs 0.09 from |x| 2.35 out.
  Keep-clear for riding: |x| < 2.2. Lamp arms and shop signs reach in to about |x| 1.9 at z 2.9-3.6.
- Lights play by themselves from `data/tow.bin`: all on until frame 560, dark from 561, then each lamp, lantern, shop and house pops on as the
  moon reaches it. `lampWave(frame, y)` replaces that with your own wave; `lampSet(frame, v)` keys all; `flicker(frame, i)` stutters `lane.lamps[i]`.
- The wires across the lane (y 1.2, 8.8, 20.2, 33.8, 52.8, 68) stretch over the towed moon and twang back, frames 570-800.
- s10: the two +X houses beside the lot (y 10..18, y 30..38) are left out (hidden in 673-744 when no shot is known), so a camera at x 15-18 sees the lane from y 8 to 40.
- Puddles (material `lane_mirror`) mirror what is on screen through EEVEE screen tracing (switched on by the set, no light probe); where the mirrored ray
  meets nothing they show a painted evening sky. `{mirror: false}` leaves ray tracing alone. s07's own `puddle()` skips itself now, it is not needed.

## Baked files
- The lane is stored per zone in `data/lane_set_<shot>.blend` (+ `.json`) and loaded: 2-4 s, not 60-100. Nothing to do in a shot.
- The key covers `lane_set.js`, `kit.js`, `story.js`, `picks.js`, `house.js`, `shop.js`, `props.js`, `trees.js`, `data/tow.json`, `data/tow.bin`, the opts and the
  zone. Files are found by reading the sources, so an asset or data file that one of these starts to load is covered too. `sky` and `distance` are not baked,
  they load live. The key is compared at every load, also with the copy inside the .blend. A difference makes that zone again (10-60 s, by how busy the Mac is)
  and prints `lane_set makes s09 again, changed: ...`.
- A render that finds a source edited in the last 5 minutes uses its new lane but does not store it. To store right away, once per zone:
  `tools/bk asset lane_set --opts '{"bake":"s09","sky":false}' --views front --pct 5`
- Editable after loading: `lane_poles`, `lane_wires_long`, `lane_puddles`, `lane_puddle_rims`, and the lamps through `lampSet`, `lampWave`, `flicker`,
  `lane.lamps`. All other parts are linked (read-only) and mostly welded: do not look for them by name. The set cannot be moved away from the origin.
