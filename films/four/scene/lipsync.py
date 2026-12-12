"""Lip-sync: the mouth shapes for the spoken line, worked out from the letters and their timings.

`voice/line.json` gives the start and end of every character of the line.  Each word is cut into groups of
letters (so "igh" or "ou" is one sound, not three letters), each group names one or two mouth shapes, and
every shape gets a smooth window around its time.  Where windows overlap the shapes blend; lips that must
close (B, M, P) win over their neighbours.  The result is `weights(t)`: {shape: weight} at any time of the clip.

No audio analysis and no hand-set keys: only the letters and their times.
"""
import json
import math
import os
import re

# Letter groups, longest first: (pattern, [(mouth shape or blend, share of the group's time), ...]).
# A blend is a dict of shapes.  '' means: no shape of its own (the neighbours carry through).
RULES = [
    (r"igh", [({'A': 0.85}, 0.55), ({'I': 0.8}, 0.45)]),                 # r-IGH-t
    (r"ind\b", [({'A': 0.8}, 0.34), ({'I': 0.7}, 0.26), ({'I': 0.35}, 0.40)]),   # beh-IND
    (r"ou\b", [({'U': 1.0}, 1.0)]),                                      # y-OU
    (r"ou", [({'A': 0.9}, 0.5), ({'O': 0.5, 'U': 0.5}, 0.5)]),           # ar-OU-nd
    (r"ur", [({'E': 0.45, 'O': 0.35}, 1.0)]),                            # t-UR-n
    (r"\bi(?=t)", [({'I': 0.9}, 1.0)]),                                  # I-t's
    (r"\ba(?=r)", [({'A': 0.5}, 1.0)]),                                  # A-round (a weak vowel)
    (r"o(?=n)", [({'O': 0.9}, 0.6), ({'U': 0.6}, 0.4)]),                 # d-O-n't
    (r"[bmp]", [({'MBP': 1.0}, 1.0)]),
    (r"[fv]", [({'FV': 1.0}, 1.0)]),
    (r"a", [({'A': 0.9}, 1.0)]),
    (r"e", [({'I': 0.6, 'E': 0.2}, 1.0)]),                               # b-E-hind
    (r"i", [({'I': 0.9}, 1.0)]),
    (r"o", [({'O': 0.9}, 1.0)]),
    (r"u", [({'U': 0.9}, 1.0)]),
    (r"y", [({'I': 0.6}, 1.0)]),
    (r"w", [({'U': 0.8}, 1.0)]),
    (r"r", [({'U': 0.45, 'E': 0.15}, 1.0)]),                             # lips a little rounded
    (r"[tdnszl]", [({'I': 0.38}, 1.0)]),                                 # teeth nearly together
    (r"[gkcjqx]", [({'E': 0.3}, 1.0)]),
    (r"h", [('', 1.0)]),
    (r"'", [('', 1.0)]),
    (r"[.,!?;:]", [({}, 1.0)]),                                          # punctuation: the mouth closes
]
CLOSERS = ('MBP', 'FV')


def load(path):
    with open(path) as fh:
        return json.load(fh)


def events(data):
    """[(blend, start, end)] for the whole line, in seconds from the start of the audio file."""
    chars = data['characters']
    text = ''.join(c['char'] for c in chars).lower()
    out = []
    i = 0
    while i < len(text):
        if text[i] == ' ':
            i += 1
            continue
        for pat, parts in RULES:
            m = re.compile(pat).match(text, i)
            if m and m.end() > i:
                t0, t1 = chars[i]['start'], chars[m.end() - 1]['end']
                acc = 0.0
                for blend, share in parts:
                    a = t0 + (t1 - t0) * acc
                    acc += share
                    b = t0 + (t1 - t0) * acc
                    if blend != '':
                        out.append((dict(blend), a, b))
                i = m.end()
                break
        else:
            i += 1
    return out


def _window(t, a, b, ramp):
    """1 inside [a, b], easing to 0 over `ramp` seconds outside it."""
    if t < a:
        k = 1.0 - (a - t) / ramp
    elif t > b:
        k = 1.0 - (t - b) / ramp
    else:
        return 1.0
    k = max(0.0, min(1.0, k))
    return k * k * (3.0 - 2.0 * k)


class Track:
    def __init__(self, json_path, start, lead=0.045, ramp=0.070, gain=1.0):
        """start: where the audio begins in the clip (s).  lead: the mouth arrives this much before the sound,
        as animators time it.  ramp: how long a shape takes to come and go.  gain: overall size of the shapes."""
        self.data = load(json_path)
        self.start, self.lead, self.ramp, self.gain = start, lead, ramp, gain
        # a take can bring its own mouth events (the Japanese lines do: one per kana)
        self.ev = [(dict(b), a, c) for b, a, c in self.data['events']] if 'events' in self.data else events(self.data)
        self.end = start + self.data['duration_seconds']

    def weights(self, t):
        """{shape: weight} at clip time t (anything not listed is the resting mouth)."""
        ta = t - self.start + self.lead
        acc = {}
        closing = 0.0
        for blend, a, b in self.ev:
            # short sounds still get a moment on screen: stretch windows under 60 ms around their middle
            if b - a < 0.06:
                mid = 0.5 * (a + b)
                a, b = mid - 0.03, mid + 0.03
            k = _window(ta, a, b, self.ramp)
            if k <= 0.0:
                continue
            for name, w in blend.items():
                acc[name] = max(acc.get(name, 0.0), w * k)
                if name in CLOSERS:
                    closing = max(closing, w * k)
        # lips that must meet push the open shapes out
        for name in list(acc):
            if name not in CLOSERS:
                acc[name] *= (1.0 - 0.85 * closing)
        total = sum(acc.values())
        if total > 1.0:
            acc = {k: v / total for k, v in acc.items()}
        return {k: v * self.gain for k, v in acc.items() if v > 1e-4}

    def words(self):
        return [(w['word'], self.start + w['start'], self.start + w['end']) for w in self.data['words']]


def default_track(root, start=3.40, take='line'):
    return Track(os.path.join(root, 'voice', take + '.json'), start)
