"""Five endings for FOLDED, s14 to s16, each running on over the cut into the first 60 frames so that the loop is one sound.

  uv run --with numpy --with scipy --with opencv-python-headless python src/end.py [1 2 3 4 5]     (from sound/end)

Time is counted in film frames from 888. Everything is laid on one strip of 174 + 60 frames: the first 174 are the ending, the last 60
are what the ending leaves in s01 ("head"). They are cut apart only at the very end, so nothing can jump at the seam."""
from kit import *; import cicada, hashlib
E = json.load(open(HERE / "events.json")); N, H = E["seam"] * F, E["head"] * F; T = N + H
DEP = HERE / "src/dep"; A2 = lambda x: np.stack([x, x], 1) if x.ndim == 1 else x
lin = np.linspace

class Strip:
    def __init__(s): s.st = {}
    def put(s, stem, x, frame, db=0.0, p=None, sync=0):
        """frame may be fractional; sync = samples into x that must land on the frame"""
        b = s.st.setdefault(stem, np.zeros((T, 2))); y = pan(x if x.ndim == 1 else x.mean(1), p) if p is not None else A2(x)
        i = int(round(frame * F)) - sync; a, z = max(0, -i), min(len(y), T - i)
        if z > a: b[i + a:i + z] += y[a:z] * g(db)
    def stop(s, stem, frame, ms=1.0):
        """gone inside a millisecond, the way the evening goes at frame 444"""
        i, k = int(frame * F), int(ms * SR / 1000); b = s.st[stem]; b[i - k:i] *= lin(1, 0, k)[:, None]; b[i:] = 0

# ---- raw material, cut once --------------------------------------------------------------------------------------------------
raw = lambda f, ch=1: read(HERE / f"raw/{f}.mp3", ch); dep = lambda f, ch=2: read(DEP / f"{f}.wav", ch)
TICK = slices(raw("tick_paper"), n=.07); TISSUE = slices(raw("tick_tissue"), n=.07); CREAK = slices(raw("settle_wool"), n=.16)
MECH = slices(raw("mbox_mech"), thr=-14, n=.045, gap=.03)
def seg(name, a, b, lo=180): x = filt(raw(name), lo, 0, 3)[int(a * SR):int(b * SR)]; return x / np.abs(x).max()
def breath_ins():
    """in-breaths of six people. Two were recorded breathing in; the other four breathe out on the recording, and are turned round: a
    breath that swells and stops is a breath in"""
    return [seg("inhale_one", .32, 1.04), seg("inhale_crowd_a", .42, 1.24)] + [seg("breaths_many", a, b)[::-1] for a, b in ((.49, 1.10), (3.01, 3.56), (4.17, 4.86), (5.49, 6.12))]
def sip(x, dur):
    """the last part of an in-breath: rises for most of its length, then is held"""
    n = min(int(dur * SR), len(x)); y = x[-n:].copy(); u = np.arange(n) / n; y *= np.minimum(1, u / .6) ** 1.3 * np.minimum(1, (1 - u) / .06); return y / np.abs(y).max()

# ---- things every ending shares ------------------------------------------------------------------------------------------------
def eyes_times(k, a, b, seed, curve=2.2, spread=.35):
    """k eyelids between frames a and b, sparse first, then crowding; a little human in the spacing"""
    r = rng(seed); u = (np.arange(k) + r.uniform(-spread, spread, k) * (np.arange(k) > 0)) / max(1, k - 1); u = np.clip(u, 0, 1)
    return a + (b - a) * np.sort(1 - (1 - u) ** 1.0 if curve == 1 else u ** (1 / curve))
def eyelids(s, k=90, db0=-20, db1=-26, seed=4, a=None, b=None, curve=2.2, wet=-13, src=None, width=.95):
    r = rng(seed); ts = eyes_times(k, a or E["wave"], b or E["wave_end"], seed, curve); src = src or TISSUE + TICK
    for i, t in enumerate(ts):
        far = i / k; x = pitch(src[r.integers(len(src))], r.uniform(-4, 5)); x = filt(x, 500, 11000 - 6500 * far * r.uniform(.4, 1), 1)
        side = (-1) ** i; p = side * min(1, .1 + far ** .6) * r.uniform(.35, 1) * width            # near the packet first, then out along the shelves
        s.put("eyes", x / np.abs(x).max(), t, db0 + (db1 - db0) * far + r.uniform(-5, 1.5), p, sync=int(.004 * SR))
    s.st["eyes"] += room(s.st["eyes"], rt=.55, seed=9) * g(wet); return ts
