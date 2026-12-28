from kit import *
x = raw = read(HERE/"raw/breaths_many.mp3"); e = env(x, 10); on = e > e.max()*g(-26); i = 0; k = 0
def show(nm, y):
    y = fades(y, 5, 20); z = np.zeros(int(1.6*SR)); z[4000:4000+len(y)] = (y/np.abs(y).max()*.3)[:len(z)-4000]; write(HERE/f"look/b_{nm}.wav", z)
    m = len(y)//3; c = [centroid(y[j*m:(j+1)*m]) for j in range(3)]; v = [db(np.sqrt((y[j*m:(j+1)*m]**2).mean())) for j in range(3)]
    print(f"{nm:12s} {len(y)/SR:.2f}s centroid thirds {np.round(c)} level thirds {np.round(v,1)} low(250-1000) {bands(y)[2]}")
while i < len(on):
    if on[i]:
        j = i
        while j < len(on) and on[max(0,j-8):j+1].any(): j += 1
        if j-i > 12: print(f"at {i*.01:.2f}", end="  "); show(f"many{k}", x[int(i*.01*SR):int(j*.01*SR)]); k += 1
        i = j
    i += 1
y = read(HERE/"raw/inhale_crowd_b.mp3"); show("crowd", y[int(.3*SR):int(1.5*SR)]); show("crowd_hp", filt(y, 550, 0, 4)[int(.3*SR):int(1.5*SR)])
y = read(HERE/"raw/inhale_one.mp3"); show("one", filt(y, 200, 0, 3)[int(.3*SR):int(1.05*SR)]); show("one2", filt(y, 200, 0, 3)[int(1.1*SR):int(2.4*SR)])
y = read(HERE/"raw/inhale_crowd_a.mp3"); show("ca1", filt(y, 200, 0, 3)[int(.3*SR):int(1.3*SR)]); show("ca2", filt(y, 200, 0, 3)[int(1.6*SR):int(2.55*SR)])
y = read(HERE/"raw/exhale_crowd_a.mp3"); show("exA", y[int(.15*SR):int(1.7*SR)]); y = read(HERE/"raw/exhale_crowd_b.mp3"); show("exB", y[int(.15*SR):int(1.7*SR)])
