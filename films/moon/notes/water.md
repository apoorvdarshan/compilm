# water

`paddy_set` already loads it. In a shot:

- `set.water.mirror([moon])` as the last line of `build`: the reflected moon follows the real one (position, turn, size), through
  any parents. Needed whenever the moon is not resting at (0, 9, 1.7): s06, s08, and cheated moons. Without it a resting moon is
  reflected there, and it fades out just before the plop.
- `set.water.contact(frame, x, y, radius, strength)` keys the bright line round what sits in the water.
- The reflected moon always has its sleeping face; it does not copy lids or mouth.
- The mirror shows sky, far hills, rice fields and the moon. It does not show houses, poles, girl or frog.

## Do not use plane light probes (lane_set, sky_b preview)

In this Blender a `PLANE` light probe captures only the flat world colour, and while it exists the working ray tracing is
switched off. Same scene, same glossy surface: with the probe flat purple, with the probe hidden a real reflection
(`look/water/t_202007_plain.png` against `t_208922_noprobe.png`). For a mirror: no probe,
`scene.eevee.use_raytracing = true`, `ray_tracing_method = 'SCREEN'`, roughness up to about 0.05.
