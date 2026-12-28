# English subtitles

| file | words | film frames (first shown, first not shown) | s07 frames |
|---|---|---|---|
| `please.png` | Please... | 342, 374 | 6, 38 |
| `fold_me_back.png` | fold me back. | 376, 405 | 40, 69 |
| `itll_find_me.png` | It’ll find me. | 413, 444 (leaves on the cut) | 77, 108 |

Times come from voice a in `sound/voice_man/timing.json`. If that file changes, run `build` again: it rewrites this table and
`subs.json`. `burn` warns when they are out of date. Frames count from 0.

- Each PNG is a full 1080x1920 frame with a clear background: lay it at 0,0.
- `subs_s07.mov` is all of s07 (108 frames, clear background, soft first and last two frames included): lay it on film frame 336.
  It is not in git; `build` makes it again.
- `sheet.jpg` shows the three lines on the a and d drawings of s07.
- Put the words on **after** `tools/finish.py`, as the very last step, so they get no grain, weave or glow.

```
uv run tools/subs.py build                       # draw everything again, e.g. after timing.json changes
uv run tools/subs.py build --voice b             # follow another cast of the man
uv run tools/subs.py burn film.mp4 out.mp4       # .mp4 = x264 crf 12, .mkv = lossless; sound is copied
uv run tools/subs.py check film.mp4 out.mp4      # says exactly which frames carry words

# a shorter cut, where s07 starts at frame 250 and runs 90 frames: its own folder, same --to and --at each time
uv run tools/subs.py build --to edits/e28/subs --at 250 --len 90
uv run tools/subs.py burn cut.mp4 out.mp4 --to edits/e28/subs --at 250
```

Choices:
- "fold me back." leaves as his eye starts to roll, so a few frames belong to the look alone; then "It’ll find me." lands with his voice.
- Letters stand at y 73-78 %, x 22-79 %: under his chin in the a and d drawings of s07, clear of the app buttons.
- Lettering: Optima Bold, redrawn with a slightly uneven pen edge, warm ivory with a violet-black ink line. On a machine without
  Optima the script uses Fira Sans Medium from `films/anyway/assets/fonts`.
- Her "え……？" in s06 has no subtitle: it needs none.
