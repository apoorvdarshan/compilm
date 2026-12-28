"""Put one of the five endings on a finished film mix and close the loop.

  uv run --with numpy --with scipy --with opencv-python-headless python src/join.py FILM_MIX.wav 3 OUT.wav [gain_dB]

Keeps the film's sound up to frame 888, lets its tail go within 3 frames, lays the ending over s14-s16, and adds what the ending leaves in
s01 on top of the film's first frames. Level: it looks for the ambience job's evening inside the film's first second and matches it, so the
insects in the last black frames are exactly as loud as the insects in the first picture. If the film uses another evening, the film's own
first frames are laid back to front under the end of the title instead. gain_dB sets the ending's level by hand."""
from kit import *
E = json.load(open(HERE / "events.json")); N = E["seam"] * F; A = 888 * F; Z = 1062 * F
film, k, out = sys.argv[1], int(sys.argv[2]), sys.argv[3]; x = read(film, 2); assert len(x) >= Z, "film mix is shorter than 1062 frames"; x = x[:Z].copy(); src = x.copy()
d = next((HERE / "stems").glob(f"{k}_*")); load = lambda n: sum((read(p, 2) for p in d.glob(n)), 0.0)
own = sum(read(p, 2) for p in d.glob("*.wav") if not p.stem.endswith("_head") and p.stem != "evening"); eve = read(d / "evening.wav", 2)
bed = sum(read(HERE / f"src/dep/ev_{q}.wav", 2) for q in ("cicadas", "higurashi", "gulls", "sea", "railcar", "room", "crossing"))
b = lambda y: filt(y[:36000], 3500, 9000, 3); f, e = b(src), b(bed); fit = (f * e).sum() / (e * e).sum(); r = (f * e).sum() / np.sqrt((f * f).sum() * (e * e).sum())
if r > .3:                                                   # same insects, perhaps another version: trust their level before the packet stirs (frame 3)
    v = lambda y: db(np.sqrt((y[:3 * F] ** 2).mean())); ge = float(np.clip(v(f) - v(e), -12, 12)); print(f"found the ambience evening in the film (match {r:.2f}), it sits {ge:+.1f} dB from its file")
else:
    ge = 0; m = 12 * F; u = lin = np.linspace(0, 1, m)[:, None]; y = src[1:m + 1][::-1]; eve = np.zeros((N, 2)); eve[N - m:] = (filt(y, 0, 500) * (1 - u ** 1.6) + y * u ** 1.6) * u ** .8
    print(f"another evening in this film (match {r:.2f}): used its own first 12 frames, back to front")
go = float(sys.argv[4]) if len(sys.argv) > 4 else float(np.clip(ge, -3, 6)); t = 3 * F
x[A:A + t] *= (.5 + .5 * np.cos(np.pi * np.arange(t) / t))[:, None]; x[A + t:] = 0
top = np.abs(own * g(go) + eve * g(ge)).max(); lim = g(-1.2)
if top > lim: go -= db(top / lim) + .1; print(f"ending lowered to {go:+.1f} dB to stay under -1 dBFS")
x[A:Z] += own * g(go) + eve * g(ge); h = load("*_head.wav")
if not np.isscalar(h): x[:len(h)] += h * g(go)
print(f"ending at {go:+.1f} dB, peak {db(np.abs(x).max()):.2f} dBFS, {len(x)} samples = {len(x) / F:.0f} frames")
if np.abs(x).max() > .9999: x *= .9999 / np.abs(x).max(); print("scaled to fit")
write(out, x); w = np.vstack([x[-4800:], x[:4800]]); s = np.abs(np.diff(w, axis=0)).max(1); q = lambda a: db(np.sqrt((filt(a, 200) ** 2).mean()))
print(f"seam: last 100 ms {q(x[-4800:]):.1f} dB, first 100 ms {q(x[:4800]):.1f} dB, step across the cut {s[4799] / np.percentile(s, 99):.2f} of the steps around it")
