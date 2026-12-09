---
title: "Animation as functions of time: how blink moves"
description: "How every move in blink is a Python function of time: a table of named beats, easing curves, a timed spline for the flight, and baking it all to keyframes."
path: /how/animation-functions-of-time/
section: how
summary: "A table of beats, a function for every moving thing and a loop that bakes it all to keyframes."
published: 2026-12-09
updated: 2026-12-09
related: [/how/cameras-in-code/, /how/sound-cue-sheet/, /how/blender-python-film/, /films/blink/]
faq:
  - q: "Why bake every frame instead of setting a few keyframes?"
    a: "The motion is defined by Python functions, so sampling each one once per frame records exactly what the code describes at 24 frames a second. The saved file then plays and renders without any of the animation code."
  - q: "How do you change when something happens?"
    a: "Change its beat in the `T` table in `scene/anim.py` and rebuild. Motion, cameras and sound cues written in terms of that beat move with it; a few in-between times are plain numbers and need changing by hand."
  - q: "Is anything simulated?"
    a: "No physics engine runs. The pencil's roll and fall are written as formulas, a slowing roll and then a drop under 9.81 m/s², and evaluated like every other function."
---

Nobody dragged a keyframe in [blink](/films/blink/). The first line of `scene/anim.py` sets the rule:

```python
# Choreography: every moving thing in the film is a function of time t (seconds), baked to keyframes.
```

Each moving thing is a Python function that takes a time in seconds and returns where the thing is, which way it faces, how it is squashed and how brightly it glows. At the end of the build, one loop asks every function for its state at each of the film's 2,016 frames and writes the answers into Blender as keyframes.

![A yellow pencil rolls across the walnut desk while the small glowing cursor watches from beside the laptop](/images/blink/still-683.jpg)

## A table of beats

The film's timing is one dictionary of named moments, in seconds:

```python
T = dict(
    type1=1.2, enter1=2.55, out1=2.65, prompt2=2.75, type2=3.05, enter2=3.75, out2=4.15, prompt3=4.25,
    stand=5.0, walk=5.9, door=7.6,
    wake=11.0, look1=11.35, look2=11.75, press1=12.5, press2=13.35, pop=14.4, land=14.85,
```

The programmer stands at 5.0 seconds and the door closes at 7.6. The cursor wakes at 11.0, pops out of the screen at 14.4 and lands on the keyboard at 14.85. Further down the table it jumps from the ledge at 45.0, meets the dawn at 60.0 and dives back into the screen at 69.2. The cursor's motion, the cameras and the sound cues refer to these names, so each moment is written down once. Turning seconds into frames takes one line:

```python
def F(t):
    return 1 + int(round(t * FPS))
```

With `FPS = 24` and `END = 84.0`, time zero is frame 1 and the last frame is 2,016.

## Shaping motion

`scene/util.py` holds the small functions that give motion its character: `smooth()` and `smoother()` for eased starts and stops, `ease_out_back()` for an overshoot, `track()` for a value keyed at a few times with easing between them, and `wobble()` for the settle after a landing:

```python
def wobble(t, freq=4.0, damp=6.0):
    """Damped oscillation starting at 0, used for squash/stretch settles."""
    return 0.0 if t <= 0 else math.exp(-damp * t) * math.sin(2 * math.pi * freq * t)
```

## The cursor is one long function

`cursor_state(t)` returns six things: whether the cursor is visible, its location, its rotation, its scale, its glow and the strength of the light inside it. Inside, it is a chain of time windows: growing out of a character cell on the screen, falling onto the keyboard, hopping, crossing the desk, the pencil, the climb up the screen, the lid, the window sill, the flight and the dive home. The hops show the style:

```python
                elif t >= ta:
                    u = U.inv(ta, tl, t)
                    pos = pa.lerp(pb, u) + Vector((0, 0, 4 * hgt * u * (1 - u)))
                    d = pb - pa
                    if d.length > 1e-4:
                        yaw = math.degrees(math.atan2(d.x, -d.y)) * 0.35
                    s = 1 + 0.25 * math.sin(math.pi * u)
                    sx, sz = 1 / math.sqrt(s), s
```

