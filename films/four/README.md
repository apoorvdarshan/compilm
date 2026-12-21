# four

A 60-second anime horror short. A girl rides a lift alone at night. The mirror behind her stops obeying her.

[Watch four on YouTube](https://youtu.be/Gvf6IN4pFEA)

Made entirely in code: Python drives Blender 5.3.1, there is no .blend file and no keyframe. The character, the
lift and every drawing of the film are built by the scripts in `scene/`, and each frame is a pure function of its
number. Voices (Japanese) and sound effects are from ElevenLabs. English subtitles.

It grew out of the character test in `lab/anime-test/` (see its `REPORT.md`).

## How it is put together

- `scene/story.py` is the film's one clock: shots, cameras, how she and her reflection hold their heads and faces,
  her breathing, the light of her phone, the floor display, the doors, the cold light they let in, the lamp
  failing, when each line starts; and how each shot is finished (its layers, the camera stand's move, its light).
- A shot is made of layers, each a separate render of the one character:
  the picture itself, rendered with a hole where the mirror's glass is, and what the mirror shows.
  Her true reflection is the same scene seen from the mirror image of the camera, flipped; a reflection that has
  stopped obeying her is simply her, posed otherwise (and it does not breathe). In close-ups the wall behind her
  is its own layer, so that it can be out of focus.
- The look (`scene/look.py`): Cycles with emission-only materials. Each surface works out its own flat tones and
  ray-cast shadows and reads them off a colour ramp, so there is no noise and nothing to light. The light of the
  moment is a few more numbers in every material (`look.emit`): her phone lighting her face from below, the cold
  light through the open doors, the lamp failing. The lift is brushed steel under one lamp (`look.mat_steel`), and
  the mirror has bands of light lying on its glass (`look.mat_glass`).
- The character is drawn on twos (her breathing on fours), and a layer whose state did not change is copied, not
  rendered again.
- `compose.py` puts the layers together and finishes the picture with ffmpeg, the way drawn animation is
  photographed: the mirror's picture is flipped, cooled and a little soft; the camera stand pushes in slowly, jolts
  when the lift shudders and punches in on the scare; each part of the story has its light (calm, cold, sick, and
  the red emergency lamp at the end); what is bright glows; the corners fall into the dark; a little grain.
- Lip-sync: each Japanese line is spoken from kana, and ElevenLabs returns the time of every kana; a kana is one
  beat of the mouth (`voice/*.json`, used by `scene/lipsync.py`).
- `audio/mix.py` places the voices and effects on the same clock and masters the mix to -16 LUFS with a look-ahead
  limiter; `subs.py` draws the subtitles and the end title as text on clear film; `encode.sh` lays them over the
  frames.

## Make it (macOS, Blender 5.3.1, ffmpeg)

```sh
B=/Applications/Blender.app/Contents/MacOS/Blender
$B -b --factory-startup -P render.py -- --range=1-1440 --gpu=1 --resume=1     # the layers -> out/layers
python3 compose.py                                                            # -> out/frames
/Applications/Blender.app/Contents/Resources/5.3/python/bin/python3.13 audio/mix.py   # -> out/four_mix.wav (needs numpy)
$B -b --factory-startup -P subs.py                                            # -> out/subs
./encode.sh                                                                   # -> preview/four.mp4
tools/check.sh                                                                # contact sheet, change scan, loudness
```

A few frames only: `$B -b --factory-startup -P render.py -- --frames=200,450,900 --out=out/test`, then
`python3 compose.py --layers=out/test --out=out/testc --frames=200,450,900`.

The voices and sounds were generated once with the ElevenLabs API and are kept in `voice/` and `audio/sfx/`.
The subtitle and title fonts are macOS's own (Trebuchet MS, Futura) and are not in the repository.
