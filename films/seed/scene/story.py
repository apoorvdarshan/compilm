# The film's clock: for every frame, the year (how far the maple has grown), the season, the weather and the light.
# Every value is a function of film time, keyed per frame.
#
#   S1   0-7    the dead city at dawn, down the east street towards the junction
#   S2   7-13   a maple key spins down between the towers into a shaft of sun, onto the corner sidewalk
#   S3   13-22  rain; it splits; the first leaves open; its first autumn and winter
#   S4   22-30  three more years: leaves, gold, snow, leaves again; the sapling rises
#   S5   30-36  decades in seconds: a young tree; grass in every crack
#   S6   36-42  an autumn storm at dusk: the tree thrashes, gold leaves torn away
#   S7   42-48  across the junction a tower gives way and comes down in the dust
#   S8   48-64  centuries: rising over the junction as the forest spreads and the towers sink into it
#   S9   64-76  a thousand years: morning light through the forest; the lamp post in the giant's bark
#   S10  76-84  in its gold crown a new key lets go, and spins down through the light
#   S11  84-90  the title
import math
from . import util as U

FPS = 24
SHOTS = [('S1_street', 0.0, 7.0), ('S2_fall', 7.0, 13.0), ('S3_sprout', 13.0, 22.0), ('S4_seasons', 22.0, 30.0),
         ('S5_growth', 30.0, 36.0), ('S6_storm', 36.0, 42.0), ('S7_tower', 42.0, 48.0), ('S8_ages', 48.0, 64.0),
         ('S9_forest', 64.0, 76.0), ('S10_key', 76.0, 84.0), ('S11_title', 84.0, 90.0)]
DURATION = 90.0
BLUR_SHOTS = ('S2_fall', 'S6_storm', 'S7_tower', 'S10_key')   # motion blur only where it shows: spinning keys, rain, wind
LAND = 12.2               # the key touches down
STORM_YEAR = 60.0
END_YEAR = 1000.0


def F(t):
    return int(round(t * FPS)) + 1


def shot_at(t):
    for name, a, b in SHOTS:
        if a <= t < b:
            return name, a, b
    return SHOTS[-1]


def year(t):
    if t < LAND:
        return -1.0
    if t < 13.0:
        return 0.0
    if t < 22.0:                                  # the first year: slow while it wakes, then quicker
        u = U.inv(13.0, 22.0, t)
        return 1.0 * (u ** 1.6)
    if t < 30.0:
        return 1.0 + 3.0 * U.inv(22.0, 30.0, t)
    if t < 36.0:
        return 4.0 + 36.0 * U.smooth(U.inv(30.0, 36.0, t))
    if t < 48.0:
        return STORM_YEAR + 0.004 * (t - 36.0)
    if t < 64.0:                                  # centuries, faster and faster, easing out at the end
        u = U.inv(48.0, 64.0, t)
        return STORM_YEAR + (700.0 - STORM_YEAR) * (u * u * (3 - 2 * u))
    if t < 76.0:
        return END_YEAR
    return END_YEAR + 0.25


def season(t):
    """The season shown (fraction of a year: 0.25 spring, 0.55 summer, 0.74 autumn, 0.9 winter). Where years fly past
    it is held, or swept slowly, so the seasons never strobe."""
    y = year(t)
    if t < 30.0:
        return 0.3 + max(0.0, y)
    if t < 36.0:
        return 4.3 + 0.25 * U.inv(30.0, 36.0, t)          # high summer while the decades pass
    if t < 48.0:
        return 60.74                                       # the storm comes in autumn
    if t < 64.0:
        return 61.33 + 0.45 * U.inv(48.0, 64.0, t)         # one slow sweep of colour: fresh green to gold
    if t < 76.0:
        return 1000.52
    return 1000.745


def snow(t):
    """Snow on the ground in winter (only where the seasons are shown one by one)."""
    if t >= 30.0 or t < 13.0:
        return 0.0
    s = season(t) % 1.0
    if s >= 0.5:
        return U.smooth(U.inv(0.86, 0.92, s))
    return 1.0 - U.smooth(U.inv(0.16, 0.24, s))


def green(t):
    y = max(0.0, year(t))
    return min(0.95, 0.06 * math.log10(1 + y) * 3.0 + 0.55 * U.smooth(U.inv(60.0, 600.0, y)))


def grass(t):
    """How far the grass has come: the cracks by the tree in the first years, everywhere in the end."""
    y = max(0.0, year(t))
    return 0.12 * U.smooth(U.inv(1.0, 6.0, y)) + 0.35 * U.smooth(U.inv(6.0, 60.0, y)) + 0.6 * U.smooth(U.inv(60.0, 500.0, y))


def decay(t):
    y = max(0.0, year(t))
    return 0.2 + 0.8 * U.smooth(U.inv(0.0, 400.0, y))


def wet(t):
    if 13.2 <= t < 17.0:
        return U.smooth(U.inv(13.2, 14.4, t)) * (1 - U.smooth(U.inv(16.0, 17.0, t)))
    if 36.0 <= t < 48.0:
        return 1.0
    return 0.0


