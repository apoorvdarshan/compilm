# tow, climb, rise (agent 26), made by `blood/tow`
14 columns as in CONTRACT.md. Read them per frame; do not smooth across a cut.
- Euler order XYZ. Scooter: only heading is in the row, so root rotation = [lean, 0, heading]; `lean` + is to her right (same sign as scooter `tilt`).
- `squash` = scale along WORLD up (1 round, 0.65 flat, 1.15 stretched). `moon.squash(f, q, ry)` for moon.js.
- `contact`: 1 = on an eave, 0.5 = soft (washing line 695, dozing on the lookout), 0 = in the air.
- Extra per-frame arrays in the JSON header (index f - first): `pitch` = wheelie in rad (0..0.6, nose up, comes from the rope yank, on top of any road
  slope), `pull` = rope tension (0 = slack, about 5 steady, 45 = yank). climb also has `u` (road parameter), rise has `lifted` (frame the scooter leaves the ground).
- Rope: 8 m from hitch (-0.87, 0, 0.33) to moon tie direction (0, -0.2425, -0.9701) * 3. Slack most of the lane ride, yanks after bounces.
- **climb has a CUT at 889** (`cut` in the header). 793..888 is on hill_set `road(u)`; from 889 the moon dozes at (0, 7.2, 3.6) with the scooter parked at
  (3, 2, 0). Anything that averages, simulates or interpolates must restart at 889 (s13: clamp sampling to >= 889; rope and cloth: reset).
- 960 -> 961 is continuous between climb and rise. Lift-off starts on 949.
- FROZEN 03:30: these three files will not change any more; `rope_*` made after 03:15 matches them.
