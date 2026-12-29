"""s03a: the string slips, the tag drops, one fingertip lifts the first flap. 60 frames, drawn on twos.
Painted cels moved over a locked plate; the flap is a rigid panel turning on an exact hinge.

    uv run --with numpy --with opencv-python-headless --with scipy python ../code/shot.py stills 0 9 13 18 22 29      (from work/)
    ... shot.py film
"""
import sys, subprocess, cv2, numpy as np
cv2.setNumThreads(2)
from pathlib import Path
W, H, PT = 1152, 2048, 620
V = lambda *a: np.float64(a)
rd = lambda n: cv2.imread(n, -1).astype(np.float32)
INK = np.float32((24, 13, 17))

# ------------------------------------------------------------------ the plate and its geometry (px of M.png)
M = rd("M.png")[..., :3]
FR, BR = V(230, 1433), V(871, 736)                         # front and back corner of the top sheet's free edge
HF, HB = FR+783*V(-1, -.352), BR+760*V(-1, -.3295)         # the hinge: front end (outside the frame) and back end
UPF, UPB = V(0, -.910*783), V(0, -.910*760)                # 'straight up' for a panel this wide, seen from 38 degrees above
RI = V(.872, .299)                                         # one unit of counter to the right, in picture px
CAM, DIST = V(576, 1024), 7600.                            # weak perspective


def persp(p, z): return CAM+(p-CAM)*(1+z/DIST)


def flap_pts(th):
    c, s = np.cos(th), np.sin(th)
    f = HF+c*(FR-HF)+s*UPF; b = HB+c*(BR-HB)+s*UPB
    return persp(f, s*897), persp(b, s*871)


def thick(th, t=13.): return t*(np.sin(th)*RI+np.cos(th)*V(0, .794))


def fillpoly(pts, blur=0):
    m = np.zeros((H, W), np.uint8); cv2.fillPoly(m, [np.int32(np.round(np.float64(pts)*16))], 255, cv2.LINE_AA, 4)
    m = m.astype(np.float32)/255
    return cv2.GaussianBlur(m, (0, 0), blur) if blur else m


def line(img, p, q, col, w, a=1.):
    m = np.zeros((H, W), np.uint8); cv2.line(m, *[tuple(int(round(v*16)) for v in x) for x in (p, q)], 255, w, cv2.LINE_AA, 4)
    m = (m.astype(np.float32)/255*a)[..., None]; img[:] = img*(1-m)+np.float32(col)*m


