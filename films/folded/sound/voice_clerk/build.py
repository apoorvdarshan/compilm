# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "scipy", "soundfile"]
# ///
"""FOLDED | the clerk's voice. Cuts the picks from raw/, levels them, writes timing.json and a film-length stem.

  uv run sound/voice_clerk/build.py        (from films/folded)

Picks are dry, mono, 48 kHz, 24-bit, peak -6 dBFS, and start within 20 ms of the file start, so they can be hung on a frame as they are.
clerk_stem.wav holds all seven at the frames and levels written in timing.json (dry, exactly 1062 frames)."""
import json, subprocess
from fractions import Fraction
from pathlib import Path
import numpy as np, soundfile as sf
from scipy import signal

HERE = Path(__file__).resolve().parent
SR, FPS = 48000, 24
db = lambda v: 20 * np.log10(np.maximum(1e-10, v))
lin = lambda d: 10 ** (np.asarray(d, float) / 20)


def raw(name, a, b, hp=100):
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", str(HERE / "raw" / f"{name}.mp3"), "-ac", "1", "-ar", str(SR), "-af", f"aresample={SR}:filter_size=128:phase_shift=12:cutoff=0.97",
                        "-f", "f32le", "-"], capture_output=True, check=True)
    x = np.frombuffer(r.stdout, np.float32).astype(float)
    x = signal.sosfiltfilt(signal.butter(4, hp, "high", fs=SR, output="sos"), x)      # rumble and DC out, no phase shift
    return x[int(a * SR):int(b * SR)].copy()


def fade(x, i, o):
    """Raised-cosine fades, in milliseconds."""
    i, o = int(i * SR / 1000), int(o * SR / 1000)
    if i: x[:i] *= .5 - .5 * np.cos(np.pi * np.arange(i) / i)
    if o: x[-o:] *= .5 + .5 * np.cos(np.pi * np.arange(1, o + 1) / o)
    return x


def ride(x, *pts):
    """A fader moved by hand: (seconds, dB) points."""
    t, g = zip(*pts)
    return x * lin(np.interp(np.arange(len(x)) / SR, t, g))


def gate(x, thr, ratio=2.2, most=24):
    """Soft downward expander: hiss between the breaths sinks, the breaths keep their shape."""
    e = db(np.sqrt(signal.sosfiltfilt(signal.butter(2, 18, fs=SR, output="sos"), x ** 2).clip(1e-12)))
    return x * lin(-np.clip((thr - e) * (ratio - 1), 0, most))


def pitch(x, f):
    """Play it f times faster (and higher), like tape."""
    q = Fraction(f).limit_denominator(60)
    return signal.resample_poly(x, q.denominator, q.numerator)


def tame(x, k=.5):
    """Round off lone spikes (lip clicks) above k of the peak; the breath under them is untouched."""
    t = k * abs(x).max(); a = abs(x)
    return np.where(a > t, np.sign(x) * (t + .25 * t * np.tanh((a - t) / (.25 * t))), x)


def lay(length, *parts):
    y = np.zeros(int(length * SR))
    for at, x in parts:
        i = int(at * SR); x = x[:len(y) - i]; y[i:i + len(x)] += x
    return y


def kweight(x):
    shelf = ([1.53512485958697, -2.69169618940638, 1.19839281085285], [1., -1.69065929318241, .73248077421585])
    high = ([1., -2., 1.], [1., -1.99004745483398, .99007225036621])
    return signal.lfilter(*high, signal.lfilter(*shelf, x))


def loud(x):
    """Loudest 200 ms, K-weighted, LUFS as a mono sound sent to both speakers: the same ruler as sound/mix.py."""
    n = int(.2 * SR); p = np.convolve(np.pad(2 * kweight(x) ** 2, n), np.ones(n) / n, "same")
    return -.691 + 10 * np.log10(p.max())


# ---------------------------------------------------------------------------------------------------------------- the picks
def eh():                       # one take: low dip, then the question rises and thins out into breath
    return fade(raw("e3_sara_s5", 5.70, 6.38, hp=110), 25, 100)

def curious():
    return fade(raw("b1_sara", .07, 1.0), 30, 220)

def held():                     # breath in, the throat shuts, nothing comes out
    a = fade(ride(raw("b8_sara", 11.73, 12.40), (0, 0), (.33, 0), (.67, 4)), 40, 45)
    tick = fade(raw("b6_sara", 9.15, 9.235), 4, 25)
    tick *= lin(-18) * abs(a).max() / abs(tick).max()
    return lay(.79, (0, a), (.70, tick))

def sharp():                    # 15 % faster than spoken, so it is quicker and smaller
    return pitch(fade(raw("b3_sara", 2.26, 2.80), 15, 45), 1.15)

def shaking():                  # first gap long enough to stop in: see `gaps` in timing.json
    x = gate(raw("b3_sara", 3.37, 5.90), -57)
    return fade(tame(ride(x, (0, -1), (1.6, 2), (2.5, 0)), .42), 25, 40)

def crying():                   # shivering breath, then one small whimper on the tear; lowered to sit with her speaking voice
    x = raw("x5_crying", 2.70, 4.55)
    return pitch(fade(ride(x, (0, 2), (1.05, 2), (1.12, -16), (1.30, -9), (1.50, -7), (1.85, -8)), 20, 220), .88)

