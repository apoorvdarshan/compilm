"""Cut the drawn cels (hand pinching, hand reaching, hand hooked, tags, string) out of the drawings, with their ink lines.
Every hand cel is saved on a bigger canvas: PT px extra at the top and PR at the right, where the sleeve runs on."""
import cv2, numpy as np
from scipy import ndimage as ndi
PT, PR = 620, 420


def poly(shape, pts):
    m = np.zeros(shape[:2], np.uint8); cv2.fillPoly(m, [np.int32(pts)], 255); return m > 0


def big(mask, n=1):
    l, k = ndi.label(mask)
    if not k: return mask
    s = ndi.sum(mask, l, range(1, k+1)); keep = np.argsort(s)[::-1][:n]+1
    return np.isin(l, keep)


def ell(r): return cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2*r+1, 2*r+1))
def dil(m, r): return cv2.dilate(m.astype(np.uint8), ell(r)) > 0
def ero(m, r): return cv2.erode(m.astype(np.uint8), ell(r)) > 0
def close(m, r): return cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_CLOSE, ell(r)) > 0


def fill_small(m, area):
    l, k = ndi.label(~m); s = ndi.sum(~m, l, range(1, k+1))
    return m | np.isin(l, [i+1 for i, a in enumerate(s) if a < area])


def soft(m, s=0.9): return np.clip(cv2.GaussianBlur(m.astype(np.float32), (0, 0), s), 0, 1)


def sleeve(img, alpha, axis, left, cuff_r, low, navy, dark, seed=3):
    """Run the sleeve on past the top and right of the frame.
    axis = dx per px up; left = a point on the left contour; cuff_r = right end of the cuff; low = y of the lower cuff rim at the
    right frame edge; navy / dark = the sleeve's flat colour and its shaded colour (BGR)."""
    h, w = img.shape[:2]; H, W = h+PT, w+PR
    out = np.zeros((H, W, 3), np.float32); a = np.zeros((H, W), np.float32)
    out[PT:, :w] = img; a[PT:, :w] = alpha
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); X, Y = xx, yy-PT
    u = X + axis*Y                                       # constant along the arm
    u0 = left[0]+axis*left[1]; u1 = cuff_r[0]+axis*cuff_r[1]
    new = ((Y < 1) & (u > u0-3) & (u < u1)) | ((X >= w-1) & (u < u1) & (Y < cuff_low(X, w, cuff_r, low)))
    # flat colour, a little darker towards the shaded side
    k = np.clip((u-u0-95)/120, 0, 1)[..., None]
    flat = np.float32(navy)*(1-k)+np.float32(dark)*k
    out[new] = flat[new]; a[new] = 1
    # the sunlit rim with its brush teeth: carried up the arm from the drawn strip
    per = 116; ys = 6+np.mod(Y-6, per); xs = X-axis*(ys-Y)
    rim = new & (Y < 1) & (u < u0+92)
    src = cv2.remap(img, xs, ys, cv2.INTER_LINEAR); sa = cv2.remap(alpha, xs, ys, cv2.INTER_LINEAR)
    out[rim] = src[rim]; a[rim] = sa[rim]
    # pen hatching on the shaded side
    rng = np.random.default_rng(seed); lay = np.zeros((H, W), np.uint8)
    n = 0
    for uu in np.arange(u0+104, u1-4, 8.5):
        y = float(rng.uniform(-40, 60))
        while y > -PT-120:
            L = rng.uniform(90, 230) if uu > u0+170 else rng.uniform(40, 110)
            slant = axis+rng.uniform(.03, .09); j = rng.uniform(-2, 2)
            p = np.float32([[uu-axis*y+j, y+PT], [uu-axis*y+j+slant*L*.5+rng.uniform(-1, 1), y+PT-L*.5], [uu-axis*y+j+slant*L, y+PT-L]])
            cv2.polylines(lay, [np.int32(p*8)], False, 255, 2 if uu > u0+150 else 1, cv2.LINE_AA, 3)
            y -= L+rng.uniform(4, 26); n += 1
    for yv in np.arange(-10, low, 11):                   # and right of the frame, down to the cuff
        for s in range(3):
            x = w-14+s*70+rng.uniform(-6, 6); L = rng.uniform(60, 110)
            p = np.float32([[x, yv+PT+30], [x+(axis+.05)*L, yv+PT+30-L]])
            cv2.polylines(lay, [np.int32(p*8)], False, 255, 2, cv2.LINE_AA, 3)
    t = (lay/255.*new*np.clip((u-u0-100)/60, 0, 1))[..., None]*.8
    out = out*(1-t)+np.float32((26, 15, 19))*t
    # clean contour on the right, round the cuff's end
    a[(u > u1) & (X > w-160) & (Y < cuff_r[1]+6)] = 0
    a[(X >= w) & (Y > cuff_low(X, w, cuff_r, low))] = 0
    a[(X > cuff_r[0]) & (u > u1)] = 0
    ink = np.exp(-((u-u1)/2.9)**2)*(Y < cuff_r[1]+3)*(X > w-160)
    rimk = np.exp(-((Y-cuff_low(X, w, cuff_r, low))/2.4)**2)*(X >= w-3)*(X <= cuff_r[0]+1)
    lk = np.exp(-((u-u0)/2.2)**2)*(Y < 1)
    k2 = np.clip(np.maximum.reduce([ink, rimk, lk]), 0, 1)
    out = out*(1-k2[..., None])+np.float32((24, 13, 17))*k2[..., None]
    a = np.maximum(a, np.clip(k2*1.15, 0, 1))
    return np.dstack([np.clip(out, 0, 255), a*255])


