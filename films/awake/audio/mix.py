#!/usr/bin/env python3
"""Mix every sound onto the picture, placed by the film's own clock (scene/story.py).

    python3 audio/mix.py  ->  out/awake_mix.wav
    python3 audio/mix.py --solo=press_hand,press_knee  ->  out/solo.wav: only those sounds, to check them on their own

Each sound is brought to its own level (measured, so a regenerated take lands at the same loudness), panned to where
it happens, and placed on its frame. Everything stops at the cut to black.
"""
import math
import os
import struct
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
sys.path.insert(0, ROOT)
import make_audio as A  # noqa: E402
from scene import story as ST  # noqa: E402

CACHE = os.path.join(ROOT, 'audio', 'cache')
OUT = os.path.join(ROOT, 'out', 'awake_mix.wav')
SCORE = os.path.join(CACHE, 'score.mp3')
DURATION = ST.DURATION
CUT = ST.T_CUT

# beds: the mean level (dBFS) each should sit at in the raw mix
LEVEL_DB = {'room_tone': -47.0, 'breath_sleep': -35.0, 'breath_awake': -35.0, 'breath_fear': -31.0, 'breath_panic': -27.0,
            'breath_crushed': -27.0, 'breath_shaky': -30.0, 'heartbeat': -29.0, 'ring': -52.0, 'weight': -30.0, 'under_rustle': -27.0}
# single sounds: the peak (dBFS) each should reach
PEAK_DB = {'clock_tick': -25.0, 'strain': -17.0, 'car_pass': -24.0, 'handle_turn': -17.0, 'door_creak': -15.0, 'door_creak_long': -11.0,
           'floor_creak': -14.0, 'gown_rustle': -21.0, 'bed_thud': -5.0, 'press_hand': -10.0, 'press_knee': -7.0, 'lamp_off': -14.0, 'lamp_flicker': -19.0, 'lamp_on': -22.0,
           'chest_press': -4.0, 'it_breath': -8.0, 'it_inhale': -10.0, 'cloth_slide': -17.0, 'bed_release': -11.0, 'under_rush': -5.0,
           'gasp_cut': -4.0, 'bed_creak_end': -19.0}
LOOPS = {'room_tone', 'breath_sleep', 'breath_awake', 'breath_fear', 'breath_panic', 'breath_crushed', 'breath_shaky'}
CLEAN = {name: 'highpass=f=180' for name in LOOPS if name.startswith('breath')}      # a breath has nothing down there; a recording's rumble has
HITS = {'bed_thud', 'press_hand', 'press_knee', 'chest_press', 'gasp_cut', 'lamp_off', 'clock_tick', 'under_rush'}     # these land on a frame

# how loud the score should be in each section (RMS dB): it is a film of small sounds, and the score stays under them
TARGET = {'Asleep': -40, 'Cannot move': -36, 'The door': -31, 'It comes in': -33, 'It climbs on': -30, 'Closer': -26,
          'On your chest': -30, 'Eyes shut': -38, 'It is gone': -34, 'Under the blanket': -22, 'Black': -90}


