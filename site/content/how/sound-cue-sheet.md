---
title: "The sound cue sheet: 71 sounds placed on their frames"
description: "How blink's Blender build writes a cue sheet and audio/mix.py places 71 sound events on their frames with ffmpeg, then sets levels and normalises the mix."
path: /how/sound-cue-sheet/
section: how
summary: "The build writes down when every sound happens, and a 77-line script turns that list into the finished mix."
published: 2026-12-09
updated: 2026-12-09
related: [/how/scoring-with-eleven-music/, /how/animation-functions-of-time/, /how/encoding-for-social/, /films/blink/]
faq:
  - q: "What is in the cue sheet?"
    a: "A JSON list of sound events that the Blender build writes to `audio/cues.json`. Each has a time in seconds and a sound name, plus a duration for sounds that are trimmed, or a count and a gap for repeated ones."
  - q: "Can I change a sound without rendering again?"
    a: "Yes. The picture and the mix are separate. Regenerate one effect with `python3 audio/make_audio.py --force=name`, then run `audio/mix.py` and `encode.sh` again."
  - q: "How loud is the finished mix?"
    a: "The last filter in the mix is ffmpeg's loudnorm, set to `I=-15:TP=-1.5:LRA=13`: targets for integrated loudness, maximum true peak and loudness range."
sources:
  - title: "FFmpeg Filters Documentation: adelay"
    url: https://ffmpeg.org/ffmpeg-filters.html#adelay
  - title: "FFmpeg Filters Documentation: amix"
    url: https://ffmpeg.org/ffmpeg-filters.html#amix
  - title: "FFmpeg Filters Documentation: loudnorm"
    url: https://ffmpeg.org/ffmpeg-filters.html#loudnorm
  - title: "ffmpeg Documentation"
    url: https://ffmpeg.org/ffmpeg.html
---

Sound in [blink](/films/blink/) is placed by the same timeline that moves the picture. While the Blender build animates the film, it also writes down every sound and the moment it should start. After rendering, `audio/mix.py` reads that list and builds the soundtrack in a single ffmpeg command: 71 sound events on their frames, the score underneath, and the whole mix normalised for loudness.

## Writing the cues

The choreography has a two-line method for it:

```python
    def cue(self, t, name, **kw):
        self.cues.append(dict(t=round(t, 3), name=name, **kw))
```

Most cues live in `_sound_cues()` in `scene/anim.py`, and they use the same named beats as the motion:

```python
        c(T['startle'], 'chirp_startle'); c(T['tap'], 'mug_ding'); c(26.6, 'chirp_giggle')
        c(T['bump'], 'pen_bump'); c(T['bump'] + 0.05, 'pen_roll', dur=1.3); c(T['fall'], 'chirp_uhoh')
```

The cursor taps the mug at `T['tap']`, 26.1 seconds, and the ding is cued at `T['tap']` too, so moving the beat moves both. Some cues are measured from the animation itself. The typing sounds last as long as the typing on screen, from the first keystroke to the last plus a tenth of a second (`dur=k1[-1] - k1[0] + 0.1`). The five key clicks of the cursor's hops use the same list of times that makes the letters of "hello" appear, and `build.py` adds a click for each letter of the end title. Sorted by time, the cues go into `audio/cues.json`:

```json
 {
  "t": 26.1,
  "name": "mug_ding"
 },
```

The sheet has 67 entries, and one of them stands for five events. When the cursor comes home and deletes "hello", a single cue with `count=5` and `gap=0.11` becomes five key clicks 0.11 seconds apart, in step with the five letters disappearing. That makes 71 sound events.

## The sounds themselves

The 46 effects are defined in `audio/make_audio.py`, each as a text prompt with a length, generated with the ElevenLabs sound effects model and cached as MP3 files. The cursor has 13 chirps, and they all share one description of its voice:

```python
VOICE = 'a tiny cute robot creature, clean close-up sound, no music, no background noise'
```