def wind(t):
    if 36.0 <= t < 42.0:
        return 0.55 + 0.25 * math.sin(t * 1.7) + 0.15 * math.sin(t * 4.3)
    if 42.0 <= t < 48.0:
        return 0.35
    return 0.05


def crumble(t, tower_dist):
    """How far a tower has crumbled: far ones more, the ones by the junction less, all of it in the centuries."""
    y = max(0.0, year(t))
    k = U.smooth(U.inv(80.0, 700.0, y))
    near = U.smooth(U.inv(20.0, 120.0, tower_dist))
    return k * (0.35 + 0.45 * near)


def giant(t):
    """The maple keeps growing after the others stop: 1.0 at 150 years, 1.45 at a thousand."""
    y = max(0.0, year(t))
    return 1.0 + 0.45 * U.smooth(U.inv(150.0, 1000.0, y))


def lamp_lean(t):
    """The lamp post, pushed by the trunk, leans away from it (radians)."""
    y = max(0.0, year(t))
    return math.radians(11.0) * U.smooth(U.inv(35.0, 220.0, y))


# the light: (sun elevation, azimuth, sun energy, sun colour, sky strength, haze, exposure)
LIGHT = {
    'dawn_cold': (6.0, 95.0, 1.6, (0.85, 0.88, 1.0), 0.34, 0.008, 1.1),
    'sunbreak': (15.0, 255.0, 5.0, (1.0, 0.8, 0.58), 0.36, 0.005, 0.45),
    'rain': (30.0, 200.0, 0.6, (0.9, 0.92, 1.0), 0.42, 0.006, 0.7),
    'day': (34.0, 215.0, 4.2, (1.0, 0.9, 0.76), 0.45, 0.0022, 0.1),
    'golden': (13.0, 250.0, 4.8, (1.0, 0.78, 0.55), 0.36, 0.0028, 0.25),
    'storm': (5.0, 262.0, 1.6, (1.0, 0.5, 0.28), 0.22, 0.007, 1.4),
    'morning': (16.0, 228.0, 5.2, (1.0, 0.84, 0.62), 0.4, 0.011, 0.95),
    'aerial': (24.0, 240.0, 4.6, (1.0, 0.86, 0.66), 0.42, 0.0011, 0.15),
}


def light(t):
    """The light at film time t, blended between the looks of neighbouring beats."""
    plan = [(0.0, 'dawn_cold'), (8.4, 'dawn_cold'), (10.0, 'sunbreak'), (13.0, 'sunbreak'), (13.6, 'rain'), (16.0, 'rain'),
            (17.5, 'golden'), (30.0, 'golden'), (31.0, 'golden'), (35.5, 'golden'), (36.0, 'storm'), (48.0, 'storm'),
            (49.5, 'day'), (54.0, 'aerial'), (63.95, 'aerial'), (64.0, 'morning'), (76.0, 'morning'), (76.05, 'golden'), (90.0, 'golden')]
    for (t0, a), (t1, b) in zip(plan, plan[1:]):
        if t0 <= t <= t1:
            u = U.smooth(U.inv(t0, t1, t)) if a != b else 0.0
            la, lb = LIGHT[a], LIGHT[b]
            mix = lambda x, y: x + (y - x) * u
            # the sun swings round the short way
            az = la[1] + ((lb[1] - la[1] + 180.0) % 360.0 - 180.0) * u
            col = tuple(mix(p, q) for p, q in zip(la[3], lb[3]))
            return mix(la[0], lb[0]), az, mix(la[2], lb[2]), col, mix(la[4], lb[4]), mix(la[5], lb[5]), mix(la[6], lb[6])
    la = LIGHT[plan[-1][1]]
    return la


def clouds(t):
    """(cloud clock, cover, how lit): they crawl in real time and race where the years fly past."""
    rate = [(0.0, 0.02), (13.0, 0.02), (17.0, 0.9), (30.0, 1.6), (36.0, 0.25), (48.0, 0.25), (50.0, 3.0), (63.0, 3.0), (64.0, 0.02), (90.0, 0.02)]
    clock = 0.0
    for (t0, r0), (t1, r1) in zip(rate, rate[1:]):
        if t <= t0:
            break
        tt = min(t, t1)
        clock += (tt - t0) * (r0 + (r1 - r0) * 0.5 * (tt - t0) / max(1e-6, t1 - t0))
    if t < 8.4:
        cover, lit = 0.85, 0.55
    elif t < 13.0:
        cover, lit = U.lerp(0.85, 0.55, U.smooth(U.inv(8.4, 10.5, t))), U.lerp(0.55, 1.0, U.smooth(U.inv(8.4, 10.5, t)))
    elif t < 16.5:
        cover, lit = 0.9, 0.45
    elif t < 36.0:
        cover, lit = 0.45, 1.0
    elif t < 48.0:
        cover, lit = 0.95, 0.35
    elif t < 64.0:
        cover, lit = 0.5, 1.0
    elif t < 76.0:
        cover, lit = 0.3, 1.0
    else:
        cover, lit = 0.45, 1.0
    return clock, cover, lit