def first_eye(s, db=-15):
    s.put("eyes", pitch(TISSUE[0], -3), E["eye"], db, 0.05, sync=int(.004 * SR))
def settle(s, db=-31): s.put("hand", pitch(CREAK[1], -4), E["settle"], db, -.05); s.st["hand"] += room(s.st["hand"]) * g(-14)
def hand(s, db=-18):
    """two fingers close on the wool (the pinch of the foley_2 job, so it is the same hand as in the other mixes)"""
    x = dep("pinch_foley2"); s.put("hand", filt(x, 120, 5200, 1) / np.abs(x).max(), E["pinch"], db); s.st["hand"] += room(s.st["hand"]) * g(-17)
def title(s, line=-3, shut=4, take="4_sheet_c"):
    if line is not None: s.put("title", dep("line_fingernail_12f"), E["shut"] - 13, line)
    s.put("title", dep(take), E["shut"], shut, sync=12 * F)
def air(s, db=0): x = dep("air_from_888"); x = x[:N]; s.put("air", fades(x, 2, 30), 0, db)

def evening(s, start, shape="open", db=0.0):
    """the film's own first evening (ambience job's stems), running before frame 0 as well: the near cicada really starts its call 0.45 s
    before the film does, so its first syllables belong in the black; drone, sea, town and lamp are laid back to front from the seam."""
    names = ("cicadas", "sea", "railcar", "room", "gulls", "crossing"); bed = sum(dep("ev_" + k) for k in names); hig = dep("ev_higurashi")
    pre = int((E["seam"] - start) * F); y = np.zeros((T, 2)); y[N:] = bed[:H]; y[N - pre:N] = bed[1:pre + 1][::-1]
    c = cicada.higurashi(5.0, 4180, seed=100); c = cicada.pan(cicada.filt(c, "lowpass", 9000 - 4200 * .12, 1), -.38); k = int(.45 * SR); w = int(.3 * SR)
    fit = (c[k:k + w] * hig[:w]).sum() / (c[k:k + w] ** 2).sum(); lead = c[:k] * fit; full = cicada.space(2.4, .8, [(.21, -13, .5), (.37, -16, -.8), (.58, -20, .7)], seed=5)
    y[N:] += hig[:H]; z = np.zeros((T, 2)); z[N - k:N] = lead
    from scipy.signal import oaconvolve
    wet = oaconvolve(z, full, axes=0)[:T] * g(-9 + 6 * .12) * .9; z += wet * (np.arange(T) < N)[:, None]
    # the reverb the stem already has at its first sample must be met by the run-up: ease the last 20 ms onto it
    gap = y[N] - z[N - 1] - bed[0]; j = int(.02 * SR); z[N - j:N] += gap * (np.arange(j) / j)[:, None] ** 2; z[N:] = 0; y += z
    u = np.clip((np.arange(T) - (N - pre)) / (pre - 4 * F), 0, 1)[:, None]          # fully open four frames before the cut
    if shape == "open": y[:N] = (filt(y, 0, 500) * (1 - u ** 1.6) + y * u ** 1.6)[:N] * (u[:N] ** .8)
    if shape == "at once": a = N - pre; y[a:a + 48] *= lin(0, 1, 48)[:, None]
    s.put("evening", y, 0, db); return fit

