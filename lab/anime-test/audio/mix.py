# The sound of the colour clip: the spoken line (ElevenLabs, Eleven v4) over a room ambience and a tension riser
# (ElevenLabs sound effects).  Everything stops dead at the cut to black.
#
#   <python with numpy> audio/mix.py [--take=line_v4]      -> out/anime_test_mix.wav  (10 s, 48 kHz stereo, 24 bit)
#
# Needs numpy and ffmpeg.  The voice starts at VOICE_AT, the same number as in scene/acting.py.
import json
import os
import subprocess
import sys

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR, LENGTH, CUT = 48000, 10.0, 9.5
VOICE_AT = 3.10
VOICE_RMS_DB, VOICE_CEIL = -20.0, 0.70      # loudness of the speech itself; soft ceiling (about -3 dBFS)
AMB_RMS_DB = -38.0
RISER_GAIN_DB = -6.0
RISER_SWELL_END = 4.9                        # seconds into riser.mp3 where its swell is at its height (measured)
PEAK_DB = -1.5

args = dict(a.lstrip('-').split('=', 1) for a in sys.argv[1:] if '=' in a)
take = args.get('take', 'line_v4')


def db(x):
    return 10.0 ** (x / 20.0)


def decode(path, channels=2):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', str(channels), '-ar', str(SR), '-'],
                         check=True, capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64).reshape(-1, channels)


def rms(x):
    return float(np.sqrt(np.mean(x * x))) if len(x) else 0.0


n = int(SR * LENGTH)
mix = np.zeros((n, 2))
t = np.arange(n) / SR

# the room: there from the first frame
amb = decode(os.path.join(ROOT, 'audio', 'sfx', 'amb_room.mp3'))
amb = np.resize(amb, (n, 2)) * (db(AMB_RMS_DB) / max(rms(amb), 1e-9))
amb *= np.clip(t / 0.4, 0.0, 1.0)[:, None]
mix += amb

# the riser: its swell fills the last second and a half and is cut off with the picture
ris = decode(os.path.join(ROOT, 'audio', 'sfx', 'riser.mp3'))
ris = ris[:int(RISER_SWELL_END * SR)] * db(RISER_GAIN_DB)      # the height of the swell lands on the cut; its tail is dropped
start = int((CUT - len(ris) / SR) * SR)
a, b = max(start, 0), min(start + len(ris), n)
mix[a:b] += ris[a - start:b - start]

# her voice, in the middle
v = decode(os.path.join(ROOT, 'voice', take + '.mp3'), channels=1)[:, 0]
loud = v[np.abs(v) > 0.02 * np.abs(v).max()]
v = v * (db(VOICE_RMS_DB) / max(rms(loud), 1e-9))
v = np.tanh(v / VOICE_CEIL) * VOICE_CEIL
a = int(VOICE_AT * SR)
b = min(a + len(v), n)
mix[a:b] += v[:b - a, None]
voice_rms = rms(v[np.abs(v) > 0.02])

# the cut to black: silence, with a few milliseconds of fade so that it does not click
c = int(CUT * SR)
f = int(0.004 * SR)
mix[c - f:c] *= np.linspace(1.0, 0.0, f)[:, None]
mix[c:] = 0.0
peak = float(np.abs(mix).max())
if peak > db(PEAK_DB):
    mix *= db(PEAK_DB) / peak
out = os.path.join(ROOT, 'out', 'anime_test_mix.wav')
os.makedirs(os.path.dirname(out), exist_ok=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_s24le', out],
               input=mix.astype(np.float32).tobytes(), check=True)
bed = mix[int(1.0 * SR):int(3.0 * SR)]
print(json.dumps({'file': out, 'take': take, 'voice_at': VOICE_AT, 'voice_ends': round(VOICE_AT + len(v) / SR, 2),
                  'peak_dbfs': round(20 * np.log10(max(float(np.abs(mix).max()), 1e-9)), 2),
                  'voice_rms_dbfs': round(20 * np.log10(max(voice_rms, 1e-9)), 1),
                  'room_rms_dbfs_before_voice': round(20 * np.log10(max(rms(bed), 1e-9)), 1),
                  'last_second_before_cut_rms_dbfs': round(20 * np.log10(max(rms(mix[c - SR:c]), 1e-9)), 1)}, indent=1))
