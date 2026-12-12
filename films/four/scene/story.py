"""four: the clock of the film.

Everything that happens is a function of time here: which shot is on, where the camera stands, how she and
her reflection hold their heads and faces, what the floor display shows, how far the doors are open, the cold
light they let in, the lamp failing, and when each voice and sound starts.  The renderer, the sound mix and the
subtitles all read this one file.

The character is animated on twos (a new drawing every second frame); cameras that move, move on ones.
A shot is built from layers, each a separate render of the one character: the picture itself, and what the
mirror shows (her true reflection is the same scene seen from the camera's mirror image; a reflection that has
stopped obeying her is simply her, posed otherwise, seen from as far away as the glass would make her look).
"""
import math
import os
from . import lipsync
from .lift import BACK_Y, DISPLAY

FPS = 24
LENGTH = 60.0
FRAMES = int(LENGTH * FPS)
SHOTS = [('s1', 0.0), ('s2', 6.0), ('s3', 12.0), ('s4', 16.0), ('s5', 22.0), ('s6a', 26.0), ('s6b', 28.0),
         ('s7', 33.0), ('s8', 43.0), ('s9a', 50.0), ('s9b', 55.0), ('s9c', 58.4)]
# when each line starts (seconds), its speaker and its subtitle
LINES = [
    ('r1', 17.20, 'the reflection', "Don't get off at four."),
    ('g1', 22.90, 'her', '...What?'),
    ('v1', 34.20, 'a voice outside, her own', 'This is your floor.'),
    ('r2', 40.30, 'the reflection', "Don't."),
    ('v2', 44.20, 'the voice outside', "Then I'll come in."),
]
DIGITS = [(0.0, '1'), (3.0, '2'), (9.5, '3'), (26.9, '4'), (59.5, ' ')]
OPEN_A, OPEN_B, SHUT_A, SHUT_B = 28.6, 30.4, 45.8, 47.6       # the doors: opening, closing
ARRIVE = 26.9                                                 # the lift stops at four
CLICKS = (37.5, 37.9, 38.25, 38.6, 38.9, 39.15)               # she jabs at the button: when each jab starts
BAND = 0.20                                                   # half the width of the cold light when they are open
LIGHT_HI = (-0.30, -0.74, 0.63)                               # the lift's lamp, overhead: her fringe shadows her eyes
LIGHT_FACE = (-0.36, -0.90, 0.34)
LIGHT_OTHER = (0.06, -0.30, 0.95)                             # the other one is lit from straight above: no eyes, only the smile
LINE = 0.0020


def shot(t):
    name, start = SHOTS[0]
    for n, s in SHOTS:
        if t >= s - 1e-9:
            name, start = n, s
    return name, start


