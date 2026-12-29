"""ab.py: how much can be done to her before the classifier (Apple's, offline) stops hearing a person humming?"""
import numpy as np, soundfile as sf
from singer import *
T = take("tune_1.mp3"); filt = lambda x, k, f, o=2: signal.sosfilt(signal.butter(o, f, k, fs=SR, output="sos"), x)
def out(n, y): y = y / abs(y).max() * .35; sf.write(f"ab/{n}.wav", y, SR)
slow = signal.resample_poly(T.x, 10000, int(round(10000 * 2 ** (-.73 / 12))))
y = slow[int(.3 * SR):int(12.8 * SR)]
def grain(x, tone):
    n = len(x); z = signal.hilbert(signal.sosfiltfilt(signal.butter(3, 460, "lowpass", fs=SR, output="sos"), x), 2 ** int(np.ceil(np.log2(n))))[:n]
    e = ndimage.uniform_filter1d(ndimage.uniform_filter1d(abs(z), 480), 480); ph = np.angle(z)
    return x + sum(10 ** (v / 20) * np.cos(k * ph) for k, v in enumerate(tone, 2)) * e * np.clip((e - 2e-3) / 8e-3, 0, 1)
def eq(x): return x + .35 * filt(x, "lowpass", 260, 1) + .55 * filt(filt(x, "highpass", 3800), "lowpass", 11000)
def shelf(x, db_): h = filt(x, "highpass", 420, 2); return x + h * (10 ** (db_ / 20) - 1)
out("a_raw", T.x[int(.3 * SR):int(12.8 * SR)]); out("b_slow", y); out("c_eq", eq(y))
out("d_shelf6", shelf(y, 6)); out("d_shelf12", shelf(y, 12)); out("d_shelf16", shelf(y, 16))
for n, t in (("e_grain_m20", (-20, -27, -34, -38, -42, -46)), ("e_grain_m16", (-16, -23, -30, -35, -40, -44)), ("e_grain_m12", (-12, -19, -26, -31, -37, -41))): out(n, grain(y, t))
out("f_shelf10_grain20", shelf(grain(y, (-24, -28, -36, -40, -44, -48)), 9))
out("g_air", y + 2.5 * filt(y, "highpass", 2500))