def cuff_low(X, w, cuff_r, low):
    t = np.clip((X-w)/max(cuff_r[0]-w, 1), 0, 1)
    return cuff_r[1]+(low-cuff_r[1])*np.sqrt(np.clip(1-t**2, 0, 1))


def skin_mask(im, region, cut=()):
    b, g, r = [im[..., i].astype(int) for i in range(3)]
    s = poly(im.shape, region) & (r > 118) & (b > 74) & (r-b > 18) & (b > 0.42*g)
    for c in cut: s &= ~poly(im.shape, c)
    s = big(close(s, 2)); s = fill_small(s, 500)
    return big(cv2.morphologyEx(s.astype(np.uint8), cv2.MORPH_OPEN, ell(3)) > 0)


def red_mask(im, region):
    b, g, r = [im[..., i].astype(int) for i in range(3)]
    m = (r > 95) & (g < 78) & (b < 78) & (r > 2.0*np.maximum(g, b)) & poly(im.shape, region)
    m = ndi.binary_opening(close(m, 2), iterations=2)
    l, k = ndi.label(m); s = ndi.sum(m, l, range(1, k+1))
    return np.isin(l, [i+1 for i, v in enumerate(s) if v > 260])


def match(dst, src, zone, w):
    """bring dst's colours in zone to src's mean, with weight map w"""
    for i in range(3):
        a, b = dst[..., i][zone], src[..., i][zone]
        k = np.clip(b.std()/max(a.std(), 1), .75, 1.05)
        dst[..., i] = dst[..., i]*(1-w)+((dst[..., i]-np.median(a))*k+np.median(b))*w


