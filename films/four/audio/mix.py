# four: the sound.  Five spoken lines (ElevenLabs Eleven v4, Japanese), a lift, its doors and what waits outside
# (ElevenLabs sound effects), placed on the film's own clock (scene/story.py) and mixed with numpy.
#
#   <python with numpy> audio/mix.py        -> out/four_mix.wav (60 s, 48 kHz stereo, 24 bit)      needs ffmpeg
#
# Nothing is placed by ear: each effect is trimmed to its first sound, or lined up on its loudest moment.
import importlib.util
import json
import os
import subprocess
import sys
import types

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
pkg = types.ModuleType('scene'); pkg.__path__ = [os.path.join(ROOT, 'scene')]; sys.modules['scene'] = pkg
lift = types.ModuleType('scene.lift'); lift.BACK_Y, lift.DISPLAY = 0.55, (0.60, 0.17); sys.modules['scene.lift'] = lift
for name in ('lipsync', 'story'):
    spec = importlib.util.spec_from_file_location('scene.' + name, os.path.join(ROOT, 'scene', name + '.py'))
    mod = importlib.util.module_from_spec(spec); sys.modules['scene.' + name] = mod; spec.loader.exec_module(mod)
S = sys.modules['scene.story']
SR = 48000
N = int(S.LENGTH * SR)
CUT = 58.4                      # the picture goes black
PEAK_DB = -1.5


def db(x):
    return 10.0 ** (x / 20.0)


def dbfs(x):
    return round(20.0 * np.log10(max(float(x), 1e-9)), 1)


def decode(path, channels=2):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', str(channels), '-ar', str(SR), '-'],
                         check=True, capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64).reshape(-1, channels)


def sfx(name):
    return decode(os.path.join(ROOT, 'audio', 'sfx', name + '.mp3'))


def rms(x):
    return float(np.sqrt(np.mean(x * x))) if len(x) else 0.0


def env(x, win=0.02):
    w = max(1, int(win * SR))
    m = np.abs(x).max(axis=1)
    return np.convolve(m, np.ones(w) / w, mode='same')


def onset(x, rel=0.06):
    e = env(x)
    return int(np.argmax(e > rel * e.max()))


def loudest(x):
    return int(np.argmax(env(x, 0.05)))


def trimmed(x):
    return x[max(0, onset(x) - int(0.01 * SR)):]


def to_rms(x, level_db):
    loud = x[np.abs(x).max(axis=1) > 0.05 * np.abs(x).max()]
    return x * (db(level_db) / max(rms(loud), 1e-9))


def to_peak(x, level_db):
    return x * (db(level_db) / max(np.abs(x).max(), 1e-9))


def fade(x, a=0.0, b=0.0):
    x = x.copy()
    if a > 0:
        n = min(len(x), int(a * SR)); x[:n] *= np.linspace(0.0, 1.0, n)[:, None]
    if b > 0:
        n = min(len(x), int(b * SR)); x[-n:] *= np.linspace(1.0, 0.0, n)[:, None]
    return x


def looped(x, seconds, cross=1.0):
    """x repeated to a length, each repeat cross-faded into the next."""
    c = int(cross * SR)
    out = np.zeros((int(seconds * SR) + len(x), 2))
    pos = 0
    while pos < seconds * SR:
        out[pos:pos + len(x)] += fade(x, cross, cross)
        pos += len(x) - c
    return out[:int(seconds * SR)]


def corridor(x):
    """A voice from out in the dark corridor: duller, with the hall answering it."""
    spec = np.fft.rfft(x, axis=0)
    f = np.fft.rfftfreq(len(x), 1.0 / SR)
    spec *= (1.0 / (1.0 + (f / 2600.0) ** 4))[:, None]
    dry = np.fft.irfft(spec, n=len(x), axis=0)
    out = np.zeros((len(x) + int(0.6 * SR), 2))
    for delay, g in ((0.0, 1.0), (0.047, 0.42), (0.113, 0.28), (0.231, 0.16), (0.37, 0.09)):
        a = int(delay * SR)
        out[a:a + len(x)] += dry * g
    return out


mix = np.zeros((N, 2))
log = []


def place(x, at, label):
    a = int(round(at * SR))
    if a < 0:
        x, a = x[-a:], 0
    b = min(a + len(x), N)
    if b > a:
        mix[a:b] += x[:b - a]
    log.append((round(at, 2), round(at + len(x) / SR, 2), label))


