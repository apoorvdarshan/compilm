#!/usr/bin/env python3
"""Generate every sound in the film with ElevenLabs: sound effects (text to SFX) and the score (Eleven Music).

Usage:  ELEVEN_KEY_FILE=/path/to/key python3 audio/make_audio.py [--sfx] [--music=v1] [--force=name]
The key is read once from a file (or a /dev/fd pipe); it is never passed on the command line or stored in the repo.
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
_KEY = None

# name: (prompt, duration seconds, prompt influence, loop, variants)
ROOM = 'inside a vast dark iron foundry, cavernous reverb'
SFX = {
    'foundry_ambience': (f'{ROOM}: deep low hum of furnaces, distant metal clanks, distant steam hiss, slow and ominous, no music', 22.0, 0.4, True, 1),
    'molten_pour': ('molten metal pouring from a tilted crucible into a channel, thick bubbling liquid fire, crackling, sizzling, roaring heat', 11.0, 0.5, False, 1),
    'clank_small': (f'{ROOM}: a steel armour plate snaps into place, sharp heavy mechanical clank, close up', 1.0, 0.6, False, 3),
    'clank_med': (f'{ROOM}: a heavy armour piece slams and locks into place, deep metallic clank with a hydraulic click', 1.4, 0.6, False, 3),
    'clank_heavy': (f'{ROOM}: a huge steel chest plate clamps shut, deep heavy metal impact, hydraulic lock, resonant ring', 2.4, 0.6, False, 2),
    'clank_helm': (f'{ROOM}: a heavy steel helmet locks onto a suit of armour, deep clunk, three locking bolts turn, hydraulic hiss', 2.8, 0.6, False, 1),
    'sparks_burst': ('welding sparks burst, sharp electric crackle and spatter of hot sparks, close up', 1.2, 0.6, False, 3),
    'sparks_small': ('small burst of crackling hot sparks', 0.8, 0.6, False, 2),
    'sparks_rain': ('a shower of hot sparks raining down onto steel, crackling and pinging', 3.0, 0.5, False, 1),
    'servo_short': ('short industrial servo motor whir, a robotic arm moving a load', 1.0, 0.5, False, 3),
    'winch': ('heavy chain winch lowering a load, steel chain rattling, motor whine', 2.0, 0.5, False, 2),
    'steam_hiss': ('powerful burst of steam released from a hydraulic seal', 1.8, 0.5, False, 1),
    'vent_hum': ('low steady electrical hum of a power core warming up', 10.0, 0.4, True, 1),
    'visor_flicker': ('electric flicker and stutter of a lamp struggling to turn on, buzzing clicks', 1.0, 0.6, False, 1),
    'power_up': ('deep powerful power-up surge, rising bass hum into a resonant electronic thrum, a giant machine awakening', 3.5, 0.5, False, 1),
    'servo_heavy': ('heavy armoured giant slowly raising its head, deep servo motors grinding and whining, hydraulic', 2.4, 0.5, False, 1),
    'title_hit': ('massive cinematic impact boom, deep sub bass tail, metallic reverb, then silence', 4.0, 0.5, False, 1),
    'title_slit': ('soft electric hum swelling as a thin bar of light turns on', 1.6, 0.5, False, 1),
}

MUSIC_NEG = ['vocals', 'singing', 'choir', 'lyrics', 'spoken word', 'EDM', 'pop', 'cheerful', 'whimsical', 'cute', 'happy']
MUSIC_BASE = ['cinematic orchestral score for a dark science fiction war film', 'grim', 'epic', 'instrumental', 'great production quality']
MUSIC_PLANS = {
    'v1': [  # (section, seconds, styles)
        ('Embers', 4.5, MUSIC_BASE + ['dark ambient drone', 'low cello', 'metallic resonance', 'ominous', 'very quiet']),
        ('The hall', 5.0, ['slow swelling low brass', 'distant war drums', 'deep', 'vast', 'quiet but growing']),
        ('Forging', 12.5, ['rhythmic industrial percussion like anvil strikes', 'driving low string ostinato', 'building tension', 'heavy']),
        ('The crown', 4.4, ['huge swell', 'full low brass', 'dark synth pads', 'rising tension', 'loud']),
        ('Silence', 3.6, ['near silence', 'one held very low note', 'slow heartbeat pulse', 'very quiet']),
        ('Awakening', 3.5, ['massive orchestral hit', 'enormous brass chord', 'taiko drums', 'triumphant and grim', 'loud']),
        ('Title', 4.5, ['low drone', 'fading out to silence', 'very quiet']),
    ],
}


def key():
    global _KEY
    if _KEY is None:
        path = os.environ.get('ELEVEN_KEY_FILE')
        if not path:
            sys.exit('set ELEVEN_KEY_FILE')
        with open(path) as f:
            _KEY = f.read().strip()
    return _KEY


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
    for name, (prompt, dur, infl, loop, variants) in SFX.items():
        for v in range(variants):
            fn = name if variants == 1 else f'{name}_{v + 1}'
            out = os.path.join(CACHE, f'{fn}.mp3')
            if os.path.exists(out) and name not in force:
                continue
            body = {'text': prompt, 'prompt_influence': infl, 'model_id': 'eleven_text_to_sound_v3',
                    'duration_seconds': max(0.5, min(30.0, dur))}
            if loop:
                body['loop'] = True
            print('sfx', fn, flush=True)
            post('/v1/sound-generation', body, out, '?output_format=mp3_44100_128')


def make_music(version, force=False, seed=None):
    out = os.path.join(CACHE, f'score_{version}.mp3')
    if os.path.exists(out) and not force:
        return
    chunks = [{'text': f'[{name}]', 'duration_ms': int(round(secs * 1000)), 'positive_styles': styles,
               'negative_styles': MUSIC_NEG, 'context_adherence': 'high'} for name, secs, styles in MUSIC_PLANS[version]]
    body = {'composition_plan': {'chunks': chunks}, 'model_id': 'music_v2_5'}
    if seed is not None:
        body['seed'] = seed
    print('music', version, 'composing', sum(c['duration_ms'] for c in chunks) / 1000, 's', flush=True)
    post('/v1/music', body, out, '?output_format=mp3_44100_192')


if __name__ == '__main__':
    args = sys.argv[1:]
    force = [a.split('=', 1)[1] for a in args if a.startswith('--force=')]
    music = [a.split('=', 1)[1] for a in args if a.startswith('--music=')]
    if '--sfx' in args or not music:
        make_sfx(force)
    for v in music:
        make_music(v, 'score' in force)
    print('done')
