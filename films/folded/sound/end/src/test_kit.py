from kit import *
b = bell_strike(6); s = bell_shiver(.9); h = higurashi(6, seed=1); m = np.zeros(int(4*SR))
for i, k in enumerate((0, 2, 7, 4, 9, 7, 2, 7)): q = tine(k); a = int(i*.33*SR); q = q[:len(m)-a]; m[a:a+len(q)] += .5*q
for n, x in (("bell", b*.6), ("shiver", s*.5), ("higurashi", h*.6/np.abs(h).max()), ("tines", m*.6/np.abs(m).max())): write(HERE/f"look/t_{n}.wav", x)
sheet([("bell", b, ()), ("shiver", s, ()), ("higurashi synth", h, ()), ("tines", m, ())], HERE/"look/kit1.png", cols=2, w=800, h=240)
for f in ("tick_paper", "tick_tissue", "breaths_many", "settle_wool"):
    print(f, len(slices(read(HERE/f"raw/{f}.mp3"), n=.5 if "breath" in f else .09, gap=.25 if "breath" in f else .12)))
