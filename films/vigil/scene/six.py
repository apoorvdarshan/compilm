# The six: at dawn, after the reinforcements' pods come down, the six walk out of the sunrise towards the crater rim,
# black against the low sun, seen past his shoulder and the standard he planted. They are the six who stand with him at
# the end. Inserted after the wide of the dawn, before the day goes (the sunset and the nightfall follow).
from . import epilogue as EP

FPS = 24
DUR = 3.5
AT = None
SHOTS = []


def F(t):
    return int(round(t * FPS)) + 1


def configure():
    """Before the coda: the six go where the nightfall began (the coda and its title move on)."""
    global AT
    AT = EP.T5['title']
    SHOTS[:] = [('S29b_six', AT, AT + DUR)]


def cues(ch):
    ch.cue(AT + 0.2, 'footstep_far')
    ch.cue(AT + 0.75, 'footstep_far')
    ch.cue(AT + 1.3, 'footstep_far')
    ch.cue(AT + 1.85, 'footstep_far')
    ch.cue(AT + 2.4, 'footstep_far')
    ch.cue(AT + 2.95, 'footstep_far')
    ch.cue(AT + 1.0, 'banner_flap', dur=DUR - 1.0)
