# The Moon Is Late

The moon overslept in a rice field, and tonight it's late. So a girl ties it to her scooter and tows it to the sky.

[Watch The Moon Is Late on YouTube](https://www.youtube.com/shorts/LDo7vZrSzB4) · [Stills and credits](https://compilm.com/films/moon/)

A [Compilm](../../README.md) original directed by Apoorv Darshan. **52.5 seconds · 1080 × 1920 · 24 fps · stereo · no dialogue.** Claude Opus 5.6 and a team of 50 parallel AI agents made it with two tools from [Anomaly](https://github.com/anomalyco):

- **[Baku](https://github.com/anomalyco/baku)** runs Blender 5.3 without a window, scripted in JavaScript. It builds every character, set and shot from the code in `src/`, and EEVEE renders them.
- **[Blood](https://blood-lang.org)** is a compiled language. Fourteen small programs in `blood/` work out the motion, paint the clouds, and make the music and every sound. There are no recordings and no downloaded models.

## Look at a frame

You need macOS with [Baku](https://github.com/anomalyco/baku) (`ba`, 0.7.5 here), Python 3, Node.js and FFmpeg. From this directory:

```sh
tools/bk shot s12 --frames 846 --pct 45          # one frame of the hill climb
tools/bk asset moon --views front,q              # the moon by itself
tools/bk shot s09 --frames 600,620,640           # three frames of the village tow
```

It prints the path of each picture, saved under `look/`. The big sets are baked into `data/` the first time a shot needs them, so the first frame of each location takes longer.

## Render the film

```sh
python3 tools/cut/final.py --jobs 3 --chunk 36 --samples 32   # 1,260 frames into out/final/
```

It keeps the frames it already has, so you can stop it and start it again. The full take needed about 3 GB of disk and 1 hour 49 minutes on a MacBook Air M4 with 24 GB of memory, with three Blender sessions at once. Use `--jobs 1` on a smaller machine.

The sound needs Blood (0.0.19 here). Each program writes one stem, and the mixer joins them:

```sh
mkdir -p sound/stems out
for p in music moonvoice scootersnd ambience foley; do (cd blood/$p && blood run --release); done
(cd blood/mixer && ./mix a)                      # out/mix_a.wav
python3 tools/cut/encode.py out/moon.mp4 a       # joins picture and sound, then checks the movie
```

The film uses mix `a`. Mix `b` is a second score in another key, from `blood/music_b`.

## Inside the film

- [The clock](src/story.js) holds all 17 shots and every beat, from the first snore to the last honk. The shots and the sound are timed from it.
- [The tow](blood/tow/main.blood) is a simulation: the scooter pulls, the rope goes slack and yanks, and the moon bounces from roof to roof. [The rope](blood/rope/main.blood) is 40 points pulled along between the scooter and the moon.
- [The clouds](blood/skyplate/main.blood) are painted by a Blood program into plates, and [the sky](src/assets/sky.js) lights them from sunset to moonlit night with one number.
- [The rice](blood/wind/main.blood) bends to gusts that cross the field, and [the water](blood/ripples/main.blood) ripples around the sleeping moon.
- [The blanket](src/assets/blanket.js) is the pond itself, which the moon pulls up to its chin like a quilt.
- [The moon's voice](blood/moonvoice/main.blood) is a throat made of numbers: a pulse and some breath through five resonances, with a whistle for the nose.
- [The look](src/kit.js) is two flat tones with a soft edge and thin plum outlines. Shade always turns violet or teal, never black or grey.

## How 50 agents shared one film

[The contract](CONTRACT.md) fixed the look, the units and how the pieces fit together before anyone started, and [the roster](ROSTER.md) gave each agent one job. Some jobs went to two agents, such as the moon, the girl, the sky and the music, and the better take went into the film. All of them shared three Blender sessions through the queue in [`tools/bk`](tools/bk).

Code: [MIT](../../LICENSE). Film, music and artwork: [CC BY 4.0](../../LICENSE-FILMS.md), credit **Compilm, compilm.com**.