# ---- 1. THEY HOLD THEIR BREATH ---------------------------------------------------------------------------------------------------
def e1(s):
    """every eye that opens breathes in. When the hand comes, a whole wall holds its breath. The title folds shut; they let go, and that
    breath is still going out when the packet on the counter moves."""
    air(s); settle(s); first_eye(s); B = breath_ins(); r = rng(12); end = E["wave_end"]
    s.put("breath", sip(B[0], .5), E["eye"] + 1, -21, .04)
    s.put("bell", bell_strike(3.6, long=.8), E["ding"], -10, None); s.st["bell"] = s.st["bell"] * np.array([1.08, .92]) + room(s.st["bell"]) * g(-20)
    ts = eyelids(s, k=52, db0=-21, db1=-28); near = [0, 1, 2, 3, 5, 8, 12, 17]          # few enough that each is a person
    for i, q in enumerate(near):
        far = i / len(near); x = pitch(B[(i * 5 + 2) % 6], (-2, 3, 0, 5, -3, 2)[i % 6] + r.uniform(-.6, .6)); d = min(r.uniform(.34, .55), (end - ts[q]) / 24 + .1)
        s.put("breath", filt(sip(x, d), 0, 9000 - 4000 * far, 1), ts[q] + .6, -22 - 5 * far + r.uniform(-1.5, 1.5), (-1) ** i * min(1, .12 + far ** .6) * r.uniform(.5, 1))
    for i in range(4):                                                            # then everybody at once, stopping on the same frame
        d = r.uniform(.40, .62); x = sip(pitch(B[i % 6], r.uniform(-4, 5)), d); s.put("breath", x, end + r.uniform(-.5, .4), -29 + r.uniform(-3, 1), (i / 1.5 - 1), sync=len(x))
    gasp = seg("inhale_crowd_b", .32, 1.12, 300); w = lambda q: pitch(gasp, q); a, b, c = w(0), w(-2.6), w(3.3); m = min(map(len, (a, b, c)))
    x = np.stack([a[-m:] + .7 * b[-m:], a[-m:] + .7 * c[-m:]], 1); s.put("breath", fades(x / np.abs(x).max(), 8, 70), end + .3, -16, sync=m)
    s.st["breath"] += room(s.st["breath"], rt=.5, seed=7) * g(-16)
    hand(s, -14); title(s)
    n = int(2.4 * SR); t = np.arange(n) / SR; out = np.zeros((n, 2)); src = seg("exhale_crowd_a", .24, 4.6)
    for i, q in enumerate((0, -4.5, 3.5, 6, -2)): x = pitch(src, q)[int(i * .021 * SR):]; x = np.pad(x, (0, max(0, n - len(x))))[:n]; out += pan(x, (0, -.8, .7, -.35, .4)[i]) * (1, .8, .8, .5, .7)[i]
    e = np.minimum(1, t / .10) ** 1.3 * np.exp(-np.maximum(0, t - .25) / .60); out = fades(out * e[:, None], 1, 400); out /= np.abs(out).max()
    s.put("breath", out + room(out, rt=.5, seed=7) * g(-16), E["shut"] + .6, -17)
    evening(s, E["shut"] + 1, "open")

# ---- 2. THE BELL RINGS BACKWARDS ----------------------------------------------------------------------------------------------------
def e2(s):
    """one ding, and nobody stops it. It is the only sound over all those eyes. In the black it turns round and rings backwards, up to the
    stroke; the stroke is the first frame of the film, where the bell on the counter shivers. The film's sound is folded in half."""
    air(s); settle(s); first_eye(s)
    ring = bell_strike((T / F - E["ding"]) / 24, long=1.35); lo = E["black"] - E["ding"]; i = lo * F
    k = 10 * F; ring[i:i + k] *= lin(1, 0, k)[:, None]; ring[i + k:] = 0; s.put("bell", ring, E["ding"], -8)
    n = 36 * F; back = bell(4.0, long=.62, seed=3); m = back[1:n + 1][::-1].copy(); m[:12 * F] *= (lin(0, 1, 12 * F) ** 1.5)[:, None]
    s.put("bell", m, E["seam"] - 36, -17); y = back.copy(); t = np.arange(len(y)) / SR; y *= (np.exp(-t / .30))[:, None]; s.put("bell", y, E["seam"], -17)
    s.put("bell", bell_shiver(1.0, hold=.35, decay=.28), E["seam"] + 1.2, -25); s.st["bell"] = s.st["bell"] * np.array([1.08, .92])
    w = s.st["bell"].copy(); s.st["bell"] += room(w) * g(-21)
    eyelids(s, k=56, db0=-22, db1=-30, curve=1.8); hand(s, -15); title(s, line=-6, shut=2); evening(s, E["shut"] + 2, "open")