def stat(path, what, pre=None):
    err = subprocess.run(['ffmpeg', '-hide_banner', '-i', path, '-af', (pre + ',' if pre else '') + 'volumedetect', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float([l for l in err.splitlines() if what in l][-1].split(':')[1].split()[0])


def mono(path, sr=2000):
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', path, '-ac', '1', '-ar', str(sr), '-f', 's16le', '-'], capture_output=True).stdout
    return struct.unpack('<%dh' % (len(raw) // 2), raw)


def onset(path, below):
    """When a recording really starts: the first moment it comes within 'below' dB of its own peak."""
    sr = 4000
    v = mono(path, sr)
    w = 40
    env = [max(abs(s) for s in v[i:i + w]) for i in range(0, max(1, len(v) - w), w)]
    lim = max(env) * 10 ** (-below / 20.0)
    for i, e in enumerate(env):
        if e >= lim:
            return i * w / sr
    return 0.0


def section_gains():
    """Per section, a gain taking the score 85% of the way to its target (at most 14 dB), cross-faded at the joins."""
    x = mono(SCORE, 8000)
    out, t = [], 0.0
    for name, dur, _ in A.MUSIC_PLAN:
        seg = x[int(t * 8000):int((t + dur) * 8000)]
        rms = 20 * math.log10(math.sqrt(sum(v * v for v in seg) / max(1, len(seg))) / 32768 + 1e-9)
        out.append((t, t + dur, 0.85 * max(-30.0, min(14.0, TARGET[name] - rms))))
        t += dur
    terms = []
    for i, (a, b, g) in enumerate(out):
        a = -10.0 if i == 0 else a
        b = b + 10.0 if i == len(out) - 1 else b
        terms.append(f"{g:.2f}*min(clip((t-{a:.3f})/1.2+0.5,0,1),clip(({b:.3f}-t)/1.2+0.5,0,1))")
    return '+'.join(terms), out


def events():
    """The cue sheet, with each cue pointed at the recording it plays."""
    ev, breath_n = [], 0
    for e in ST.cues():
        name = e['name']
        if name == 'clock_tick':                              # one tick on each whole second: the clock's colon blinks with it
            s = math.ceil(e['t'])
            while s <= e['t'] + e['dur'] and s < DURATION - 0.3:
                ev.append(dict(t=float(s), file='clock_tick', level='clock_tick', db=e.get('db', 0.0) - (1.5 if s % 2 else 0.0)))
                s += 1
            continue
        d = dict(e)
        d['file'] = name
        d['level'] = name
        if name in ('press_hand', 'press_knee'):
            d['file'] = f"{name}_{e.get('take', 0)}"
        elif name == 'it_breath':
            d['file'] = f'it_breath_{breath_n % 3}'
            breath_n += 1
        elif name.startswith('floor_creak'):
            d['level'] = 'floor_creak'
        elif name in ('heartbeat_slow', 'heartbeat_fast', 'ear_ring'):
            continue                                          # (these are computed for the whole film at once: audio/synth.py)
        ev.append(d)
    for name in ('heartbeat', 'ring', 'weight'):
        ev.append(dict(t=0.0, file=name, level=name, ext='wav'))
    return sorted(ev, key=lambda k: k['t'])


def main():
    ev = events()
    solo = [a.split('=', 1)[1].split(',') for a in sys.argv[1:] if a.startswith('--solo=')]
    if solo:
        ev = [e for e in ev if e['level'] in solo[0]]
    env, gains = section_gains()
    print('score gains', ' '.join(f'{g:+.1f}' for a, b, g in gains))
    inputs = ['-i', SCORE]
    filters = ["[0:a]aformat=sample_rates=48000:channel_layouts=stereo,"
               f"volume='{0.0 if solo else 0.7}*pow(10,({env})/20)':eval=frame,afade=t=in:d=3.0,afade=t=out:st={CUT - 0.012:.3f}:d=0.012[m]"]
    labels = ['[m]']
    measured, starts = {}, {}
    for i, e in enumerate(ev, start=1):
        f = e['file']
        path = os.path.join(CACHE, f + '.' + e.get('ext', 'mp3'))
        if not os.path.exists(path):
            raise SystemExit(f'missing sound: {f}')
        lv = e['level']
        if f not in measured:
            measured[f] = stat(path, 'mean_volume' if lv in LEVEL_DB else 'max_volume', CLEAN.get(f))
        gain = (LEVEL_DB[lv] if lv in LEVEL_DB else PEAK_DB[lv]) - measured[f] + e.get('db', 0.0)
        inputs += (['-stream_loop', '8', '-i', path] if f in LOOPS else ['-i', path])
        chain = f'[{i}:a]aformat=sample_rates=48000:channel_layouts=stereo'
        if f in CLEAN:
            chain += ',' + CLEAN[f]
        if lv in PEAK_DB:                                     # a single sound starts where it starts, not where its file does
            if f not in starts:
                starts[f] = max(0.0, onset(path, 12.0 if lv in HITS else 26.0) - (0.012 if lv in HITS else 0.03))
            if starts[f] > 0.005:
                chain += f',atrim=start={starts[f]:.3f},asetpts=PTS-STARTPTS'
        dur = e.get('dur')
        if dur:
            fade = min(1.6, dur * 0.2) if (f in LOOPS or lv in LEVEL_DB) else 0.15
            chain += f',atrim=0:{dur + 0.2:.3f},afade=t=in:d={min(1.2, fade):.3f},afade=t=out:st={max(0.0, dur + 0.2 - fade):.3f}:d={fade:.3f}'
        pan = max(-1.0, min(1.0, e.get('pan', 0.0)))
        if abs(pan) > 0.01:
            a = (pan + 1.0) * math.pi / 4
            chain += f',pan=stereo|c0={math.cos(a) * math.sqrt(2):.3f}*c0|c1={math.sin(a) * math.sqrt(2):.3f}*c1'
        chain += f',volume={gain:.1f}dB'
        if e['t'] < CUT:                                      # everything that is sounding stops dead at the cut to black
            chain += f',afade=t=out:st={max(0.0, CUT - e["t"] - 0.012):.3f}:d=0.012'
        chain += f',adelay={max(0, int(round(e["t"] * 1000)))}:all=1[s{i}]'
        filters.append(chain)
        labels.append(f'[s{i}]')
    filters.append(''.join(labels) + f'amix=inputs={len(labels)}:normalize=0:dropout_transition=0,atrim=0:{DURATION}[out]')
    os.makedirs(os.path.join(ROOT, 'out'), exist_ok=True)
    graph = os.path.join(ROOT, 'out', 'mix_graph.txt')
    with open(graph, 'w') as fh:
        fh.write(';\n'.join(filters))
    raw = os.path.join(ROOT, 'out', 'mix_raw.wav')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error'] + inputs + ['-/filter_complex', graph, '-map', '[out]', '-ar', '48000', '-ac', '2',
                    '-c:a', 'pcm_f32le', raw], check=True)
    if solo:
        os.replace(raw, os.path.join(ROOT, 'out', 'solo.wav'))
        print('wrote out/solo.wav:', len(ev), 'sound events')
        return
    # master: one static gain to -20 LUFS (a quiet film, so that what is loud in it is loud), then a peak limiter
    meas = subprocess.run(['ffmpeg', '-hide_banner', '-i', raw, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
    integ = float([l for l in meas.splitlines() if l.strip().startswith('I:')][-1].split()[1])
    gain = -20.0 - integ
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', raw, '-af', f'volume={gain:.2f}dB,alimiter=limit=0.89:attack=1:release=60:level=disabled',
                    '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s24le', OUT], check=True)
    os.remove(raw)
    print('trimmed starts:', ' '.join(f'{k} {v:.2f}' for k, v in sorted(starts.items()) if v > 0.03))
    print('wrote', OUT, len(ev), 'sound events', f'(measured {integ:.1f} LUFS, gain {gain:+.1f} dB)')


if __name__ == '__main__':
    main()