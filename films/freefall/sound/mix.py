# /// script
# requires-python = ">=3.12"
# dependencies = ["numpy==2.5.5", "scipy==1.18.1", "soundfile==0.14.0", "pyloudnorm==0.2.0"]
# ///
"""Picture mix of the orchestra and the stereo effects, in seconds from frame zero."""
from pathlib import Path

import numpy as np
import pyloudnorm
import soundfile as sf
from scipy import ndimage, signal
from scipy.interpolate import PchipInterpolator

OUT = Path(__file__).resolve().parents[1] / 'out'
RATE = 48000
SAMPLES = 60 * RATE


def gain(db):
    return 10 ** (db / 20)


def ride(stem, moves):
    audio, rate = sf.read(OUT / f'{stem}.wav', always_2d=True)
    if rate != RATE or audio.shape != (SAMPLES, 2) or not np.isfinite(audio).all():
        raise ValueError(f'{stem} must contain exactly 60 seconds of 48 kHz stereo')
    fader = PchipInterpolator(*zip(*moves))
    return audio * gain(fader(np.arange(SAMPLES) / RATE))[:, None]


def peaks(audio):
    # Catch inter-sample peaks, keeping left and right on the same gain curve.
    def envelope(channel):
        oversampled = signal.resample_poly(channel, 4, 1)
        return abs(oversampled).reshape(-1, 4).max(axis=1)
    return np.maximum(*(envelope(ch) for ch in audio.T))


def master():
    score = ride('music', [
        (0, -.6), (.24, -1.5), (1.16, -.5), (1.85, -1.2), (2.24, .1),
        (3.3, -.3), (3.73, -.8), (4.75, -1.2), (5.24, -.6), (6, .5),
        (7.11, -.4), (8, -.3), (8.63, -.9), (9.53, 0), (11.6, -.8),
        (12.71, -1.3), (13.32, -.6), (14.23, -.9), (14.79, -1.7),
        (15.57, -.5), (16.52, -.3), (17.75, .4), (18.65, -.2), (19.55, .3),
        (21, 0), (22, .4), (23.5, 0), (23.89, -1), (26.44, -1.2), (26.9, -.1),
        (27.55, -.8), (28, .2), (29.15, .4), (29.47, -1), (30.1, 0),
        (31.14, -1.7), (31.92, -.8), (32.7, .2), (34.68, .6), (35.56, -1.4),
        (36.24, -.8), (36.75, .4), (37.46, -.6), (38.8, .3), (41.64, .3),
        (42.35, -.5), (43.08, .5), (44.48, .8), (45, -.7), (45.91, -.85),
        (46.48, .3), (47.18, -.5), (48.17, .8), (49.97, .9), (50.96, -.5),
        (51.67, -.8), (52.94, -.7), (53.56, 0), (54.97, -.7), (55.45, -.2),
        (56.25, 0), (57.07, -.6), (57.94, .65), (58.91, 1.15), (60, .5),
    ])
    effects = ride('sfx', [
        (0, 0), (.45, 1.2), (1.89, .9), (2.24, -.8), (3.3, 1), (4.45, 1),
        (5.05, -.55), (5.32, .6), (6.1, -1), (7.21, .6), (8.1, .4),
        (8.64, -1.7), (9.33, -1.5), (10.18, .65), (11.5, -.7), (12.7, .25),
        (13.36, -1), (14.18, .25), (14.89, 1.25), (16.4, .55), (17.4, 1),
        (18.36, -.9), (18.65, -1.95), (19.36, -1), (20.15, .55), (21, -.6),
        # Lift the glass ring and the little bites between the loud crunches.
        (21.97, 0), (22.69, 2.9), (23.18, 1.7), (23.9, .5), (24.5, 1.38),
        (26.64, 1.42), (26.9, -.65), (27.56, .46), (28.55, -1.2),
        (29.17, -1.25), (29.42, 1.75), (30.32, .4), (31.19, 1.7),
        (31.86, .6), (32.52, -1.74), (33.25, -1.4), (34.11, -.6),
        (35.55, .74), (36.21, .85), (36.8, -.55), (37.38, .36),
        # Leave the fast descent to the orchestra once the pair start screaming.
        (37.88, -2.2), (38.95, -2.4), (39.36, -1.2), (41.2, -.48),
        (41.8, 0), (42.35, -1.7), (43.05, -1.12), (44.22, -1),
        (44.9, 1.04), (45.9, 1.43), (46.54, -.6), (47.14, 1.18),
        (47.86, .95), (48.37, -1), (50.2, -.6), (50.95, .62), (51.4, .2),
        (51.8, 1.2), (52.94, 1.4), (54.25, .9), (55.1, .45), (55.45, -1.7),
        (55.92, -.6), (56.52, .35), (56.98, -.85), (57.87, -.5), (60, 0),
    ])
    mix = effects + score
    meter = pyloudnorm.Meter(RATE)
    mix *= gain(-14.6 - meter.integrated_loudness(mix))

    # A short, linked look-ahead limiter. Smooth only the control signal:
    # the samples and the rests on either side of the chirp stay in sync.
    top = ndimage.maximum_filter1d(peaks(mix), size=1153)
    reduction = np.minimum(1, gain(-1.65) / np.maximum(top, 1e-8))
    for width in [673, 385]:
        reduction = ndimage.uniform_filter1d(reduction, width)
    mix *= reduction[:, None]
    lufs = meter.integrated_loudness(mix)
    peak = 20 * np.log10(peaks(mix).max())
    print(f'{lufs:.2f} LUFS, {peak:.2f} dBTP, limited {100*np.mean(reduction < .999):.2f}%')
    if not (-15.15 < lufs < -14.35 and peak < -1.5):
        raise ValueError('Check stem levels and true peak')
    sf.write(OUT / 'mix.wav', mix, RATE, subtype='PCM_24')


if __name__ == '__main__':
    master()
