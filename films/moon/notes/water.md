# water

`paddy_set` already loads it (0.2 s; it used to cost 20-70 s). In a shot, as the last line of `build`:

- `set.water?.mirror?.([moon]);` ties the reflected moon to the real one (position, turn, size), through any parents. The
  waterline (bright rim, violet edge) comes from it too, so it breathes with the moon and vanishes when the moon leaves the water.
  Without it a resting moon at (0, 9, 1.7) is reflected, and it fades out just before the plop.
- `set.water?.contact?.(frame, x, y, radius, strength)`: only `strength` (0..1) still matters, it switches the waterline.
- The reflected moon always has its sleeping face; it does not copy lids or mouth.
- The mirror shows sky, far hills, rice fields and the moon. It does not show houses, poles, girl or frog.

## Baked files

`data/ripples_atlas.exr` (from `ripples.bin`) and `data/water_nodes_<hash>.blend` (the shader's node groups). If the shader
functions or the ripple data change, water.js says "slow path" under PROBLEM and builds in JavaScript; bake again with
`tools/bk asset water --opts '{"bake":["atlas","nodes"]}' --views front --pct 5`. The sky in the mirror is not baked: it is
copied live from the `sky_dome` material.

General lesson: creating shader nodes from JavaScript is slow (about 600 nodes took 7-15 s). Baking node groups to a small
.blend and appending them with `D.libraries.load(path, { node_groups: [...] })` took 0.2 s.

## Do not use plane light probes (lane_set, sky_b preview)

In this Blender a `PLANE` light probe captures only the flat world colour, and while it exists the working ray tracing is
switched off. Same scene, same glossy surface: with the probe flat purple, with the probe hidden a real reflection
(`look/water/t_202007_plain.png` against `t_208922_noprobe.png`). For a mirror: no probe,
`scene.eevee.use_raytracing = true`, `ray_tracing_method = 'SCREEN'`, roughness up to about 0.05.
