# awake: the plan

**You wake in the night and cannot move. Something comes into the room.** One unbroken shot through your own eyes.

## The rule

It is never seen. You see what it does: a door handle, a door, the hollows its hands and knees press into the bed, the
blanket pulled tight across you, its breath in the cold, its shadow where it stands in the light. And at the end, the
shape of it under the blanket beside you.

The film never cuts and the camera never leaves the pillow. It is your eyes: it looks where you look, in jumps, as
eyes do; it blinks; it rises and falls with your breath; it shakes when the bed shakes.

## The night, second by second (90 s, 24 fps, 1920x818)

| Time | What happens |
|---|---|
| 0-7 | Black. Breathing. Your eyes open on the ceiling: a street lamp's light through the window, the shadows of a bare tree moving in it. A car passes and its headlights cross the ceiling. Your eyes close, and open again |
| 7-15 | You look down the bed: the door, the clock (3:07, then 3:08), the window. You try to sit up. Nothing moves but your eyes |
| 15-23 | The door handle goes down by itself. The door opens a hand's width: a blade of light across the bed. Then all the way, on the lit hallway. Nobody is there |
| 23-27 | The hall light gutters. When it steadies there is a shadow across the light on the bed, and nothing in the doorway to cast it. The floor creaks, four times, nearer. Something reaches the foot of the bed |
| 27-52 | It climbs on. The blanket is pressed down: a hand, a hand, a knee, a knee, up the bed, either side of you. Every time, you look. Once you can't |
| 52-63 | The hall light stutters and goes out. Its weight comes down on your chest. You look up at where its face must be: its breath, in the moonlight, coming down |
| 63-70 | You shut your eyes. Your heart. Something sniffs at your ear. The bed lets go. Through your eyelids, the light is on again |
| 70-76 | You open your eyes: the ceiling. The door, open, the hall light on. The clock: 3:09. Nothing. You breathe |
| 76-83 | Beside you, the blanket is not lying flat. It moves. It comes up the bed, fast, to your shoulder, and lifts its head. The edge of the blanket rises. Breath comes out from under it |
| 83-90 | Black. `awake` |

All of it is one table of times in `scene/story.py`, which both the simulation and the scene read.

## How it is done

- **The blanket** is the film's main actor, and nothing in it is animated by hand. `sim.py` is a small cloth solver
  written for the film (position-based; 18,471 points 1.6 cm apart; 12 steps a frame). The quilt is laid over you and
  left to settle; then the night is played to it. It knows only three kinds of thing: what it was laid over (you, the
  pillows), what presses on it from above (hands, knees, the weight on your chest: the cloth is always underneath
  these), and what rises under it out of the mattress (the thing in the bed with you). The mattress takes the same
  hollows, each the shape of what makes it.
- **The eye** (`scene/pov.py`): a 16 mm lens at f/2 where your eyes are, on the front of a head that turns. Eyelids are
  real geometry two centimetres in front of the lens, far out of focus, and let a little red light through, so you can
  tell with your eyes shut that the hall light has come back on. Exposure follows the light as eyes do: it closes down
  when the door opens and takes seconds to come back when the lamp goes out.
- **The room** (`scene/room.py`): an upstairs bedroom in an old house. Moonlight through a window on your left, low, so
  it rakes across the bed and every hollow has a shadow in it; a street lamp below, throwing the window and a tree onto
  the ceiling; a lamp on the hallway wall, exactly opposite the door; a pane over the door that tells you from the bed
  whether that lamp is on; a red clock. A dressing gown on a hook that looks like someone standing by the door.
- **Its shadow** (`scene/fx.py`): it has a body for the purposes of light only: soft shapes that no camera ray can see
  and every lamp can, placed where the story puts its hands and knees. While it comes in through the door they stop
  the light as a body would; once it is on the bed with you, hardly at all. Lamps fail near it: the hall light gutters
  as it passes, and goes out when it is on your chest.
- **Breath**: thin shells of mist, not volumes (this close to the lens a volume renders as grain).

## Sound

Recorded sounds are from ElevenLabs (`audio/make_audio.py`): your breathing in six states, the door, the floor, the bed,
the bedding, its breath. Three things are computed instead (`audio/synth.py`): your heart, which speeds up and is
loudest when you hold your breath; the ringing in your ears; and a note at the bottom of hearing for as long as its
weight is on the bed. The clock ticks on the second, with the colon on its face. The score is one Eleven Music
composition, planned against the table above, and kept under everything. At the cut to black, all of it stops.