def warp(src, a, b):
    return cv2.warpPerspective(src, cv2.getPerspectiveTransform(np.float32(a), np.float32(b)), (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)


def hatch(seed=2, step=13):
    """fixed pen lines for the shadows, same slant as the painted packet shadow"""
    m = np.zeros((H, W), np.uint8); rng = np.random.default_rng(seed)
    for c in np.arange(-W, H+W, step):
        x = -30.
        while x < W:
            L = rng.uniform(60, 240); y = c+x*-.62+rng.uniform(-2, 2)
            cv2.line(m, (int(x*8), int(y*8)), (int((x+L)*8), int((y-.62*L)*8)), int(rng.uniform(90, 230)), 2, cv2.LINE_AA, 3); x += L+rng.uniform(5, 30)
    return (m.astype(np.float32)/255)[..., None]


HATCH = hatch()


def shade(img, m, mul, add=(6, 0, 2), lines=.35, lo=58, hi=100):
    """hard violet cel shadow with pen lines; paint that already lies in shadow is not darkened twice"""
    m = m[..., None] if m.ndim == 2 else m
    L = cv2.GaussianBlur(img.astype(np.float32)@np.float32((.114, .587, .299)), (0, 0), 7)
    k = (np.clip((L-lo)/(hi-lo), 0, 1) if hi else np.ones_like(L))[..., None]
    s = img*(1-(1-np.float32(mul))*k)+np.float32(add)*k; h = HATCH*lines*k; s = s*(1-h)+INK*h
    img[:] = img*(1-m)+s*m


WOOD, CLOTH, CADD = (.86, .50, .43), (.9, .45, .54), (24, 1, 8)
CL = dict(mul=CLOTH, add=CADD, lines=.30, lo=10, hi=50)


def under_plate():
    """the plate with the top sheet gone right of the hinge: wood behind it, and the next layer of the same check"""
    U = M.copy(); d = V(1, 13)
    dn = np.roll(M, 17, 0); band = fillpoly([HB+V(-6, -8), BR+V(8, -8), BR+V(8, 16), HB+V(-6, 16)])
    U = U*(1-band[..., None])+dn*band[..., None]
    p1 = rd("plate_1.png")[..., :3]
    f1, b1 = V(271, 1478), V(864, 833); s1 = V(-1, -.345)
    src = [f1+560*s1*.42, b1+560*s1, b1, f1]
    # affine from plate_1's top face to the new layer: same edge, same slant
    A = cv2.getAffineTransform(np.float32([f1, b1, b1+500*s1]), np.float32([FR+d, BR+d, BR+d+560*V(-1, -.335)]))
    tex = cv2.warpAffine(p1, A, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)
    top = fillpoly([HF+d, HB+d, BR+d, FR+d])
    U = U*(1-top[..., None])+tex*top[..., None]
    # one more exact fold in it: it does not end here
    a, b = FR+d+.40*(BR-FR), HF+d+.40*(HB-HF)
    half = fillpoly([a, b, HB+d, BR+d]); U = U*(1-.10*half[..., None])
    line(U, a, b, INK, 4, .9); line(U, a+V(0, 4), b+V(0, 4), (120, 225, 255), 2, .75)
    line(U, HB+d, BR+d, INK, 4); line(U, FR+d, BR+d, (70, 205, 255), 3, .9)
    return U


U = under_plate()

wedge = fillpoly([V(-4, 1364), V(196, 1434), V(-4, 1393)])
M[:] = M*(1-wedge[..., None])+np.float32((40, 18, 30))*wedge[..., None]
line(M, V(-4, 1363), V(200, 1434), INK, 3, .9); line(M, V(-4, 1394), V(200, 1436), (60, 150, 235), 2, .8)

# ------------------------------------------------------------------ cels
CEL = {k: rd(f"cel_{k}.png") for k in ("pinch", "reach", "hook", "tag_hang", "tag_only", "knot")}
for c in CEL.values(): c[..., :3] *= c[..., 3:]/255


def sway(cel, x0, amp, ph):
    """the two loose ends of the red cord swing a little"""
    h, w = cel.shape[:2]; yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); y = yy-PT
    k = np.clip((y-395)/330, 0, 1.15)**1.5*np.clip((xx-x0)/10, 0, 1)*(y < 790)
    dx = amp*k*np.sin(ph-1.1*k)
    return cv2.remap(cel, xx-dx.astype(np.float32), yy, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)


def place(cel, anchor, to, turn=0., scale=1., pad=PT, squash=1., axis=0.):
    """anchor (cel px) lands on `to`; turn in degrees, clockwise. squash: foreshortening across `axis` degrees."""
    t = np.radians(turn); R = scale*np.float64([[np.cos(t), -np.sin(t)], [np.sin(t), np.cos(t)]])
    if squash != 1:
        q = np.radians(axis); Q = np.float64([[np.cos(q), -np.sin(q)], [np.sin(q), np.cos(q)]]); R = Q@np.diag([1, squash])@Q.T@R
    a = V(anchor[0], anchor[1]+pad); T = np.hstack([R, (np.float64(to)-R@a)[:, None]])
    out = cv2.warpAffine(cel, np.float32(T), (W, H), flags=cv2.INTER_AREA if scale < .8 else cv2.INTER_CUBIC)
    return np.clip(out, 0, 255), lambda p: R@(V(p[0], p[1]+pad)-a)+np.float64(to)


def over(img, lay, m=None):
    a = lay[..., 3:]/255; c = lay[..., :3]
    if m is not None: a = a*m[..., None]; c = c*m[..., None]
    img[:] = img*(1-a)+c


def shift(m, dx, dy): return cv2.warpAffine(m, np.float32([[1, 0, dx], [0, 1, dy]]), (W, H))


# ------------------------------------------------------------------ the string: the painted cord, straightened, run along a curve
RIB = rd("ribbon_raw.png")[11:34, 2:180]; RH, RL = RIB.shape[:2]
RA = np.clip(np.minimum(np.arange(RH)+.6, RH-.4-np.arange(RH))/1.6, 0, 1).astype(np.float32)


def spline(pts, n=260):
    p = np.float64(pts); p = np.vstack([2*p[0]-p[1], p, 2*p[-1]-p[-2]]); out = []
    for i in range(1, len(p)-2):
        t = np.linspace(0, 1, n//(len(p)-3)+1)[:, None][:-1]; a, b, c, d = p[i-1:i+3]
        out.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t**2+(3*b-a-3*c+d)*t**3))
    out = np.vstack(out+[p[-2:-1]]); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(out, axis=0), axis=1))]
    s = np.arange(0, L[-1], 1.5); return np.stack([np.interp(s, L, out[:, 0]), np.interp(s, L, out[:, 1])], 1)


