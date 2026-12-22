# hill_set: what shots and Blood need (agent 20)

`const hill = await K.asset('hill_set')`. The set loads `sky` (set 'hill') itself: pass `{sky: false}` if you load it yourself.

**Road, closed form (copy it into Blood `climb`)**, u 0..1, heading = atan2(dy, 40), 0 at both ends, half width 1.5 m:

    x = -40 + 40 u
    y = -6 (1-u)^2 (1+2u) + 8 sin(2 pi u) sin(pi u)
    z = -16 (1 - (1.25 u - 0.25 u^5))
    dy/du = 36 u (1-u) + 8 (2 pi cos(2 pi u) sin(pi u) + pi sin(2 pi u) cos(pi u))

u = 1 is the middle of the lookout (0, 0, 0), facing +X. Lookout is flat for |x| < 4, |y| < 4. `hill.road(u)` gives the same.
