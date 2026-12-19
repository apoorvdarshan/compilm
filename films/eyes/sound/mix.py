# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy==2.5.5", "scipy==1.18.1", "soundfile==0.14.0", "pyloudnorm==0.2.0"]
# ///
"""EYES | the final mix. Run `uv run sound/mix.py` from the film folder, after foley.py.

Reads out/sfx.wav and, when it is there, out/score.wav (the music), and writes
out/mix.wav: 48 kHz, 24-bit stereo, 46 s, about -14 LUFS, true peak under -1 dBTP,
digital silence in the black and after the last frame. Then it measures both files
and writes out/sound/report.txt and two spectrograms. No playback.
"""
import json
import shutil
import subprocess
import sys
from pathlib import Path

import numpy as np
import pyloudnorm
import soundfile as sf
from scipy import ndimage, signal
from scipy.interpolate import PchipInterpolator

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'out'
RATE = 48000
CLOCK = json.loads(subprocess.run(['node', 'tools/beats.mjs'], capture_output=True,
                                  text=True, check=True, cwd=ROOT).stdout)
B, HEART, DUR = CLOCK['beats'], CLOCK['heartbeats'], CLOCK['duration']
CUT = {shot['name']: shot['t0'] for shot in CLOCK['shots']}
SAMPLES = round(DUR * RATE)
T = np.arange(SAMPLES) / RATE
LUFS, CEILING = -14.0, -1.2            # aim; the ceiling leaves a little under -1 dBTP
MUSIC_UNDER = 3.0                      # the score sits this many LU under the effects
SILENT = ((T >= B['silence']) & (T < B['herEyeOpens'])) | (T >= B['end'])


def gain(db):
    return 10 ** (db / 20)


def db(x):
    return 20 * np.log10(np.maximum(1e-10, x))


def load(stem):
    audio, rate = sf.read(OUT / f'{stem}.wav', always_2d=True)
    if rate != RATE or audio.shape != (SAMPLES, 2) or not np.isfinite(audio).all():
        raise ValueError(f'{stem}.wav must be exactly {DUR} s of 48 kHz stereo, got {audio.shape} at {rate}')
    return audio


def ride(moves):
    """A fader moved by hand: smooth between the marks, never past them."""
    return PchipInterpolator(*zip(*sorted(moves)))(T)


def music_fader(effects):
    """Where the score makes room. Two gentle things added together: marks at the
    close, wet, quiet sounds the film hangs on, and a slow lean away from whatever
    the effects are doing, a second wide, so nothing pumps."""
    b = B
    marks = [
        (0, -2), (b['scratch1'] - .2, -3.2), (b['scratch2'] + .4, -3.2), (b['scratch2'] + 1, -1.6),
        (b['macroCut'], -2), (b['twitch'] - .15, -3.6), (b['pin'] + .25, -3.6), (b['pin'] + .6, -1.6),
        (b['gasp'] - .05, -2.6), (b['gasp'] + .5, -2), (b['glance'] - .2, -3.2), (b['glance'] + .4, -3.2),
        (CUT['first'] + .3, -2), (b['wallEye'] - .1, -2.9), (b['turn'] + .3, -2.9),
        (b['waveStart'], -2), (b['waveEnd'], -1.3), (b['roomLock'] - .1, -1), (b['roomLock'] + .3, -1),
        (b['roomLock'] + .7, -3.9), (b['roomBlink'] + .5, -3.9),                 # breath and heart only
        (b['doorBurst'] - .15, -2), (b['doorBurst'] + .1, -1), (b['peephole'] - .1, -2.9), (b['peephole'] + .6, -2.9),
        (CUT['street'] + .05, -1.3), (b['streetLock'] - .1, -1.3), (b['streetLock'] + .3, -1), (b['streetLock'] + .8, -3.2),
        (b['insert1'] - .05, -3.2), (b['insert1'] + .05, -2.6), (b['insert4'] + .5, -2.6),
        (b['lookUp'] + .3, -1), (b['tear'], -1.6), (b['domeStart'] + .4, -1), (b['domeEnd'], -0.7),
        (b['moonOpens'], -1.6), (b['moonFinds'], -1.3), (b['moonPin'] - .1, -0.7), (b['moonPin'] + .4, 0),
        (b['moonPin'] + 1.0, -2), (CUT['shut'], -3.9), (b['squeeze'] + .3, -3.9), (b['black'], -4.5), (b['silence'], -4.5),
        (b['herEyeOpens'] - .05, -4.5), (b['herEyeOpens'] + .6, -3.9), (b['pullBack'], -2.6), (b['reveal'], -1.3),
        (b['nail1'] - .15, -2.6), (b['nail2'] + .45, -2.6), (b['end'], -1.3), (DUR, -1.3),
    ]
    level = db(np.sqrt(np.maximum(0, ndimage.uniform_filter1d(
        (signal.sosfilt(signal.butter(2, 150, 'highpass', fs=RATE, output='sos'), effects, axis=0) ** 2).sum(1), int(.4 * RATE)))))
    lean = -np.clip((level + 34) * .17, 0, 2.5)                  # nothing below -34 dBFS, 2.5 dB by -19
    lean = ndimage.uniform_filter1d(lean, int(.9 * RATE))
    return np.maximum(ride(marks) + lean, -7)