def string(pts, width=.92, frayed=True):
    c = spline(pts); d = np.gradient(c, axis=0); d /= np.maximum(np.linalg.norm(d, axis=1), 1e-6)[:, None]; n = np.stack([d[:, 1], -d[:, 0]], 1)
    n[n[:, 1] > 0] *= 1                                    # light side follows the cord
    lay = np.zeros((H, W, 4), np.float32); hw = RH/2*width
    x0, y0 = np.maximum(np.floor(c.min(0)-30), 0).astype(int); x1, y1 = np.minimum(np.ceil(c.max(0)+30), (W, H)).astype(int)
    if x1 <= x0 or y1 <= y0: return lay
    yy, xx = np.mgrid[y0:y1, x0:x1]; P = np.stack([xx, yy], -1).reshape(-1, 2).astype(np.float64)
    from scipy.spatial import cKDTree
    dist, i = cKDTree(c).query(P, distance_upper_bound=hw+3); ok = np.isfinite(dist); i = i[ok]; q = P[ok]-c[i]
    off = np.einsum("ij,ij->i", q, n[i]); al = np.einsum("ij,ij->i", q, d[i]); s = i*1.5+al
    k = np.mod(s, 2*RL-2); k = np.where(k > RL-1, 2*RL-2-k, k); v = np.clip(RH/2-off/width-.5, 0, RH-1)
    col = cv2.remap(RIB, k.astype(np.float32)[:, None], v.astype(np.float32)[:, None], cv2.INTER_LINEAR)[:, 0]
    a = np.clip((hw-np.abs(off))/1.3, 0, 1); end = len(c)*1.5
    if frayed:                                             # three small tufts at the free end
        cut = end-9+7*np.abs(np.sin(off*.62+.6)); a *= np.clip((cut-s)/1.5, 0, 1); col = col*(1-np.clip((s-cut+4)/3, 0, 1)[:, None]*.8)
    out = np.zeros((len(P), 4), np.float32); out[ok, :3] = col*a[:, None]; out[ok, 3] = a*255
    lay[y0:y1, x0:x1] = out.reshape(y1-y0, x1-x0, 4); return lay


# ------------------------------------------------------------------ timing: one entry per drawing (2 frames each)
D = 30
KNOT = V(166, 1390)
PINCH = V(322, 1150)
pull = [(0, 0), (2, -4), (7, -10), (4, -7), (30, -36), (104, -104), (196, -150)]
reach = {7: (706, 1062, 11), 8: (672, 1112, 10), 9: (628, 1146, 9), 10: (584, 1166, 8), 11: (548, 1178, 7)}      # tip x, y, turn
theta = [0]*12+[1.2, 2.4, 2.4, 1.9, 5.0, 11, 17.5, 22.8, 26.2, 28.2, 29.3, 30.0, 30.5, 30.9, 31.3, 31.6, 31.9, 32.2]
GRIP = .36
LAND = V(770, 1548)
# the tag in the air: centre, turn, squash (tilt), height over the counter
tagfly = {5: (V(424, 1560), -13, .93, 26), 6: (V(512, 1540), -17, .80, 74), 7: (V(628, 1512), -12, .66, 66), 8: (V(738, 1534), -5, .90, 20), 9: (V(774, 1551), -3, 1, 0)}
EYE = V(493, 1666)
# the string from the eyelet on, in counter px, relative to the eyelet, for each drawing in the air
rest = [(-35, -27), (-76, -40), (-118, -30), (-152, 6), (-196, 22), (-246, 8), (-288, 22), (-306, 62), (-290, 98), (-250, 110)]


