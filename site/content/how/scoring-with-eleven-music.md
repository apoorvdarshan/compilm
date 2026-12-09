---
title: "Scoring blink with Eleven Music, section by section"
description: "How blink's score was planned in Python: 11 sections timed to the edit, styles for each one, a single Eleven Music composition, and takes ranked by loudness."
path: /how/scoring-with-eleven-music/
section: how
summary: "An 84-second score written as a composition plan in Python, then generated, compared and chosen by its loudness."
published: 2026-12-09
updated: 2026-12-09
related: [/how/sound-cue-sheet/, /how/animation-functions-of-time/, /films/blink/]
faq:
  - q: "Was any of the music edited by hand?"
    a: "The mix uses `score_take1.mp3` as Eleven Music returned it. The only changes are in `audio/mix.py`: a volume curve near the end and the loudness normalisation applied to the whole mix."
  - q: "Where does the ElevenLabs API key go?"
    a: "In a file outside the repository. make_audio.py reads the file's path from the `ELEVEN_KEY_FILE` environment variable and sends the key in a request header, so it never appears in the code, on the command line or in a URL."
  - q: "Why generate more than one take?"
    a: "To have alternatives to choose from. score_takes.py asks for extra takes with their own seeds, then ranks every take by how closely its loudness follows a target level for each section of the picture."
---

The music in [blink](/films/blink/) is one piece: an 84-second composition from Eleven Music, the music model from ElevenLabs, requested by a Python script. What makes it fit the film is the plan sent with the request. `audio/make_audio.py` splits the film into 11 sections, gives each a length in seconds and a list of styles, and asks for all of them as one composition. `audio/score_takes.py` then generates alternative takes and ranks them by how well their loudness follows the picture.

## Eleven sections cut to the picture

```python
MUSIC_PLAN = [  # (section, seconds, styles)
    ('Intro', 10.5, MUSIC_STYLES + ['lonely late night mood', 'sparse soft piano notes', 'quiet', 'intimate']),
    ('Awakening', 7.9, ['curious', 'tiptoeing pizzicato strings', 'celesta sparkles', 'playful wonder', 'soft']),
    ('Mischief', 8.6, ['bouncy pizzicato', 'glockenspiel', 'light clarinet', 'playful and cute', 'light percussion']),
    ('Uh-oh', 4.6, ['music almost stops', 'one held tense string note', 'comedic pause', 'very quiet']),
```

The lengths add up to exactly 84.0 seconds, the length of the film, and the boundaries between sections line up with the beats and shots in `scene/anim.py`:

| Section | Starts | Length | On screen |
|---|---|---|---|
| Intro | 0.0 s | 10.5 s | The programmer finishes work and goes to bed |
| Awakening | 10.5 s | 7.9 s | The cursor wakes, pushes out of the screen and lands on the keyboard |
| Mischief | 18.4 s | 8.6 s | It hops out "hello" and meets the mug |
| Uh-oh | 27.0 s | 4.6 s | It backs into the pencil, which rolls off the desk |
| Climb | 31.6 s | 8.9 s | It climbs the screen and leaps for the window sill |
| Threshold | 40.5 s | 4.5 s | It squeezes out under the window onto the ledge |
| Flight | 45.0 s | 15.0 s | It jumps and flies over the city |
| Dawn | 60.0 s | 3.0 s | It stops to watch the sun come up |
| Race home | 63.0 s | 6.2 s | It races back and dives into the screen |
| Home | 69.2 s | 9.4 s | The programmer returns and types `git status` |
| Title | 78.6 s | 5.4 s | The end title |

The Intro's list starts with the general styles in `MUSIC_STYLES`: "cinematic orchestral score for an animated short film", "whimsical", "heartfelt", "felt piano", "celesta", "pizzicato strings", "instrumental" and "great production quality". Every section also lists what to leave out:

```python
MUSIC_NEG = ['vocals', 'singing', 'choir', 'lyrics', 'electronic dance beat', 'EDM', 'trap']
```

## One request, one composition

`make_music()` turns the plan into a list of chunks and sends it in a single request:

```python
    for i, (name, secs, styles) in enumerate(MUSIC_PLAN):
        chunks.append({
            'text': f'[{name}]',
            'duration_ms': int(round(secs * 1000)),
            'positive_styles': styles,
            'negative_styles': MUSIC_NEG,
            'context_adherence': 'high' if i else 'high',
        })
    body = {'composition_plan': {'chunks': chunks}, 'model_id': 'music_v2_5'}
```

Every chunk is labelled with its section name and asks for high context adherence. The request goes to the `/v1/music` endpoint for an MP3 at 44.1 kHz and 192 kbit/s, and the result is saved as `audio/cache/score.mp3`, with a few response headers, such as the song ID, kept beside it in `score.headers.json`. Because the plan goes out in one request, the result is a single continuous piece rather than eleven clips joined together, and the Home section can ask for a "gentle piano reprise of the opening theme".

## Choosing a take by loudness

`score_takes.py` adds a target level to every section and puts loudness into the styles themselves: "very quiet" for the intro, "near silence" for Uh-oh, "loud" for the flight and the race home.

```python
    ('Uh-oh', 4.6, ['near silence', 'one soft held note', 'comedic pause', 'very quiet'], -46),
    ('Climb', 8.9, ['strings building from quiet to strong', 'rising hopeful melody', 'gentle timpani'], -27),
```

The targets are RMS levels in decibels: -36 for the intro, -46 for Uh-oh, -18 for the flight, -20 for the race home and -42 for the title. To score a take, the script decodes it with ffmpeg to mono at 8 kHz, measures the level of every second, averages those levels over each section and compares the average with the target:

```python
            err += (m - target) ** 2 * dur
```

Each section's squared miss is weighted by its length, and the score is the square root of the total divided by the length of the film: a single "loudness-curve error" in decibels. The script prints every take sorted from the best fit to the worst. Each take sends its own seed (1001, 1002 and so on), adds "loud drums" and "distorted" to the list of things to avoid, and relaxes context adherence to medium for four sections: Threshold, Uh-oh, Dawn and Home. The score in the finished film is take 1:

```python
SCORE = os.path.join(CACHE, 'score_take1.mp3')
```

## The key, the retries and the cache

The ElevenLabs key is read from a file whose path is given in the `ELEVEN_KEY_FILE` environment variable, and it travels in a request header, never in the code, on the command line or in the URL. If the API answers with a rate limit or a server error, the script waits 4, 8 and then 12 seconds and tries again, up to four attempts in all. Every result is cached in `audio/cache/`, and anything already there is skipped, so, in the words of the script's docstring, "re-running costs nothing". `--force=score` asks for the score again.

The same script generates the film's 46 sound effects from text prompts, and the Blender build decides when each one plays. That side of the soundtrack, including the volume curve that dips the music as the programmer comes home, is on [the sound cue sheet](/how/sound-cue-sheet/) page. The beats the sections are cut to are explained in [animation as functions of time](/how/animation-functions-of-time/), and both audio scripts are in [the code on GitHub](https://github.com/apoorvdarshan/compilm/tree/main/films/blink/audio).
