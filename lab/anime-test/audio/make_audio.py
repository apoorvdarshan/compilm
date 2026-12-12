# The sound of the clip: the spoken line, and under it a quiet room tone and a low drone made here from numbers.
#
#   python3 audio/make_audio.py                 -> out/anime_test_mix.wav   (10 s, 48 kHz stereo, 24 bit)
#   python3 audio/make_audio.py --take=alt_celine
#
# Needs numpy and ffmpeg (to decode the mp3).  Nothing else: no samples, no downloaded sound.
# The line starts at 3.40 s; at 9.5 s the picture cuts to black and the sound stops with it.
import json
import os
import subprocess
import sys
import wave

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR = 48000
LENGTH = 10.0
VOICE_AT = 3.40
CUT = 9.5
PEAK_DB = -1.5            # ceiling of the finished mix (the brief asks for a peak below -1 dBFS)
VOICE_PEAK_DB = -4.0      # the voice on its own
TONE_RMS_DB = -50.0       # room tone
DRONE_RMS_DB = -30.0      # the drone at its loudest, just before the cut

args = dict(a.lstrip('-').split('=', 1) for a in sys.argv[1:] if '=' in a)
take = args.get('take', 'line')


def db(x):
    return 10.0 ** (x / 20.0)


def decode(path):
    """mp3 -> mono float samples at SR, through ffmpeg."""
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'],
                         check=True, capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)


def band_noise(n, lo, hi, seed):
    """Noise with a soft 1/f tilt between two frequencies, made by shaping a spectrum (fixed seed)."""
    rng = np.random.RandomState(seed)
    spec = np.fft.rfft(rng.standard_normal(n))
    f = np.fft.rfftfreq(n, 1.0 / SR)
    shape = np.zeros_like(f)
    ok = f > 1.0
    shape[ok] = 1.0 / np.sqrt(f[ok])
    shape *= 1.0 / (1.0 + (lo / np.maximum(f, 1e-3)) ** 4)          # high-pass
    shape *= 1.0 / (1.0 + (f / hi) ** 4)                            # low-pass
    x = np.fft.irfft(spec * shape, n)
    return x / np.sqrt(np.mean(x * x))


def smooth_gate(t, a, b):
    k = np.clip((t - a) / (b - a), 0.0, 1.0)
    return k * k * (3.0 - 2.0 * k)


n = int(SR * LENGTH)
t = np.arange(n) / SR

# ---- room tone: the air of an empty room at night, a little different in each ear
tone = np.stack([band_noise(n, 90.0, 5200.0, 11), band_noise(n, 90.0, 5200.0, 12)], axis=1)
tone = 0.75 * tone + 0.25 * tone[:, ::-1]                           # mostly, not entirely, uncorrelated
tone *= (1.0 + 0.12 * np.sin(2.0 * np.pi * t / 4.3))[:, None]
tone *= db(TONE_RMS_DB)

# ---- drone: two low tones a few cycles apart, their beat slower than a breath, and a thin cold partial above
#      that leans in as the clip goes on; it grows toward the cut
swell = 0.30 + 0.70 * smooth_gate(t, 0.5, CUT) ** 1.6
beat = 1.0 + 0.20 * np.sin(2.0 * np.pi * 0.21 * t)
low = (np.sin(2.0 * np.pi * 43.65 * t) + 0.8 * np.sin(2.0 * np.pi * 46.25 * t + 0.7)
       + 0.35 * np.sin(2.0 * np.pi * 87.3 * t + 1.9) + 0.18 * np.sin(2.0 * np.pi * 130.8 * t + 0.3))
cold = (np.sin(2.0 * np.pi * 311.1 * t) + np.sin(2.0 * np.pi * 329.6 * t + 1.1)) * 0.06 * smooth_gate(t, 5.9, CUT)
rumble = band_noise(n, 25.0, 70.0, 21) * 0.5
mono = (low * beat + cold + rumble) * swell
mono /= np.sqrt(np.mean(mono[int(8.5 * SR):int(CUT * SR)] ** 2))
drone = np.stack([mono, mono], axis=1) * db(DRONE_RMS_DB)
drone[:, 1] = np.roll(drone[:, 1], 37)                              # a hair of width

# ---- the voice, in the middle
v = decode(os.path.join(ROOT, 'voice', take + '.mp3'))
v = v / np.max(np.abs(v)) * db(VOICE_PEAK_DB)
i0 = int(round(VOICE_AT * SR))
voice = np.zeros((n, 2))
m = min(len(v), n - i0)
voice[i0:i0 + m, 0] = v[:m]
voice[i0:i0 + m, 1] = v[:m]

mix = tone + drone + voice
# in, and out: a short fade up at the start; at the cut the sound stops (5 ms, so that it does not click)
mix *= smooth_gate(t, 0.0, 0.25)[:, None]
mix *= (1.0 - smooth_gate(t, CUT - 0.005, CUT))[:, None]
mix[t >= CUT] = 0.0

# ---- ceiling: measure the true peak (4x oversampled) and bring the whole mix under it if needed
up = np.fft.irfft(np.concatenate([np.fft.rfft(mix[:, 0] + 0.0), np.zeros(n * 3 // 2)]), n * 4) * 4.0
up2 = np.fft.irfft(np.concatenate([np.fft.rfft(mix[:, 1] + 0.0), np.zeros(n * 3 // 2)]), n * 4) * 4.0
true_peak = max(np.max(np.abs(up)), np.max(np.abs(up2)))
if true_peak > db(PEAK_DB):
    mix *= db(PEAK_DB) / true_peak
    true_peak = db(PEAK_DB)

out = os.path.join(ROOT, 'out', f'anime_test_mix{"" if take == "line" else "_" + take}.wav')
os.makedirs(os.path.dirname(out), exist_ok=True)
pcm = np.clip(np.round(mix * (2 ** 23 - 1)), -(2 ** 23), 2 ** 23 - 1).astype(np.int32)
frames = bytearray()
b = pcm.astype('<i4').tobytes()
for i in range(0, len(b), 4):                                       # 32 bit -> packed 24 bit
    frames += b[i:i + 3]
with wave.open(out, 'wb') as w:
    w.setnchannels(2)
    w.setsampwidth(3)
    w.setframerate(SR)
    w.writeframes(bytes(frames))


def rms_db(x):
    return 20.0 * np.log10(max(np.sqrt(np.mean(x * x)), 1e-12))


seg = slice(i0, i0 + m)
report = dict(take=take, file=os.path.relpath(out, ROOT), seconds=LENGTH, sample_rate=SR,
              true_peak_dbfs=round(20.0 * np.log10(true_peak), 2),
              sample_peak_dbfs=round(20.0 * np.log10(np.max(np.abs(mix))), 2),
              voice_rms_dbfs=round(rms_db(voice[seg]), 1),
              bed_rms_dbfs_under_voice=round(rms_db((tone + drone)[seg]), 1),
              bed_rms_dbfs_before_cut=round(rms_db((tone + drone)[int(8.5 * SR):int(CUT * SR)]), 1),
              silence_after_cut=bool(np.all(mix[t >= CUT] == 0.0)))
print(json.dumps(report, indent=1))
with open(os.path.join(ROOT, 'out', 'audio_report.json'), 'w') as fh:
    json.dump(report, fh, indent=1)