# ---- 3. THE INSECTS ARE THE EYES -------------------------------------------------------------------------------------------------------
def e3(s):
    """nothing has sung since the sky was creased. Now every eye that opens starts one evening cicada, until the wall sings louder than the
    hillside ever did. A hand comes, and they stop as insects stop when somebody walks up. After the title one begins again: it is the
    one we hear in the first frame."""
    air(s); settle(s); first_eye(s)
    s.put("bell", bell_strike(3.2, long=.75), E["ding"], -10); s.st["bell"] = s.st["bell"] * np.array([1.08, .92]) + room(s.st["bell"]) * g(-20)
    ts = eyelids(s, k=70, db0=-20, db1=-31); r = rng(31); stop = E["hand"] + 1; wall = cicada.space(.9, 1.0, [(.02, -10, .5), (.035, -13, -.6)], seed=8)
    near, far = np.zeros((T, 2)), np.zeros((T, 2)); pick = [0, 2, 4, 6, 8, 10, 12, 14, 17, 20, 23, 26, 30, 34, 38, 42, 46, 50, 54, 58, 62, 66]
    for j, i in enumerate(pick):
        f0 = (4180, 3890, 4390, 4060, 4530, 3760, 4270)[j % 7] * r.uniform(.985, 1.015); x = cicada.higurashi(3.4, f0, fast=r.uniform(7.6, 9.6), slow=6.5, seed=300 + j)
        x = x[int(.10 * SR):]; x[:480] *= lin(0, 1, 480); d = j / len(pick); x = cicada.filt(x, "lowpass", 9500 - 4500 * d, 1); p = (-1) ** i * min(1, .08 + d ** .6) * r.uniform(.5, 1)
        cicada.put(near, cicada.pan(x, p) * g(-24 - 7 * d), ts[i] / 24); cicada.put(far, cicada.pan(x, p) * g(-24 - 3 * d), ts[i] / 24)
    from scipy.signal import oaconvolve
    y = near + oaconvolve(far, wall, axes=0)[:T] * g(-13)
    dr = dep("ev_cicadas"); t0 = int(E["wave"] * F); m = int((stop - E["wave"]) * F); u = lin(0, 1, m)[:, None]; dr = np.vstack([dr, dr[::-1]])[:m]; y[t0:t0 + m] += dr * g(-26 + 38 * u ** .7)
    s.put("insects", y, 0, .5); s.stop("insects", stop); hand(s, -14); title(s); evening(s, E["shut"] + 1, "open")

# ---- 4. THE NOTE THAT IS MISSING -----------------------------------------------------------------------------------------------------------
TUNE = [0, 2, 7, 4, 9, 7, 2, 7]; UP = [0, 6, 12, 18, 24, 30, 36, 42]; DOWN = [54, 60, 66, 73, 81, 90, 101]     # C D G E A G D G | ding C | and back
BASS = {0: -12, 3: -15, 4: -7, 7: -5}                                                                          # C  A  F  G
def e4(s):
    """a music box walks up to the bell and back down the same steps, slower, with one more little tine for every eye; it runs down one note
    before home. Its clockwork ticks on in the black and stops. The home note is the first sound of the film."""
    air(s, -3); r = rng(40); s.put("eyes", pitch(TISSUE[0], -3), E["eye"], -17, .05, sync=int(.004 * SR))
    def note(k, fr, db, p, dark=0):
        x = tine(k, seed=int(fr * 7) + k + 40, dark=dark); x = x * np.exp(-np.arange(len(x)) / SR / (.75 if k < 0 else 1.6)); s.put("tune", x, fr + r.uniform(-.12, .12) * (fr > 0), db + r.uniform(-1, 1), p)
    for i, fr in enumerate(UP):
        note(TUNE[i], fr, -19 + .6 * i, -.12 + .03 * i)
        if i in BASS: note(BASS[i], fr, -26, -.3, .5)
    s.put("bell", bell_strike(4.2, long=.9), E["ding"], -11)
    for i, fr in enumerate(DOWN):
        j = 7 - i; note(TUNE[j], fr, -15.5 - .5 * i, .05)
        if j in BASS: note(BASS[j], fr + .3, -26, -.3, .5)
        if fr >= E["wave"] - 8:                                                          # every eye a tine: the same note answered higher, all along the shelves
            for q in range((2, 4, 7, 11, 16)[min(4, i - 2)]):
                o = r.choice((12, 12, 12, 24, 19)); d = (q + 1) * r.uniform(.55, .8) * (.5 + .1 * i); note(min(TUNE[j] + o, 29), min(fr + d, E["wave_end"] - .5), -29 - .5 * q, r.uniform(-1, 1), .2)
    s.st["tune"] += room(s.st["tune"], rt=.6, seed=7) * g(-14); eyelids(s, k=44, db0=-25, db1=-32)
    tk = list(np.arange(1.5, 66, 3.0)); d = 3.0
    while tk[-1] < E["shut"] - 6: d *= 1.085; tk.append(tk[-1] + d)
    for i, t in enumerate(tk): s.put("tune", filt(pitch(MECH[(i * 5) % len(MECH)], -5 + (i % 2)), 700, 7000), t, -37 + (4 if t > E["black"] else 0) + 1.5 * (i % 2), -.15)
    hand(s, -15); title(s)
    for k, db, p in ((0, -17, 0), (-12, -27, -.25)): s.put("tune", tine(k, seed=3), E["seam"], db, p)
    s.put("bell", bell_strike(2.4, long=.5), E["seam"], -23); s.put("bell", bell_shiver(.9, hold=.3, decay=.25), E["seam"] + 2, -28)
    s.st["bell"] = s.st["bell"] * np.array([1.08, .92]) + room(s.st["bell"]) * g(-20); evening(s, E["shut"] + 2, "open")