def last():                     # keeps rising and is shut off in the middle of the air
    x = raw("b8_sara", .06, .06 + 44 / FPS)        # exactly 44 frames
    x = ride(x, (0, -1), (.9, 1), (1.45, 2), (44 / FPS, 6))
    return fade(x, 40, 1.5)


ALTS = {
    "alt_eh_longer": lambda: fade(raw("e3_sara", 5.355, 6.33, hp=110), 25, 120),
    "alt_breath_sharp_slower": lambda: fade(raw("b3_sara", 2.24, 2.83), 20, 50),
    "alt_breath_crying_voice_only": lambda: fade(raw("b4_sara", 3.74, 6.85), 20, 60),
    "alt_breath_shaking_fast": lambda: fade(raw("x4_shaking", 0, 4.6), 15, 300),
}
# name: (maker, film frame of the file's first sample, level in LUFS of its loudest 200 ms, stop frame in the stem or None, what it is for)
PICKS = {
    "pick_breath_curious": (curious, 64, -30, None, "s02: soft breath in through the nose as her eyes come up from the packet"),
    "pick_breath_held": (held, 167, -29, None, "s03 into s04: after the first flap lifts she breathes in and the throat shuts just before the first unfold (frame 188); no breath out"),
    "pick_breath_sharp": (sharp, 290, -23, None, "s06: one short gasp in, air only, as the air is pulled"),
    "pick_eh": (eh, 318, -20, None, "s06, end: え……？ quiet disbelief: dips, rises, thins into breath; gone by the cut at 336"),
    "pick_breath_shaking": (shaking, 600, -26, 641, "s10: panicked breathing under the wrong folds; stop it in the gap when his hand closes on her wrist (frame 641), then silence through s11"),
    "pick_breath_crying": (crying, 741, -26, None, "s12: shivering breath while the crease runs down, one tiny whimper as the tear leaves (about 772), gone by the cut"),
    "pick_breath_last": (last, 838, -22, None, "s13: climbs under the last folds and is cut dead when she is one square (882). Hang the END of the file on that fold"),
}

MOUTH = [{"frame": 316, "mouth": "lips part"}, {"frame": 318, "mouth": "small e, voice starts"}, {"frame": 323, "mouth": "widest, pitch starts to rise"},
         {"frame": 326, "mouth": "voice gone, breath only, closing by half"}, {"frame": 333, "mouth": "silent, lips stay parted"}]

if __name__ == "__main__":
    out = {"fps": FPS, "sr": SR, "voice": "Sara - Professional JP/EN Bilingual (Eleven v4)", "about": "start_frame = film frame of the file's first sample; "
           "mouth_eh is in film frames; t = seconds inside the file; loud = suggested level, loudest 200 ms K-weighted (same ruler as sound/mix.py); "
           "file_loud = what the file measures now", "picks": {}}
    stem = np.zeros(1062 * SR // FPS)
    for name, (make, frame, level, stop, why) in PICKS.items():
        x = make(); x *= lin(-6) / abs(x).max()
        sf.write(HERE / f"{name}.wav", x, SR, subtype="PCM_24")
        h = SR // 100; n = len(x) // h; e = db(np.sqrt((x[:n * h].reshape(n, h) ** 2).mean(1)))
        on = e > e.max() - 32                                                          # parts you can hear, gaps under 40 ms joined
        seg = []
        for i in np.flatnonzero(on):
            if seg and i - seg[-1][1] <= 4: seg[-1][1] = i
            else: seg.append([i, i])
        seg = [[float(round(a / 100, 2)), float(round((b + 1) / 100, 2))] for a, b in seg if b - a >= 2]
        d = {"file": f"{name}.wav", "for": why, "start_frame": frame, "end_frame": round(frame + len(x) / SR * FPS, 1), "len_s": round(len(x) / SR, 3),
             "loud": level, "file_loud": float(round(loud(x), 1)), "gain_db": float(round(level - loud(x), 1)), "sounding_t": seg}
        if stop: d["stop_frame"] = stop
        out["picks"][name] = d
        y = x * lin(level - loud(x))
        if stop:
            y = fade(y[:int((stop - frame) / FPS * SR)], 0, 30)
        i = frame * SR // FPS; stem[i:i + len(y)] += y
        print(f"{name:22s} {len(x)/SR:5.2f}s  frames {frame}-{d['end_frame']}  file {d['file_loud']:6.1f} LUFS  -> {level}  sounding {seg}")
    out["mouth_eh"] = MOUTH
    (HERE / "timing.json").write_text(json.dumps(out, ensure_ascii=False, indent=1))
    sf.write(HERE / "clerk_stem.wav", stem, SR, subtype="PCM_24")
    print(f"stem {len(stem)/SR:.3f}s peak {db(abs(stem).max()):.1f} dBFS")
    for name, make in ALTS.items():
        x = make(); x *= lin(-6) / abs(x).max(); sf.write(HERE / f"{name}.wav", x, SR, subtype="PCM_24")
        print(f"{name:26s} {len(x)/SR:5.2f}s  {loud(x):6.1f} LUFS")
