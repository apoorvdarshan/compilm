# The film's clock and choreography, as plain functions of film time (seconds). There is no Blender in this file: the
# blanket's simulation (sim.py) and the scene (build.py) both read it, so they can never disagree.
#
#   0-7     waking: eyes open on the ceiling, then the room
#   7-15    you can't move. The clock, the window, the door
#   15-23   the door handle turns; the door opens by itself on the lit hallway. Nobody is there
#   23-27   the hall light gutters; a shadow crosses the light on the bed; the floor creaks; something is at the foot of the bed
#   27-52   it climbs on: the blanket is pressed down, hand, hand, knee, knee, up the bed, either side of you
#   52-63   the hall light goes out; its weight comes down on your chest; its breath, above your face
#   63-70   eyes shut
#   70-76   eyes open: nothing. The hall light is on again
#   76-84   something is under the blanket beside you, and it is coming up
#   84-90   the title
#
# Axes: x to your right, y from your head towards your feet, z up; metres. You lie on the right half of a double bed.
import math

FPS = 24
DURATION = 90.0
T_TITLE = 84.0
SHOTS = [('POV', 0.0, T_TITLE), ('TITLE', T_TITLE, DURATION)]


def F(t):
    return int(round(t * FPS)) + 1


def clamp(x, a=0.0, b=1.0):
    return a if x < a else b if x > b else x


def lerp(a, b, t):
    return a + (b - a) * t


def inv(a, b, x):
    if b == a:
        return 1.0 if x >= b else 0.0
    return clamp((x - a) / (b - a))


def smooth(t):
    t = clamp(t)
    return t * t * (3.0 - 2.0 * t)


def smoother(t):
    t = clamp(t)
    return t * t * t * (t * (t * 6.0 - 15.0) + 10.0)


def hash1(n):
    n = int(n) & 0xffffffff
    n = (n ^ 61) ^ (n >> 16)
    n = (n + (n << 3)) & 0xffffffff
    n ^= n >> 4
    n = (n * 0x27d4eb2d) & 0xffffffff
    n ^= n >> 15
    return n / 4294967296.0


def noise1(x, seed=0):
    """Smooth noise in [-1, 1]."""
    i = math.floor(x)
    f = x - i
    a, b = hash1(i * 7919 + seed * 104729), hash1((i + 1) * 7919 + seed * 104729)
    return (a + (b - a) * f * f * (3.0 - 2.0 * f)) * 2.0 - 1.0


def fbm(x, seed=0, octaves=3):
    v, amp, freq, tot = 0.0, 1.0, 1.0, 0.0
    for o in range(octaves):
        v += noise1(x * freq, seed + o * 17) * amp
        tot += amp
        amp *= 0.5
        freq *= 2.1
    return v / tot


# ------------------------------------------------------------------ the bed, and you in it
BX = 0.22                                   # the line your body lies along
BED = (-0.80, 0.80, -0.08, 1.95)            # the mattress: x0, x1, y0, y1
BED_TOP = 0.56
EYE = (BX, 0.10, 1.05)                      # you are propped on two pillows, so you can see down the bed
TH = 0.012                                  # how far the blanket's skin stays from whatever it lies on
BL_X0, BL_X1 = -1.12, 1.12                  # the blanket, flat: it hangs a little over both sides
BL_TOP_Y = 0.27                             # where its top hem lies, across your collarbones
BL_LEN = 2.08                               # its length: it is not tucked in, and hangs over the foot of the bed

HAND_R = (0.075, 0.110, 0.033)               # its hands are bigger than yours
HAND_DEPTH, KNEE_DEPTH = 0.07, 0.11         # how far they go into the mattress: it is heavy
HAND_PIT, KNEE_PIT = 0.64, 0.60             # how much of that is the print of the hand or the knee itself, the rest a broad hollow
KNEE_R, SHIN = 0.08, 0.36
GAP = 0.006                                 # what presses on the blanket stops this far short of squeezing it
T_LEAVE = 66.0                              # it lets go of the bed (your eyes are shut)
LIFT_T = 0.55                               # a hand or knee leaves this long before it comes down again

# Where its hands (h) and knees (k) come down, on your left (l) and right (r): (limb, time, y). Its hands are 0.44 m
# either side of the line you lie along, its knees 0.32, and wider where they come up beside your hips: it is on all
# fours over you.
HAND_X, KNEE_X, KNEE_X_HIPS = 0.44, 0.32, 0.42
_STEPS = [('hl', 27.4, 1.62), ('hr', 28.7, 1.56), ('kl', 30.3, 1.86), ('kr', 31.6, 1.84),
          ('hl', 33.2, 1.30), ('kr', 34.5, 1.58), ('hr', 35.8, 1.20), ('kl', 37.0, 1.56),
          ('hl', 38.3, 0.98), ('kr', 39.5, 1.30), ('hr', 40.2, 0.86), ('kl', 41.8, 1.26),
          ('hl', 43.4, 0.70), ('kr', 44.8, 1.02), ('hr', 46.2, 0.62), ('kl', 47.6, 0.98),
          ('hl', 49.6, 0.50), ('hr', 51.0, 0.48)]
