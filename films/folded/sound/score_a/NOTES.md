# Score A

`pick.wav` is the whole score: 48 kHz, 24-bit stereo, 44.25 s, film frame 0 at sample 0. `stems/` (bells, strings, line, plucks) add up to it exactly.
The idea is explained at the top of `score.py`.

**Retiming.** Every hit is a film frame in `CUES` at the top of `score.py`. Change it, run `uv run sound/score_a/score.py` from `films/folded`.
`cues.json` lists every note with its frame. Cues follow `sound/mix_a/cues.toml` and `sound/foley_2/cues.json`, except the title, which follows
the picture in `shots/s16/a` (lands shut at 1053).

**For the mix**
- Leave the dynamics alone: set one level for the whole file. s08 and s13 are meant to be about 10 dB over the rest.
- Real stops, please no reverb tail over them: 246, 316, 444, 706, 892, 1012 (all but the music box), 1053.
- Frames 926-956: the music box leaves out its B on purpose. The desk bell's ding (936, a C) takes its place. Keep that gap clean.
- The ambience has its own station chime at frame 70. It is in the same key, but one chime is enough: mute that one or this one (`stems/bells.wav`, frames 0-110).
- The last D is missing on purpose. It is the first note of the film.
- `stems/line.wav` is the ruler tone for the sky (454-484) and the wrist (678-706). If the foley line is enough, turn it down first.
