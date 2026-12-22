# cat on the hill, s13 to the end (agent 48)
Offset from the girl's RESTING spot, world axes, while she faces +Y (heading 90 deg): **[+0.85, +0.20, 0]**, i.e. 0.85 m to her right and 0.20 m closer to the rail.
Cat heading 90 deg (rotation z = Math.PI / 2), scale 1, z = floor (0), pose `look_up`. It does not follow her when she hops or leans: only she moves.
- s13: girl rests at (-0.90, 1.90, 0) -> cat (-0.05, 2.10, 0).
- s14: girl rests at (LX - 0.35, 2.0) = (-2.15, 2.0) -> cat (-1.30, 2.20).
- s16, s17 with the girl turned by h: x = gx + 0.85 sin h + 0.20 cos h, y = gy - 0.85 cos h + 0.20 sin h, cat rotation z = h.
Tail: slow swish, `cat.tail(f, x)` between -0.7 and 0.7, one way in about 16 frames. Ears are left to the asset's own idle.