STEPS = [(l, t, BX + (-1.0 if l[1] == 'l' else 1.0) * (HAND_X if l[0] == 'h' else lerp(KNEE_X_HIPS, KNEE_X, smooth(inv(1.05, 1.25, y)))), y)
         for l, t, y in _STEPS]
TRACKS = {}
for _l, _t, _x, _y in STEPS:
    TRACKS.setdefault(_l, []).append((_t, _x, _y))
T_LAMP_OFF = 52.2                           # the hall light goes out
T_LAMP_ON = 66.0                            # and is on again when you dare to look
T_SHUT, T_REOPEN = 63.0, 69.5               # your eyes, shut tight
T_CUT = 83.3                                # the last thing you see


# ------------------------------------------------------------------ breathing
_RATE = [(0.0, 0.20), (5.0, 0.21), (9.0, 0.34), (14.0, 0.36), (17.5, 0.42), (22.0, 0.42), (27.0, 0.50), (30.0, 0.58),
         (47.0, 0.60), (52.8, 0.62), (54.5, 0.50), (61.4, 0.42), (62.2, 0.0), (66.6, 0.0), (67.2, 0.55), (71.0, 0.46),
         (74.5, 0.36), (76.2, 0.50), (79.4, 0.12), (80.3, 0.66), (83.3, 0.70), (90.0, 0.30)]   # breaths a second
_DT = 1.0 / 120.0


def _rate(t):
    for (t0, r0), (t1, r1) in zip(_RATE, _RATE[1:]):
        if t <= t1:
            return lerp(r0, r1, inv(t0, t1, t))
    return _RATE[-1][1]


_PHASE = [0.0]
for _i in range(int(DURATION / _DT) + 2):
    _PHASE.append(_PHASE[-1] + _rate(_i * _DT) * _DT)


def breath_phase(t):
    x = clamp(t, 0.0, DURATION) / _DT
    i = int(x)
    return lerp(_PHASE[i], _PHASE[i + 1], x - i)


def breath(t):
    """How full your lungs are, 0 to 1: in for two fifths of a breath, out for the rest."""
    p = breath_phase(t) % 1.0
    return smooth(p / 0.42) if p < 0.42 else 1.0 - smooth((p - 0.42) / 0.58)


def exhales(t0=0.0, t1=T_TITLE):
    """The moments each breath out begins."""
    out, n = [], int(t0 / _DT)
    while n * _DT < t1:
        a, b = _PHASE[n] - 0.42, _PHASE[n + 1] - 0.42
        if math.floor(a) != math.floor(b):
            out.append(round(n * _DT, 3))
        n += 1
    return out


def chest_press(t):
    """Its weight on your chest, 0 to 1."""
    return smooth(inv(52.8, 54.0, t)) * (1.0 - smooth(inv(65.8, 66.5, t)))


def chest(t):
    """Your chest: the centre and radii of the ellipsoid the blanket lies on. It rises as you breathe in."""
    pr = chest_press(t)
    e = breath(t) * (1.0 - 0.6 * pr)                                    # under its weight you can only breathe a little
    return (BX, 0.44, 0.76 + 0.010 * e - 0.018 * pr), (0.285 * (1 + 0.012 * e), 0.22, 0.125 * (1 + 0.09 * e) - 0.018 * pr)


# ------------------------------------------------------------------ what comes onto the bed
def limb(name, t):
    """One of its hands or knees: (x, y, height above the bed, how hard it presses 0-1, whether it is there)."""
    tr = TRACKS[name]
    t_first = tr[0][0]
    if t < t_first - 0.8 or t > T_LEAVE + 0.8:
        return tr[0][1], tr[0][2], 0.4, 0.0, False
    if t < t_first:                                  # coming down onto the bed from beyond its foot
        u = smooth(inv(t_first - 0.8, t_first, t))
        return tr[0][1], tr[0][2] + 0.25 * (1 - u), 0.30 * (1 - u), 0.0, True
    for i, (t_on, x, y) in enumerate(tr):
        last = i == len(tr) - 1
        t_next = T_LEAVE + 0.8 if last else tr[i + 1][0]
        t_off = T_LEAVE if last else t_next - LIFT_T
        if t < t_off:
            return x, y, 0.0, smooth(inv(t_on, t_on + 0.30, t)), True
        if t < t_next:
            u = inv(t_off, t_next, t)
            press = 1.0 - smooth(inv(0.0, 0.3, u))
            if last:
                return x, y, 0.35 * smooth(u), press, True
            s = smooth(u)
            return lerp(x, tr[i + 1][1], s), lerp(y, tr[i + 1][2], s), 0.15 * math.sin(math.pi * u), press, True
    return tr[-1][1], tr[-1][2], 0.4, 0.0, False


