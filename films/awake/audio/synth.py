#!/usr/bin/env python3
"""The sounds of awake that are computed, not recorded: your heart, the ringing in your ears, and the weight of what is
on the bed, as a note too low to hear so much as feel. All three follow the film's clock.

    python3 audio/synth.py        (any Python with numpy; Blender's will do)  ->  audio/cache/{heartbeat,ring,weight}.wav
"""
import math
import os
import sys
import wave
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from scene import story as ST  # noqa: E402

SR = 48000
CACHE = os.path.join(ROOT, 'audio', 'cache')
N = int(ST.DURATION * SR)
T = np.arange(N) / SR


def curve(keys, t):
    return np.interp(t, [k[0] for k in keys], [k[1] for k in keys])


def save(name, x):
    x = np.clip(x, -1.0, 1.0)
    x[int(ST.T_CUT * SR):] = 0.0                       # the cut to black is a cut to silence
    fade = int(0.006 * SR)
    k = int(ST.T_CUT * SR)
    x[k - fade:k] *= np.linspace(1.0, 0.0, fade)
    with wave.open(os.path.join(CACHE, name + '.wav'), 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((x * 32767.0).astype('<i2').tobytes())
    print(name, f'peak {20 * math.log10(max(1e-9, float(np.abs(x).max()))):.1f} dB', flush=True)


# ---- your heart: two low thumps a beat, faster and louder as it gets worse, loudest when you hold your breath
BPM = [(12.0, 70), (17.5, 84), (22.0, 88), (27.0, 104), (30.0, 116), (47.0, 126), (52.8, 134), (63.0, 140), (66.0, 138), (70.0, 112),
       (74.5, 92), (76.2, 108), (80.3, 138), (ST.T_CUT, 152)]
AMP = [(12.0, 0.0), (15.0, 0.22), (27.0, 0.40), (30.0, 0.55), (52.0, 0.80), (54.0, 0.92), (62.5, 0.95), (63.5, 1.0), (66.6, 1.0), (69.5, 0.70),
       (75.0, 0.32), (76.5, 0.55), (ST.T_CUT, 1.0)]


def thump(f0, f1, tau, n):
    t = np.arange(n) / SR
    ph = 2 * math.pi * (f1 * t + (f0 - f1) * tau * 0.6 * (1.0 - np.exp(-t / (tau * 0.6))))
    env = (1.0 - np.exp(-t / 0.004)) * np.exp(-t / tau)
    return np.sin(ph) * env


heart = np.zeros(N)
t = BPM[0][0]
rnd = np.random.default_rng(3)
while t < ST.T_CUT - 0.05:
    period = 60.0 / float(curve(BPM, t)) * (1.0 + 0.02 * rnd.standard_normal())
    a = float(curve(AMP, t))
    for dt, f0, f1, tau, k in ((0.0, 78.0, 44.0, 0.060, 1.0), (min(0.30, 0.34 * period), 96.0, 56.0, 0.042, 0.62)):
        i = int((t + dt) * SR)
        th = thump(f0, f1, tau, int(0.35 * SR)) * a * k
        heart[i:i + len(th)] += th[:max(0, N - i)]
    t += period
save('heartbeat', heart * 0.5)

# ---- the ringing in your ears: two high tones a little apart, that swell when it is on your chest
RING = [(13.6, 0.0), (20.0, 0.25), (27.0, 0.30), (50.0, 0.45), (54.0, 0.80), (63.0, 1.0), (66.3, 1.0), (69.5, 0.25), (72.0, 0.0),
        (76.0, 0.0), (80.0, 0.35), (ST.T_CUT, 0.9)]
ring = (np.sin(2 * math.pi * 7620.0 * T) + 0.8 * np.sin(2 * math.pi * 7741.0 * T) + 0.25 * np.sin(2 * math.pi * 11350.0 * T + 1.0))
ring *= curve(RING, T) * (1.0 + 0.15 * np.sin(2 * math.pi * 0.31 * T))
save('ring', ring * 0.03)

# ---- its weight: a note at the bottom of hearing, there for as long as it is on the bed with you
w = np.array([ST.weight(float(x))[0] + 0.8 * ST.chest_press(float(x)) for x in np.arange(0.0, ST.DURATION, 0.05)])
w = np.interp(T, np.arange(0.0, ST.DURATION, 0.05), w)
k = int(0.6 * SR)
w = np.convolve(w, np.ones(k) / k, mode='same')
under = np.where((T > 76.0) & (T < ST.T_CUT), np.interp(T, [76.0, 80.3, ST.T_CUT], [0.0, 0.5, 1.4]), 0.0)
near = np.interp(T, [ST.T_IN, ST.T_IN + 0.9, 27.2, 27.8], [0.0, 0.22, 0.30, 0.0])        # from the moment it stands in the doorway
weight = (np.sin(2 * math.pi * 31.0 * T) + 0.5 * np.sin(2 * math.pi * 46.5 * T + 0.7)) * (w + under + near) * (1.0 + 0.2 * np.sin(2 * math.pi * 0.17 * T))
save('weight', weight * 0.22)