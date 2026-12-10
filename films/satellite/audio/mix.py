#!/usr/bin/env python3
"""Mix the score and every sound effect onto the picture, using the cue sheet the Blender build writes.

    python3 audio/mix.py  ->  out/satellite_mix.wav

Each sound is brought to its own target level (measured, so a regenerated take lands at the same loudness), then
placed on its frame; the score is levelled section by section against the edit.
"""
import json
import math
import os
import struct
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_audio as A  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, 'audio', 'cache')
OUT = os.path.join(ROOT, 'out', 'satellite_mix.wav')
SCORE = os.path.join(CACHE, 'score.mp3')
DURATION = 86.0

# mean level (dBFS) each sound should sit at in the raw mix
LEVEL_DB = {
    'craft_hum': -42.0, 'radio_busy': -31.0, 'radio_thin': -32.0, 'radio_static': -35.0, 'radio_cut': -28.0,
    'telemetry_beep': -31.0, 'dish_servo': -30.0, 'thermal_creak': -30.0, 'answer_blip': -27.0,
}
LOOPS = {'craft_hum', 'radio_busy', 'radio_thin', 'radio_static'}

# how loud the score should be in each section (RMS dB): the loss swells, the dark is near silence
TARGET = {'Night side': -33, 'The satellite': -29, 'The dish': -28, 'The first city': -26, 'The spread': -22,
          'The last city': -27, 'Alone': -33, 'Searching': -31, 'Sunset': -26, 'The light': -27, 'Title': -29}


def mean_db(path):
    err = subprocess.run(['ffmpeg', '-hide_banner', '-i', path, '-af', 'volumedetect', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float([l for l in err.splitlines() if 'mean_volume' in l][-1].split(':')[1].split()[0])


def section_gains():
    """Per section, a gain taking the score 80% of the way to its target (at most 12 dB), cross-faded at the cuts."""
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', SCORE, '-ac', '1', '-ar', '8000', '-f', 's16le', '-'], capture_output=True).stdout
    x = struct.unpack('<%dh' % (len(raw) // 2), raw)
    out, t = [], 0.0
    for name, dur, _ in A.MUSIC_PLAN:
        seg = x[int(t * 8000):int((t + dur) * 8000)]
        rms = 20 * math.log10(math.sqrt(sum(v * v for v in seg) / max(1, len(seg))) / 32768 + 1e-9)
        out.append((t, t + dur, 0.8 * max(-12.0, min(12.0, TARGET[name] - rms))))
        t += dur
    terms = []
    for i, (a, b, g) in enumerate(out):
        a = -10.0 if i == 0 else a
        b = b + 10.0 if i == len(out) - 1 else b
        terms.append(f"{g:.2f}*min(clip((t-{a:.3f})/1.2+0.5,0,1),clip(({b:.3f}-t)/1.2+0.5,0,1))")
    return '+'.join(terms), out


def main():
    cues = json.load(open(os.path.join(ROOT, 'audio', 'cues.json')))
    inputs = ['-i', SCORE]
    env, gains = section_gains()
    print('score gains', ' '.join(f'{g:+.1f}' for a, b, g in gains))
    filters = ["[0:a]aformat=sample_rates=48000:channel_layouts=stereo,"
               f"volume='0.7*pow(10,({env})/20)':eval=frame,afade=t=in:d=2.5,afade=t=out:st={DURATION - 1.5}:d=1.5[m]"]
    labels = ['[m]']
    levels = {}
    for i, e in enumerate(cues, start=1):
        src = e['name']
        path = os.path.join(CACHE, src + '.mp3')
        if not os.path.exists(path):
            raise SystemExit(f'missing sound: {src}')
        if src not in levels:
            levels[src] = mean_db(path)
        gain = LEVEL_DB.get(src, -32.0) - levels[src] + e.get('db', 0.0)
        inputs += (['-stream_loop', '5', '-i', path] if src in LOOPS else ['-i', path])
        dur = e.get('dur')
        chain = f'[{i}:a]aformat=sample_rates=48000:channel_layouts=stereo'
        if dur:
            fade = min(2.0, dur * 0.2) if src in LOOPS else 0.15
            chain += f',atrim=0:{dur + 0.2:.3f},afade=t=in:d={min(1.0, fade):.3f},afade=t=out:st={max(0.0, dur + 0.2 - fade):.3f}:d={fade:.3f}'
        chain += f',adelay={max(0, int(round(e["t"] * 1000)))}:all=1,volume={gain:.1f}dB[s{i}]'
        filters.append(chain)
        labels.append(f'[s{i}]')
    filters.append(''.join(labels) + f'amix=inputs={len(labels)}:normalize=0:dropout_transition=0,atrim=0:{DURATION}[out]')
    os.makedirs(os.path.join(ROOT, 'out'), exist_ok=True)
    graph = os.path.join(ROOT, 'out', 'mix_graph.txt')
    with open(graph, 'w') as f:
        f.write(';\n'.join(filters))
    raw = os.path.join(ROOT, 'out', 'mix_raw.wav')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error'] + inputs + ['-/filter_complex', graph, '-map', '[out]', '-ar', '48000', '-ac', '2',
                    '-c:a', 'pcm_f32le', raw], check=True)
    # master: one static gain to -18 LUFS (a quiet film: the dark stays quiet), then a peak limiter
    meas = subprocess.run(['ffmpeg', '-hide_banner', '-i', raw, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
    integ = float([l for l in meas.splitlines() if l.strip().startswith('I:')][-1].split()[1])
    gain = -18.0 - integ
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', raw, '-af', f'volume={gain:.2f}dB,alimiter=limit=0.84:attack=2:release=60:level=disabled',
                    '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s24le', OUT], check=True)
    os.remove(raw)
    print('wrote', OUT, len(cues), 'sound events', f'(measured {integ:.1f} LUFS, gain {gain:+.1f} dB)')


if __name__ == '__main__':
    main()
