import re
p="../code/cels.py"; s=open(p).read()
a=s.index("def sleeve("); b=s.index("def cuff_low(")
new='''def stroke(lay, p, q, w, rng):
    """one tapered pen stroke, p to q"""
    p, q = np.float64(p), np.float64(q); d = q-p; L = np.linalg.norm(d); n = np.float64([-d[1], d[0]])/L
    t = np.linspace(0, 1, 9)[:, None]; bow = rng.uniform(-1.5, 1.5)
    c = p+d*t+n*bow*np.sin(np.pi*t); r = w/2*np.sin(np.pi*np.clip(t, .02, .98))**.55
    cv2.fillPoly(lay, [np.int32(np.round(np.vstack([c+n*r, (c-n*r)[::-1]])*16))], 255, cv2.LINE_AA, 4)


def sleeve(img, alpha, cuff_r, front, low, navy, seed=3):
    """Run the sleeve on past the top and right of the frame. The left contour is measured from the drawing.
    cuff_r = right end of the cuff; front / low = y of the front and back rim of the cuff at the right frame edge."""
    h, w = img.shape[:2]; H, W = h+PT, w+PR
    ys = np.arange(6, 118); xsL = np.array([np.argmax(alpha[y, 700:] > .5)+700 for y in ys])
    k1, k0 = np.polyfit(ys, xsL, 1); axis = -k1
    out = np.zeros((H, W, 3), np.float32); a = np.zeros((H, W), np.float32)
    out[PT:, :w] = img; a[PT:, :w] = alpha
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); X, Y = xx, yy-PT
    u = X+axis*Y; u0 = k0; u1 = cuff_r[0]+axis*cuff_r[1]
    t = np.clip((X-w)/(cuff_r[0]-w), 0, 1)
    fr = front+(cuff_r[1]-front)*(.55*t+.45*t**3); lo = cuff_r[1]+(low-cuff_r[1])*np.sqrt(1-t**2)
    top = (Y < 1) & (u > u0-1) & (u < u1); right = (X >= w-1) & (u < u1) & (Y >= 1) & (Y < lo)
    new = top | right
    k = np.clip((u-u0-120)/150, 0, 1)[..., None]
    out[new] = (np.float32(navy)*(1-k)+np.float32(navy)*.80*k)[new]; a[new] = 1
    # sunlit rim with its brush teeth, carried up the arm
    per = 112; yq = 6+np.mod(Y-6, per); xq = X-axis*(yq-Y)
    rim = (Y < 1) & (u < u0+70) & (u > u0-8)
    src = cv2.remap(img, xq, yq, cv2.INTER_LINEAR); sa = cv2.remap(alpha, xq, yq, cv2.INTER_LINEAR)
    out[rim] = src[rim]; a[rim] = sa[rim]
    # pen hatching in the drawing's own slant
    rng = np.random.default_rng(seed); lay = np.zeros((H, W), np.uint8); SL = .72
    start = lambda y: u0+128-axis*y                       # x where the shade begins at height y
    for c in np.arange(u0-500, u1+900, 8.2):              # x + SL*y = c
        y = 330+rng.uniform(0, 80)
        while y > -PT-60:
            L = rng.uniform(120, 260); p, q = (c-SL*y, y+PT), (c-SL*(y-L), y-L+PT)
            if q[0] > start(y-L)-20 or p[0] > start(y):
                if p[0] < start(y)+rng.uniform(-14, 14):  # begin at the edge of the shade
                    yy0 = (c-u0-128)/(SL-axis); p = (c-SL*yy0, yy0+PT) if y-L < yy0 < y else p
                if p[1]-q[1] > 24: stroke(lay, p, q, 3.0 if c-SL*y+axis*y > u0+210 else 2.4, rng)
            y -= L*.9
    hem = right & (Y > fr-26)
    inside = right & (Y > fr)
    fade = np.clip(np.where(X < w-1, (18-Y)/18, 1), 0, 1)*(u > u0+100)
    zone = (new | ((Y < 18) & (Y >= 0) & (X < w) & (u > u0+110))) & ~hem
    tt = (lay/255.*zone*fade)[..., None]*.85
    out = out*(1-tt)+np.float32((30, 17, 22))*tt
    out[hem] = np.float32(navy)*.86; out[inside] = np.float32((38, 22, 26))
    # clean contours
    a[(u > u1) & (X > w-170) & (Y < cuff_r[1]+8)] = 0
    a[(X >= w-1) & (Y > lo)] = 0; a[(X > cuff_r[0]) & (u > u1)] = 0
    ln = lambda d, s: np.exp(-(d/s)**2)
    ink = ln(u-u1, 2.6)*(Y < cuff_r[1]+2)*(X > w-170)
    r2 = ln(Y-lo, 2.4)*(X >= w-2)*(X <= cuff_r[0]+1); r1 = ln(Y-fr, 2.2)*(X >= w-2)*(X <= cuff_r[0]+1)
    lk = ln(u-u0-1, 2.0)*(Y < 1)
    k2 = np.clip(np.maximum.reduce([ink, r1, r2, lk]), 0, 1)
    out = out*(1-k2[..., None])+np.float32((24, 13, 17))*k2[..., None]; a = np.maximum(a, np.clip(k2*1.15, 0, 1))
    print("sleeve axis", round(float(axis), 3), "u0", round(float(u0), 1))
    return np.dstack([np.clip(out, 0, 255), a*255])


'''
s=s[:a]+new+s[b:]
s=s.replace('sleeve(e, m, 0.483, (846, 180), (1192, 330), 363, NAVY, DARK)','sleeve(e, m, (1196, 332), 284, 363, NAVY)')
s=s.replace('sleeve(g, m, 0.49, (846, 170), (1198, 325), 365, NAVY, DARK, 5)','sleeve(g, m, (1198, 326), 260, 365, NAVY, 5)')
# reach: full pinky side
s=s.replace('(905, 330), (1120, 330), (1100, 440), (1085, 700), (1140, 800)','(905, 330), (1120, 330), (1098, 450), (1096, 690), (1145, 800)')
s=s.replace('''    body = np.zeros((2048+PT''','''    s |= poly(r.shape, [(1000, 440), (1097, 447), (1073, 488), (1057, 553), (1058, 594), (1068, 647), (1086, 706), (1100, 745), (1062, 745), (1010, 600)])
    body = np.zeros((2048+PT''')
