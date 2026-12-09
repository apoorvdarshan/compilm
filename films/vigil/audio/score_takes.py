#!/usr/bin/env python3
"""Generate alternative takes of a version's score and keep the one whose loudness follows the picture best.

    ELEVEN_KEY_FILE=/path/to/key python3 audio/score_takes.py v6 2     # the existing score plus 2 new takes
Each section has a target loudness (RMS dB): near silence before the visor lights, full force in the battle,
quiet at dawn. The take with the smallest error (weighted by section length) becomes score_<version>.mp3.
"""
import math
import os
import shutil
import struct
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_audio as A  # noqa: E402

TARGET = {
    'The void': -38, 'The fleet': -28, 'The forge-ship': -24, 'Embers': -38, 'The hall': -30, 'Forging': -22, 'The crown': -18,
    'Silence': -42, 'Awakening': -16, 'The ranks': -36, 'The march': -17, 'The horde': -16, 'The host': -18, 'Strapped in': -28, 'Release': -22, 'The rain': -16, 'Descent': -17, 'Impact': -22, 'Ashes': -36, 'The step': -26,
    'The horizon': -18, 'Brothers': -24, 'The line': -24, 'Blades': -21, 'The machines': -19, 'Charge': -16, 'Battle': -15,
    'Last stand': -15, 'Dawn': -34, 'Vigil': -38, 'Rise': -30, 'The standard': -24, 'The line endures': -18, 'Nightfall': -30, 'The watch': -16, 'Title': -36,
}


def rms_seconds(path):
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', path, '-ac', '1', '-ar', '8000', '-f', 's16le', '-'], capture_output=True).stdout
    s = struct.unpack('<%dh' % (len(raw) // 2), raw)
    return [20 * math.log10(math.sqrt(sum(x * x for x in s[i:i + 8000]) / 8000) / 32768 + 1e-9) for i in range(0, len(s) - 7999, 8000)]


def error(path, plan):
    secs = rms_seconds(path)
    err, t = 0.0, 0.0
    for name, dur, _ in plan:
        vals = secs[int(t):int(t + dur)]
        if vals:
            m = sum(vals) / len(vals)
            err += (m - TARGET.get(name, -24)) ** 2 * dur
        t += dur
    return math.sqrt(err / t)


def take(version, i, plan):
    out = os.path.join(A.CACHE, f'score_{version}_take{i}.mp3')
    if not os.path.exists(out):
        chunks = [{'text': f'[{n}]', 'duration_ms': int(round(d * 1000)), 'positive_styles': st, 'negative_styles': A.MUSIC_NEG,
                   'context_adherence': 'high'} for n, d, st in plan]
        body = {'composition_plan': {'chunks': chunks}, 'model_id': 'music_v2_5', 'seed': 1000 + i}
        print('composing take', i, flush=True)
        A.post('/v1/music', body, out, '?output_format=mp3_44100_192')
    return out


if __name__ == '__main__':
    version = sys.argv[1]
    n = int(sys.argv[2]) if len(sys.argv) > 2 else 2
    plan = A.MUSIC_PLANS[version]
    base = os.path.join(A.CACHE, f'score_{version}.mp3')
    first = os.path.join(A.CACHE, f'score_{version}_take0.mp3')
    if not os.path.exists(first):
        shutil.copy(base, first)
    results = [(first, error(first, plan))]
    for i in range(1, n + 1):
        p = take(version, i, plan)
        results.append((p, error(p, plan)))
    results.sort(key=lambda r: r[1])
    for p, e in results:
        print(f'{os.path.basename(p)}: loudness error {e:.1f} dB')
    shutil.copy(results[0][0], base)
    print('using', os.path.basename(results[0][0]))