`u` runs from 0 to 1 across a hop. The position slides straight from one key to the next, and `4 * hgt * u * (1 - u)` adds a parabola that peaks at the hop's height halfway across. The cursor turns part of the way towards where it is heading. It stretches up to 25% taller in mid-air while its width and depth shrink to one over the square root of that, so width times depth times height stays at 1 and its volume never changes. After each landing, `wobble()` squashes it and lets it settle. The five hops land on H, E, L, L and O, and each landing types its letter on [the laptop's screen](/how/the-laptop-in-code/).

## The flight: a spline with a timetable

From the jump at 45.0 seconds until it is back in front of the screen at 68.95, the cursor follows a `Path` through 33 waypoints, each a time and a position. The class threads a Catmull-Rom curve through the points, samples it 40 times per segment to measure the distance along it, then fits a monotone cubic that maps time to distance:

```python
        self.s_of_t = monotone(self.t, self.wp_s)
```

Because that mapping only ever increases, the cursor never doubles back between waypoints, and it passes each waypoint at exactly the time written next to it, with speed rising and falling smoothly in between. Velocity comes from a finite difference:

```python
    def vel(self, t, h=1 / 120):
        return (self.pos(t + h) - self.pos(t - h)) / (2 * h)
```

and it drives the cursor's body language in flight:

```python
            bank = U.clamp(-a.dot(right) * 0.02, -0.8, 0.8)
            q = Quaternion(f, bank) @ orient(f)
            st = 1 + U.clamp(sp / 18.0, 0, 1.2) * 0.6
```

It banks into turns in proportion to its sideways acceleration, up to 0.8 radians, and stretches along its direction of travel the faster it goes. The chase cameras read the same velocity to stay behind it ([cameras in code](/how/cameras-in-code/)).

## Physics as formulas

No physics simulation runs in the build. When the cursor backs into the pencil, `pen_state(t)` rolls it with a starting speed of 0.16 m/s that slowly falls away, turns it by distance over radius so it rolls without slipping, and at the edge of the desk drops it under gravity:

```python
        tf = t - T['fall']
        z = p0.z - 0.5 * 9.81 * tf * tf
```

The six cars in the street below are simpler still. Each gets two keyframes, at the start and the end of the film:

```python
            for f in (1, n_frames):
                t = (f - 1) / FPS
                o.location = (x0 + c['dir'] * c['speed'] * (t - 47.0), c['lane_y'], CT.STREET_Z + 0.05)
```

Because [build.py](/how/blender-python-film/) makes new keyframes linear, two keys give each car a constant speed for the whole film.

## Rhythm from a hash

The programmer's typing is uneven, but the same in every build:

```python
                t += (1 / cps) * (0.55 + 0.9 * U.hash1(seed * 977 + i * 31))
```

Each gap between keystrokes is between 0.55 and 1.45 times the average for that command. The terminal's own cursor follows the keystrokes: it stays lit for 0.53 seconds after the last key, then turns off and on every 0.53 seconds, and it is dark while the cursor is out exploring.

## Baking

The bake loop runs once per frame:

```python
        for f in range(1, n_frames):
            t = (f - 1) / FPS
            # cursor
            vis, p, q, s, g, e = self.cursor_state(t)
            cur.location = p
            cur.rotation_quaternion = q
            cur.scale = s if vis else Vector((0.001, 0.001, 0.001))
            cur['glow'] = g
            cur.keyframe_insert('location', frame=f)
```

The same pass keys the light inside the cursor, the flat cursor on the screen and its ripple, the pencil, the programmer, the hallway light, the dawn in the sky and the light through the window. Things that only switch on or off, like each character of terminal text or a key's backlight, get a pair of keys one frame apart instead. After the loop, the street lamps switch off at dawn, beacons blink on a 1.5-second cycle with a hashed phase, and each building dims its windows at its own hashed moment between 60.6 and 66.6 seconds.

Baking means the saved `blink.blend` plays and renders with no animation code at all: `render.py` never imports `anim.py`. To retime the film, change the code and rebuild. The same beats also write [the sound cue sheet](/how/sound-cue-sheet/), so the sound moves with the picture. All of it is in [anim.py on GitHub](https://github.com/apoorvdarshan/compilm/blob/main/films/blink/scene/anim.py).
