# Ambience (job 41)

48 kHz, 24-bit stereo. Everything marked *aligned* is 44.25 s (1062 frames) and starts at film frame 0: lay it at zero.
Rebuild with `uv run sound/ambience/build.py` (`--stop 454` moves the dead stop); measure with `uv run sound/ambience/check.py`.
Nobody has listened to any of this. It was measured, and named by Apple's offline sound classifier (`ear.swift`).

| file | what it is |
|---|---|
| `pick_bed.wav` *aligned* | **Use this one.** Evening, dead stop at 444, wrong silence to 1026, then the evening swells back in under the black title and lands on frame 0. |
| `pick_bed_empty.wav` *aligned* | The same, but nothing comes back: the title is black and quiet, and the loop starts with a hard cut into the evening. |
| `pick_bed_return.wav` *aligned* | The evening is simply there again at 888, as if nothing had happened. It is the film's first 7.25 s played backwards. |
| `pick_evening.wav` 26 s | The evening without a stop, to cut wherever an edit needs it. No chime. |
| `pick_after.wav` 26 s | The wrong silence, starting at the stop. |
| `stems/*.wav` *aligned* | higurashi, cicadas, gulls, sea, railcar, crossing, room (these seven sum to the evening), chime, after, loop_in. |

## What happens when
- **0** a near higurashi is already mid-call, about 8 syllables a second. No gull before frame 36, so the packet's breath is clear.
- **70** station chime, five notes, B E F# E B: it folds back on its middle note. Only in `stems/chime.wav`, because it may clash with the score's key.
- **282-336** the insects sink about 6 dB as the air is pulled, and stay low under his voice.
- **262** a level-crossing bell starts far away, just after his eye opens: 700 + 750 Hz, 130 strokes a minute, slowly growing.
- **400-444** the insects rise to their loudest. A gull opens its beak at 437. The last bell stroke is at 439.
- **444** all of it is gone within 1 ms, with no tail, in the middle of the call, the cry and the ring.
- **449-** a very thin tone at the cicadas' own pitch: the ear still hearing them. It fades over a few seconds.
- **460-** dead air, exactly mono, after an evening that was wide. Dry paper from about 540.
- **794-880** the room's own notes climb as the room gets smaller. At 888 only the lamp hum and the air are left.
- **1026-1062** `loop_in`: the first 36 frames mirrored and opening from muffled to clear, so the join with frame 0 is continuous.

## Where it comes from
- Recorded with ElevenLabs sound effects (28 of 40 calls used; prompts in `gen*.sh`): cicada drone, gulls, sea, idling railcar, room, paper.
- Modelled in `build.py`: higurashi, crossing bell, chime, after-image, shrinking room. The sound model never made a real higurashi
  call, only a steady 6 kHz drone.
- Japanese prompts to `tools/flow sfx` come back as **speech**. Write them in English.
- `raw/rejected/` holds unused takes; `hig_one_a` and `cross_c` there contain talking.

## Weak
- The silence is meant to be nearly inaudible on a phone (about -60 dBFS there). If a mix needs it to be felt, raise `after` by 6 dB.
- The higurashi are a model built from general descriptions of the call, not compared with a real recording.
- From about 13.5 s, at its quietest, the classifier is unsure what it hears in the full evening.
