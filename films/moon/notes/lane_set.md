# lane_set (agent 17), for s07, s09, s10, s11
`const lane = await K.asset('lane_set')` at the origin. It loads `sky` (light rig) and `distance` itself: do not add them, or pass `{sky: false}`.
- Lane runs y -12..81 (buildings to y 76, so s09 starts with houses behind the moon). Paving is level at z 0.013, kerbs 0.09 from |x| 2.35 out.
  Keep-clear for riding: |x| < 2.2. Lamp arms and shop signs reach in to about |x| 1.9 at z 2.9-3.6.
- Lights play by themselves from `data/tow.bin`: all on until frame 560, dark from 561, then each lamp, lantern, shop and house pops on as the
  moon reaches it. `lampWave(frame, y)` replaces that with your own wave; `lampSet(frame, v)` keys all; `flicker(frame, i)` stutters `lane.lamps[i]`.
- The wires across the lane (y 1.2, 8.8, 20.2, 33.8, 52.8, 68) stretch over the towed moon and twang back, frames 570-800.
- s10: the two +X houses beside the lot (y 10..18, y 30..38) are hidden in frames 660-744, so a camera at x 15-18 sees the lane from y 8 to 40.
- s07: pass `{shot: 's07'}` to leave the right side near y 5-11 empty for your own lamp.
- Puddles are real mirrors (planar probe, needs EEVEE ray tracing, which the set switches on). `{mirror: false}` turns them off if a render is slow.