def dents(t):
    """The hollows in the mattress at time t: (kind, x, y, depth). They fill back in slowly once the weight is gone."""
    out = []
    for name, tr in TRACKS.items():
        kind = name[0]
        depth = HAND_DEPTH if kind == 'h' else KNEE_DEPTH
        for i, (t_on, x, y) in enumerate(tr):
            t_off = T_LEAVE if i == len(tr) - 1 else tr[i + 1][0] - LIFT_T
            q = smooth(inv(t_on, t_on + 0.30, t)) * (1.0 - smooth(inv(t_off, t_off + 0.9, t)))
            if q > 1e-3:
                out.append((kind, x, y, depth * q))
    return out


def weight(t):
    """How much of its weight is on the bed (0-1), and where: (amount, x, y)."""
    d = dents(t)
    w = sum(k[3] for k in d)
    if w < 1e-6:
        return 0.0, BX, 1.0
    return min(1.0, w / 0.27), sum(k[1] * k[3] for k in d) / w, sum(k[2] * k[3] for k in d) / w


def _crawl_head(t):
    y = lerp(1.36, 0.98, smooth(inv(76.0, 79.5, t)))
    y = lerp(y, 0.50, smoother(inv(80.3, 82.0, t)))
    x = BX - 0.72 + 0.03 * math.sin((1.36 - y) * 9.0)
    return lerp(x, BX - 0.41, smooth(inv(80.7, 82.0, t))), y


T_UNDER = 66.5                               # it is under the blanket (your eyes are still shut)
_CRAWL = [(0.0, 0.0, (0.095, 0.105, 0.100), 1.0), (0.21, 0.5, (0.20, 0.12, 0.115), 0.5), (0.45, 1.1, (0.17, 0.20, 0.125), 0.0),
          (0.68, 1.8, (0.16, 0.15, 0.110), 0.0)]      # head, shoulders, back, hips: (how far behind the head, lag, radii, lift)


def crawler(t):
    """What is under the blanket beside you: ellipsoids (centre, radii). It lies still, breathing, then comes up."""
    out = []
    g = smooth(inv(T_UNDER, T_UNDER + 2.1, t)) * (1.0 + 0.05 * math.sin(2 * math.pi * 0.22 * t))
    hx, hy = _crawl_head(t)
    lift = 0.13 * smooth(inv(82.0, 83.1, t))
    for back, lag, r, lk in _CRAWL:
        x, _ = _crawl_head(t - lag)                   # the body follows where the head has been
        y = hy + back
        k = g * smooth(inv(1.92, 1.72, y))            # what is still beyond the foot of the bed isn't on it yet
        out.append(((x, y, BED_TOP), (r[0] * k * 1.15, r[1] * k * 1.15, (2.0 * r[2] + lift * lk) * k)))     # a mound rising out of the mattress
    ph = (1.36 - hy) * 2 * math.pi / 0.24             # its elbows work as it crawls
    for side in (-1.0, 1.0):
        s = math.sin(ph) * side
        rz = 0.065 * (0.75 + 0.25 * s) * g
        out.append(((hx + side * 0.21, hy + 0.14 + 0.05 * s, BED_TOP), (0.07 * g, 0.085 * g, 2.0 * rz)))
    return out


# ------------------------------------------------------------------ what you cannot see, that the light can
# It has no look, but it stands in the light: its shadow comes through the door ahead of it and lies across the bed.
WALK = [(23.4, 1.62, 4.30), (24.3, 0.62, 3.72), (25.0, 0.54, 3.28), (25.9, 0.42, 2.78), (26.6, BX + 0.03, 2.30)]
T_IN, T_GONE = WALK[0][0], T_LEAVE + 0.45


def presence(t):
    """How solid its shadow is, 0 to 1. Coming in through the door it stops the light as a body would; by the time it
    is on the bed with you there is hardly anything of it left for the light to find."""
    return smooth(inv(T_IN, T_IN + 0.3, t)) * (1.0 - smooth(inv(26.2, 27.1, t)))


def _walk(t):
    for (t0, x0, y0), (t1, x1, y1) in zip(WALK, WALK[1:]):
        if t <= t1:
            u = smooth(inv(t0, t1, t))
            return lerp(x0, x1, u), lerp(y0, y1, u)
    return WALK[-1][1], WALK[-1][2]


