# The film's clock: for every frame, how far the satellite has flown, where the sun is, how much of the Earth is
# still lit, and the light on the satellite itself. Every value is a function of film time, keyed per frame.
#
#   S1   0-8    the night side from orbit: cities slide beneath, the airglow over the horizon
#   S2   8-16   the satellite over the lit Earth, the sun behind it on the gold foil (the approved look)
#   S3   16-22  the dish, pointed down at the cities
#   S4   22-30  the dish's view, straight down: the first city goes dark, then the country around it
#   S5   30-40  out across the Earth: region after region goes out, towards the horizon
#   S6   40-47  a long lens on the horizon: the last city flickers and dies
#   S7   47-58  the satellite alone over a black Earth
#   S8   58-64  the dish turns one way, then the other: searching
#   S9   64-74  it passes into the Earth's shadow: the light on it goes orange, red, out
#   S10  74-80  in the dark, far below, one light comes on
#   S11  80-86  the title
import math
from mathutils import Vector, Matrix
from . import util as U

FPS = 24
SHOTS = [('S1_night', 0.0, 8.0), ('S2_satellite', 8.0, 16.0), ('S3_dish', 16.0, 22.0), ('S4_first', 22.0, 30.0),
         ('S5_spread', 30.0, 40.0), ('S6_last', 40.0, 47.0), ('S7_alone', 47.0, 58.0), ('S8_search', 58.0, 64.0),
         ('S9_sunset', 64.0, 74.0), ('S10_light', 74.0, 80.0), ('S11_title', 80.0, 86.0)]
DURATION = 86.0

R = 6371.0
ALT = 400.0
ORBIT_RATE = 360.0 / (92.6 * 60.0)       # degrees a second: one orbit in 92.6 minutes

# the sun at the start (the approved look F): from behind and to the left, 12 degrees below the satellite's horizon
SUN_AZ, SUN_EL, CAM_YAW = -135.0, -12.0, -5.0

# the blackout: 0 = all lit; a region goes dark when it passes the region's key (0..1, plus 0.6 for the last city)
FIRST_OUT = 24.6           # the first city
LAST_OUT = 44.0            # the last one (it flickers out over the second before)
ONE_ON = 76.2              # the light that comes on


def F(t):
    return int(round(t * FPS)) + 1


def shot_at(t):
    for name, a, b in SHOTS:
        if a <= t < b:
            return name, a, b
    return SHOTS[-1]


def orbit(t):
    """Degrees the satellite has flown along its orbit since the first frame. True rate until it is alone; then, while
    nothing on the dark Earth can show it, time runs faster, so the sun sinks to the limb by the sunset shot and sets
    on the satellite over about five seconds there (66-71.5 s: sunlight grazing the air from 45 km down to 4 km)."""
    base = ORBIT_RATE * t
    w = ORBIT_RATE
    # (time, extra degrees, extra degrees a second): a smooth (Hermite) curve through them
    knots = [(47.0, 0.0, 0.0), (66.0, 10.6 - w * 66.0, 0.31 - w), (71.5, 12.3 - w * 71.5, 0.31 - w), (76.0, 12.75 - w * 76.0, 0.0)]
    if t <= knots[0][0]:
        return base
    if t >= knots[-1][0]:
        return base + knots[-1][1]
    for (t0, a, va), (t1, b, vb) in zip(knots, knots[1:]):
        if t0 <= t <= t1:
            h = t1 - t0
            u = (t - t0) / h
            h00, h10, h01, h11 = 2 * u ** 3 - 3 * u ** 2 + 1, u ** 3 - 2 * u ** 2 + u, -2 * u ** 3 + 3 * u ** 2, u ** 3 - u ** 2
            return base + h00 * a + h10 * h * va + h01 * b + h11 * h * vb
    return base


def orbit_matrix(t):
    """The turn of the Earth (and of the sun's direction) under the satellite: about the orbit normal (world X), so
    the ground runs from the horizon ahead (+Y) back under the satellite."""
    return Matrix.Rotation(math.radians(orbit(t)), 3, 'X')


