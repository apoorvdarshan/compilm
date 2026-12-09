#!/usr/bin/env python3
"""Mix the score and every sound effect onto the picture, using the cue sheet the Blender build writes.

    python3 audio/mix.py  ->  out/blink2_mix.wav
"""
import json
import os
import subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, 'audio', 'cache')
OUT = os.path.join(ROOT, 'out', 'blink2_mix.wav')
SCORE = os.path.join(CACHE, 'score_take1.mp3')
DURATION = 84.0

ALIAS = {'title_key': 'key_click', 'backspace': 'key_click'}
GAIN_DB = {
    'chirp': -1.0, 'typing': -7.0, 'enter': -6.0, 'key_click': -9.0, 'chair': -7.0, 'footsteps': -8.0, 'door': -7.0,
    'lcd': -6.0, 'pop': -4.0, 'tiny': -6.0, 'mug_ding': -4.0, 'pen': -4.0, 'climb': -9.0, 'leap': -7.0, 'window_draft': -12.0,
    'squeeze': -6.0, 'fly_whoosh': -5.0, 'car_pass': -11.0, 'birds_dawn': -13.0, 'screen_dive': -5.0, 'rain_room': -17.0,
    'city_ambience': -11.0,
}
LOOPS = {'rain_room'}


def gain(name):
    for k, v in GAIN_DB.items():
        if name.startswith(k):
            return v
    return -6.0


def main():
    cues = json.load(open(os.path.join(ROOT, 'audio', 'cues.json')))
    events = []
    for c in cues:
        if c.get('count'):
            for i in range(c['count']):
                events.append(dict(t=c['t'] + i * c['gap'], name=c['name']))
        else:
            events.append(c)
    inputs = ['-i', SCORE]
    filters = []
    labels = []
    # music: duck under the person's return so the ending stays gentle, let it bloom on "world/"
    filters.append("[0:a]volume='0.62*(1 - 0.5*min(1,max(0,(t-68.6)/1.2)) + 0.5*min(1,max(0,(t-73.2)/1.6)))':eval=frame[m]")
    labels.append('[m]')
    for i, e in enumerate(events, start=1):
        src = ALIAS.get(e['name'], e['name'])
        path = os.path.join(CACHE, src + '.mp3')
        if not os.path.exists(path):
            raise SystemExit(f'missing sound: {src}')
        if src in LOOPS:
            inputs += ['-stream_loop', '3', '-i', path]
        else:
            inputs += ['-i', path]
        dur = e.get('dur')
        chain = f'[{i}:a]aformat=sample_rates=48000:channel_layouts=stereo'
        if dur:
            fade = min(1.5, dur * 0.25) if src in LOOPS or 'ambience' in src else 0.12
            chain += f',atrim=0:{dur + 0.15:.3f},afade=t=in:d={min(0.6, fade):.3f},afade=t=out:st={max(0.0, dur + 0.15 - fade):.3f}:d={fade:.3f}'
        ms = max(0, int(round(e['t'] * 1000)))
        chain += f',adelay={ms}:all=1,volume={gain(e["name"]):.1f}dB[s{i}]'
        filters.append(chain)
        labels.append(f'[s{i}]')
    filters.append(''.join(labels) + f'amix=inputs={len(labels)}:normalize=0:dropout_transition=0,atrim=0:{DURATION},'
                   'loudnorm=I=-15:TP=-1.5:LRA=13[out]')
    graph_file = os.path.join(ROOT, 'out', 'mix_graph.txt')
    with open(graph_file, 'w') as f:
        f.write(';\n'.join(filters))
    cmd = ['ffmpeg', '-y', '-loglevel', 'error'] + inputs + ['-/filter_complex', graph_file, '-map', '[out]', '-ar', '48000', '-ac', '2', OUT]
    subprocess.run(cmd, check=True)
    print('wrote', OUT, len(events), 'sound events')


if __name__ == '__main__':
    main()