# the lift on its way up: it hums until it stops at four; the lamp's stutter at 13 s takes the hum down with it
hum = looped(to_rms(sfx('hum'), -31.0), 27.6)
t = np.arange(len(hum)) / SR
hum *= (1.0 - 0.45 * np.clip((t - 12.9) / 0.6, 0.0, 1.0))[:, None]
place(fade(hum, 0.5, 0.5), 0.0, 'lift hum')
# stopped at four with the doors shut again: the lift is not dead, only very quiet
place(fade(looped(to_rms(sfx('hum'), -41.0), CUT - 47.7), 0.8, 0.01), 47.7, 'the lift, stopped')
for at, d in S.DIGITS[1:3]:
    x = to_peak(trimmed(sfx('tick')), -17.0)
    place(x[:int(0.6 * SR)], at, 'display ' + d)
place(to_peak(trimmed(sfx('ding')), -9.0), S.DIGITS[3][0] + 0.02, 'arrival chime')
place(fade(to_rms(trimmed(sfx('doors_open')), -23.0), 0.0, 0.3), S.OPEN_A, 'doors open')
# what is outside: a cold drone for as long as the doors are open, and again, lower, once she is not alone
drone = to_rms(sfx('drone'), -27.0)
place(fade(looped(drone, S.SHUT_B - S.OPEN_A - 0.1), 1.6, 0.35), S.OPEN_A + 0.2, 'corridor drone')
place(fade(looped(drone, CUT - 51.9), 0.4, 0.01) * db(-5.0), 51.9, 'drone, low')
close = to_peak(sfx('doors_close'), -5.0)
place(close, S.SHUT_B - loudest(close) / SR, 'doors shut (thud on %.1f s)' % S.SHUT_B)
clicks = to_peak(trimmed(sfx('clicks')), -10.0)
place(clicks[:int(2.2 * SR)], 37.45, 'button clicks')
fl = trimmed(sfx('flicker'))
place(fade(to_peak(fl[:int(0.42 * SR)], -16.0), 0.0, 0.05), 13.05, 'lamp stutters')
place(fade(to_peak(fl[:int(0.60 * SR)], -11.0), 0.0, 0.05), 47.85, 'lamp fails')
place(fade(to_peak(fl[int(0.3 * SR):int(0.66 * SR)], -11.0), 0.0, 0.04), 51.55, 'lamp fails again')
st = trimmed(sfx('sting'))
place(fade(to_peak(st, -5.0), 0.0, 0.4), 52.95, 'sting: she sees the other one')
ris = sfx('riser')[:int(4.9 * SR)]
place(to_peak(ris, -6.5), CUT - len(ris) / SR, 'swell into the cut')

# the voices
for name, start, who, english in S.LINES:
    v = decode(os.path.join(ROOT, 'voice', name + '.mp3'))
    if name in ('v1', 'v2'):
        v = corridor(to_rms(v, -19.0))
    else:
        v = to_rms(v, -20.0 if name != 'g1' else -22.0)
    v = np.tanh(v / 0.72) * 0.72
    place(v, start, 'voice %s (%s): %s' % (name, who, english))

# black: everything stops; one breath in the dark
c = int(CUT * SR)
f = int(0.004 * SR)
mix[c - f:c] *= np.linspace(1.0, 0.0, f)[:, None]
mix[c:] = 0.0
place(fade(to_peak(trimmed(sfx('gasp')), -9.0)[:int(1.0 * SR)], 0.0, 0.2), 58.95, 'one breath')
peak = float(np.abs(mix).max())
if peak > db(PEAK_DB):
    mix *= db(PEAK_DB) / peak
out = os.path.join(ROOT, 'out', 'four_mix.wav')
os.makedirs(os.path.dirname(out), exist_ok=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_s24le', out],
               input=mix.astype(np.float32).tobytes(), check=True)
for a, b, label in sorted(log):
    print('%6.2f - %6.2f  %s' % (a, b, label))
print('per 2 s (dB RMS):', ' '.join('%d:%.0f' % (i * 2, dbfs(rms(mix[i * 2 * SR:(i + 1) * 2 * SR]))) for i in range(30)))
print(json.dumps({'file': out, 'peak_dbfs': dbfs(np.abs(mix).max()), 'gain_applied_db': round(20 * np.log10(min(1.0, db(PEAK_DB) / peak)), 1)}))
