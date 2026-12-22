# props (agent 18)

`K.asset('props', { kind, variant, lit, seed, lamp, halo, shadow }, { location, rotation, scale })`

- Front faces -Y, origin on the ground. Exceptions: `bicycle` nose is +X; `bamboo_pole` origin is the grip, tip to +X
  (sockets `grip`, `tip`; 3.2 m, `opts.length`); lanterns 0 and 1 hang from their origin; lantern 3 has its origin at the hand.
- Kinds: mailbox 0-1, vending 0-2, planter 0-3, bicycle 0-2, lamp_post 0-1 (3.6 m, dish arm to -Y), bench 0-1, crate 0-3,
  bucket 0-1, bamboo_pole, sign 0 arrows / 1 chalkboard / 2 moon stop with a running clock / 3 light box, lantern 0-3.
- `light(frame, 0..1)` on vending, lamp_post, sign 3 and lanterns keys that one prop's glow, halo, beam and point light. Start value `opts.lit`.
- `swing(frame, rad)` on hanging lanterns adds to their idle sway. `bend(frame, -1..1)` flexes the pole, + lifts the tip.
- `lamp: false` drops the real point light (keep only a few per shot), `halo: false` drops the soft glow.
- Idle motion runs by itself through drivers: lantern sway, plants, duck, moths, bird, clock hands. `opts.seed` offsets it.
- Repeats of a kind and variant share mesh data. Every prop is 2k-16k triangles before the ink shell.
- Sheets: `tools/bk asset props --opts '{"page":1}'` (also 2, 3; add `"dusk":0.9` for night).