def _mix(a, b, u):
    return tuple(lerp(p, q, u) for p, q in zip(a, b))


def figure(t):
    """Its body, for the shadow it casts: rounded limbs [(name, end, end, radius)], a ball where the ends are the same.
    Upright as it comes in through the door; on its hands and knees once it is on the bed, where story.limb puts them."""
    if t < T_IN or t > T_GONE:
        return []
    bx, by = _walk(t)
    bob = 0.02 * math.sin(2 * math.pi * 1.15 * (t - 24.3)) if t < 26.8 else 0.0
    hands, knees, ah, ak = {}, {}, 0.0, 0.0
    for n in ('hl', 'hr'):
        x, y, lift, press, on = limb(n, t)
        side = -1.0 if n[1] == 'l' else 1.0
        t1 = TRACKS[n][0][0]
        a = smooth(inv(t1 - 0.9, t1 - 0.15, t))                        # it reaches for the bed
        hands[n] = _mix((bx + side * 0.25, by - 0.12, 0.74 + bob), (x, y, BED_TOP + 0.05 - HAND_DEPTH * press + lift), a)
        ah += 0.5 * a
    for n in ('kl', 'kr'):
        x, y, lift, press, on = limb(n, t)
        side = -1.0 if n[1] == 'l' else 1.0
        t1 = TRACKS[n][0][0]
        a = smooth(inv(t1 - 1.0, t1 - 0.15, t))                        # and then it climbs on
        knees[n] = _mix((bx + side * 0.13, by - 0.03, 0.50 + bob), (x, y, BED_TOP + 0.10 - KNEE_DEPTH * press + lift), a)
        ak += 0.5 * a
    mh = _mix(hands['hl'], hands['hr'], 0.5)
    mk = _mix(knees['kl'], knees['kr'], 0.5)
    drop = 0.20 * chest_press(t)                                       # it lowers itself onto you
    S = _mix((bx, by - 0.20, 1.46 + bob), (mh[0], mh[1] + 0.12, BED_TOP + 0.54 - drop), ah)
    H = _mix((bx, by + 0.03, 0.96 + bob), (mk[0], mk[1] + 0.05, BED_TOP + 0.50 - 0.5 * drop), ak)
    head = _mix((S[0], S[1] - 0.13, S[2] + 0.21), (S[0], S[1] - 0.27, S[2] + 0.05), ah)
    k = smooth(inv(T_IN, T_IN + 0.25, t)) * (1.0 - smooth(inv(T_LEAVE, T_GONE, t)))
    out = [('torso', H, S, 0.20 * k), ('head', head, head, 0.125 * k)]
    for n, side in (('hl', -1.0), ('hr', 1.0)):
        out.append(('arm_' + n[1], (S[0] + side * 0.20, S[1], S[2] - 0.03), hands[n], 0.055 * k))
    for n, side in (('kl', -1.0), ('kr', 1.0)):
        kn = knees[n]
        foot = _mix((kn[0], kn[1] + 0.05, 0.04), (kn[0], kn[1] + SHIN, kn[2] + 0.02), ak)
        out.append(('thigh_' + n[1], (H[0] + side * 0.13, H[1], H[2] - 0.02), kn, 0.085 * k))
        out.append(('shin_' + n[1], kn, foot, 0.062 * k))
    return out


_BODY = [  # you, under the blanket: ellipsoids ('e', centre, radii) and capsules ('c', end, end, radius), x from BX. Your
    # arms lie at your sides, and under a thick quilt they are one mound with your body.
    ('e', (0.0, 0.20, 0.80), (0.25, 0.14, 0.10)),                       # shoulders (the first one: bed.py dresses it)
    ('e', (0.0, 0.72, 0.70), (0.275, 0.22, 0.115)),                     # belly, and your forearms beside it
    ('e', (0.0, 0.97, 0.665), (0.265, 0.19, 0.105)),                    # hips, and your hands
    ('c', (-0.095, 0.98, 0.655), (-0.090, 1.36, 0.650), 0.085), ('c', (0.095, 0.98, 0.655), (0.090, 1.36, 0.650), 0.085),   # thighs
    ('c', (-0.090, 1.36, 0.650), (-0.098, 1.66, 0.625), 0.062), ('c', (0.090, 1.36, 0.650), (0.098, 1.66, 0.625), 0.062),   # shins
    ('e', (-0.125, 1.690, 0.675), (0.05, 0.060, 0.100)), ('e', (0.125, 1.690, 0.675), (0.05, 0.060, 0.100)),               # feet
    ('e', (0.0, 1.17, 0.655), (0.13, 0.26, 0.075)), ('e', (0.0, 1.50, 0.635), (0.11, 0.22, 0.055)),                         # the quilt does not sink between your legs
]
PILLOW_P = 3.6                              # a pillow is round in section and squarer in plan: (|x|^p + |y|^p)^(2/p) + z^2 = 1
_PILLOWS = [('p', (-0.46, 0.105, 0.635), (0.34, 0.235, 0.085)), ('p', (BX, 0.03, 0.70), (0.34, 0.23, 0.14))]