def main():
    NAVY, DARK = None, None
    e = cv2.imread("key_e.png").astype(np.float32)
    NAVY = np.median(e[20:120, 960:1000].reshape(-1, 3), 0); DARK = np.median(e[20:140, 1100:1150].reshape(-1, 3), 0)+8
    print("navy", NAVY, "dark", DARK)
    # 1 the pinching hand (key_e)
    s = skin_mask(e, [(352, 740), (600, 470), (800, 340), (880, 232), (1115, 235), (1010, 560), (975, 800), (960, 930), (860, 990), (760, 1010),
                      (690, 1060), (570, 1115), (500, 1130), (455, 1095), (352, 960)],
                  cut=[[(452, 1130), (456, 1088), (468, 1078), (474, 1092), (478, 1130)]])
    wrist = poly(e.shape, [(889, 236), (864, 278), (846, 302), (1010, 420), (1042, 345), (1062, 330), (1100, 255)])
    red = red_mask(e, [(826, 262), (960, 262), (1060, 330), (1135, 350), (1135, 440), (1112, 680), (1076, 745), (1046, 745), (1040, 420), (985, 415), (970, 330), (826, 330)])
    sl = poly(e.shape, [(934, -2), (846, 180), (851, 202), (888, 240), (980, 300), (1062, 336), (1100, 352), (1152, 363), (1152, -2)])
    m = np.maximum.reduce([soft(dil(s, 3)), soft(wrist), soft(dil(red, 3)), soft(sl)])
    cv2.imwrite("cel_pinch.png", sleeve(e, m, 0.483, (846, 180), (1192, 330), 363, NAVY, DARK))

    # 2 the hooked hand on green, colours brought to the same hand as drawn in the scene (end_3)
    g = cv2.imread("handlift_1.png").astype(np.float32); B, G, R = cv2.split(g)
    m = 1-np.clip((G-np.maximum(B, R)-18)/70, 0, 1); m = np.clip((m-0.15)/0.75, 0, 1)
    g = cv2.merge([B, np.where(m < .995, np.minimum(G, np.maximum(B, R)*0.96+3), G), R])
    sc = cv2.imread("end_3.png").astype(np.float32)
    skin = (g[..., 2] > 130) & (g[..., 0] > 62) & (g[..., 2]-g[..., 0] < 175) & (m > .9)
    cloth = poly(g.shape, [(945, 0), (850, 170), (900, 165), (1050, 205), (1152, 270), (1152, 0)]) & (g[..., 2] < 125) & (m > .9)
    cord = (g[..., 2] > 120) & (g[..., 1] < 85) & (g[..., 0] < 85) & (m > .9) & poly(g.shape, [(820, 250), (1152, 250), (1152, 780), (1000, 780), (960, 420), (820, 420)])
    z = ero(skin, 6) & poly(g.shape, [(560, 480), (860, 250), (960, 300), (900, 640), (640, 700)])
    print("skin", np.median(g[z], 0), "->", np.median(sc[z], 0))
    match(g, sc, z, soft(skin & ~cord, 1.5))
    match(g, sc, ero(cloth, 4), soft(cloth, 1.5))
    zc = ero(cord, 2); print("cord", np.median(g[zc], 0), "->", np.median(e[ero(red, 2)], 0))
    for i in range(3):
        w = soft(cord, 1.0); g[..., i] += w*(np.median(e[..., i][ero(red, 3)])-np.median(g[..., i][zc]))
    g = np.clip(g, 0, 255)
    cv2.imwrite("cel_hook.png", sleeve(g, m, 0.49, (846, 170), (1198, 325), 365, NAVY, DARK, 5))

    # 3 the reaching hand (mid_3) with the hooked hand's wrist, cuff and cord: the cord hides the join
    r = cv2.imread("mid_3.png").astype(np.float32)
    s = skin_mask(r, [(530, 760), (590, 560), (740, 460), (905, 330), (1120, 330), (1100, 440), (1085, 700), (1140, 800), (1080, 930), (1020, 990), (930, 1030),
                      (850, 1075), (820, 1060), (790, 1000), (720, 1045), (690, 1010), (690, 940), (760, 700), (690, 660), (560, 765)])
    s &= ~poly(r.shape, [(880, 200), (880, 380), (925, 352), (1000, 335), (1060, 365), (1110, 405), (1152, 405), (1152, 200)])
    body = np.zeros((2048+PT, 1152+PR, 4), np.float32)
    body[PT:, :1152, :3] = r; body[PT:, :1152, 3] = soft(dil(s, 3))*255
    up = cv2.imread("cel_hook.png", -1).astype(np.float32)
    keep = poly(up.shape, [(700, 0), (1572, 0), (1572, 1010+PT-620+400), (1140, 780+PT), (1000, 780+PT), (1022, 420+PT), (975, 392+PT), (985, 345+PT), (930, 300+PT), (880, 283+PT), (846, 312+PT), (826, 318+PT)])
    # pixels of the back of the hand below the cord do not belong to the graft
    lowskin = poly(up.shape, [(846, 312+PT), (880, 292+PT), (935, 296+PT), (985, 325+PT), (1022, 352+PT), (1038, 366+PT), (1010, 480+PT), (700, 700+PT)])
    red_up = (up[..., 2] > 100) & (up[..., 1] < 95) & (up[..., 0] < 95) & (up[..., 3] > 200)
    red_up = dil(ndi.binary_opening(red_up, iterations=1), 3) & (np.arange(up.shape[0])[:, None] > 240+PT)
    gm = soft((keep & ~lowskin) | (red_up & poly(up.shape, [(820, 250+PT), (1152, 250+PT), (1152, 780+PT), (1000, 780+PT), (960, 430+PT), (820, 330+PT)])))
    up[..., 3] *= gm
    a0, a1 = np.float32([838, 305+PT]), np.float32([1045, 355+PT]); b0, b1 = np.float32([917, 368+PT]), np.float32([1104, 402+PT])
    da, db = a1-a0, b1-b0; sca = np.linalg.norm(db)/np.linalg.norm(da); th = np.arctan2(db[1], db[0])-np.arctan2(da[1], da[0])
    Rm = sca*np.float32([[np.cos(th), -np.sin(th)], [np.sin(th), np.cos(th)]]); M = np.hstack([Rm, (b0-Rm@a0)[:, None]])
    pm = up.copy(); pm[..., :3] *= pm[..., 3:]/255
    pm = cv2.warpAffine(pm, M, (up.shape[1], up.shape[0]), flags=cv2.INTER_CUBIC); pa = np.clip(pm[..., 3:]/255, 0, 1)
    ba = body[..., 3:]/255; oa = pa+ba*(1-pa); col = (pm[..., :3]+body[..., :3]*ba*(1-pa))/np.maximum(oa, 1e-4)
    cv2.imwrite("cel_reach.png", np.dstack([np.clip(col, 0, 255), oa*255]))
    print("graft scale", round(float(sca), 3), "turn", round(float(np.degrees(th)), 1))

    # 4 the hanging tag with knot and loop (key_e), and the taut string as a straight ribbon
    tag = [(449, 1394), (478, 1396), (873, 1503), (895, 1545), (846, 1746), (818, 1770), (357, 1665), (333, 1626), (387, 1436)]
    knot = [(396, 1297), (377, 1306), (372, 1326), (381, 1340), (399, 1340), (416, 1386), (436, 1426), (458, 1455), (478, 1464), (486, 1448), (483, 1408), (469, 1370),
            (452, 1346), (436, 1328), (437, 1312), (428, 1302), (412, 1301)]
    gap = [(414, 1341), (425, 1337), (442, 1360), (457, 1398), (448, 1399), (433, 1378)]
    kn = poly(e.shape, knot) & ~poly(e.shape, gap)
    cv2.imwrite("cel_tag_hang.png", np.dstack([e, np.maximum(soft(poly(e.shape, tag)), soft(kn))*255]))
    cv2.imwrite("cel_knot.png", np.dstack([e, soft(kn)*255]))
    p0, p1 = np.float32([411, 1288]), np.float32([466, 1096]); d = p1-p0; L = np.linalg.norm(d); d /= L; n = np.float32([-d[1], d[0]])
    T, S = np.meshgrid(np.arange(int(L)), np.arange(-20, 21)); q = p0+T[..., None]*d+S[..., None]*n
    cv2.imwrite("ribbon_raw.png", cv2.remap(e, q[..., 0].astype(np.float32), q[..., 1].astype(np.float32), cv2.INTER_CUBIC))

    # 5 the fallen tag with its loose string (end_3)
    f = cv2.imread("end_3.png").astype(np.float32); b, gg, rr = [f[..., i] for i in range(3)]
    tag = [(436, 1616), (478, 1601), (895, 1709), (916, 1742), (856, 1928), (826, 1947), (371, 1829), (352, 1794), (414, 1648)]
    sreg = poly(f.shape, [(145, 1640), (380, 1600), (500, 1610), (505, 1675), (440, 1665), (330, 1710), (230, 1690), (215, 1760), (285, 1770), (290, 1815), (180, 1825), (145, 1760)])
    s = sreg & (b > 104) & (gg > 150) & (rr-b < 128); s = close(s, 5); s = cv2.morphologyEx(s.astype(np.uint8), cv2.MORPH_OPEN, ell(4)) > 0
    s = fill_small(big(s), 300)
    cv2.imwrite("cel_tag_flat.png", np.dstack([f, np.maximum(soft(poly(f.shape, tag)), soft(dil(s, 3)))*255]))
    cv2.imwrite("cel_tag_only.png", np.dstack([f, soft(poly(f.shape, tag))*255]))


def on(n, s, bg=(150, 90, 90)):
    c = cv2.imread(n, -1).astype(np.float32); a = c[..., 3:]/255
    return cv2.resize(c[..., :3]*a+np.float32(bg)*(1-a), None, fx=s, fy=s, interpolation=cv2.INTER_AREA)


if __name__ == "__main__":
    main()
    a = np.hstack([on(n, .5)[60:900, 150:] for n in ("cel_pinch.png", "cel_reach.png", "cel_hook.png")]); cv2.imwrite("cels3.png", a)
    r = cv2.resize(cv2.imread("ribbon_raw.png"), None, fx=4, fy=4)
    b = np.hstack([on(n, 1.0)[1580:1960, 130:950] for n in ("cel_tag_hang.png", "cel_tag_flat.png")]); b[:r.shape[0], :r.shape[1]] = r
    cv2.imwrite("cels4.png", b); print(a.shape, b.shape)
