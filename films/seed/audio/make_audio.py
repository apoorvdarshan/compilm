#!/usr/bin/env python3
"""Every sound in the film, from ElevenLabs: sound effects (text to sound) and the score (Eleven Music), composed
section by section against the edit.

Usage:  ELEVEN_KEY_FILE=/path/to/key python3 audio/make_audio.py [--sfx] [--music] [--force=name]
The key is read from a file (never passed on the command line or stored in the repo). Results are cached in
audio/cache/, so re-running costs nothing.
"""
import json
import os
import sys
import time
import urllib.request
import urllib.error

ROOT = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(ROOT, 'cache')
os.makedirs(CACHE, exist_ok=True)
API = 'https://api.elevenlabs.io'

# name: (prompt, seconds, prompt influence, loop)
SFX = {
    'wind_ruins': ('cold wind moving through an empty abandoned city street at dawn, a distant metal creak, a loose sign tapping, desolate, no music, no voices', 14.0, 0.45, True),
    'seed_whirr': ('the soft fluttering whirr of a single maple seed spinning as it falls through still air, very close and delicate', 5.5, 0.55, False),
    'seed_land': ('a tiny dry seed landing on a concrete sidewalk, one very soft tick', 0.8, 0.6, False),
    'rain_light': ('the first drops of a gentle rain on a concrete sidewalk, close, quiet, individual drops then a soft patter, no thunder', 5.0, 0.5, False),
    'growth_swell': ('a soft shimmering rising swell, like time speeding up, airy and organic, gentle', 3.5, 0.45, False),
    'seasons': ('a quiet city street slowly turning wild: soft breeze through young leaves, a few birds, distant crows, peaceful, no music', 20.0, 0.4, True),
    'storm': ('a violent autumn storm in an abandoned city at dusk: heavy rain lashing, gusting wind howling between buildings, leaves torn and rattling, no music', 13.0, 0.45, True),
    'thunder': ('a close thunderclap, a sharp crack then a long deep rolling rumble', 4.0, 0.55, False),
    'tower_groan': ('the deep groan of a huge concrete building straining before it gives way, steel bending, low and terrible', 2.6, 0.55, False),
    'tower_crash': ('a tall concrete building collapsing: a thunderous roar of crashing concrete and steel, a long rumble of debris and dust settling', 6.0, 0.55, False),
    'centuries': ('wind over a vast overgrown city, rushing and swelling as if centuries are passing, birdsong rising and fading, forest sounds growing, no music', 16.0, 0.4, False),
    'forest_morning': ('an old forest at dawn: rich birdsong, a gentle breeze in tall trees, leaves whispering, calm and alive, no music, no voices', 22.0, 0.4, True),
    'leaves_rustle': ('golden autumn leaves rustling softly high in a big tree in a light breeze', 8.0, 0.45, False),
}

MUSIC_NEG = ['vocals', 'singing', 'lyrics', 'electronic dance beat', 'EDM', 'trap', 'rap']
MUSIC_PLAN = [  # (section, seconds, styles) -- the edit, beat by beat
    ('The dead city', 7.0, ['cinematic orchestral film score', 'instrumental', 'very quiet', 'cold and desolate', 'one low sustained cello note',
                            'distant sparse piano', 'great production quality']),
    ('The seed', 6.0, ['a delicate hopeful piano motif begins', 'celesta', 'fragile', 'quiet wonder']),
    ('Rain', 4.0, ['soft pulsing strings like rain', 'piano drops', 'gentle', 'patient']),
    ('First leaves', 5.0, ['warm tender strings rising', 'the piano motif again', 'hope']),
    ('Seasons', 8.0, ['flowing cyclical piano arpeggios', 'strings and woodwinds', 'turning seasons', 'hopeful', 'growing']),
    ('Growth', 6.0, ['swelling strings', 'gathering momentum', 'warm horns', 'building']),
    ('Storm', 6.0, ['dark and dramatic', 'pounding low drums', 'low brass', 'tense strings', 'storm']),
    ('The fall', 6.0, ['one huge orchestral impact', 'then held trembling strings', 'awe and dread', 'quieter']),
    ('Centuries', 16.0, ['soaring epic full orchestra', 'wordless choir', 'majestic rising melody', 'time-lapse grandeur', 'triumphant growth']),
    ('The forest', 12.0, ['serene and warm', 'sustained strings', 'the piano motif returns, calm', 'awe', 'peace']),
    ('The new seed', 8.0, ['the delicate piano motif alone again', 'celesta', 'tender', 'full circle']),
    ('Title', 6.0, ['soft final chord', 'piano', 'fade out', 'very quiet ending']),
]


_KEY = []


def key():
    """Read once (the key file may be a pipe that can only be read once)."""
    if not _KEY:
        path = os.environ.get('ELEVEN_KEY_FILE')
        if not path:
            sys.exit('set ELEVEN_KEY_FILE')
        with open(path) as f:
            _KEY.append(f.read().strip())
    return _KEY[0]


def post(path, body, out_file, query=''):
    req = urllib.request.Request(API + path + query, data=json.dumps(body).encode(), method='POST',
                                 headers={'xi-api-key': key(), 'Content-Type': 'application/json', 'Accept': 'audio/mpeg'})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=600) as r:
                data = r.read()
            with open(out_file, 'wb') as f:
                f.write(data)
            return
        except urllib.error.HTTPError as e:
            msg = e.read().decode(errors='replace')[:300]
            if e.code in (429, 500, 502, 503) and attempt < 3:
                time.sleep(4 * (attempt + 1))
                continue
            raise SystemExit(f'HTTP {e.code} for {path}: {msg}')


def make_sfx(force=()):
    for name, (prompt, dur, infl, loop) in SFX.items():
        out = os.path.join(CACHE, f'{name}.mp3')
        if os.path.exists(out) and name not in force:
            continue
        body = {'text': prompt, 'prompt_influence': infl, 'model_id': 'eleven_text_to_sound_v3', 'duration_seconds': max(0.5, min(30.0, dur))}
        if loop:
            body['loop'] = True
        print('sfx', name, flush=True)
        post('/v1/sound-generation', body, out, '?output_format=mp3_44100_128')


def make_music(force=False, seed=None, out_name='score.mp3'):
    out = os.path.join(CACHE, out_name)
    if os.path.exists(out) and not force:
        return out
    chunks = [{'text': f'[{n}]', 'duration_ms': int(round(s * 1000)), 'positive_styles': st, 'negative_styles': MUSIC_NEG,
               'context_adherence': 'high'} for n, s, st in MUSIC_PLAN]
    body = {'composition_plan': {'chunks': chunks}, 'model_id': 'music_v2_5'}
    if seed is not None:
        body['seed'] = seed
    print('music: composing', sum(c['duration_ms'] for c in chunks) / 1000, 's', flush=True)
    post('/v1/music', body, out, '?output_format=mp3_44100_192')
    return out


if __name__ == '__main__':
    args = sys.argv[1:]
    force = [a.split('=', 1)[1] for a in args if a.startswith('--force=')]
    if '--sfx' in args or not any(a in args for a in ('--sfx', '--music')):
        make_sfx(force)
    if '--music' in args or not any(a in args for a in ('--sfx', '--music')):
        make_music('score' in force)
    print('done')