N_STILL = 1 + len(_BODY) + len(_PILLOWS)        # the chest, the rest of you, the pillows: what is always there


def colliders(t):
    """Everything the blanket lies on or is pushed by at time t, always in the same order:
    ('e', centre, radii, grip, side), ('p', the same, for a pillow) or ('c', end, end, radius, grip, side). The side
    is 'under' for what the blanket was laid over, 'dome' for a mound that rises out of the mattress under it, and 'over'
    for what presses on it from above. A radius of 0 means it is not there."""
    out = []
    cc, cr = chest(t)
    e = breath(t)
    out.append(('e', cc, cr, 0.9, 'under'))
    for p in _BODY:
        if p[0] == 'e':
            c, r = p[1], p[2]
            if c[1] == 0.72:                                    # the belly moves a little with each breath too
                c, r = (c[0], c[1], c[2] + 0.005 * e), (r[0], r[1], r[2] + 0.008 * e)
            out.append(('e', (BX + c[0], c[1], c[2]), r, 0.9, 'under'))
        else:
            out.append(('c', (BX + p[1][0], p[1][1], p[1][2]), (BX + p[2][0], p[2][1], p[2][2]), p[3], 0.9, 'under'))
    for p in _PILLOWS:
        out.append(('p', p[1], p[2], 0.9, 'under'))
    for c, r in crawler(t) if t >= T_UNDER else [((0, 0, 0), (0, 0, 0))] * (len(_CRAWL) + 2):
        out.append(('e', c, r, 0.12, 'dome'))                   # the blanket slides over it
    for name in ('hl', 'hr'):
        x, y, lift, press, on = limb(name, t)
        z = BED_TOP - HAND_DEPTH * press + 2 * TH + GAP + HAND_R[2] + lift
        out.append(('e', (x, y, z), HAND_R if on else (0, 0, 0), 0.5, 'over'))
    for name in ('kl', 'kr'):
        x, y, lift, press, on = limb(name, t)
        z = BED_TOP - KNEE_DEPTH * press + 2 * TH + GAP + KNEE_R + lift
        out.append(('c', (x, y, z), (x, y + SHIN, z + 0.5 * KNEE_DEPTH * press), KNEE_R if on else 0.0, 0.5, 'over'))
    pr = chest_press(t)                                         # and the weight on your chest: it holds the cloth down on it
    out.append(('e', (BX, 0.47, cc[2] + cr[2] + 2 * TH + GAP + 0.075), (0.15, 0.17, 0.075 if pr > 0 else 0.0), 0.5, 'over'))
    return out


# ------------------------------------------------------------------ your eyes
NECK = 0.085                                # your eyes are this far in front of what your head turns on


def aim(x, y, z, up=0.0):
    """Where to look to see a point: (degrees right, degrees up, how far away it is)."""
    dx, dy, dz = x - EYE[0], y - EYE[1], z - EYE[2]
    h = math.hypot(dx, dy)
    return math.degrees(math.atan2(dx, dy)), math.degrees(math.atan2(dz, h)) + up, math.sqrt(h * h + dz * dz)


def _looks():
    """Where you look: (the moment the eyes arrive, degrees right, degrees up, how long the move takes, focus distance)."""
    g = [(0.0, -6, 50, 0.0, 1.6), (5.4, -8, 52, 0.4, 1.6), (7.6, 4, -7, 1.3, 3.4), (8.7, 0, -24, 0.5, 0.8), (9.7, 3, -8, 0.4, 3.4),
         (10.6, 40, -4, 0.45, 1.9), (11.9, -44, 4, 0.6, 2.8), (13.6, 6, -2, 0.55, 3.5), (14.6, -2, -20, 0.4, 1.0),
         (16.0, 1, -1.0, 0.3, 3.5), (22.9, 6, 1, 0.3, 4.6), (25.25, -11, 2.5, 0.22, 3.5), (26.2, 7, 0, 0.35, 4.2),
         (26.9, -2, -10, 0.3, 2.0), (32.6, 5, -3, 0.3, 3.5), (48.7, 0, 6, 0.35, 2.2),
         (52.5, 6, 1, 0.3, 3.5), (53.5, 0, -22, 0.3, 0.6), (55.2, 0, 30, 0.9, 0.8), (56.2, 0, 42, 0.7, 0.5),
         (T_REOPEN, -6, 48, 0.0, 1.6), (72.2, 5, -4, 0.9, 3.5), (73.4, 40, -4, 0.4, 1.9), (74.6, 0, -16, 0.5, 1.6)]
    for l, t, x, y in STEPS:                                      # every time it comes down on the bed, you look
        if (l, t) == ('kr', 39.5):
            continue                                              # (but not this time: your eyes are shut)
        yw, p, d = aim(x, y, BED_TOP - 0.03, up=2.5)
        g.append((t + (0.5 if t == 40.2 else 0.25), yw, p, 0.2 if y < 1.0 else 0.25, d))
    for t, dur, lag in ((75.4, 0.35, 0.0), (79.5, 3.4, 0.0), (82.0, 1.6, 0.0), (83.1, 0.9, 0.0)):       # and at the end, at what is under the blanket
        c, r = crawler(t)[0]
        yw, p, d = aim(c[0], c[1] - 0.04, c[2] + 0.6 * r[2], up=(2.0 if t < 80 else -3.0))
        g.append((t, yw, p, dur, d))
    return sorted(g)