def pose_time(frame):
    """Time of the drawing shown on a frame (0-based): on twos, counted from the start of its shot."""
    t = frame / FPS
    _, start = shot(t)
    f0 = int(round(start * FPS))
    return (f0 + ((frame - f0) // 2) * 2) / FPS


# ---------------------------------------------------------------- small tools
def ease(a, b, t):
    if b <= a:
        return 1.0 if t >= b else 0.0
    k = min(1.0, max(0.0, (t - a) / (b - a)))
    return k * k * (3.0 - 2.0 * k)


def bump(a, b, t):
    if t <= a or t >= b:
        return 0.0
    return math.sin(math.pi * (t - a) / (b - a)) ** 2


def keys(points, t, smooth=True):
    if t <= points[0][0]:
        return points[0][1]
    for (t0, v0), (t1, v1) in zip(points, points[1:]):
        if t <= t1:
            k = (t - t0) / (t1 - t0)
            if smooth:
                k = k * k * (3.0 - 2.0 * k)
            return v0 + (v1 - v0) * k
    return points[-1][1]


def blinks(times, t, d=0.26):
    """Quick blinks at the given times."""
    return max([keys([(a, 0.0), (a + 0.08, 1.0), (a + 0.14, 1.0), (a + d, 0.0)], t, smooth=False) for a in times] + [0.0])


# her breathing: from this second, so many breaths a second, lifting her this far (metres)
BREATH = [(0.0, 0.26, 0.0016), (16.0, 0.32, 0.0018), (22.0, 0.48, 0.0022), (28.6, 0.70, 0.0027), (48.7, 0.36, 0.0022),
          (51.9, 0.95, 0.0030), (56.2, 0.0, 0.0030)]


def breath(t):
    """How far her breathing lifts her at time t (metres): slow while she is at ease, quick and shallow once she is
    afraid, held when she sees it."""
    phase = 0.0
    for i, (a, rate, amp) in enumerate(BREATH):
        b = BREATH[i + 1][0] if i + 1 < len(BREATH) else LENGTH
        if t >= b:
            phase += rate * (b - a)
            continue
        phase += rate * (t - a)
        before = BREATH[i - 1][2] if i else amp
        amp = before + (amp - before) * ease(a, a + 1.0, t)
        return amp * 0.5 * (1.0 - math.cos(2.0 * math.pi * phase))
    return 0.0


# ---------------------------------------------------------------- the lift
def digit(t):
    d = DIGITS[0][1]
    for a, c in DIGITS:
        if t >= a:
            d = c
    return d


def doors(t):
    return ease(OPEN_A, OPEN_B, t) * (1.0 - ease(SHUT_A, SHUT_B, t))


def dim(t):
    """The lamp: 0 steady .. 1 out.  It stutters when the lift shudders, and when something comes in."""
    d = 0.30 * bump(13.05, 13.45, t)
    d = max(d, keys([(47.85, 0.0), (47.92, 0.9), (48.02, 0.15), (48.12, 0.85), (48.30, 0.3), (48.42, 0.0)], t, smooth=False) if 47.85 < t < 48.42 else 0.0)
    d = max(d, keys([(51.55, 0.0), (51.62, 0.97), (51.80, 0.97), (RED_AT, 0.0)], t, smooth=False) if 51.55 < t < RED_AT else 0.0)
    d = max(d, 0.40 * doors(t))                 # with the doors open the lift's own light gives way to the light outside
    if t >= 48.42:
        d = max(d, 0.14)                        # after it has failed once the lamp never quite comes back
    if t >= 58.4:
        d = 1.0
    return d


def phone(t):
    """The light of her phone on her face (0..1): it changes a little as she scrolls, and goes when she looks up."""
    if t >= 7.8:
        return 0.0
    page = math.floor(t / 0.55)
    return (0.86 + 0.14 * ((math.sin(page * 12.9898) * 43758.5453) % 1.0)) * (1.0 - ease(7.15, 7.75, t))


# ---------------------------------------------------------------- her: head and face
def head_real(t):
    """(yaw, pitch, roll) in degrees.  yaw > 0 turns her face to her left (screen right); pitch > 0 lowers it."""
    n, _ = shot(t)
    if n == 's1':
        return -8.0, 15.0 + 0.5 * math.sin(t * 1.3), 2.0
    if n == 's2':
        return (keys([(6.0, -8.0), (7.0, -8.0), (7.8, 3.0), (12.0, 3.0)], t),
                keys([(6.0, 15.0), (6.9, 15.0), (7.6, 2.5), (12.0, 2.5)], t),
                keys([(6.0, 2.0), (7.1, 2.0), (7.8, 10.0), (10.2, 10.0), (10.9, 1.0), (12.0, 1.0)], t))
    if n == 's3':
        return (keys([(12.0, 3.0), (13.0, 3.0), (13.25, -2.0), (14.6, 56.0), (16.0, 59.0)], t),
                keys([(12.0, 2.5), (13.0, 2.5), (14.6, 6.0)], t),
                keys([(12.0, 1.0), (13.2, 1.0), (14.6, -3.0)], t))
    if n == 's5':
        return -5.0 + 2.0 * ease(22.1, 22.5, t), 3.0 - 2.5 * bump(22.05, 22.6, t), -2.0
    if n in ('s6a', 's6b'):
        return keys([(28.0, 6.0), (28.8, 0.0)], t), 2.0 - 2.0 * ease(29.0, 30.4, t), 0.0
    if n == 's7':
        shake = 6.5 * math.sin(2.0 * math.pi * 2.1 * (t - 35.8)) * bump(35.7, 37.3, t)
        down = ease(36.9, 37.4, t) * (1.0 - ease(39.5, 40.0, t))
        clicks = sum(bump(a, a + 0.22, t) for a in CLICKS)
        return shake + 11.0 * down, 2.0 + 8.0 * down + 1.6 * clicks, -1.0 * down
    if n == 's8':
        no = 3.0 * math.sin(2.0 * math.pi * 2.6 * (t - 44.9)) * bump(44.8, 46.2, t)
        relief = ease(48.7, 49.7, t)
        return no, 2.0 - 1.5 * ease(44.3, 45.0, t) + 9.5 * relief, 0.0
    if n == 's9b':
        return 0.0, 2.0 - 2.0 * ease(55.9, 57.4, t), -1.2
    return 0.0, 2.0, 0.0


def face_real(t, tracks):
    n, _ = shot(t)
    p = dict(blink=0.0, wide=0.0, tight=0.0, brow=0.0, gaze=(0.0, 0.0), pupil=1.0, thing=0.0, mouth={})
    if n == 's1':
        p['gaze'] = (0.0, -0.0036)
        p['blink'] = max(0.45, blinks((2.2, 4.9), t))
    elif n == 's2':
        up = ease(7.0, 7.6, t)
        p['gaze'] = (0.0030 * up, -0.0036 * (1.0 - up) + 0.0014 * up)
        p['blink'] = max(0.45 * (1.0 - up), blinks((8.8, 11.3), t))
    elif n == 's3':
        k = ease(12.7, 13.3, t)
        p['gaze'] = (0.0034 * k + 0.0030 * (1.0 - k), 0.0014 * (1.0 - k))
        p['wide'] = 0.25 * ease(13.4, 14.4, t)
        p['brow'] = 0.4 * ease(12.6, 13.4, t)
    elif n == 's5':
        p['wide'], p['pupil'], p['brow'] = 0.55, 0.74, 0.6
        p['mouth'] = tracks['g1'].weights(t) if 'g1' in tracks else {}
        if not p['mouth'] and t > 22.3:
            p['mouth'] = {'A': 0.10}
    elif n == 's6b':
        k = ease(28.9, 30.3, t)
        p['wide'], p['pupil'], p['brow'] = 0.25 + 0.45 * k, 0.85 - 0.22 * k, 0.5 + 0.3 * k
        p['mouth'] = {'A': 0.12 * ease(29.6, 30.4, t)}
        p['blink'] = blinks((31.9,), t)
    elif n == 's7':
        down = ease(36.9, 37.4, t) * (1.0 - ease(39.5, 40.0, t))
        behind = ease(40.25, 40.5, t)
        p['wide'] = 0.5 + 0.35 * behind
        p['brow'], p['tight'], p['pupil'] = 0.7, 0.2 * (1.0 - behind), 0.72 - 0.12 * behind
        p['gaze'] = (0.0026 * down + 0.0036 * behind, -0.0030 * down)
        p['mouth'] = {'A': 0.10}
        p['blink'] = blinks((34.95, 36.6), t, 0.2)
    elif n == 's8':
        k = ease(44.3, 45.2, t)
        relief = ease(48.7, 49.5, t)
        tremble = (1.0 - relief) * ease(44.5, 45.5, t)
        p['wide'] = (0.75 + 0.25 * k) * (1.0 - relief)
        p['pupil'] = 0.60 - 0.08 * k + 0.3 * relief
        p['brow'] = 0.8 * (1.0 - relief)
        p['gaze'] = (0.00020 * tremble * math.sin(t * 55.0), 0.00016 * tremble * math.sin(t * 71.0 + 1.0))
        p['blink'] = max(relief, blinks((46.9,), t, 0.2))
        p['mouth'] = {'U': 0.30 * bump(48.6, 49.5, t)} if t > 48.6 else {'A': 0.14}
    elif n == 's9b':
        tc = t - 55.0
        back = ease(0.5, 1.3, tc)
        tremble = ease(1.4, 2.0, tc)
        p['gaze'] = (0.0030 * (1.0 - back) + 0.00022 * tremble * math.sin(tc * 55.0), 0.0005 * back + 0.00018 * tremble * math.sin(tc * 71.0 + 1.0))
        p['wide'] = 0.45 + 0.55 * ease(0.6, 1.9, tc)
        p['pupil'] = 0.62 - 0.24 * ease(0.4, 2.4, tc)
        p['brow'] = 0.5 * (1.0 - ease(0.8, 2.0, tc))
        p['thing'] = ease(0.7, 2.7, tc)
        p['window'] = 1.0 + 0.40 * ease(0.0, 1.4, tc)
    return p


# ---------------------------------------------------------------- the reflection, and the other one
def head_refl(t):
    n, _ = shot(t)
    if n == 's1':
        return head_real(t)
    if n == 's2':
        return head_real(max(6.0, t - 0.55))                       # a beat late
    if n == 's3':
        return head_real(12.0)                                     # she turns; it does not
    if n == 's4':
        return 0.0, 7.0, 4.0 * ease(18.5, 21.5, t)
    if n in ('s6a', 's6b', 's8'):
        return head_real(t)
    if n == 's7':
        return -7.0, 5.0, 3.0 * ease(36.0, 39.0, t)
    if n == 's9a':
        return 4.0 - 6.0 * ease(52.5, 53.1, t), keys([(50.0, 11.0), (50.3, 11.0), (51.0, 2.0)], t), 0.0
    return 0.0, 2.0, 0.0


def face_refl(t, tracks):
    n, _ = shot(t)
    p = dict(blink=0.0, wide=0.0, tight=0.0, brow=0.0, gaze=(0.0, 0.0), pupil=1.0, thing=0.0, mouth={})
    if n == 's4':
        p['wide'], p['pupil'], p['gaze'] = 0.35 + 0.2 * ease(19.6, 21.5, t), 0.70, (0.0, 0.0016)
        p['mouth'] = tracks['r1'].weights(t) if 'r1' in tracks else {}
    elif n == 's7':
        p['wide'], p['pupil'], p['gaze'] = 0.45, 0.66, (0.0012, 0.0008)
        p['mouth'] = tracks['r2'].weights(t) if 'r2' in tracks else {}
    elif n == 's9a':
        look = ease(52.55, 52.85, t)
        p['blink'] = keys([(50.0, 1.0), (50.35, 1.0), (50.75, 0.0)], t)
        p['gaze'] = (0.0034 * look, 0.0)
        p['wide'] = 0.9 * ease(52.9, 53.6, t)
        p['pupil'] = 1.0 - 0.4 * ease(52.9, 53.8, t)
        p['brow'] = 0.6 * ease(52.9, 53.6, t)
        p['mouth'] = {'A': 0.16 * ease(53.0, 53.6, t)}
    return p


def head_other(t):
    """The second her in the mirror: she was not there before the lamp stuttered."""
    return 7.0, 5.0, -15.0 - 5.0 * ease(52.0, 55.0, t)


def face_other(t, tracks):
    return dict(blink=0.0, wide=1.0, tight=0.0, brow=0.0, gaze=(0.0008, 0.0004), pupil=0.40, thing=0.0,
                mouth={'SMILE': 1.0})


# ---------------------------------------------------------------- cameras
CAM_WIDE0, CAM_WIDE1, LOOK_WIDE = (0.50, -2.95, 0.05), (0.50, -2.72, 0.05), (0.22, 0.0, 0.03)
CAM_MED, LOOK_MED = (0.50, -2.35, 0.07), (0.22, 0.0, 0.06)
CAM_CLOSE, LOOK_CLOSE = (0.10, -1.62, 0.088), (0.03, 0.0, 0.086)
CAM_FACE, LOOK_FACE = (0.0, -1.50, 0.088), (0.0, 0.0, 0.086)


def cam(pos, look, lens=100.0):
    return dict(pos=tuple(pos), look=tuple(look), lens=lens)


def lerp(a, b, k):
    return tuple(x + (y - x) * k for x, y in zip(a, b))


def mirror_back(c):
    """Her true reflection: the same scene from the mirror image of the camera (the picture is flipped afterwards)."""
    (x, y, z), (lx, ly, lz) = c['pos'], c['look']
    return cam((x, 2.0 * BACK_Y - y, z), (lx, 2.0 * BACK_Y - ly, lz), c['lens'])


def mirror_front(c, depth=2.0 * BACK_Y, side=0.0):
    """A reflection that faces us: her, from as far away as the glass makes her look, `side` metres to the right."""
    (x, y, z), (lx, ly, lz) = c['pos'], c['look']
    return cam((x - side, y - depth, z), (lx - side, ly - depth, lz), c['lens'])


# ---------------------------------------------------------------- the layers of a frame, and how they are finished
TINT = 'colorchannelmixer=rr=0.64:gg=0.77:bb=0.88'      # what the glass shows is cooler and dimmer than the lift
MIR = 'hflip,gblur=sigma=1.3,' + TINT                   # ... flipped, and a little soft
MIR_FAR = 'hflip,gblur=sigma=2.2,' + TINT
RECIPES = {                                     # bottom to top: (layer, filter)
    's1': [('mir', MIR), ('main', '')], 's2': [('mir', MIR), ('main', '')], 's3': [('mir', MIR), ('main', '')],
    's4': [('bg', 'hflip,gblur=sigma=6,' + TINT), ('mir', 'hflip,' + TINT)],
    's5': [('bg', 'gblur=sigma=5.5'), ('main', '')],
    's6a': [('main', '')],
    's6b': [('mir', MIR_FAR), ('main', '')], 's7': [('mir', MIR), ('main', '')], 's8': [('mir', MIR_FAR), ('main', '')],
    's9a': [('bg', 'hflip,gblur=sigma=6,' + TINT), ('figb', 'hflip,' + TINT), ('figa', 'hflip,' + TINT)],
    's9b': [('bg', 'gblur=sigma=9'), ('main', '')],
    's9c': [('main', '')],
}
# The camera stand (2D, on the finished picture, as in drawn animation): push = how much closer it is by the end of
# the shot; shakes = (seconds into the shot, pixels); punch = (seconds into the shot, how much closer, at once);
# at = the point of the frame it closes in on.
POST = {
    's2': dict(push=0.030), 's3': dict(push=0.022, shakes=[(13.05 - 12.0, 9.0)]),
    's5': dict(push=0.030), 's6a': dict(shakes=[(ARRIVE - 26.0, 7.0)]), 's6b': dict(push=0.045),
    's7': dict(push=0.035, at=(0.56, 0.5)), 's8': dict(push=0.030, shakes=[(SHUT_B - 43.0, 11.0)]),
    's9a': dict(push=0.030, punch=(52.95 - 50.0, 0.075), at=(0.47, 0.44), split=(52.95 - 50.0, 0.25, 5)),
}
# split = (seconds into the shot, for how long, pixels): the colours of the picture come apart for a moment (the scare)
FADE_IN = 0.6                                    # the film comes up out of black
# the light of each part of the story: (from this second, grade) -- see compose.py
RED_AT = 51.88                                   # the lamp does not come back: the emergency light does
GRADE = {
    's1': [(0.0, 'calm')], 's2': [(6.0, 'calm')], 's3': [(12.0, 'calm')], 's4': [(16.0, 'cold')], 's5': [(22.0, 'calm')],
    's6a': [(26.0, 'calm')], 's6b': [(28.0, 'cold')], 's7': [(33.0, 'cold')], 's8': [(43.0, 'cold'), (SHUT_B, 'sick')],
    's9a': [(50.0, 'sick'), (RED_AT, 'redm')], 's9b': [(55.0, 'red')], 's9c': [(58.4, None)],
}
GLOW = {None: (20, 0.50), 's9c': (26, 0.85), 's6a': (22, 0.70)}      # how far the bright bleeds (pixels), how much


def span(name):
    """(start, end) of a shot in seconds."""
    names = [n for n, _ in SHOTS]
    i = names.index(name)
    return SHOTS[i][1], (SHOTS[i + 1][1] if i + 1 < len(SHOTS) else LENGTH)


def tracks(root):
    out = {}
    for name, start, _, _ in LINES:
        path = os.path.join(root, 'voice', name + '.json')
        if os.path.exists(path):
            out[name] = lipsync.Track(path, start)
    return out


def _pose(head_fn, face_fn, tp, trk, rise=0.0):
    yaw, pitch, roll = head_fn(tp)
    return dict(yaw=yaw, pitch=pitch, roll=roll, face=face_fn(tp, trk), head_fn=head_fn, t=tp, rise=rise)


def layers(frame, trk):
    """(shot name, [layer, ...]) for a frame (0-based).  A layer: name, cam, pose (None: she is not in it), show (the
    parts of the lift that are in it), alpha (render on transparent film)."""
    t = frame / FPS
    tp = pose_time(frame)
    n, start = shot(t)
    f0 = int(round(start * FPS))
    rise = breath((f0 + ((frame - f0) // 4) * 4) / FPS)                # her breathing is drawn on fours
    real = lambda: _pose(head_real, face_real, tp, trk, rise)
    # her true reflection breathes with her; a reflection that has stopped obeying her does not breathe at all
    refl = lambda breathing=True: _pose(head_refl, face_refl, tp, trk, rise if breathing else 0.0)
    L = []
    if n == 's1':
        c = cam(lerp(CAM_WIDE0, CAM_WIDE1, t / 6.0), LOOK_WIDE)
        L = [dict(name='mir', cam=mirror_back(c), pose=refl(), show=('sides', 'doorA')),
             dict(name='main', cam=c, pose=real(), show=('back', 'sides'), alpha=True)]
    elif n in ('s2', 's3'):
        c = cam(CAM_MED, LOOK_MED)
        L = [dict(name='mir', cam=mirror_back(c), pose=refl(), show=('sides', 'doorA')),
             dict(name='main', cam=c, pose=real(), show=('back', 'sides'), alpha=True)]
    elif n == 's4':
        k = (t - 16.0) / 6.0
        c = cam((0.0, -2.05 + 0.40 * k, 0.090), (0.0, 0.0, 0.088))
        L = [dict(name='bg', cam=c, pose=None, show=('sides', 'doorB')),
             dict(name='mir', cam=c, pose=refl(False), show=('glass',), alpha=True)]
    elif n == 's5':
        c = cam(CAM_FACE, LOOK_FACE)
        L = [dict(name='bg', cam=c, pose=None, show=('sides', 'doorB')),
             dict(name='main', cam=c, pose=real(), show=(), alpha=True)]
    elif n == 's6a':
        x, z = DISPLAY
        L = [dict(name='main', cam=cam((x + 0.115, -0.60, z), (x + 0.110, BACK_Y, z)), pose=None, show=('back', 'sides'))]
    elif n in ('s6b', 's8'):
        c = cam(CAM_CLOSE, LOOK_CLOSE)
        L = [dict(name='mir', cam=mirror_back(c), pose=refl(), show=('sides', 'doorA')),
             dict(name='main', cam=c, pose=real(), show=('back', 'sides'), alpha=True)]
    elif n == 's7':
        c = cam(CAM_MED, LOOK_MED)
        depth = 2.0 * BACK_Y - 0.50 * ease(36.0, 39.2, t)             # it comes up to the glass
        L = [dict(name='mir', cam=mirror_front(c, depth, side=0.17), pose=refl(False), show=('sides', 'doorB')),
             dict(name='main', cam=c, pose=real(), show=('back', 'sides'), alpha=True)]
    elif n == 's9a':
        c = cam((0.0, -2.75, 0.07), (0.0, 0.0, 0.06))
        k = ease(RED_AT, 55.0, t)                                     # the other one leans in, slowly
        cb = cam((-0.108 + 0.024 * k, -2.80 + 0.12 * k, 0.090), (-0.108 + 0.024 * k, 0.0, 0.080))
        L = [dict(name='bg', cam=c, pose=None, show=('sides', 'doorB')),
             dict(name='figb', cam=cb, pose=_pose(head_other, face_other, tp, trk) if t >= 51.70 else None, show=(), alpha=True,
                  light=LIGHT_OTHER),
             dict(name='figa', cam=cam((0.10, -2.60, 0.07), (0.10, 0.0, 0.06)), pose=refl(), show=('glass',), alpha=True)]
    elif n == 's9b':
        k = (t - 55.0) / 3.4
        c = cam((0.0, -(0.72 - 0.14 * k), 0.0895), (0.0, 0.0, 0.0895))
        L = [dict(name='bg', cam=c, pose=None, show=('sides', 'doorB')),
             dict(name='main', cam=c, pose=real(), show=(), alpha=True)]
    else:                                                               # s9c: black, and the display
        x, z = DISPLAY
        L = [dict(name='main', cam=cam((x - 0.18, -1.55, z - 0.02), (x - 0.18, BACK_Y, z - 0.02)), pose=None, show=('back',))]
    d = doors(t)
    state = dict(digit=digit(t), arrow=t < ARRIVE, doors=d, band=BAND * d, cold=0.92 if d > 0.0 else 0.0, dim=dim(t),
                 phone=phone(t))
    for l in L:
        l.update(state)
        l.setdefault('alpha', False)
    return n, L
