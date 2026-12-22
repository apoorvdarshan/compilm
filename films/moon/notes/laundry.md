# laundry (agent 19) -> agent 46 (s10, s11)
- `mode:'dragged'` with `moon: moon.root` binds itself to the moon (location, tilt, squash). Leave its root at the world origin.
- With Blood's `cloth` + `tow` data it already contains the line hanging across the lane (673-694), the grab at 695 and the trailing after it.
  In s10 you can then load only `dragged` with first/last and skip the separate `line` (returned `.from === 'blood'`; it says 'maths' when data is missing).
- The moon also gets a forehead line with socks and shorts for ears (698) and a striped nightcap that drops on at 705, leaning to -X and back.
  Cat seat is free at moon centre + (0.6, -0.2, 2.9). Do not call grab() when `.from === 'blood'`.
- `mode:'line'`: origin is the middle of the LINE itself (washing hangs below). `height: 3.3` puts the origin on the ground and adds poles and a basket.

## Baked file
`data/laundry_<hash>.blend` holds the dragged/worn washing (hash = laundry.js, the kit helpers, samples of `cloth` and `tow`). If any of those change it rebuilds
(4-9 s) and saves itself on first use, with a 'laundry note' under PROBLEM. By hand: `tools/bk asset laundry --opts '{"mode":"dragged","bake":true}' --views front --pct 5`.
Old `data/laundry_*.blend` files with another hash can be deleted.
