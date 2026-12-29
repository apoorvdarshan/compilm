"""Cuts the painted plates in work/ into clean, registered cel layers (wide canvas, 2160x3840).
Run from films/folded:  uv run --with numpy --with opencv-python-headless python art/lib/town/src/build.py [layer ...]"""
import cv2, numpy as np, os, sys
cv2.setNumThreads(2)
D = 'art/lib/town/work/'; O = 'art/lib/town/wide/'; os.makedirs(O, exist_ok=True)
W, H = 2160, 3840
HZ = 1652                       # first row of the sea
F = np.float32
R = lambda n: cv2.imread(D + n + '.png').astype(F)
lab = lambda a: cv2.cvtColor(np.clip(a, 0, 255).astype(np.uint8), cv2.COLOR_BGR2LAB).astype(F)
G = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)
el = lambda r: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))
y = np.arange(H); yy = np.repeat(y[:, None], W, 1).astype(F); xx = np.repeat(np.arange(W)[None], H, 0).astype(F)


def ss(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1); return (t * t * (3 - 2 * t)).astype(F)


def poly(*shapes):
    m = np.zeros((H, W), np.uint8)
    for p in shapes: cv2.fillPoly(m, [np.round(F(p) * 16).astype(np.int32)], 255, cv2.LINE_AA, 4)
    return m.astype(F) / 255


def keep(b, area):
    n, l, s, _ = cv2.connectedComponentsWithStats(b.astype(np.uint8), connectivity=8)
    ok = s[:, 4] >= area; ok[0] = False; return ok[l]


def fill(b, area):
    n, l, s, _ = cv2.connectedComponentsWithStats((~b).astype(np.uint8), connectivity=4)
    ok = s[:, 4] < area; ok[0] = False; return b | ok[l]