def peaks(audio, over=4):
    """Peaks between the samples too, with left and right on one gain curve."""
    def one(channel):
        return abs(signal.resample_poly(channel, over, 1)).reshape(-1, over).max(axis=1)
    return np.maximum(*(one(ch) for ch in audio.T))


def kweight(audio):
    """The two filters of ITU-R BS.1770 at 48 kHz."""
    shelf = ([1.53512485958697, -2.69169618940638, 1.19839281085285], [1., -1.69065929318241, .73248077421585])
    high = ([1., -2., 1.], [1., -1.99004745483398, .99007225036621])
    return signal.lfilter(*high, signal.lfilter(*shelf, audio, axis=0), axis=0)


def windows(power, seconds):
    """Loudness (LUFS) of the window ending at every sample."""
    n = int(seconds * RATE)
    total = np.cumsum(np.vstack([np.zeros((1, 2)), power]), axis=0)
    out = np.full(len(power), -120.)
    out[n - 1:] = -.691 + 10 * np.log10(np.maximum(1e-12, ((total[n:] - total[:-n]) / n).sum(1)))
    return out


def master():
    effects = load('sfx')
    meter = pyloudnorm.Meter(RATE)
    have_score = (OUT / 'score.wav').exists() and '--effects-only' not in sys.argv
    if have_score:
        score = load('score')
        trim = meter.integrated_loudness(effects) - MUSIC_UNDER - meter.integrated_loudness(score)
        trim = float(np.clip(trim, -18, 12))
        fader = music_fader(effects)
        # The black is silent whatever the score holds there; close it like the effects.
        hold = np.interp(T, [B['black'], B['silence'] - .02], [1, 0]) ** 2 * (T < B['silence']) \
            + (T >= B['herEyeOpens']) * np.interp(T, [B['herEyeOpens'], B['herEyeOpens'] + .004, B['end'] - .002, B['end']], [0, 1, 1, 0])
        mix = effects + score * (gain(trim + fader) * hold)[:, None]
        note = f'score.wav mixed in: trim {trim:+.2f} dB, fader {fader.min():.1f} to {fader.max():.1f} dB'
    else:
        mix = effects.copy()
        note = 'NO SCORE in this mix (score.wav missing, or --effects-only): it is the effects alone'
    print(note)

    # Loudness; the tallest spikes rounded off; then a short linked look-ahead limiter
    # for what is left between the samples. Three times round so they settle together.
    total = np.ones(SAMPLES)
    for _ in range(3):
        step = gain(LUFS - meter.integrated_loudness(mix))
        knee, top = gain(-6) / step, gain(CEILING - .1) / step
        shaped = np.sign(mix) * np.where(abs(mix) < knee, abs(mix), knee + (top - knee) * np.tanh((abs(mix) - knee) / (top - knee)))
        mix = shaped * step
        total *= step
        ceiling = ndimage.maximum_filter1d(peaks(mix), size=1153)
        reduction = np.minimum(1, gain(CEILING - .15) / np.maximum(ceiling, 1e-8))
        for width in (673, 385):
            reduction = ndimage.uniform_filter1d(reduction, width)
        mix *= reduction[:, None]
        total *= reduction
    last = gain(min(0, CEILING - db(peaks(mix, 8).max())))
    mix *= last
    total *= last
    mix[SILENT] = 0
    sf.write(OUT / 'mix.wav', mix, RATE, subtype='PCM_24')
    parts = {'effects': effects * total[:, None]}
    if have_score:
        parts['music'] = score * (gain(trim + fader) * hold * total)[:, None]
        parts['fader'] = fader
    note += f'\nlimiter: working {100 * np.mean(reduction < .999):.2f}% of the time, deepest {db(reduction.min()):.1f} dB; overall gain {db(total[~SILENT].mean()):+.1f} dB'
    report(note, parts)