# all three hands share the reaching hand's skin tone
s=s.replace('''    sc = cv2.imread("end_3.png").astype(np.float32)
''','''    sc = cv2.imread("mid_3.png").astype(np.float32)
''')
s=s.replace('''    match(g, sc, z, soft(skin & ~cord, 1.5))''','''    zr = poly(g.shape, [(820, 540), (900, 440), (1000, 440), (1010, 600), (900, 620)])
    ws = soft(skin & ~cord, 1.5)
    for i in range(3): g[..., i] += ws*(np.median(sc[..., i][zr])-np.median(g[..., i][z]))
    print("reach skin", np.median(sc[zr], 0))''')
s=s.replace('''    match(g, sc, ero(cloth, 4), soft(cloth, 1.5))''','''    wc = soft(cloth, 1.5); ec = ero(cloth, 4)
    for i in range(3): g[..., i] += wc*(NAVY[i]-np.median(g[..., i][ec & poly(g.shape, [(900, 100), (960, 0), (1040, 0), (980, 150)])]))''')
# the fallen tag: no change; sheet names
s=s.replace('"cels3.png"','"cels5.png"').replace('"cels4.png"','"cels6.png"')
open(p,"w").write(s)

p="../code/shot.py"; s=open(p).read()
s=s.replace('import sys, subprocess, cv2, numpy as np','import sys, subprocess, cv2, numpy as np\ncv2.setNumThreads(2)')
a=s.index("def shade("); b=s.index("def under_plate")
s=s[:a]+'''def shade(img, m, mul, add=(6, 0, 2), lines=.35, lo=58, hi=100):
    """hard violet cel shadow with pen lines; paint that already lies in shadow is not darkened twice"""
    m = m[..., None] if m.ndim == 2 else m
    L = cv2.GaussianBlur(img.astype(np.float32)@np.float32((.114, .587, .299)), (0, 0), 7)
    k = (np.clip((L-lo)/(hi-lo), 0, 1) if hi else np.ones_like(L))[..., None]
    s = img*(1-(1-np.float32(mul))*k)+np.float32(add)*k; h = HATCH*lines*k; s = s*(1-h)+INK*h
    img[:] = img*(1-m)+s*m


WOOD, CLOTH, CADD = (.86, .50, .43), (.9, .45, .54), (24, 1, 8)
CL = dict(mul=CLOTH, add=CADD, lines=.30, lo=10, hi=50)


'''+s[b:]
s=s.replace("CLOTH, (10, 0, 2), .30)","CLOTH, CADD, .30, 10, 50)")
s=s.replace("shade(img, shift(cm, 4, 6)*tm*.75, (.8, .62, .60), (0, 0, 0), 0)","shade(img, shift(cm, 4, 6)*tm*.75, (.8, .62, .60), (0, 0, 0), 0, 0, 0)")
# theta
s=re.sub(r"theta = .*", "theta = [0]*12+[1.2, 2.4, 2.4, 1.9, 5.0, 11, 17.5, 22.8, 26.2, 28.2, 29.3, 30.0, 30.5, 30.9, 31.3, 31.6, 31.9, 32.2]", s)
s=s.replace('trn = 5+10*np.sin(th)/np.sin(np.radians(38))','trn = 5+8*np.sin(th)/np.sin(np.radians(32))')
# fingertip under the flap at the crook of the finger
s=s.replace("hand, tr = place(full, (578, 834), g+thick(th)*1.1+wob, trn)","hand, tr = place(full, (567, 815), g+thick(th)*.8+wob, trn)")
s=s.replace('''        tipm = fillpoly([tr(p) for p in [(480, 780), (590, 806), (612, 830), (612, 900), (480, 900)]])     # the fingertip goes under the flap
        under = hand*tipm[..., None]; hand = hand*(1-tipm[..., None])''','''        whole = hand; cutp = lambda g: fillpoly([tr(p) for p in [(430, 770), (556, 807-g), (568, 813-g), (650+g, 806-g), (650+g, 900), (430, 900)]])
        under = whole*cutp(8)[..., None]; hand = whole*(1-cutp(0)[..., None])        # the fingertip goes under the flap''')