So "uh-oh" is that voice followed by "two-note descending worried electronic beep". Room sounds are prompted as "heard from inside the room" or recorded with a "close microphone", and the rain is requested as a 30-second loop. The score comes from the same script and is covered in [scoring with Eleven Music](/how/scoring-with-eleven-music/).

## Building the mix

For each event, `mix.py` adds one chain of ffmpeg filters: convert to 48 kHz stereo, trim and fade if the cue has a duration, delay it to the cue's time and set its level:

```python
        ms = max(0, int(round(e['t'] * 1000)))
        chain += f',adelay={ms}:all=1,volume={gain(e["name"]):.1f}dB[s{i}]'
```

`adelay` delays a sound by a number of milliseconds, and `all=1` applies the same delay to both channels. A frame at 24 frames a second lasts about 42 milliseconds, so every sound starts within half a frame of the picture it belongs to.

Levels are set by the start of each sound's name:

| Sound | Level |
|---|---|
| The cursor's chirps | -1 dB |
| Typing | -7 dB |
| Single key clicks | -9 dB |
| Pops | -4 dB |
| Fly-by whooshes | -5 dB |
| City ambience | -11 dB |
| Birds at dawn | -13 dB |
| Rain in the room | -17 dB |
| Anything not listed | -6 dB |

The cursor's voice sits above everything else and the rain far underneath. Two cue names are aliases: the title's key clicks and the backspaces play the `key_click` recording, but their level is looked up by their own names, so they get the default -6 dB, a little louder than the clicks of the hops.

Sounds with a duration are trimmed to it. Short ones fade in and out over 0.12 seconds; ambiences and loops fade out over a quarter of their length, up to 1.5 seconds. The rain is read up to four times over with `-stream_loop 3`. It runs from the first frame until 43.4 seconds, when the film cuts to the ledge outside and 24 seconds of night-city ambience take over, and it returns at 67.6 seconds, when the cursor is back inside.

## The score underneath

The score is the first input, and it gets one filter of its own:

```python
    # music: duck under the person's return so the ending stays gentle, let it bloom on "world/"
    filters.append("[0:a]volume='0.62*(1 - 0.5*min(1,max(0,(t-68.6)/1.2)) + 0.5*min(1,max(0,(t-73.2)/1.6)))':eval=frame[m]")
```

The music plays at 0.62 of its level, drops to half of that between 68.6 and 69.8 seconds as the cursor dives home and the programmer returns, and climbs back between 73.2 and 74.8 seconds. `world/` appears on screen at 74.45.

## One command

Finally, every chain is summed and normalised:

```python
    filters.append(''.join(labels) + f'amix=inputs={len(labels)}:normalize=0:dropout_transition=0,atrim=0:{DURATION},'
                   'loudnorm=I=-15:TP=-1.5:LRA=13[out]')
```

By default, ffmpeg's `amix` scales its inputs as it mixes; `normalize=0` turns that off, so each sound keeps exactly the level set for it. The mix is trimmed to 84 seconds and passed through `loudnorm`, ffmpeg's EBU R128 loudness filter, with targets of -15 for integrated loudness, -1.5 for the maximum true peak and 13 for the loudness range. The graph has 72 inputs, the score plus 71 events, and `mix.py` writes it to `out/mix_graph.txt` and passes the file with `-/filter_complex`: a slash before an option's name tells ffmpeg to load its value from a file. The result is `out/blink_mix.wav`, 48 kHz stereo, which [the encode](/how/encoding-for-social/) joins to the picture.

Because the sound timing comes from the same beats as the motion, retiming a moment in [the animation](/how/animation-functions-of-time/) and rebuilding moves its sounds too. And because the mix is separate from the picture, a sound can be replaced and remixed without rendering a single frame. On GitHub, the cues are written in [anim.py](https://github.com/apoorvdarshan/compilm/blob/main/films/blink/scene/anim.py) and mixed in [mix.py](https://github.com/apoorvdarshan/compilm/blob/main/films/blink/audio/mix.py).