def diffuse(c, a):
    """spread the solid paint outwards, so soft edges and empty areas never carry a fringe of the old background"""
    k = (a > .97).astype(F); acc = np.zeros_like(c); w = np.zeros_like(a)
    for s in (2, 8, 40, 300):
        f = max(1, int(s / 3)); z = (W // f, H // f)
        g = cv2.resize(G(cv2.resize(k, z, interpolation=cv2.INTER_AREA), s / f), (W, H))
        h = cv2.resize(G(cv2.resize(c * k[..., None], z, interpolation=cv2.INTER_AREA), s / f), (W, H))
        t = np.clip(g * 50, 0, 1) * (1 - w); acc += h / np.maximum(g, 1e-6)[..., None] * t[..., None]; w += t
    return acc / np.maximum(w, 1e-6)[..., None]


def unmix(c, a, b):
    """paint colour with the old background b taken out of the soft edges"""
    f = diffuse(c, a); u = np.clip((c - (1 - a[..., None]) * b) / np.maximum(a, .2)[..., None], 0, 255)
    t = ss(a, .35, .9)[..., None]; return np.where((a > .97)[..., None], c, u * t + f * (1 - t))


def save(n, c, a):
    a = np.where(a < .012, 0, np.where(a > .988, 1, a))
    im = np.dstack([np.clip(c, 0, 255), a * 255]).round().astype(np.uint8)
    cv2.imwrite(O + n + '.png', im, [cv2.IMWRITE_PNG_COMPRESSION, 3]); print(n, 'cover', round(float((a > .5).mean()), 3), flush=True)


def key(c, k):
    """flat mask colour to alpha: solid inside, measured softness only right next to the mask colour"""
    K = np.median(c[200:900:4, 900:1200:4].reshape(-1, 3), 0)
    lo = np.minimum(c[..., 0], c[..., 1]) - c[..., 2] if k == 'cyan' else c[..., 1] - np.maximum(c[..., 0], c[..., 2])
    d0 = min(K[0], K[1]) - K[2] if k == 'cyan' else K[1] - max(K[0], K[2])
    t = lo / d0; near = cv2.dilate((t > .6).astype(np.uint8), el(4)) > 0
    return np.where(near, 1 - ss(t, .10, .86), 1.).astype(F), np.broadcast_to(K.astype(F), c.shape)


def dl(a, b):
    d = lab(a) - lab(b); return np.sqrt((d[..., 0] * .8) ** 2 + d[..., 1] ** 2 + d[..., 2] ** 2)


which = set(sys.argv[1:]); do = lambda n: not which or n in which

# ------------------------------------------------------------------ sky and clouds
if do('sky') or do('far'):
    cf, sky = R('cfar'), R('p6')
    # the tone of clear air, row by row, from the wispy plate, so the clouds sit in the right blue
    air = lambda a: np.array([np.median(r[r[:, 2] <= np.percentile(r[:, 2], 45)], 0) for r in a[:HZ, ::3]])
    d = air(cf) - air(sky); h = np.hanning(181); h /= h.sum()
    d = np.stack([np.convolve(np.pad(d[:, i], 90, 'edge'), h, 'valid') for i in range(3)], 1)
    sky[:HZ] += (d * (1 - ss(y[:HZ].astype(F), 1380, 1560))[:, None])[:, None]
    e = HZ - 7; sky[e:HZ] = sky[e - 1]                                       # drop the ink line of the horizon
    m = (ss(xx[:HZ], 2010, 2050) * ss(yy[:HZ], 1380, 1440))[..., None]; flip = sky[:HZ, np.clip(4000 - np.arange(W), 0, W - 1)]
    sky[:HZ] = sky[:HZ] * (1 - m) + flip * m                                 # a scrap of station roof stood here
    k = np.arange(H - HZ); sky[HZ:] = sky[np.maximum(HZ - 3 - (k * .62).astype(int), 0)]      # more sky under the horizon
    sky = np.clip(sky, 0, 255)
    if do('sky'): save('01_sky', sky, np.ones((H, W), F))
    if do('far'):
        a = ss(G(dl(cf, sky), .7), 17, 46); a *= keep(cv2.dilate(a, el(2)) > .5, 160)
        a = np.maximum(a, ss(yy, 1330, 1500)); c = unmix(cf, a, sky)
        c[HZ - 3:] = c[np.clip(2 * (HZ - 3) - y[HZ - 3:], 0, HZ - 3)]; a[HZ + 120:] = 0
        save('02_cloud_far', c, a)

CURVE = [(925, 380), (925, 900), (930, 1060), (938, 1074), (950, 1100), (976, 1136), (1003, 1169), (1052, 1195), (1060, 1226), (1033, 1269), (1003, 1293), (976, 1290),
         (933, 1312), (911, 1345), (917, 1374), (900, 1400), (843, 1431), (767, 1469), (700, 1483), (585, 1507), (400, 1530), (400, 1700)]    # drawn seam between bank and tower
if do('mid') or do('big'):
    cf, p5, cm = R('cfar'), R('p5'), R('cmid')
    right = poly(CURVE + [(W, 1700), (W, 380)])

    def cloud(c, t0, t1, y0, y1, area=9000, warm=False):
        m = ss(G(dl(c, cf), 1.0), t0, t1) * ss(yy, y0, y0 + 40)
        if warm:                                                       # violet, pink and butter are cloud; a different blue is only air
            q = lab(c); m *= np.maximum(ss(G(q[..., 1], 1), 132, 141), ss(G(q[..., 2], 1), 126, 138))
        b = fill(keep(m > .5, area), 1500 if warm else 6000).astype(np.uint8)
        return np.where(cv2.erode(b, el(3)) > 0, 1, m * (cv2.dilate(b, el(3)) > 0)).astype(F)
    base = 1 - ss(yy + 14 * np.sin(xx / 97) + 9 * np.sin(xx / 41 + 1), 1470, 1590)       # the flat base melts into the far streaks
    if do('mid'):
        own = cloud(cm, 16, 44, 960, 1600) * right; vis = np.maximum(cloud(p5, 16, 44, 960, 1600), cloud(p5, 9, 24, 1180, 1600, 500, True)) * (1 - right)
        # its top billow is cut by the tower in the painting: round it off behind the tower with its own mirrored paint in shadow
        cy = np.interp(y, [q[1] for q in CURVE[3:9]], [q[0] for q in CURVE[3:9]]).astype(F)[:, None]; mx = np.clip(2 * cy - xx, 0, W - 1)
        pm = cv2.remap(p5, mx, yy, cv2.INTER_LINEAR); am = cv2.remap(vis, mx, yy, cv2.INTER_LINEAR) * right * (yy < 1260) * (1 - ss(xx - cy, 150, 190))
        pm = pm * .55 + F([188, 118, 150]) * .45; o = own[..., None]; hid = cm * o + pm * (1 - o); r = G(right, 1.2)[..., None]
        save('03_cloud_mid', unmix(p5 * (1 - r) + hid * r, np.maximum(vis, np.maximum(own, am)) * base, cf), np.maximum(vis, np.maximum(own, am)) * base)
    if do('big'):
        core = poly([(1150, 1000), (1250, 900), (1700, 900), (1850, 900), (1900, 1010), (1900, 1080), (1870, 1160), (1885, 1250), (1800, 1380), (1700, 1480), (950, 1500), (930, 1420), (1000, 1310), (1075, 1200)])
        a = np.maximum(cloud(p5, 12, 32, 380, 1600), cloud(p5, 8, 22, 1010, 1600, 400, True) * ss(xx, 900, 1000)); a = np.maximum(a, G(core, 3)) * right * base
        save('04_cloud_big', unmix(p5, a, cf), a)

# ------------------------------------------------------------------ sea
if do('sea'):
    c = R('p5'); a = (yy >= HZ).astype(F); c[:HZ] = c[np.clip(2 * HZ - y[:HZ], HZ, H - 1)]; save('05_sea', c, a)

# ------------------------------------------------------------------ land
SEA_HILLS = [(0, 1640), (1218, 1640), (1210, 1652), (1147, 1687), (1087, 1700), (1098, 1705), (1152, 1709), (1196, 1717), (1250, 1724), (1304, 1726), (1370, 1733), (1435, 1737), (1500, 1738),
    (1489, 1758), (1462, 1774), (1424, 1785), (1402, 1801), (1400, 1823), (1375, 1830), (1342, 1821), (1310, 1815), (1283, 1826), (1266, 1850), (1228, 1861), (1201, 1872), (1179, 1866), (1141, 1855),
    (1098, 1866), (1076, 1885), (1071, 1904), (1033, 1910), (1005, 1932), (957, 1957), (946, 1942), (913, 1934), (870, 1946), (853, 1970), (815, 1973), (793, 1991), (785, 2013), (750, 2029), (723, 2046),
    (712, 2052), (761, 2059), (804, 2065), (870, 2072), (891, 2086), (946, 2091), (1011, 2098), (1071, 2102), (1090, 2105), (1071, 2122), (1022, 2130), (995, 2152), (957, 2157), (938, 2176), (933, 2200),
    (870, 2209), (837, 2217), (810, 2241), (766, 2258), (750, 2247), (717, 2250), (696, 2268), (663, 2287), (652, 2276), (625, 2276), (604, 2296), (600, 2312), (576, 2323), (543, 2350), (527, 2370),
    (565, 2374), (603, 2374), (641, 2385), (609, 2388), (565, 2399), (522, 2407), (467, 2417), (448, 2421), (435, 2404), (408, 2404), (391, 2410), (380, 2393), (353, 2390), (326, 2404), (315, 2426),
    (370, 2435), (402, 2442), (375, 2453), (353, 2480), (337, 2502), (261, 2518), (217, 2508), (179, 2513), (168, 2486), (168, 2464), (130, 2437), (87, 2442), (76, 2421), (33, 2421), (0, 2426)]
SEA_TOWN = [(0, 1640), (1700, 1640), (1505, 1728), (1467, 1743), (1446, 1768), (1402, 1781), (1395, 1798), (1359, 1801), (1342, 1814), (1321, 1812), (1283, 1814), (1266, 1836), (1239, 1836), (1217, 1852),
    (1179, 1863), (1152, 1847), (1120, 1843), (1076, 1857), (1071, 1881), (1038, 1877), (1011, 1895), (1000, 1910), (967, 1901), (924, 1901), (902, 1925), (870, 1928), (853, 1955), (821, 1955), (799, 1977),
    (788, 2004), (766, 2020), (750, 2040), (723, 2051), (772, 2058), (826, 2072), (891, 2083), (897, 2097), (859, 2107), (707, 2107), (609, 2111), (543, 2115), (539, 2075), (533, 2056), (522, 2056),
    (515, 2075), (514, 2115), (495, 2113), (489, 2129), (457, 2145), (454, 2156), (470, 2200), (440, 2290), (402, 2322), (397, 2298), (348, 2276), (315, 2276), (293, 2300), (245, 2305), (239, 2325), (201, 2347),
    (207, 2390), (185, 2390), (152, 2395), (87, 2388), (65, 2406), (0, 2417)]
HEAD = [(2160, 1390), (1900, 1500), (1857, 1537), (1832, 1553), (1793, 1557), (1786, 1578), (1746, 1577), (1714, 1586), (1696, 1603), (1657, 1607), (1653, 1625), (1621, 1639), (1603, 1653), (1578, 1653),
    (1543, 1668), (1514, 1677), (1501, 1700), (1505, 1728), (1486, 1738), (1000, 1790), (1000, 1300), (2160, 1300)]


def snap(c, b, pts, r=9, tile=220):
    """move a traced edge onto the drawn edge: local two-colour cut in a narrow band around the trace"""
    im = np.clip(c, 0, 255).astype(np.uint8); b = b.astype(np.uint8); out = b.copy()
    sure1, sure0 = cv2.erode(b, el(r)), cv2.dilate(b, el(r)) == 0; votes = np.zeros((H, W), F); cnt = np.zeros((H, W), F)
    P = F(pts); seen = []
    for p0, p1 in zip(P[:-1], P[1:]):
        for t in np.linspace(0, 1, max(2, int(np.hypot(*(p1 - p0)) / 90))):
            q = p0 + (p1 - p0) * t
            if any(np.hypot(*(q - z)) < 70 for z in seen) or not (0 <= q[0] < W): continue
            seen.append(q); x0, y0 = int(np.clip(q[0] - tile / 2, 0, W - tile)), int(np.clip(q[1] - tile / 2, 0, H - tile)); z = np.s_[y0:y0 + tile, x0:x0 + tile]
            m = np.where(sure1[z] > 0, 1, np.where(sure0[z], 0, np.where(b[z] > 0, 3, 2))).astype(np.uint8)
            if (m == 1).sum() < 200 or (m == 0).sum() < 200: continue
            cv2.grabCut(im[z].copy(), m, None, np.zeros((1, 65)), np.zeros((1, 65)), 3, cv2.GC_INIT_WITH_MASK); w = np.outer(np.hanning(tile), np.hanning(tile)) + 1e-3
            votes[z] += (m & 1) * w; cnt[z] += w
    v = np.where(cnt > 0, votes / np.maximum(cnt, 1e-6), b); v = (G(v.astype(F), 1.2) > .5); return np.where(sure1 > 0, True, np.where(sure0, False, v))


def above(src):                                                          # land against the sky: plain difference to the empty sea and sky
    c, s = R(src), R('p5'); b = G(dl(c, s), 1.6) > 24; b = cv2.morphologyEx(b.astype(np.uint8), cv2.MORPH_CLOSE, el(5)) > 0
    b = fill(keep(b, 60000), 40000); return c, s, cv2.morphologyEx(b.astype(np.uint8), cv2.MORPH_OPEN, el(3)) > 0

edge = lambda b: ss(G(b.astype(F), 1.3), .3, .8)
if do('hills'):
    c, s, b = above('p4'); b[1800:] = True; b &= ~(poly(SEA_HILLS) > .5); b = snap(c, b, SEA_HILLS[2:]); a = edge(fill(keep(b, 30000), 900)); save('06_hills', unmix(c, a, s), a)
if do('town'):
    c, s, b = above('p3'); b[1840:] = True; b &= ~(poly(SEA_TOWN) > .5); b &= ~(poly(HEAD) > .5)
    basin = poly([(300, 2140), (470, 2140), (520, 2200), (520, 2330), (300, 2330)])      # open side of the harbour: calm water fades into the sea
    b = np.where(basin > .5, b, snap(c, b, HEAD[1:19] + SEA_TOWN[3:])); a = edge(fill(keep(b, 30000), 900))
    a = np.minimum(a, 1 - (1 - ss(xx + (yy - 2150) * .12, 462, 545)) * basin * (yy < 2322)); save('07_town', unmix(c, a, s), a)

# ------------------------------------------------------------------ foreground
if do('track'): c = R('track'); a, K = key(c, 'cyan'); save('08_track', unmix(c, a, K), a)
if do('train'): c = R('train'); a, K = key(c, 'green'); save('09_train', unmix(c, a, K), a)
if do('poles'):
    c = R('poles'); a, K = key(c, 'green'); c = unmix(c, a, K); save('10_poles', c, a)
if do('station'):
    c = R('station'); a, K = key(c, 'cyan')
    rail = poly([(717, 2560), (717, 2619), (727, 2628), (738, 2641), (722, 2643), (712, 2645), (698, 2652), (695, 2669), (703, 2685), (707, 2697), (717, 2694), (720, 2689), (728, 2686), (737, 2688),
                 (748, 2688), (750, 2692), (760, 2691), (773, 2691), (782, 2700), (782, 2835), (900, 2797), (978, 2778), (1100, 2739), (1300, 2668), (1464, 2614), (1507, 2601), (1714, 2559), (1823, 2534), (1823, 2440)])
    posts = poly([(1465, 2300), (1508.6, 2300), (1508.6, 2700), (1465, 2700)], [(1715, 2300), (1743, 2300), (1743, 2620), (1715, 2620)])
    leaf = poly([(819, 2689), (831, 2686), (840, 2687), (850, 2693), (857, 2704), (856, 2719), (847, 2711), (838, 2708), (823, 2707), (820, 2700)],
                [(825, 2677), (828, 2678), (823, 2686), (815, 2697), (807, 2711), (805, 2711), (813, 2696), (818, 2686)],
                [(813, 2715), (823, 2715), (829, 2722), (838, 2723), (841, 2732), (840, 2740), (858, 2740), (860, 2760), (828, 2758)],
                [(776, 2698), (806, 2700), (814, 2714), (814, 2732), (827, 2733), (828, 2760), (812, 2768), (806, 2786), (776, 2790)], [(777, 2680), (801, 2677), (806, 2690), (804, 2702), (778, 2702)],
                [(864, 2774), (868, 2767), (876, 2763), (886, 2767), (894, 2776), (900, 2794), (900, 2805), (866, 2805)], [(776, 2760), (830, 2772), (846, 2773), (866, 2796), (900, 2800), (900, 2850), (776, 2850)],
                [(886, 2800), (890, 2789), (898, 2797), (903, 2788), (912, 2784), (926, 2785), (936, 2794), (937, 2805), (886, 2805)])
    stray = poly([(590, 2559), (596, 2556), (605, 2558), (620, 2577), (604, 2579), (600, 2582), (590, 2583), (587, 2578), (590, 2571), (591, 2564)])     # one leaf the mask colour had soaked into
    a = a * (1 - rail * (1 - posts) * (1 - leaf)) * (1 - stray); c = unmix(c, a, K)
    near = cv2.dilate((a < .5).astype(np.uint8), el(11)) > 0; e = np.maximum(np.minimum(c[..., 0], c[..., 1]) - c[..., 2] - 12, 0) * near     # cyan spill on the rims
    c = np.stack([c[..., 0] - e, c[..., 1] - .6 * e, c[..., 2] + .3 * e], -1); save('11_station', c, a)
if do('window'):
    c = R('window'); a, K = key(c, 'green'); save('12_window', unmix(c, a, K), a)
