# The fallen: at dawn, after his visor comes back on and before he rises, two shots of the brothers who did not.
# Close on one in the ash, his visor dark, ash settling on him; then low across the field, from him to the kneeling hero
# against the low sun, the focus going from the dead to the living. Inserted before the rise.
import bpy
from mathutils import Vector
from . import util as U
from . import epilogue as EP

DUR = 5.0
AT = None
SHOTS = []


def configure():
    """After the battle insert: the fallen go just before he rises."""
    global AT
    AT = EP.T5['rise'] - 0.2
    SHOTS[:] = [('F1_brother', AT, AT + 2.5), ('F2_field', AT + 2.5, AT + DUR)]


def cues(ch):
    ch.cue(AT + 0.3, 'metal_creak')
    ch.cue(AT + 2.6, 'metal_ticks')