# ---- 5. NOTHING, THEN ONE FOLD -----------------------------------------------------------------------------------------------------------------
def e5(s):
    """no air, no room, no tune. A lid clicks. A bell, cut off with the picture. Eyes like hail on a tin roof, stopped. A whole second and a
    half of nothing with two fingers in it. Then the title shuts with the weight of the building, and behind the snap it is summer again."""
    air(s, -6); first_eye(s, -13)
    s.put("bell", bell_strike(3, long=1.0), E["ding"], -7); s.st["bell"] *= np.array([1.08, .92]); s.stop("bell", 66, 6)
    r = rng(50); ts = eyes_times(210, E["wave"] - 2, E["wave_end"], 51, 2.6); L = TICK + TISSUE
    for i, t in enumerate(ts):
        d = i / len(ts); x = pitch(L[r.integers(len(L))], r.uniform(-5, 6)); s.put("eyes", filt(x, 600, 14000 - 5000 * d, 1), t, -17 - 6 * d ** .5 + r.uniform(-6, 2), (-1) ** i * min(1, .05 + d ** .5) * r.uniform(.3, 1), sync=int(.004 * SR))
    s.stop("eyes", E["wave_end"] + .5, 3); hand(s, -16)
    big = dep("6_set"); i = int(np.argmax(np.abs(big).max(1) > .5 * np.abs(big).max())); s.put("title", big, E["shut"], -2, sync=i); s.put("title", dep("4_sheet_c")[10 * F:], E["shut"] - .22, 2.5, sync=2 * F)
    cr = dep("2_set"); j = int(np.argmax(np.abs(cr).max(1) > .5 * np.abs(cr).max())); s.put("title", cr, E["shut"] - .1, 2.5, sync=j); evening(s, E["shut"], "at once")

NAMES = {1: ("held_breath", e1), 2: ("bell_backwards", e2), 3: ("insects_are_eyes", e3), 4: ("missing_note", e4), 5: ("nothing", e5)}
if __name__ == "__main__":
    which = [int(a) for a in sys.argv[1:]] or list(NAMES)
    for k in which:
        nm, fn = NAMES[k]; s = Strip(); fn(s); mix = sum(s.st.values()); pk = db(np.abs(mix).max()); d = HERE / f"stems/{k}_{nm}"; d.mkdir(parents=True, exist_ok=True)
        assert pk < -1, (nm, pk)
        for f in d.glob("*.wav"): f.unlink()
        write(HERE / f"end_{k}_{nm}.wav", mix[:N]); own = mix[N:] - s.st["evening"][N:]; hp = HERE / f"end_{k}_{nm}_head.wav"; hp.unlink(missing_ok=True)
        if np.abs(own).max() > g(-70): write(hp, own)                              # what the ending leaves in s01, without the film's own evening
        write(HERE / f"look/strip_{k}.wav", mix)
        for q, x in s.st.items():
            write(d / f"{q}.wav", x[:N])
            if q != "evening" and np.abs(x[N:]).max() > g(-70): write(d / f"{q}_head.wav", x[N:])
        print(f"{k} {nm:18s} peak {pk:5.1f} dBFS   stems: " + ", ".join(f"{q} {db(np.abs(x[:N]).max()):.0f}" for q, x in s.st.items()))