def build(d):
    th = np.radians(theta[d]); lifted = theta[d] > 0
    img = (U if lifted else M).copy()
    hand = under = None; tag = None; cord = None; tagh = 0; cordh = 0
    ph = d*.55
    # ---- the hand
    if d <= 6:
        P = PINCH+V(*pull[d]); trn = 8+[0, 0, .5, .3, 1.5, 3, 4][d]
        hand, _ = place(sway(CEL["pinch"], 1034, 9+4*(d > 3), ph), (468, 1086), P, trn)
    elif d in reach:
        x, y, trn = reach[d]; hand, _ = place(CEL["reach"], (722, 1032), (x, y), trn)
    else:
        f, b = flap_pts(th); g = f+GRIP*(b-f)
        trn = 5+8*np.sin(th)/np.sin(np.radians(32)); wob = V(0, 0)
        full = sway(CEL["hook"], 1040, 8, ph)
        hand, tr = place(full, (567, 815), g+thick(th)*.8+wob, trn)
        whole = hand; cutp = lambda g: fillpoly([tr(p) for p in [(430, 770), (556, 807-g), (568, 813-g), (650+g, 806-g), (650+g, 900), (430, 900)]])
        under = whole*cutp(8)[..., None]; hand = whole*(1-cutp(0)[..., None])        # the fingertip goes under the flap
    hm = hand[..., 3]/255 if under is None else whole[..., 3]/255

    # ---- tag and string
    if d <= 4:
        t = [-5, -5, -5.6, -5.3, -8][d]; k = KNOT+V(*[(0, 0), (0, -1), (2, -3), (1, -2), (9, -12)][d])
        tag, tr = place(CEL["tag_hang"], (404, 1318), k, t, .94, 0); tagh = 16+2*(d == 4)
        a, b = k+V(6, -16), P+V(-3, 6); u = (b-a)/np.linalg.norm(b-a); nn = V(-u[1], u[0]); vib = [0, 1.6, -1.2, 1.4, 0][d]
        cord = string([a, (a*2+b)/3+nn*vib, (a+2*b)/3-nn*vib, b], .92*[1, 1, .98, .98, .94][d], False); cordh = 10
    else:
        c, t, sq, z = tagfly.get(d, (LAND, -4, 1, 0)); tagh = z
        tag, tr = place(CEL["tag_only"], (634, 1774), c, t, .92, 0, sq, 14); e = tr(EYE)
        r1, r2 = tr((462, 1646)), tr((424, 1634))                  # along the bit of string painted in the eyelet
        if d == 5: pts = [e, r1, r2, V(196, 1412), V(176, 1364), (KNOT+P)/2+V(14, 30), P+V(-3, 6)]
        elif d == 6: pts = [e, r1, r2, V(268, 1386), V(262, 1310), V(330, 1232), V(384, 1140), P+V(-3, 6)]
        elif d == 7: pts = [e, r1, r2, r2+V(-52, -36), r2+V(-58, -104), r2+V(-10, -152), r2+V(4, -212), r2+V(-30, -262)]
        elif d == 8: pts = [e, r1, r2, r2+V(-48, -8), r2+V(-92, -40), r2+V(-142, -44), r2+V(-184, -88), r2+V(-232, -104), r2+V(-262, -150)]
        else:
            s = {9: .55, 10: .92}.get(d, 1.); l8 = [(-40, -38), (-86, -56), (-128, -62), (-170, -60), (-206, -74), (-236, -98), (-256, -124), (-268, -150), (-272, -168), (-274, -186)]
            pts = [e]+[e+V(*q)*(1-s)+V(*r)*s for q, r in zip(l8, rest)]
        cord = string(pts, .92, d > 6); cordh = {5: 14, 6: 60, 7: 74, 8: 40, 9: 16}.get(d, 7)
    tm = tag[..., 3]/255; cm = cord[..., 3]/255

    # ---- shadows on what lies still: the packet's top face, then the wood
    face = fillpoly([HF, HB, BR, FR]); wood = 1-fillpoly([V(-20, 440), HB, BR+V(3, -3), BR+V(3, 96), V(240, 1506), V(-20, 1420)])
    h_hand = 1+.9*np.sin(th)
    hs = shift(hm, 30*h_hand, 38*h_hand)*face; hw_ = shift(hm, 92*h_hand, 118*h_hand)*wood
    ts = shift(tm, 14+tagh*.8, 16+tagh*1.05); cs = shift(cm, 5+cordh*.7, 7+cordh*.9)
    if lifted:
        f, b = flap_pts(th); c, s = np.cos(th), np.sin(th); hgt = 871*s*.18*V(.417, .553)
        sf = HF+c*(FR-HF)+hgt+V(1, 13); sb = HB+c*(BR-HB)+hgt+V(1, 13)
        fs = fillpoly([HF, HB, sb, sf])*fillpoly([HF+V(1, 13), HB+V(1, 13), BR+V(1, 13), FR+V(1, 13)])
        far = shift(cv2.morphologyEx(hm, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (41, 41))), 34+150*s, 44+190*s)*face                      # the hand's shadow has moved off with it
        shade(img, np.clip(fs, 0, 1), CLOTH, CADD, .30, 10, 50)
        shade(img, np.clip(far*(1-fs), 0, 1), CLOTH, CADD, .30, 10, 50)
        # it is darker deep in the fold
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); nx, ny = 697/947, 641/947
        dist = (xx-HB[0])*nx+(yy-HB[1])*ny; deep = np.clip(1-dist/300, 0, 1)*face
        img *= 1-.45*deep[..., None]
    else:
        shade(img, np.clip(np.maximum(hs, cs*face*(cordh < 30)), 0, 1), CLOTH, CADD, .30, 10, 50)
    side = np.clip(1-face-wood, 0, 1)
    shade(img, np.clip(np.maximum.reduce([hw_, ts*(wood+side*.8), cs*(wood+side*.6)]), 0, 1), WOOD, (8, 0, 2), .28)

    # ---- tag and string that lie or hang under the hand
    over(img, tag)
    if d >= 5 or True: shade(img, shift(cm, 4, 6)*tm*.75, (.8, .62, .60), (0, 0, 0), 0, 0, 0)
    over(img, cord)
    if d <= 4:                                                       # the knot sits on top of the taut string
        kn, _ = place(CEL["knot"], (404, 1318), k, t, .94*(1 if d < 4 else .9), 0); over(img, kn)

    # ---- the flap
    if lifted:
        over(img, under)
        f, b = flap_pts(th); q0 = [HF, HB, BR, FR]; q1 = [HF, HB, b, f]
        n = thick(th); lift = np.sin(th)
        # its two visible edges, from the painted ones
        for (p0, p1), (r0, r1) in (((FR, BR), (f, b)), ((HF, FR), (HF, f))):
            off = V(0, 11.5); tex = warp(M, [p0, p1, p1+off, p0+off], [r0, r1, r1+n, r0+n]); m = fillpoly([r0, r1, r1+n, r0+n])
            img[:] = img*(1-m[..., None])+tex*(1.0+.12*lift)*m[..., None]
        line(img, f+n, b+n, INK, 3); line(img, HF+n*.2, f+n, INK, 3); line(img, b, b+n, INK, 3)
        tex = warp(M, q0, q1); m = fillpoly(q1)
        ths = shift(hm, 12, 15)*(hand[..., 3] < 250)
        tex = tex*(1+.05*lift); shade(tex, np.clip(ths, 0, 1), CLOTH, CADD, .30, 10, 50)
        img[:] = img*(1-m[..., None])+tex*m[..., None]
        line(img, HB, b, INK, 4); line(img, f, b, (150, 238, 255), 3, .55+.4*min(1, lift*2))
        # the hinge: one razor-sharp crease
        a = min(1., theta[d]/12); u = (HF-HB)/np.linalg.norm(HF-HB); o = V(-u[1], u[0])
        line(img, HB, HF, INK, 4, .85*a); line(img, HB+o*4, HF+o*4, (150, 238, 255), 2, .8*a)
    over(img, hand)
    global CLEAR
    CLEAR = np.clip(np.maximum.reduce([tm, hm, cm]), 0, 1)
    return np.clip(img, 0, 255).astype(np.uint8)