def facts(name):
    path = OUT / f'{name}.wav'
    info = sf.info(path)
    x, rate = sf.read(path, always_2d=True)
    k = kweight(x) ** 2
    meter = pyloudnorm.Meter(RATE)
    true = db(peaks(x, 8).max())
    lines = [
        f'{name}.wav: {info.samplerate} Hz, {info.channels} ch, {info.subtype}, {info.frames} frames = {info.frames / info.samplerate:.6f} s',
        f'  length/rate/channels as asked: {info.frames == SAMPLES and info.samplerate == RATE and info.channels == 2}',
        f'  NaN or inf: {not np.isfinite(x).all()}   largest sample: {db(abs(x).max()):.2f} dBFS   samples at full scale: {int((abs(x) >= .9999).sum())}',
        f'  integrated {meter.integrated_loudness(x):.2f} LUFS   true peak {true:.2f} dBTP (8x)   overall RMS {db(np.sqrt((x ** 2).mean())):.2f} dBFS',
    ]
    for label, a, e in (('black', B['silence'], B['herEyeOpens']), ('after the end', B['end'], DUR)):
        part = x[round(a * RATE):round(e * RATE)]
        lines.append(f'  silence {a:.1f}-{e:.1f} ({label}): {len(part)} samples, largest {abs(part).max():.1e}, exactly zero: {not part.any()}')
    edge = round(B['herEyeOpens'] * RATE)
    lines.append(f'  last sample before the black {abs(x[round(B["silence"] * RATE) - 1]).max():.1e}, first sound after it at +{1000 * np.argmax(abs(x[edge:]).max(1) > 1e-4) / RATE:.2f} ms')
    return x, k, lines, meter.integrated_loudness(x), true


def onsets(x):
    """Does each sound start on its beat? Level just before and just after, and the
    first moment (from 12 ms early to 40 ms late) it is 3 dB over anything in the 50 ms
    before, over the whole band and above 2 kHz. A 2 ms window, so read it to about 1 ms."""
    events = [(B[k], k) for k in (
        'scratch1', 'scratch2', 'twitch', 'opens', 'irisIn', 'dartL', 'dartR', 'lock', 'pin', 'gasp', 'glance',
        'wallEye', 'wallEye2', 'wallEye3', 'turn', 'waveStart', 'roomLock', 'roomBlink', 'stepBack', 'doorBurst',
        'peephole', 'streetLock', 'insert1', 'insert2', 'insert3', 'insert4', 'lookUp', 'tear', 'domeStart',
        'moonOpens', 'moonFinds', 'moonPin', 'squeeze', 'herEyeOpens', 'pullBack', 'nail1', 'nail2')]
    events += [(HEART[i], f'heart {i}') for i in (1, 12, 30, 52, 55)]
    bands = {'all': x, '>2k': signal.sosfilt(signal.butter(4, 2000, 'highpass', fs=RATE, output='sos'), x, axis=0)}
    fine = {k: np.sqrt(np.maximum(0, ndimage.uniform_filter1d((v ** 2).sum(1), 96))) for k, v in bands.items()}   # 2 ms
    power = (x ** 2).sum(1)
    rows = ['   time  beat             before   0-10ms  10-40ms    rise   starts (all)  (>2 kHz)']
    late = []
    for at, name in sorted(events):
        i = round(at * RATE)
        seg = lambda a, e: db(np.sqrt(power[max(0, i + round(a * RATE)):i + round(e * RATE)].mean() + 1e-20))
        before, first, then = seg(-.06, -.006) if i else -200., seg(0, .01), seg(.01, .04)
        found = []
        for k in ('all', '>2k'):
            # Louder than anything in the 50 ms before it, by 3 dB: where does that begin?
            ahead = db(fine[k][max(0, i - 2880):max(1, i - 576)].max()) + 3
            span = db(fine[k][max(0, i - 576):i + 1920])
            j = int(np.argmax(span > ahead))
            found.append((j + max(0, i - 576) - i) / RATE * 1000 if span[j] > ahead else None)
        ok = any(f is not None and abs(f) <= 10 for f in found)
        if not ok:
            late.append(name)
        rows.append(f'{at:7.3f}  {name:15s} {before:7.1f}  {first:7.1f}  {then:7.1f}  {max(first, then) - before:+6.1f}   '
                    + '   '.join(f'{f:+6.1f} ms' if f is not None else '  masked ' for f in found) + ('' if ok else '   <- look'))
    return rows, late