GAZE = _looks()


def gaze(t):
    """(degrees right, degrees up, focus distance): the eyes hold still, then jump, as eyes do."""
    yaw, pitch = aimed(t)
    foc = GAZE[0][4]
    for ta, y, p, dur, f in GAZE[1:]:
        if t <= ta - dur:
            break
        foc = lerp(foc, f, smooth(inv(ta - dur, ta + 0.45, t)))            # the focus takes a moment longer
    k = 0.25 + 0.55 * smooth(inv(8.0, 30.0, t))                              # held still, they still drift; more as fear grows
    yaw += k * fbm(t * 1.7, 3) + 0.25 * math.sin(t * 61.0) * strain(t)
    pitch += k * 0.7 * fbm(t * 1.9, 4) + (1.6 * math.sin(t * 9.0) + 0.3 * math.sin(t * 77.0)) * strain(t)
    foc = lerp(0.22, foc, smooth(inv(2.6, 6.6, t)))                          # waking: everything is a blur at first
    foc = lerp(0.3, foc, smooth(inv(T_REOPEN, T_REOPEN + 2.2, t))) if t >= T_REOPEN else foc
    return yaw, pitch, foc


def strain(t):
    """Trying to sit up, and not being able to."""
    return smooth(inv(7.9, 8.2, t)) * (1.0 - smooth(inv(8.5, 9.0, t))) + 0.6 * smooth(inv(28.2, 28.4, t)) * (1.0 - smooth(inv(28.6, 29.0, t)))


JOLTS = [(27.2, 0.004)] + [(t, (0.0014 if l[0] == 'h' else 0.0024) * lerp(1.0, 2.0, inv(1.9, 0.4, y))) for l, t, x, y in STEPS]


def aimed(t):
    """Where you are looking, before your eyes' own small movements: (degrees right, degrees up)."""
    yaw, pitch = GAZE[0][1], GAZE[0][2]
    for ta, y, p, dur, f in GAZE[1:]:
        if t <= ta - dur:
            break
        u = smoother(inv(ta - dur, ta, t)) if dur > 0 else 1.0
        yaw, pitch = lerp(yaw, y, u), lerp(pitch, p, u)
    return yaw, pitch


def eye(t):
    """Where your eyes are: they rise and fall with your breath, the bed shakes when something comes down on it, and
    they are on the front of a head that turns."""
    e = breath(t)
    j = 0.0
    for tj, a in JOLTS:
        d = t - tj
        if 0.0 <= d < 0.6:
            j += a * math.exp(-d * 9.0) * math.sin(d * 55.0)
    yw, p = aimed(t)
    yw, p = math.radians(yw), math.radians(p)
    hx, hy, hz = NECK * math.sin(yw) * math.cos(p), NECK * (math.cos(yw) * math.cos(p) - 1.0), NECK * 0.6 * math.sin(p)
    return EYE[0] + hx + 0.4 * j, EYE[1] + hy + 0.0015 * (e - 0.5), EYE[2] + hz + 0.004 * (e - 0.5) - 0.010 * chest_press(t) + j


def tilt(t):
    """The mattress gives under its weight: (degrees the bed rolls to the right, degrees your head tips forward)."""
    w, x, y = weight(t)
    near = lerp(0.35, 1.0, inv(1.9, 0.4, y))
    return 0.9 * w * near * clamp((x - BX) / 0.4, -1, 1), 0.35 * w * (1.0 - near)


BLINKS = [8.9, 12.5, 19.4, 22.6, 26.3, 31.0, 35.1, 44.3, 48.3, 51.6, 57.9, 60.9, 73.0, 77.7]


