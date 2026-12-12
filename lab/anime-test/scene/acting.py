"""The performance: every value of the character and the camera as a function of time.

Nothing here is a hand-set keyframe on a Blender object.  Each curve is a small function built from a few
named moments (the beats of the shot list), and the renderer asks for the state at each frame.

The character is animated on twos: her pose changes on every second frame and is held for the next, the way TV
anime is drawn, so `character(t)` is asked for the time of the pose, not of the frame.  The camera moves on
ones (every frame), like a camera move over held drawings.
"""
import math
import os
from . import lipsync

FPS = 24
FRAMES = 240
CUT_B, CUT_C, CUT_BLACK = 3.0, 7.0, 9.5        # seconds
VOICE_AT = 3.10                                  # the line (voice/line_v4) starts here and ends at 7.18 s, just over the cut


def shot(t):
    return 'A' if t < CUT_B else 'B' if t < CUT_C else 'C' if t < CUT_BLACK else 'black'


def pose_time(frame):
    """Time of the drawing shown on a frame (0-based): on twos, counted from the start of each shot."""
    t = frame / FPS
    start = {'A': 0.0, 'B': CUT_B, 'C': CUT_C, 'black': CUT_BLACK}[shot(t)]
    f0 = int(round(start * FPS))
    return (f0 + ((frame - f0) // 2) * 2) / FPS


# ---------------------------------------------------------------- small tools
def ease(a, b, t):
    """0 before a, 1 after b, a smooth S between."""
    if b <= a:
        return 1.0 if t >= b else 0.0
    k = min(1.0, max(0.0, (t - a) / (b - a)))
    return k * k * (3.0 - 2.0 * k)


def ease_out(a, b, t, power=2.2):
    """Fast start, slow arrival: the way a held anime pose is reached."""
    k = min(1.0, max(0.0, (t - a) / (b - a)))
    return 1.0 - (1.0 - k) ** power


def bump(a, b, t):
    """0 outside [a, b], a smooth hill inside."""
    if t <= a or t >= b:
        return 0.0
    return math.sin(math.pi * (t - a) / (b - a)) ** 2


def keys(points, t, smooth=True):
    """Piecewise interpolation through (time, value) pairs."""
    if t <= points[0][0]:
        return points[0][1]
    for (t0, v0), (t1, v1) in zip(points, points[1:]):
        if t <= t1:
            k = (t - t0) / (t1 - t0)
            if smooth:
                k = k * k * (3.0 - 2.0 * k)
            return v0 + (v1 - v0) * k
    return points[-1][1]


# ---------------------------------------------------------------- the head
def head(t):
    """(yaw, pitch, roll) in degrees.  yaw < 0: turned to her right (screen left); pitch > 0: lowered."""
    s = shot(t)
    if s == 'A':
        # lowered and still; a small dip of anticipation; the lift; then the turn, a beat behind the lift
        pitch = keys([(0.0, 27.0), (1.20, 27.0), (1.38, 29.0), (2.05, 2.0), (2.30, -1.5), (2.75, 0.0)], t)
        yaw = keys([(0.0, -40.0), (1.50, -40.0), (2.45, -13.0), (2.80, -11.0)], t)
        roll = keys([(0.0, 3.0), (1.3, 3.0), (2.4, -1.0), (2.8, 0.0)], t)
        return yaw, pitch, roll
    if s == 'B':
        tb = t - CUT_B
        # facing us.  The chin dips a little into the first word and again into "right behind you".
        pitch = 1.0 + 1.6 * bump(0.12, 0.95, tb) + 2.2 * ease(2.50, 3.00, tb) - 1.2 * ease(3.70, 4.0, tb)
        yaw = -1.5 + 1.5 * ease(0.2, 1.2, tb)
        roll = -1.2 * ease(2.5, 3.1, tb)
        return yaw, pitch, roll
    if s == 'C':
        tc = t - CUT_C
        return 0.0, 2.0 - 2.5 * ease(0.9, 2.3, tc), -1.2
    return 0.0, 0.0, 0.0


def breath(t):
    """Chest rise, 0..1: slow and shallow, faster once the line is said."""
    if t < CUT_B:
        return 0.5 - 0.5 * math.cos(2.0 * math.pi * t / 3.4)
    if t < 7.2:
        return 0.3
    return 0.5 - 0.5 * math.cos(2.0 * math.pi * (t - 7.2) / 1.55)


# ---------------------------------------------------------------- the face
class Acting:
    def __init__(self, root, take='line'):
        self.track = lipsync.Track(os.path.join(root, 'voice', take + '.json'), VOICE_AT)
        # when she says "behind": her eyes go past the lens on that word
        import json
        words = json.load(open(os.path.join(root, 'voice', take + '.json')))['words']
        w = next((x for x in words if x['word'].lower().startswith('behind')), words[-2])
        self.behind = (VOICE_AT + w['start'], VOICE_AT + w['end'])
        # the pause between her two sentences, where she takes a shaky breath
        ends = [x for x in words if x['word'].endswith('.')]
        i = words.index(ends[0]) if ends else 0
        self.gap = (VOICE_AT + words[i]['end'], VOICE_AT + words[min(i + 1, len(words) - 1)]['start'])

    def face(self, t):
        """The pose of the face at the time of a drawing."""
        s = shot(t)
        yaw, pitch, _ = head(t)
        p = dict(blink=0.0, wide=0.0, tight=0.0, brow=0.0, gaze=(0.0, 0.0), pupil=1.0, thing=0.0, mouth={})
        if s == 'A':
            # eyes down while the head is lowered; they find the lens as the head comes up, ahead of the turn
            look = ease(1.55, 1.95, t)
            gx = 0.0034 * look * (-yaw / 40.0)
            gz = -0.0036 * (1.0 - look)
            p['gaze'] = (gx, gz)
            p['blink'] = max(0.55 * (1.0 - ease(1.35, 1.8, t)),                # heavy lids while she looks down
                             keys([(2.29, 0.0), (2.375, 1.0), (2.46, 1.0), (2.58, 0.0)], t, smooth=False))
        elif s == 'B':
            tb = t - CUT_B
            p['brow'] = 0.85 * ease(0.55, 1.5, tb) + 0.15 * ease(2.0, 2.4, tb)
            p['tight'] = 0.45 * ease(0.7, 1.6, tb) - 0.45 * ease(3.2, 3.9, tb)
            # on "behind" (5.08 - 5.36 s) her eyes go to something just above the lens, and come back
            b0, b1 = self.behind
            flick = keys([(b0 - 0.06, 0.0), (b0 + 0.03, 1.0), (b1 + 0.08, 1.0), (b1 + 0.20, 0.0)], t)
            p['gaze'] = (0.0006 * flick, 0.0030 * flick)
            p['wide'] = 0.35 * flick + 0.25 * ease(b1, 7.0, t)
            p['pupil'] = 1.0 - 0.34 * ease(b0, 7.0, t)
            p['mouth'] = self.track.weights(t)
            g0, g1 = self.gap
            if g0 + 0.18 < t < g1 - 0.10:                              # lips parted, trembling, for the breath
                p['mouth'] = {'A': 0.15 + 0.05 * math.sin(t * 38.0)}
        elif s == 'C':
            tc = t - CUT_C
            p['brow'] = 0.6 - 0.6 * ease(0.8, 2.0, tc)
            p['wide'] = 0.25 + 0.75 * ease_out(0.9, 2.2, tc, 1.8)
            p['pupil'] = 0.66 - 0.26 * ease(0.2, 2.2, tc)
            # the eyes tremble once they have seen it
            tremble = ease(1.2, 1.9, tc)
            p['gaze'] = (0.00022 * tremble * math.sin(tc * 55.0), 0.0006 * ease(0.9, 2.0, tc)
                         + 0.00018 * tremble * math.sin(tc * 71.0 + 1.0))
            p['thing'] = ease(0.35, 2.15, tc)
            p['window'] = 1.0 + 0.40 * ease(0.0, 1.2, tc)                # the reflection opens with her eyes
        return p


# ---------------------------------------------------------------- the cameras
def camera(t):
    """The camera at frame time t: distance from her, where it stands sideways (x), the point it looks at, the
    lens.  It moves on ones."""
    s = shot(t)
    if s == 'A':
        k = 0.5 * ease(0.0, 3.0, t) + 0.5 * (t / 3.0)                # a slow, almost even push-in
        return dict(dist=3.05 - 0.42 * k, x=-0.10, lens=100.0, look_x=-0.10, look_z=0.010 + 0.025 * k, rise=0.01)
    if s == 'B':
        k = (t - CUT_B) / (CUT_C - CUT_B)
        return dict(dist=1.50 - 0.05 * k, x=0.0, lens=100.0, look_x=0.0, look_z=0.086, rise=0.0)
    k = (t - CUT_C) / (CUT_BLACK - CUT_C)
    return dict(dist=0.72 - 0.16 * (0.6 * k + 0.4 * ease(0.0, 1.0, k)), x=0.0, lens=100.0, look_x=0.0, look_z=0.0895,
                rise=0.0)
