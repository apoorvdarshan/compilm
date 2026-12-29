from fold import *
it = []
for s in SIZES:
    L, ts = fold(s); x = mix(L); e = env(x, 5); i = int(ts * 200)
    ph = filt(x, ("hp", 220), ("hp", 220)); lev = lambda y: round(float(db(np.sqrt((y[int(ts*SR):int((ts+.12)*SR)] ** 2).mean()))), 1)
    rn = L["run"]; f = SIZES[s][2]; v = db(env(rn[int((ts-f/24)*SR):int((ts-2/24)*SR)], 2)); sep = np.percentile(v, 95) - np.percentile(v, 25); print(s, SIZES[s][0], f"{len(x)/SR:.2f}s set@{ts:.3f}s peak@{np.argmax(np.abs(x).max(1))/SR:.3f} pk{db(np.abs(x).max()):.1f} cen{centroid(x):.0f} set rms {lev(x)} phone {lev(ph)} run/set dB {float(db(np.abs(rn).max()) - db(np.abs(L['set']).max())):.1f} sep {sep:.1f} air {float(db(np.abs(L['air']).max()) - db(np.abs(L['set']).max())):.1f} bands", [float(b) for b in bands(x)])
    it.append((f"{s} {SIZES[s][0]}", x / np.abs(x).max(), (ts,)))
sheet(it, Path(__file__).parent.parent / "look/fold_try3.png", cols=2, w=900, h=230)
