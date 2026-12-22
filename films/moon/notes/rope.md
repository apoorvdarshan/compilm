# rope (agent 27)
`const rope = await K.asset('rope', { data: 'rope_tow', from: sc.sockets.hitch, to: moon.sockets.tie, moon: moon.root })`
draws a three-strand rope with a bow on the moon and a knot on the hitch. Leave it at the world origin, no parent, no transform.
- The two ends are glued to `from` and `to` live (geometry nodes), so key the scooter and moon however you like, before or after. The bend comes from Blood.
- `data`: `rope_s08` (475-582), `rope_tow`, `rope_climb`, `rope_rise`. Missing file: a plain sagging rope, still glued to its ends.
- Options: `radius` 0.062, `bowSize` 1.5 (1 if you pass `knotRadius`), `bow: false`, `hitch: false`, `knotRadius`, `belt: true` (rope right round the moon like a parcel, behind the face).
- `rope.wiggle(frame, x)` kicks the bow, x about -1..1.
- `data/rope_s08.json` also has `scooter`, `moon`, `moon_rot` (3 numbers per frame) and every rope file has `tension` (0..1 per frame).
