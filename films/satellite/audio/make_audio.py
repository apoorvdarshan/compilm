#!/usr/bin/env python3
"""Every sound in satellite, from ElevenLabs: sound effects (text to sound) and the score (Eleven Music), composed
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
    'craft_hum': ('the low steady electrical hum inside a spacecraft, quiet fans and a faint high whine of electronics, '
                  'heard through the structure, calm, constant, no music, no voices', 30.0, 0.45, True),
    'radio_busy': ('a satellite radio receiver picking up many distant overlapping transmissions at once: faint '
                   'unintelligible voices, data chirps, carrier tones, soft static, a busy world far away, no music', 22.0, 0.4, True),
    'radio_thin': ('a radio receiver with only two or three faint distant voices left, unintelligible, between long '
                   'stretches of soft static and fading carrier tones, lonely, no music', 15.0, 0.4, True),
    'radio_static': ('soft empty radio static, a quiet steady hiss with a faint warble, nothing on the channel', 15.0, 0.45, True),
    'radio_cut': ('a distant voice on a radio cut off mid-word by a sharp click, leaving only soft static', 2.5, 0.55, False),
    'telemetry_beep': ('one short soft electronic telemetry beep, a clean sine tone, quiet', 0.6, 0.6, False),
    'dish_servo': ('a small precise servo motor turning slowly, a smooth mechanical whir heard through metal, quiet, close', 3.0, 0.5, False),
    'thermal_creak': ('a single soft metallic creak and tick, a cold metal structure contracting, quiet and close', 1.5, 0.55, False),
    'answer_blip': ('one faint short radio blip far away through soft static, a single answering tone', 2.0, 0.55, False),
}

MUSIC_NEG = ['vocals', 'singing', 'lyrics', 'drums', 'percussion', 'electronic dance beat', 'EDM', 'trap', 'rap', 'synth bass']
MUSIC_PLAN = [  # (section, seconds, styles) -- the edit, beat by beat
    ('Night side', 8.0, ['cinematic ambient film score', 'instrumental', 'very quiet', 'vast and cold', 'one low sustained string note',
                         'soft high harmonics', 'great production quality']),
    ('The satellite', 8.0, ['a slow lonely piano motif begins', 'sparse', 'warm but distant', 'quiet strings under it']),
    ('The dish', 6.0, ['the piano motif continues', 'soft sustained strings', 'calm', 'patient']),
    ('The first city', 8.0, ['the harmony darkens', 'a minor chord', 'low strings swell slowly', 'unease']),
    ('The spread', 10.0, ['grief', 'slow strings rising in a long crescendo', 'piano low notes', 'loss', 'not dramatic drums']),
    ('The last city', 7.0, ['the swell thins to a single high violin note', 'then fades almost to nothing']),
    ('Alone', 11.0, ['near silence', 'a very soft single piano note now and then', 'empty', 'lonely', 'lots of space']),
    ('Searching', 6.0, ['the piano motif again, slower, questioning', 'very quiet']),
    ('Sunset', 10.0, ['one long warm held chord in low strings', 'slowly dimming', 'tender', 'fading out']),
    ('The light', 6.0, ['a single soft high piano note', 'then a fragile hopeful chord', 'quiet']),
    ('Title', 6.0, ['soft final chord', 'piano and strings', 'fade out', 'very quiet ending']),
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