def lid(t):
    """How far your eyes are shut: 0 open, 1 shut."""
    if t >= T_CUT - 0.05:
        return smooth(inv(T_CUT - 0.05, T_CUT + 0.03, t))
    if t < 5.8:                                                  # waking: half open, shut again, then open
        if t < 2.6:
            return 1.0
        if t < 4.3:
            return 1.0 - 0.55 * smooth(inv(2.6, 3.6, t))
        if t < 5.0:
            return lerp(0.45, 1.0, smooth(inv(4.3, 4.7, t)))
        return 1.0 - smooth(inv(5.0, 5.8, t))
    c = 0.0
    for tb in BLINKS:
        d = t - tb
        if 0.0 <= d < 0.30:
            c = max(c, smooth(inv(0.0, 0.08, d)) * (1.0 - smooth(inv(0.13, 0.29, d))))
    c = max(c, smooth(inv(39.3, 39.42, t)) * (1.0 - smooth(inv(40.4, 40.6, t))))       # you can't watch
    if t >= T_SHUT:
        if t < T_REOPEN:
            c = max(c, smooth(inv(T_SHUT, T_SHUT + 0.15, t)))
        elif t < 70.3:
            c = max(c, lerp(1.0, 0.35, smooth(inv(T_REOPEN, 70.3, t))))
        elif t < 70.6:
            c = max(c, lerp(0.35, 0.6, smooth(inv(70.3, 70.6, t))))
        else:
            c = max(c, 0.6 * (1.0 - smooth(inv(70.6, 71.2, t))))
    return c


# ------------------------------------------------------------------ the room
def handle(t):
    """The door handle, degrees turned."""
    return 32.0 * (smooth(inv(15.6, 16.7, t)) - smooth(inv(22.4, 22.9, t)))


def door(t):
    """The door, degrees open: a little, a wait, then all the way, and it settles."""
    a = 9.0 * smooth(inv(17.6, 18.6, t)) + 89.0 * smoother(inv(19.1, 22.0, t))
    if t > 22.0:
        a += 1.2 * math.exp(-(t - 22.0) * 2.2) * math.sin((t - 22.0) * 7.0)
    return a


T_GUTTER = 566.0 / FPS                      # 23.58 s: the hall light gutters as it comes along the hallway to your door
_GUTTER = [1.0, 0.45, 0.9, 1.0, 1.0, 1.0, 0.6, 0.3, 0.55, 0.25, 0.7, 0.35, 0.85, 1.0, 1.0, 1.0, 1.0, 0.72, 1.0]     # frame by frame


def hall(t):
    """The light in the hallway, 0 to 1: it gutters when the thing passes it; later it stutters and goes out, and is
    on again when you dare to look."""
    k = (t - T_GUTTER) * FPS
    if 0.0 <= k < len(_GUTTER) - 1:
        i = int(k)
        return lerp(_GUTTER[i], _GUTTER[i + 1], k - i)
    if t < T_LAMP_OFF - 0.25 or t >= T_LAMP_ON:
        return 1.0
    if t < T_LAMP_OFF:
        return 0.55 + 0.45 * (1.0 if hash1(int(t * 48)) > 0.45 else 0.1)
    return 0.0


EXPO_DARK, EXPO_LIT = 1.9, 0.5               # how wide your eyes are open, in stops: used to the dark; with the hall light on


def exposure(t):
    """Your eyes close down when the door lets the light in, and take a while to open again when it goes out."""
    if t < T_LAMP_OFF:
        a = smooth(inv(19.3, 22.0, t))
    else:
        a = math.exp(-(t - T_LAMP_OFF - 0.4) / 2.4) if t > T_LAMP_OFF + 0.4 else 1.0
        if t >= T_LAMP_ON:                                    # the light is on again: your pupils close at once, the rest takes a while
            a = max(a, 0.5 * smooth(inv(T_LAMP_ON + 0.15, T_LAMP_ON + 0.6, t)) + 0.5 * smooth(inv(T_LAMP_ON + 0.4, T_LAMP_ON + 2.6, t)))
    return lerp(EXPO_DARK, EXPO_LIT, a) if t < T_TITLE else 0.0


LID_GLOW = 5.7                               # shut in the dark for so long, your eyelids let a lit room through as red


def lid_glow(t):
    """How much light your eyelids let through, against what they let through in a blink: when the hall light comes
    back on they are shut, and have been in the dark a long time. (Back to 1 once your eyes are open again.)"""
    return 1.0 + (LID_GLOW - 1.0) * smooth(inv(T_LAMP_ON, T_LAMP_ON + 0.5, t)) * (1.0 - smooth(inv(71.4, 72.4, t)))


def gown(t):
    """The dressing gown on its hook: degrees it swings when something brushes past it."""
    d = t - 25.0
    return 7.0 * math.exp(-d / 1.6) * math.sin(2 * math.pi * d / 1.35) if d > 0 else 0.0