def report(note, parts):
    folder = OUT / 'sound'
    folder.mkdir(exist_ok=True)
    text = ['EYES sound report', note, '']
    data = {}
    for name in ('sfx', 'mix'):
        x, k, lines, lufs, true = facts(name)
        data[name] = (x, k)
        text += lines + ['']
    x, k = data['mix']
    moment = windows(k, .4)
    at = np.argmax(moment) / RATE
    text.append(f'loudest 400 ms of the mix ends at {at:.2f} s ({moment.max():.1f} LUFS); the moon pin is at {B["moonPin"]:.2f}')
    text.append(f'left/right correlation of the mix {np.corrcoef(x[:, 0], x[:, 1])[0, 1]:.2f}; mono sum is {db(np.sqrt((x.mean(1) ** 2).mean())) - db(np.sqrt((x ** 2).mean())):+.1f} dB against the stereo RMS')
    text.append('')
    text.append('per second: peak dBFS, RMS dBFS, short-term LUFS (the 3 s ending with that second), loudest 400 ms in it;')
    text.append('then what each stem is doing inside the mix (RMS dBFS), where the music fader sits (dB),')
    text.append('and the mix as a small speaker gives it: mono, 300 Hz to 6 kHz (RMS dBFS)')
    text.append(' sec |   sfx: peak    rms     st    mom |   mix: peak    rms     st    mom | in the mix: effects  music  fader | phone')
    phone = signal.sosfilt(signal.butter(2, [300, 6000], 'bandpass', fs=RATE, output='sos'), data['mix'][0].mean(1))
    rms = lambda part: db(np.sqrt((part ** 2).mean()))
    for sec in range(int(DUR)):
        a, e = sec * RATE, (sec + 1) * RATE
        row = f'{sec:4d} |'
        for name in ('sfx', 'mix'):
            x, k = data[name]
            short = windows(k[max(0, e - 3 * RATE):e], min(3, sec + 1))[-1]
            mom = windows(k[max(0, a - int(.4 * RATE)):e], .4)[-RATE:].max()
            row += f'  {db(abs(x[a:e]).max()):8.1f} {rms(x[a:e]):6.1f} {short:6.1f} {mom:6.1f} |'
        row += f'         {rms(parts["effects"][a:e]):8.1f}'
        if 'music' in parts:
            row += f' {rms(parts["music"][a:e]):6.1f} {parts["fader"][a:e].mean():6.1f}'
        text.append(row + f' | {rms(phone[a:e]):6.1f}')
    for name in ('sfx', 'mix'):
        rows, late = onsets(data[name][0])
        text += ['', f'onsets in {name}.wav'] + rows + [f'to look at: {", ".join(late) or "none"}']
    x = data['sfx'][0]
    text += ['', 'where things sit, in sfx.wav (left and right RMS over the first 60 ms, dB)']
    for label, at in (('dart left', B['dartL']), ('dart right', B['dartR']), ('blink behind her', B['glance']),
                      ('wall eye 1', B['wallEye']), ('wall eye 2', B['wallEye2']), ('wall eye 3', B['wallEye3']),
                      ('door slam', B['doorBurst']), ('first step out', B['doorBurst'] + .1), ('third step', B['doorBurst'] + .5),
                      ('tear starts', B['tear']), ('tear ends', B['tear'] + .45), ('her eye in the dark', B['herEyeOpens'])):
        part = x[round(at * RATE):round((at + .06) * RATE)]
        left, right = db(np.sqrt((part ** 2).mean(0)))
        text.append(f'  {label:20s} {at:6.2f} s   L {left:6.1f}   R {right:6.1f}   {"left" if left > right + 1.5 else "right" if right > left + 1.5 else "centre"}')
    part = x[round(B['herEyeOpens'] * RATE):round(B['pullBack'] * RATE)]
    text.append(f'  {B["herEyeOpens"]}-{B["pullBack"]} s is mono (inside the head): largest left-right difference {abs(part[:, 0] - part[:, 1]).max():.1e}')
    (folder / 'report.txt').write_text('\n'.join(text) + '\n')
    print('\n'.join(text[:20]))
    if shutil.which('ffmpeg'):
        for name in ('sfx', 'mix'):
            subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(OUT / f'{name}.wav'), '-lavfi',
                            'showspectrumpic=s=1600x600:legend=1', str(folder / f'{name}.png')], check=True)
    x = data['mix'][0]
    lufs, true = pyloudnorm.Meter(RATE).integrated_loudness(x), db(peaks(x, 8).max())
    if not (abs(lufs - LUFS) < .5 and true <= -1 and not x[SILENT].any()):
        raise ValueError(f'mix out of range: {lufs:.2f} LUFS, {true:.2f} dBTP')


if __name__ == '__main__':
    master()
