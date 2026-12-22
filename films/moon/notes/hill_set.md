# hill_set: what shots and Blood need (agent 20)

`const hill = await K.asset('hill_set')`. The set loads `sky` (set 'hill') itself: pass `{sky: false}` if you load it yourself.

**Road, closed form (copy it into Blood `climb`)**, u 0..1, heading = atan2(dy, 40), 0 at both ends, half width 1.5 m:

    x = -40 + 40 u
    y = -6 (1-u)^2 (1+2u) + 8 sin(2 pi u) sin(pi u)
    z = -16 (1 - (1.25 u - 0.25 u^5))
    dy/du = 36 u (1-u) + 8 (2 pi cos(2 pi u) sin(pi u) + pi sin(2 pi u) cos(pi u))

u = 1 is the middle of the lookout (0, 0, 0), facing +X. Lookout is flat for |x| < 4, |y| < 4. `hill.road(u)` gives the same.

Update: the flat top now runs on to x = 9 (grass, tree at (8.2, 0.6), swing at x 5.7). Bench at (5.2, -1.9) in the grass by the tree, lamp at (-4.35, 2.9) by the rail, telescope at (-2.7, 3.2).
Rail only on the valley side (y = 3.9). The camera side of the road falls away at once. `hill.ground(x, y)` gives the ground height: use it to keep cameras above it.

Surfaces are exact: plaza z 0, road surface = road(u)[2]. `hill.moonAt(frame, [x,y,z])` moves the light path on the water; `hill.silver(frame, radius)` moves the silver wave (already keyed on CUES.silver_wave).

## Bake
The static hill lives in `data/hill_set_<key>.blend` (not in git, about 5 MB, loads in about 1 s with the sky). Key = `hill_set.js` + `kit.js` + every opt
except the live-only ones (sky, skyOpts, preview, ppct, tag, bake, shot). No other asset or data file is baked: the static builder cannot call asset() or
blood(). Sky, climb.bin and rise.bin are read live. A missing or outdated bake is built (13-20 s) and saved on first use. Force one:
`tools/bk asset hill_set --views q --pct 8 --opts '{"bake":true}'` (s14 uses its own: add `"swing":false`). Old keys can be deleted at any time.
