# Folded

A clerk at a seaside station finds a packet in lost property, folded from a coat she knows. It's on the missing-person poster behind her. The tag says "don't unfold me".

[Watch Folded on YouTube](https://www.youtube.com/shorts/tbOPEMehtuo) · [Stills and credits](https://compilm.com/films/folded/)

A [Compilm](../../README.md) original. **44.25 seconds · 1080 × 1920 · 24 fps · stereo · Japanese with English subtitles.** Anime horror with no blood. Apoorv Darshan set the brief. Claude Opus 5.6 wrote and directed it, with 85 AI agents.

It looks hand-drawn, but it's made with AI:

- **Pictures:** GPT Image 2.6. 693 were made and 348 kept.
- **Movement:** Veo 3.1 for some of the living parts, such as the clerk's face, and Python for the folds, the timing and the cameras.
- **Voices, sound effects and instrument notes:** ElevenLabs. The music is put together note by note in [`score.py`](sound/score_a/score.py).

## The one rule

**A fold is always a straight line, flat and exact. Nothing bends, melts or tears.** Video models like to bend everything, so the hard folds are worked out as geometry in code: the sky and the hills in [shot 8](shots/s08/c/src/fold08.py), for example. The [story](STORY.md) has the rule, all 16 shots and the exact frame of every cut. It gives the whole plot away, so watch the film first.

## Inside the film

- [The prompts](PROMPTS.md): the words behind every picture, clip and sound that was kept.
- [The contract](CONTRACT.md) and [the roster](ROSTER.md): the look, the rules, and one job per agent. The roster has 100 jobs; 85 ran.
- [The picks](src/picks.json): most shots were made more than once, by agents who couldn't see each other's version. This file says which one went in.
- [The critics' notes](notes): some agents only looked for mistakes, such as hands, colours, continuity and crooked folds.
- [The tune](sound/score_a/score.py) reads the same forwards and backwards, with its crease in the middle.
- [The sound cues](sound/mix_a/cues.toml): every sound in the film and the frame it lands on.

## How the film was put together

You need Python 3 with [uv](https://docs.astral.sh/uv/), and FFmpeg.

```sh
tools/cut.py --lossless                      # join the picked shots on their exact frames
tools/finish.py film out/rough-1.mkv         # one finishing pass, so every shot looks like the same film
tools/subs.py burn out/final.mp4 out/film.mp4
tools/qc.py out/film.mp4 --table             # frame count, brightness, flashes, loudness, safe area
```

These steps need the finished shots and recordings, which are too large for this repository. What is here is the story, the prompts, the reference art, the code and the cue sheets. The prompts won't give you the same pictures twice, so a remake would be its own version of the film.

Code: [MIT](../../LICENSE). Film, music and artwork: [CC BY 4.0](../../LICENSE-FILMS.md), credit **Compilm, compilm.com**.