s=s.replace("hm = hand[..., 3]/255 if under is None else np.clip(hand[..., 3]/255+under[..., 3]/255, 0, 1)","hm = hand[..., 3]/255 if under is None else whole[..., 3]/255")
# string paths
s=re.sub(r"        if d == 5: pts = .*\n        elif d == 6: pts = .*\n        elif d == 7: pts = .*\n        elif d == 8: pts = .*\n",
'''        r1, r2 = tr((462, 1646)), tr((424, 1634))                  # along the bit of string painted in the eyelet
        if d == 5: pts = [e, r1, r2, V(196, 1412), V(176, 1364), (KNOT+P)/2+V(14, 30), P+V(-3, 6)]
        elif d == 6: pts = [e, r1, r2, V(268, 1386), V(262, 1310), V(330, 1232), V(384, 1140), P+V(-3, 6)]
        elif d == 7: pts = [e, r1, r2, r2+V(-52, -36), r2+V(-58, -104), r2+V(-10, -152), r2+V(4, -212), r2+V(-30, -262)]
        elif d == 8: pts = [e, r1, r2, r2+V(-48, -8), r2+V(-92, -40), r2+V(-142, -44), r2+V(-184, -88), r2+V(-232, -104), r2+V(-262, -150)]
''',s)
# keep the slit of s01: a dark wedge between the top sheet and the next layer, closing towards the string
s=s.replace('''# ------------------------------------------------------------------ cels
CEL''','''wedge = fillpoly([V(-4, 1364), V(196, 1434), V(-4, 1393)])
M[:] = M*(1-wedge[..., None])+np.float32((40, 18, 30))*wedge[..., None]
line(M, V(-4, 1363), V(200, 1434), INK, 3, .9); line(M, V(-4, 1394), V(200, 1436), (60, 150, 235), 2, .8)

# ------------------------------------------------------------------ cels
CEL''')
# lit slivers on the shaded layer
s=s.replace("far = shift(hm, 34+150*s, 44+190*s)*face","far = shift(cv2.morphologyEx(hm, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (41, 41))), 34+150*s, 44+190*s)*face")
# dust stays off the tag and the hand
s=s.replace("    return np.clip(img, 0, 255).astype(np.uint8)\n\n\ndef finish(img, f):","    global CLEAR\n    CLEAR = np.clip(np.maximum.reduce([tm, hm, cm]), 0, 1)\n    return np.clip(img, 0, 255).astype(np.uint8)\n\n\ndef finish(img, f):")
s=s.replace('return dl.comp(out, f, "dust_beam:0.9")','''k = cv2.resize(CLEAR, (1080, 1920), interpolation=cv2.INTER_AREA)[..., None]
        return np.round(dl.comp(out, f, "dust_beam:0.9")*(1-k)+out*k).astype(np.uint8)''')
s=s.replace("ims = [finish(build(d), 2*d) for d in ds]","ims = []\n        for d in ds: ims.append(finish(build(d), 2*d))")
open(p,"w").write(s)