def finish(img, f):
    out = cv2.resize(img, (1080, 1920), interpolation=cv2.INTER_AREA)
    sys.path.insert(0, str(Path(__file__).resolve().parents[4]/"art/lib/dust_light"))
    try:
        import dust_light as dl
        k = cv2.resize(CLEAR, (1080, 1920), interpolation=cv2.INTER_AREA)[..., None]
        return np.round(dl.comp(out, f, "dust_beam:0.9")*(1-k)+out*k).astype(np.uint8)
    except Exception as ex:
        if f == 0: print("no dust:", ex)
        return out


if __name__ == "__main__":
    if sys.argv[1] == "stills":
        ds = [int(x) for x in sys.argv[3:]]; tag = sys.argv[2]
        ims = []
        for d in ds: ims.append(finish(build(d), 2*d))
        for d, im in zip(ds, ims): cv2.imwrite(f"{tag}_{d:02d}.png", im)
        n = min(len(ims), 6); rows = [np.hstack([cv2.resize(i, (324, 576), interpolation=cv2.INTER_AREA) for i in ims[r:r+n]]) for r in range(0, len(ims), n)]
        w = max(r.shape[1] for r in rows); cv2.imwrite(f"{tag}_sheet.png", np.vstack([np.pad(r, ((0, 0), (0, w-r.shape[1]), (0, 0))) for r in rows]))
    else:
        out = sys.argv[2]
        p = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", "1080x1920", "-r", "24", "-i", "-", "-vf", "scale=out_color_matrix=bt709:out_range=tv",
                              "-c:v", "libx264", "-preset", "slow", "-crf", "10", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
                              "-color_range", "tv", "-movflags", "+faststart", out], stdin=subprocess.PIPE)
        for d in range(D):
            im = build(d)
            for k in range(2):
                fr = finish(im, 2*d+k); p.stdin.write(fr.tobytes())
                if 2*d+k in (0, 59): cv2.imwrite("first.png" if d == 0 else "last.png", fr)
        p.stdin.close(); print("ffmpeg", p.wait())