def sun0():
    az, el, yaw = math.radians(SUN_AZ), math.radians(SUN_EL), math.radians(CAM_YAW)
    v = Vector((math.sin(az) * math.cos(el), math.cos(az) * math.cos(el), math.sin(el)))
    return Vector((v.x * math.cos(yaw) - v.y * math.sin(yaw), v.x * math.sin(yaw) + v.y * math.cos(yaw), v.z)).normalized()


def sun(t):
    return (orbit_matrix(t) @ sun0()).normalized()


def sun_light(t):
    """(energy scale, colour) of the sunlight reaching the satellite. As it sinks towards the limb its light grazes
    the atmosphere lower and lower: Rayleigh extinction along that path takes the blue first, then the green; in the
    last few kilometres the low haze and clouds take it all."""
    s = sun(t)
    if s.z >= 0.0:
        return 1.0, (1.0, 0.98, 0.95)
    h = (R + ALT) * math.sqrt(max(0.0, 1.0 - s.z * s.z)) - R          # height of the ray's closest approach (km)
    if h > 60.0:
        return 1.0, (1.0, 0.98, 0.95)
    air = 2.0 * math.sqrt(2.0 * math.pi * R / 8.0) * math.exp(-max(h, 0.0) / 8.0)   # air masses along the path
    tau = (0.045, 0.10, 0.24)                                          # zenith optical depth: red, green, blue
    tr = [math.exp(-k * air) for k in tau]
    haze = U.smooth(U.inv(2.0, 14.0, h))                               # clouds and low haze
    col = [c * k for c, k in zip(tr, (1.0, 0.98, 0.95))]
    m = max(col)
    return haze * m, tuple(c / m for c in col)


def blackout(t):
    """How far the lights have gone. A region's lights die when this passes its key (towns 0..1.1, the first city
    0.035, the last 1.3); near the moment they flicker."""
    if t < FIRST_OUT:
        return 0.0
    if t < FIRST_OUT + 1.5:                            # (the first city has its own switch: first_on)
        return 0.07 * U.inv(FIRST_OUT, FIRST_OUT + 1.5, t)
    if t < 30.0:                                       # the country round it
        return 0.07 + 0.13 * U.smooth(U.inv(FIRST_OUT + 1.5, 30.0, t))
    if t < 40.0:                                       # region after region, out to the horizon
        return 0.2 + 0.9 * U.inv(30.0, 39.6, t) ** 2.3
    if t < LAST_OUT - 0.8:                             # only the last city left
        return 1.1
    if t < LAST_OUT + 0.4:
        return 1.24 + 0.12 * U.inv(LAST_OUT - 0.8, LAST_OUT + 0.4, t)
    return 1.5


def first_on(t):
    """The first city's grid failing: it browns out, flickers, catches, flickers again and dies (1 lit, 0 dark)."""
    u = t - FIRST_OUT
    if u < 0:
        return 1.0
    steps = [(0.0, 0.55), (0.08, 1.0), (0.3, 0.0), (0.38, 1.0), (0.46, 0.0), (0.5, 0.7), (0.9, 0.35), (1.0, 0.0),
             (1.12, 0.6), (1.2, 0.0)]
    v = 1.0
    for a, val in steps:
        if u >= a:
            v = val
    return v


def one_light(t):
    """The light that comes on at the end: a stutter, then steady."""
    u = t - ONE_ON
    if u < 0:
        return 0.0
    steps = [(0.0, 0.35), (0.12, 0.0), (0.4, 0.6), (0.5, 0.1), (0.75, 1.0)]
    v = 0.0
    for a, val in steps:
        if u >= a:
            v = val
    return v


def exposure(t):
    """The camera's exposure: up from black at the start; a little more once only the airglow is left."""
    up = -10.0 + 10.0 * U.smooth(U.inv(0.0, 3.0, t))
    if t < 8.0:
        return up
    if 74.0 <= t < 80.0:
        return 0.6
    return 0.0
