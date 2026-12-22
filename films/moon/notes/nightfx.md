# nightfx (agent 23)

`await K.asset('nightfx', { fx: ['stars', 'fireflies'], always: true })`. Load it after the set. Options are at the top of `src/assets/nightfx.js`.

- Stars switch on at frames 1028-1081. Before that they are invisible, so a stars-only `tools/bk asset` preview at its default
  frame 1 is blank. The preview camera also ends up outside the 700 m dome. To see them:
  `tools/bk asset nightfx --opts '{"fx":"stars","demo":"up"}' --views front --frame 1064 --lens 24`
- `always: true` has every star on from the start (s16, s17). `count` keeps the first N of `stars.bin`, heroes included.
- `silver`: the set already recolours its fields, so this adds only a thin crest and glints. `crest` 0.55, `glaze` 0.02.
- `moonbeams`: without `moon` it follows `rise.bin` and holds that file's last frame after it ends.

- Fireflies run to frame 1266 from `fireflies.bin`. A shot no longer needs to extend them (s17 still does; it is harmless).
  If you re-key one, its object colour is `[brightness, 0, 0, 1]`.

## Bake

Materials and the 120 keyed fireflies come from `data/nightfx_<hash>.blend`. The hash covers the material source and the header and
data of `fireflies.bin`. If either changes, nightfx says "slow path, bake again" under PROBLEM and builds in JavaScript:
`tools/bk asset nightfx --opts '{"bake":true}' --views front --pct 5`. `stars.bin` and `rise.bin` are read live, never baked.
