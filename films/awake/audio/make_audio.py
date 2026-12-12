#!/usr/bin/env python3
"""The sounds of awake that are recorded rather than computed, from ElevenLabs: sound effects (text to sound) and the
score (Eleven Music), composed section by section against the film's clock.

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
CLOSE = 'recorded very close, dry, in a silent bedroom at night, no music, no voices'

# name: (prompt, seconds, prompt influence, loop)
SFX = {
    'room_tone': ('the near silence of an empty bedroom in an old house at night: a very faint low hum of the house, air, '
                  'far-off traffic barely audible, no music, no voices, no clicks', 22.0, 0.4, True),
    'clock_tick': ('one single soft tick of a mechanical bedside clock, short, dry, close', 0.5, 0.7, False),
    'breath_sleep': ('close-up microphone recording of a man deeply asleep: loud slow heavy breathing, each long inhale and each long '
                     'exhale through the nose clearly audible, steady, no snoring, no music, no voices', 12.0, 0.6, True),
    'breath_awake': ('close-up microphone recording of a man breathing in and out through his nose, slow and a little uneven, every '
                     'breath clearly audible, no music, no voices', 10.0, 0.6, True),
    'breath_fear': ('anxious breathing, in and out through the nose, a little faster than normal resting breathing, shaky and shallow, '
                    'steady rhythm, recorded very close, dry, clearly audible, no words, no music', 20.0, 0.6, True),
    'breath_panic': ('close-up microphone recording of a terrified man breathing hard through his open mouth: heavy, ragged, shuddering '
                     'breaths, about one breath every second, no words, no voice, no music', 20.0, 0.6, True),
    'breath_crushed': ('a man struggling to breathe with a great weight on his chest: short strained wheezing gasps, each breath forced, '
                       'no words, ' + CLOSE, 12.0, 0.5, True),
    'breath_shaky': ('a man letting out long shaky trembling breaths of relief after a terrible fright, slowing down, no words, ' + CLOSE,
                     12.0, 0.5, True),
    'strain': ('a short strained grunt of effort through closed lips, a man trying with all his strength to move and unable to, ' + CLOSE, 1.6, 0.6, False),
    'car_pass': ('a single car driving past slowly on a wet street at night, heard from inside a bedroom through a closed window, muffled, '
                 'approaching and fading away', 5.5, 0.5, False),
    'handle_turn': ('an old brass door handle being pressed down very slowly: a faint metallic squeak, then the soft click of the latch '
                    'drawing back, close, quiet', 2.2, 0.6, False),
    'door_creak': ('an old wooden door opening a few inches very slowly with a short dry creak of its hinges, quiet', 1.6, 0.6, False),
    'door_creak_long': ('an old heavy wooden bedroom door swinging slowly all the way open by itself, one long drawn-out creak of its '
                        'hinges that rises in pitch, then stops', 3.6, 0.6, False),
    'floor_creak_1': ('one slow creak of an old wooden floorboard taking a heavy weight, low, close', 1.4, 0.65, False),
    'floor_creak_2': ('an old floorboard creaking once under a slow heavy footstep, then a small tick as it settles', 1.4, 0.65, False),
    'floor_creak_3': ('a long low groan of old wooden floorboards under something heavy shifting its weight', 1.6, 0.65, False),
    'gown_rustle': ('heavy towelling cloth brushed aside and swinging on a hook, a soft rustle, and the faint tap of it against a wall', 2.2, 0.55, False),
    'bed_thud': ('something very heavy coming down onto the foot of a bed: a deep dull thud into the mattress and a creak of the wooden '
                 'bed frame', 1.8, 0.6, False),
    'press_hand_0': ('a large hand pressing down hard into a thick duvet and mattress: a soft heavy thump of bedding, a faint creak of springs', 1.3, 0.6, False),
    'press_hand_1': ('a soft heavy thump of something pressing down into bedding and a mattress, muffled, a small creak', 1.3, 0.6, False),
    'press_hand_2': ('weight coming down on a duvet: a dull padded thud and the rustle of the cloth pulled tight', 1.3, 0.6, False),
    'press_knee_0': ('a knee coming down heavily on a mattress: a deep muffled thud, bed springs creaking under a great weight', 1.6, 0.6, False),
    'press_knee_1': ('a deep heavy thump into a mattress and a long creak of bed springs taking weight', 1.6, 0.6, False),
    'press_knee_2': ('something heavy shifting its weight onto a bed: a low thud, the frame and springs groaning', 1.6, 0.6, False),
    'lamp_off': ('an old light bulb flickering with a faint electrical buzz, three quick stutters, then going out with a small tick', 1.4, 0.6, False),
    'lamp_flicker': ('an old incandescent light bulb flickering for a moment: a faint electrical buzz that stutters three times and then '
                     'steadies, quiet, no click, no switch', 1.2, 0.6, False),
    'lamp_on': ('a single soft click of an old light switch in another room, then the very faint hum of a bulb', 1.4, 0.6, False),
    'chest_press': ('a deep low muffled thump and the slow creak of a mattress as a great weight settles onto it, very low, close', 2.4, 0.6, False),
    'it_breath_0': ('a long slow breath out, very close to the microphone: deep, hoarse, wet, with a faint low rattle in the throat, '
                    'not human, patient, no words, no growl', 3.6, 0.55, False),
    'it_breath_1': ('something large breathing out slowly right beside the microphone, a long low hoarse exhale with a wet click at '
                    'the end, not human, no words', 3.6, 0.55, False),
    'it_breath_2': ('a slow hoarse breath out from under bed covers, muffled, close, a low rattle, not human', 2.4, 0.55, False),
    'it_inhale': ('a long slow sniffing inhale through a large nose held right beside the ear, deep, animal, curious', 2.6, 0.55, False),
    'cloth_slide': ('a thick duvet sliding slowly across a sheet, dragged a little way, a soft continuous rustle of bedding', 2.6, 0.55, False),
    'bed_release': ('a mattress springing back as a great weight lifts off it: springs settling, a soft creak of the bed frame, bedding '
                    'easing', 1.8, 0.6, False),
    'under_rustle': ('something moving slowly underneath bed covers, a soft dragging rustle of cloth on a sheet, close, slow', 4.0, 0.55, False),
    'under_rush': ('something scrambling quickly under bed covers straight towards the microphone, fast urgent rustling of bedding '
                   'getting louder, sudden', 2.0, 0.6, False),
    'gasp_cut': ('a man taking one sharp terrified gasp, a sudden loud intake of breath, cut off', 0.9, 0.65, False),
    'bed_creak_end': ('one slow quiet creak of bed springs in a silent room, then nothing', 1.8, 0.6, False),
}

MUSIC_NEG = ['vocals', 'singing', 'lyrics', 'drums', 'percussion', 'beat', 'melody', 'piano melody', 'electronic dance', 'guitar',
             'jump scare stinger', 'orchestra hits']
MUSIC_PLAN = [  # (section, seconds, styles) -- the film, beat by beat
    ('Asleep', 7.0, ['dark ambient horror film score', 'instrumental', 'almost silent', 'a single very low soft drone', 'cold', 'still',
                     'great production quality']),
    ('Cannot move', 8.0, ['a thin high sustained string harmonic enters very quietly over the low drone', 'unease', 'no rhythm']),
    ('The door', 8.0, ['the drone darkens', 'slow sul ponticello string cluster rising very gradually', 'dread', 'held back']),
    ('It comes in', 4.0, ['the strings stop', 'only a deep sub bass drone', 'silence around it']),
    ('It climbs on', 13.0, ['low strings tremolo very quiet, growing slowly', 'dissonant', 'tension building', 'no melody']),
    ('Closer', 12.0, ['the tremolo cluster rises in pitch and intensity', 'dissonant high strings added', 'unbearable tension', 'still no drums']),
    ('On your chest', 11.0, ['everything drops away to a very low rumbling drone', 'one very high thin glassy tone', 'suffocating', 'near silence']),
    ('Eyes shut', 7.0, ['only the lowest drone, barely there', 'silence']),
    ('It is gone', 6.0, ['the drone softens into a quiet warm sustained chord', 'relief', 'fragile', 'very quiet']),
    ('Under the blanket', 7.3, ['the warm chord sours', 'string cluster rising fast in a steep crescendo', 'screeching high strings at the peak', 'terror']),
    ('Black', 6.7, ['sudden total silence', 'nothing', 'a single very quiet low tone fading out']),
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