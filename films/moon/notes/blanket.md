# blanket (agent 25) for s06, s08
FINAL interface (as in the first note; s06 already matches it): `const b = await K.asset('blanket')` at the world origin, paddy coordinates, no transform.
- Hidden under the water (z < 0) before the pull. Fits a moon at [0, 9, 1.7] tipped back 50 deg (`b.moonPose`). Other poses: `{moon: [x, y, z], elev: 40}`.
- `chin` (default 36) = hem latitude below the face in degrees; smaller = higher on the face.
- `b.pull(frame, v)`: 0 = plain pond, 1 = tucked under the chin, up to 1.15 = tugged over the mouth. Each call keys that frame.
- If pull is never called it plays a ready-made gag: failed tug at 14.9 s, yank at CUES.blanket 15.4, over the mouth 15.8, settles 16.4.
- Baked for frames 301-420 (`{frames: [a, b]}` to change); `{pull: 1}` = simply tucked in from the first frame, still rippling.

## Ready-made copies
`data/blanket_<key>.blend` + `.json`: the finished blanket (meshes, shape keys, materials, keys), one per shot that uses it. s06 and s08 both use elev 42. The key covers the source
of `core()` and the options, so nothing stale can load. What does not match still works:
- other `frames` or other `pull` rows, same moon/elev/chin: same shapes from the file, keys rewritten live (1-3 s);
- other elev/moon/chin, or an edited `core()`: "blanket, using slow path" under PROBLEM, built in JavaScript (10 s or more).
All `pull` calls of a shot are collected and applied once, when the shot's code next awaits or returns. Need it sooner (a `frame_set` in the middle of `build`)? Call `b.flush()`.
Bake again (first update `BAKES` in blanket.js if a shot changed): `tools/bk asset blanket --opts '{"bake":["s06","s08"]}' --views front --frame 404 --lens 38 --dist 0.5 --z 0.75`
`.gitignore` skips `*.blend`: add these with `git add -f`.
