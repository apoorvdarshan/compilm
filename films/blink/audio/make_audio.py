#!/usr/bin/env python3
"""Generate every sound in the film with ElevenLabs: sound effects (text to SFX) and the score (Eleven Music).

Usage:  ELEVEN_KEY_FILE=/path/to/key python3 audio/make_audio.py [--sfx] [--music] [--force name]
The key is read from a file (never passed on the command line or stored in the repo).
Results are cached in audio/cache/, so re-running costs nothing.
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

# name: (prompt, duration seconds or None, prompt influence, loop)
VOICE = 'a tiny cute robot creature, clean close-up sound, no music, no background noise'
SFX = {
    'chirp_curious': (f'{VOICE}: short curious rising chirp, two soft electronic beeps going up', 0.8, 0.6, False),
    'chirp_dazed': (f'{VOICE}: dizzy wobbly descending warble beep', 1.0, 0.6, False),
    'chirp_wow': (f'{VOICE}: amazed soft "ooh" chirp, warm rising electronic tone', 1.0, 0.6, False),
    'chirp_happy': (f'{VOICE}: happy bubbly trill, quick cheerful beeps', 0.8, 0.6, False),
    'chirp_startle': (f'{VOICE}: startled squeak, quick high electronic yelp', 0.6, 0.6, False),
    'chirp_giggle': (f'{VOICE}: giggling, bubbly electronic chirps', 1.0, 0.6, False),
    'chirp_uhoh': (f'{VOICE}: "uh-oh", two-note descending worried electronic beep', 0.9, 0.6, False),
    'chirp_worried': (f'{VOICE}: nervous quiet whimper beep', 0.8, 0.6, False),
    'chirp_sigh': (f'{VOICE}: relieved sigh, soft descending electronic tone', 1.1, 0.6, False),
    'chirp_awe': (f'{VOICE}: soft amazed hum, gentle rising electronic tone full of wonder', 1.6, 0.6, False),
    'chirp_gulp': (f'{VOICE}: nervous gulp, small electronic bloop', 0.6, 0.6, False),
    'chirp_alarm': (f'{VOICE}: alarmed quick beeps, realizing it is late', 0.9, 0.6, False),
    'chirp_wink': (f'{VOICE}: single soft playful blip', 0.5, 0.6, False),
    'typing_a': ('fast typing on a quiet laptop keyboard, short burst, close microphone, quiet room at night', 1.6, 0.5, False),
    'typing_b': ('quick typing of a short word on a laptop keyboard, close microphone, quiet room', 1.0, 0.5, False),
    'typing_c': ('steady typing on a laptop keyboard, short command, close microphone, quiet room', 1.6, 0.5, False),
    'enter': ('single laptop keyboard enter key press, crisp click, close up', 0.5, 0.6, False),
    'key_click': ('single soft laptop key press, small click, close up', 0.5, 0.6, False),
    'chair_stand': ('office chair creaks as someone stands up, quiet room at night', 1.6, 0.5, False),
    'footsteps_away': ('soft footsteps walking away on a wooden floor, receding', 2.2, 0.5, False),
    'door_close': ('bedroom door closing softly with a latch click, heard from inside the room', 1.6, 0.5, False),
    'door_open': ('bedroom door opening with a latch click and a soft creak', 1.6, 0.5, False),
    'footsteps_return': ('soft footsteps approaching on a wooden floor', 1.8, 0.5, False),
    'chair_sit': ('office chair creaks as someone sits down', 1.4, 0.5, False),
    'lcd_press': ('soft plastic creak of a laptop screen pressed gently, subtle', 0.7, 0.5, False),
    'lcd_press_hard': ('laptop screen pressed harder, plastic creak with a faint electronic buzz', 0.9, 0.5, False),
    'pop': ('magical soft pop with a sparkly shimmer, like a bubble bursting into light', 1.2, 0.5, False),
    'pop_small': ('small soft cork-like pop', 0.5, 0.5, False),
    'tiny_land': ('tiny plastic object lands softly on a laptop keyboard, small click', 0.5, 0.6, False),
    'tiny_land_wood': ('tiny object lands on a wooden desk, soft tap', 0.5, 0.6, False),
    'tiny_whoosh': ('tiny quick whoosh of a small object jumping', 0.6, 0.5, False),
    'mug_ding': ('light tap on a ceramic coffee mug, gentle ringing ding', 1.6, 0.6, False),
    'pen_bump': ('light knock against a wooden pencil on a desk', 0.5, 0.5, False),
    'pen_roll': ('wooden pencil rolling across a wooden desk', 1.5, 0.6, False),
    'pen_clatter': ('a pencil falls onto a wooden floor and bounces, clattering', 1.6, 0.6, False),
    'climb_scramble': ('tiny quick soft taps on a glass screen, a small creature climbing', 3.6, 0.5, False),
    'leap_whoosh': ('soft airy whoosh of a small leap', 0.9, 0.5, False),
    'window_draft': ('cold wind blowing through a narrow open window gap, soft whistle', 3.0, 0.5, False),
    'squeeze': ('small rubbery squeeze squeak', 0.8, 0.5, False),
    'squeeze_fast': ('quick rubbery squeak and whoosh', 0.6, 0.5, False),
    'fly_whoosh': ('fast whoosh of a small object flying past the camera', 1.3, 0.5, False),
    'car_pass': ('a car passing on a wet street at night, tire hiss', 3.5, 0.5, False),
    'birds_dawn': ('a few early morning birds chirping at dawn in a city, sparse and gentle', 6.5, 0.5, False),
    'screen_dive': ('quick magical zip with a soft digital shimmer, diving into a screen', 1.0, 0.5, False),
    'rain_room': ('gentle steady rain against a window, heard from inside a quiet room at night', 30.0, 0.4, True),
    'city_ambience': ('night city ambience heard from a sixth floor ledge after rain, wet streets, distant traffic, light wind, no music', 26.0, 0.4, False),
}

MUSIC_STYLES = ['cinematic orchestral score for an animated short film', 'whimsical', 'heartfelt', 'felt piano', 'celesta',
                'pizzicato strings', 'instrumental', 'great production quality']
MUSIC_NEG = ['vocals', 'singing', 'choir', 'lyrics', 'electronic dance beat', 'EDM', 'trap']
MUSIC_PLAN = [  # (section, seconds, styles)
    ('Intro', 10.5, MUSIC_STYLES + ['lonely late night mood', 'sparse soft piano notes', 'quiet', 'intimate']),
    ('Awakening', 7.9, ['curious', 'tiptoeing pizzicato strings', 'celesta sparkles', 'playful wonder', 'soft']),
    ('Mischief', 8.6, ['bouncy pizzicato', 'glockenspiel', 'light clarinet', 'playful and cute', 'light percussion']),
    ('Uh-oh', 4.6, ['music almost stops', 'one held tense string note', 'comedic pause', 'very quiet']),
    ('Climb', 8.9, ['strings building', 'rising hopeful melody', 'gentle timpani', 'growing']),
    ('Threshold', 4.5, ['suspense', 'held high strings', 'quiet anticipation', 'breath before a leap']),
    ('Flight', 15.0, ['soaring full orchestra', 'sweeping strings', 'french horns', 'joyful', 'cinematic drums', 'triumphant']),
    ('Dawn', 3.0, ['music softens', 'shimmering strings', 'awe', 'sunrise']),
    ('Race home', 6.2, ['urgent', 'fast string ostinato', 'ticking clock feeling', 'exciting', 'driving percussion']),
    ('Home', 9.4, ['gentle piano reprise of the opening theme', 'warm', 'tender', 'resolution', 'quiet']),
    ('Title', 5.4, ['soft final chord', 'piano and celesta', 'fade out', 'very quiet ending']),
]


def key():
    path = os.environ.get('ELEVEN_KEY_FILE')
    if not path:
        sys.exit('set ELEVEN_KEY_FILE')
    with open(path) as f:
        return f.read().strip()


def post(path, body, out_file, query=''):
    req = urllib.request.Request(API + path + query, data=json.dumps(body).encode(), method='POST',
                                 headers={'xi-api-key': key(), 'Content-Type': 'application/json', 'Accept': 'audio/mpeg'})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=600) as r:
                data = r.read()
                hdr = dict(r.headers)
            with open(out_file, 'wb') as f:
                f.write(data)
            return hdr
        except urllib.error.HTTPError as e:
            msg = e.read().decode(errors='replace')[:400]
            if e.code in (429, 500, 502, 503) and attempt < 3:
                time.sleep(4 * (attempt + 1))
                continue
            raise SystemExit(f'HTTP {e.code} for {path}: {msg}')


def make_sfx(force=()):
    for name, (prompt, dur, infl, loop) in SFX.items():
        out = os.path.join(CACHE, f'{name}.mp3')
        if os.path.exists(out) and name not in force:
            continue
        body = {'text': prompt, 'prompt_influence': infl, 'model_id': 'eleven_text_to_sound_v3'}
        if dur:
            body['duration_seconds'] = max(0.5, min(30.0, dur))
        if loop:
            body['loop'] = True
        print('sfx', name, flush=True)
        post('/v1/sound-generation', body, out, '?output_format=mp3_44100_128')


def make_music(force=False):
    out = os.path.join(CACHE, 'score.mp3')
    if os.path.exists(out) and not force:
        return
    chunks = []
    for i, (name, secs, styles) in enumerate(MUSIC_PLAN):
        chunks.append({
            'text': f'[{name}]',
            'duration_ms': int(round(secs * 1000)),
            'positive_styles': styles,
            'negative_styles': MUSIC_NEG,
            'context_adherence': 'high' if i else 'high',
        })
    body = {'composition_plan': {'chunks': chunks}, 'model_id': 'music_v2_5'}
    print('music: composing', sum(c['duration_ms'] for c in chunks) / 1000, 's', flush=True)
    hdr = post('/v1/music', body, out, '?output_format=mp3_44100_192')
    with open(os.path.join(CACHE, 'score.headers.json'), 'w') as f:
        json.dump({k: v for k, v in hdr.items() if k.lower() in ('song-id', 'x-song-id', 'content-type', 'request-id')}, f)


if __name__ == '__main__':
    args = sys.argv[1:]
    force = [a.split('=', 1)[1] for a in args if a.startswith('--force=')]
    if '--sfx' in args or not any(a in args for a in ('--sfx', '--music')):
        make_sfx(force)
    if '--music' in args or not any(a in args for a in ('--sfx', '--music')):
        make_music('score' in force)
    print('done')
