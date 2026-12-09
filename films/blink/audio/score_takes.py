#!/usr/bin/env python3
"""Generate alternative takes of the score and keep the one whose loudness curve best fits the picture."""
import json, math, os, struct, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_audio as A

NEG = A.MUSIC_NEG + ['loud drums', 'distorted']
PLAN = [  # (section, seconds, styles, target RMS dB)
    ('Intro', 10.5, A.MUSIC_STYLES + ['very quiet', 'solo felt piano', 'lonely late night', 'sparse notes', 'intimate'], -36),
    ('Awakening', 7.9, ['quiet', 'curious', 'tiptoeing pizzicato strings', 'celesta sparkles', 'playful wonder'], -33),
    ('Mischief', 8.6, ['medium volume', 'bouncy pizzicato', 'glockenspiel', 'light clarinet', 'playful and cute'], -29),
    ('Uh-oh', 4.6, ['near silence', 'one soft held note', 'comedic pause', 'very quiet'], -46),
    ('Climb', 8.9, ['strings building from quiet to strong', 'rising hopeful melody', 'gentle timpani'], -27),
    ('Threshold', 4.5, ['quiet', 'suspense', 'held high strings', 'breath before a leap'], -36),
    ('Flight', 15.0, ['loud', 'soaring full orchestra', 'sweeping strings', 'french horns', 'joyful', 'triumphant'], -18),
    ('Dawn', 3.0, ['sudden quiet', 'shimmering strings', 'awe', 'sunrise'], -32),
    ('Race home', 6.2, ['loud', 'urgent', 'fast string ostinato', 'ticking clock', 'driving'], -20),
    ('Home', 9.4, ['very quiet', 'solo piano', 'reprise of the opening theme', 'tender', 'warm', 'resolution'], -34),
    ('Title', 5.4, ['very quiet', 'soft final piano chord with celesta', 'fade out to silence'], -42),
]


def rms_profile(path):
    raw = path + '.raw'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', path, '-ac', '1', '-ar', '8000', '-f', 's16le', raw], check=True)
    d = open(raw, 'rb').read()
    os.remove(raw)
    s = struct.unpack('<%dh' % (len(d) // 2), d)
    return [s[i:i + 8000] for i in range(0, len(s), 8000)]


def score(path):
    secs = rms_profile(path)
    err, t = 0.0, 0.0
    for name, dur, _, target in PLAN:
        a, b = int(t), int(t + dur)
        vals = []
        for seg in secs[a:b]:
            r = math.sqrt(sum(x * x for x in seg) / max(1, len(seg))) / 32768 + 1e-9
            vals.append(20 * math.log10(r))
        if vals:
            m = sum(vals) / len(vals)
            err += (m - target) ** 2 * dur
        t += dur
    return math.sqrt(err / t)


def take(i):
    out = os.path.join(A.CACHE, f'score_take{i}.mp3')
    if not os.path.exists(out):
        chunks = [{'text': f'[{n}]', 'duration_ms': int(round(d * 1000)), 'positive_styles': st, 'negative_styles': NEG,
                   'context_adherence': 'medium' if n in ('Uh-oh', 'Dawn', 'Home', 'Threshold') else 'high'} for n, d, st, _ in PLAN]
        body = {'composition_plan': {'chunks': chunks}, 'model_id': 'music_v2_5', 'seed': 1000 + i}
        print('composing take', i, flush=True)
        A.post('/v1/music', body, out, '?output_format=mp3_44100_192')
    return out


if __name__ == '__main__':
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 2
    results = [('score.mp3', score(os.path.join(A.CACHE, 'score.mp3')))]
    for i in range(1, n + 1):
        p = take(i)
        results.append((os.path.basename(p), score(p)))
    for name, e in sorted(results, key=lambda r: r[1]):
        print(f'{name}: loudness-curve error {e:.1f} dB')
