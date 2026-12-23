# lane_set (agent 17), for s07, s09, s10, s11
`const lane = await K.asset('lane_set')` at the origin. It loads `sky` (light rig) and `distance` itself: do not add them, or pass `{sky: false}`.
Frozen by the director at 05:04. It is built in JavaScript at every render (10-25 s); nothing is baked.
- The whole lane is built for every shot, y -12..81. `{shot: 's07'}` leaves out one lamp post and the props on the right near y 8.
- Paving is level at z 0.013, kerbs 0.09 from |x| 2.35 out. Keep-clear for riding: |x| < 2.2. Lamp arms and shop signs reach in to about |x| 1.9 at z 2.9-3.6.
- Lights play by themselves from `data/tow.bin`: all on until frame 560, dark from 561, then each lamp, lantern, shop and house pops on as the
  moon reaches it. `lampWave(frame, y)` replaces that with your own wave; `lampSet(frame, v)` keys all; `flicker(frame, i)` stutters `lane.lamps[i]`.
- No wires cross the lane. `lane_poles` and the wires along the street (`lane_wires_long`) are there.
- The two +X houses beside the lot (y 10..18, y 30..38) are hidden in frames 673-744, for the s10 side camera.
- Puddles (material `lane_puddle`) reflect through EEVEE screen ray tracing, switched on by the set, no light probe. They mirror only what is on screen.
  s07 paints its own. `{mirror: false}` leaves ray tracing alone.
- Data: `data/tow.json` and `data/tow.bin`. `data/lane_set_*.blend` and `.json` are left from an unfinished bake, nothing reads them.