def clock(t):
    """The time on the clock, as (hours, minutes)."""
    return 3, 7 + (1 if t >= 11.1 else 0) + (1 if t >= 71.1 else 0)


def car(t):
    """A car passing in the street below, 0 to 1 along it; its headlights cross the ceiling. None when there is no car."""
    for a, b in ((4.4, 8.6),):
        if a <= t <= b:
            return (t - a) / (b - a)
    return None


def puffs():
    """Breath you can see, once the room has gone cold: (who, start, seconds it lasts, where it starts, velocity,
    radius at the start and the end, density)."""
    out = []
    for te in exhales(34.0, T_TITLE):
        if T_SHUT - 0.4 < te < T_REOPEN + 1.8:
            continue
        k = smooth(inv(34.0, 44.0, te))
        out.append(('you', te, 2.4, (BX, 0.26, 0.99), (0.0, 0.30, 0.07), 0.08, 0.26, 0.55 * k + 0.2))
    for te in (56.5, 59.7):                                       # its breath, above your face
        out.append(('it', te, 3.8, (BX, 0.50, 1.47), (0.0, -0.085, -0.10), 0.11, 0.38, 0.52))
    out.append(('it', 82.45, 1.6, (BX - 0.34, 0.40, 0.72), (0.16, -0.16, 0.20), 0.07, 0.26, 1.1))     # and from under the blanket
    return out


def cues():
    """The sound, as (time, name, options): the picture's own clock places every sound."""
    c = []

    def cue(t, name, **kw):
        c.append(dict(t=round(t, 3), name=name, **kw))

    cue(0.0, 'room_tone', dur=T_TITLE)
    cue(0.0, 'clock_tick', dur=15.2)
    cue(0.0, 'breath_sleep', dur=5.2)
    cue(5.0, 'breath_awake', dur=4.2)
    cue(7.9, 'strain')
    cue(9.0, 'breath_fear', dur=18.2)
    cue(4.2, 'car_pass')
    cue(12.0, 'heartbeat_slow', dur=15.2)
    cue(13.6, 'ear_ring', dur=49.4)
    cue(15.55, 'handle_turn')
    cue(17.55, 'door_creak')
    cue(T_GUTTER + 0.03, 'lamp_flicker')
    cue(19.05, 'door_creak_long')
    for i, t in enumerate((24.3, 25.0, 25.9, 26.6)):
        cue(t, 'floor_creak_%d' % (i % 3 + 1), pan=lerp(0.35, 0.0, i / 3.0))
    cue(25.0, 'gown_rustle', pan=-0.3)
    cue(27.15, 'bed_thud')
    cue(27.2, 'breath_panic', dur=53.4 - 27.2)                 # until its weight is on your chest: then you can hardly breathe at all
    cue(27.2, 'heartbeat_fast', dur=T_SHUT + 1.0 - 27.2)
    for i, (l, t, x, y) in enumerate(STEPS):
        cue(t - 0.02, 'press_knee' if l[0] == 'k' else 'press_hand', pan=clamp((x - BX) / 0.5, -1, 1) * 0.7, db=lerp(-5.0, 0.0, inv(1.9, 0.4, y)), take=i % 3)
    cue(T_LAMP_OFF - 0.25, 'lamp_off')
    cue(52.8, 'chest_press')
    cue(53.0, 'breath_crushed', dur=T_SHUT - 0.8 - 53.0)
    cue(56.4, 'it_breath')
    cue(59.6, 'it_breath')
    cue(T_SHUT + 1.0, 'it_inhale', pan=-0.8)
    cue(65.4, 'cloth_slide')
    cue(T_LEAVE, 'bed_release')
    cue(T_LAMP_ON - 0.02, 'lamp_on')
    cue(67.6, 'cloth_slide', pan=-0.6, db=-4.0)
    cue(68.4, 'clock_tick', dur=T_CUT - 68.4)
    cue(67.4, 'breath_shaky', dur=9.0)
    cue(69.0, 'heartbeat_slow', dur=7.4)
    cue(76.0, 'under_rustle', pan=-0.5, dur=3.6)
    cue(76.2, 'heartbeat_fast', dur=T_CUT - 76.2)
    cue(76.3, 'breath_panic', dur=3.1)
    cue(80.3, 'under_rush', pan=-0.5)
    cue(80.4, 'breath_panic', dur=2.3)
    cue(82.4, 'it_breath', pan=-0.4)
    cue(T_CUT - 0.42, 'gasp_cut')
    cue(87.6, 'clock_tick', dur=2.2, db=-6.0)
    cue(88.9, 'bed_creak_end', db=-3.0)
    return sorted(c, key=lambda k: k['t'])