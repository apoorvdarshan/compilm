#!/usr/bin/env -S uv run -q --no-project --with numpy --with opencv-python-headless python
"""s14a: the navy packet wakes. Drawn cels, moved exactly.

  rig.py V|C out.mp4                 render the take (V: the v2 master packet, C: the straight-edged packet)
  rig.py V|C 0,12,24 out.png         look at some frames side by side
"""
import os, sys
import cv2
import numpy as np

H = os.path.dirname(os.path.abspath(__file__))
R = os.path.normpath(H + '/../../..')
W = H + '/work/'
sys.path.insert(0, R + '/art/lib/dust_light')
import dust_light as dl
cv2.setNumThreads(2)


def rd(p): return cv2.imread(p).astype(np.float32)
def A(*p): return np.array(p, np.float32)


CFG = dict(
    V=dict(
        plate=R + '/art/v2/packet_navy.png', org=(512, 651),
        # the opening between the folds, 3x crop coordinates: its upper edge, then the rest
        up=A((225, 1060), (280, 1040), (360, 1012), (440, 986), (520, 967), (600, 953), (680, 943), (760, 937), (840, 939), (900, 949), (914, 958)),
        rest=A((905, 985), (896, 1040), (906, 1078), (860, 1099), (800, 1109), (720, 1121), (640, 1127), (560, 1130), (440, 1128), (320, 1122), (240, 1117), (230, 1090)),
        # the cloth panel above it, plate coordinates: back edge, left side from below, right side from above
        back=A((765, 786), (905, 838)), left=A((590, 972), (612, 942), (645, 895), (690, 832), (735, 790)), right=A((834, 905), (824, 940)),
        drop=30, wl=.75, wr=.45, line=3,
        iris=(597, 1001, 88), pupil=(592, 1009, 27), gaze=(427, 1052), seed=(640, 1060), cut=.12, skin=18, lit=(715, 1050), litk=dict(white=(640, 1065), left=(620, 1065), half=(715, 1092)),
        tails=[A((486, 1040), (440, 1052), (385, 1085), (335, 1120), (308, 1160), (290, 1215), (258, 1304), (300, 1262), (345, 1200), (390, 1165), (440, 1135), (470, 1095), (492, 1062)),
               A((520, 1050), (497, 1090), (478, 1145), (456, 1195), (448, 1260), (450, 1362), (482, 1300), (520, 1240), (560, 1190), (568, 1140), (566, 1090), (552, 1040))],
        knot=(530, 1010),
        tag=A((625, 1357), (658, 1226), (690, 1206), (720, 1196), (972, 1264), (988, 1288), (950, 1443), (926, 1460), (640, 1384)), eyelet=(712, 1244)),
    C=dict(
        plate=W + 'clean2.png', org=(544, 591),
        up=A((0, 1037), (1088, 709)), rest=A((1084, 722), (905, 1000), (782, 1205), (470, 1253), (60, 1276), (20, 1240), (6, 1080)),
        back=A((694, 744), (905, 816)), left=A((546, 1015), (547, 955), (560, 938), (604, 864), (642, 811), (670, 778), (699, 744)), right=A((907, 822),),
        drop=78, wl=1.0, wr=0.0, line=3,
        iris=(554, 999, 159), pupil=(550, 999, 47), gaze=(359, 1050), seed=(560, 1060), cut=.60, skin=40, lit=(770, 1060), litk=dict(white=(640, 1080), left=(640, 1090), half=(690, 1100)),
        tails=[A((470, 1022), (420, 1040), (370, 1070), (330, 1110), (305, 1160), (286, 1232), (340, 1185), (400, 1150), (450, 1110), (480, 1060), (490, 1040)),
               A((490, 1040), (470, 1090), (448, 1140), (444, 1200), (450, 1280), (490, 1215), (535, 1150), (548, 1100), (540, 1060), (520, 1040))],
        knot=(515, 1005),
        tag=A((622, 1350), (656, 1218), (690, 1196), (716, 1186), (955, 1262), (985, 1284), (950, 1442), (930, 1458), (640, 1378)), eyelet=(716, 1244)))


def poly(shape, p, feather=0):
    m = np.zeros(shape, np.uint8)
    cv2.fillPoly(m, [np.round(np.asarray(p, np.float32) * 16).astype(np.int32)], 255, cv2.LINE_AA, 4)
    m = m.astype(np.float32) / 255
    return cv2.GaussianBlur(m, (0, 0), feather) if feather else m


def grow(m, r): return cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1)))
def blur(m, s): return cv2.GaussianBlur(m, (0, 0), s)


def mix(a, b, m):
    m = m[..., None] if m.ndim == 2 else m
    return a * (1 - m) + b * m


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


class Rig:
    def __init__(s, name):
        c = s.c = CFG[name]
        s.name = name
        s.plate = rd(c['plate'])
        s.h, s.w = s.plate.shape[:2]
        s.ox, s.oy = c['org']
        s.yy, s.xx = np.mgrid[0:s.h, 0:s.w].astype(np.float32)
        s.crop = rd(W + f'{name}_crop.png')
        s.op3 = poly((2048, 1152), np.vstack([c['up'], c['rest']]))
        s.op = s.down(s.op3)
        s.key = {k: s.match(rd(W + f'{name}_{k}.png')) for k in ('closed', 'half', 'left', 'white')}
        s.bare = rd(W + f'{name}_bare.png')
        s.whites()
        s.eyeball()
        s.flap()
        s.loose()
        s.bell()

    def down(s, a):
        """3x crop space to plate space"""
        a = np.concatenate([a, a[-1:]], 0)
        d = cv2.resize(a, (384, 683), interpolation=cv2.INTER_AREA)
        out = np.zeros((s.h, s.w) + a.shape[2:], np.float32)
        out[s.oy:s.oy + 683, s.ox:s.ox + 384] = d
        return out

    def match(s, k):
        """a cel's colours fitted to the plate on everything outside the opening"""
        far = grow(s.op3, 45) < .01
        far[1330:] = False
        far[:150] = False
        # and on the skin under the eye, which every cel shares, so bright paint is fitted too
        low = s.op3 * (np.roll(s.op3, -int(s.c['skin']), 0) < .01) > .9
        ka, kb = blur(k, 6), blur(s.crop, 6)
        a, b = np.vstack([ka[far][::37], ka[low][::3]]), np.vstack([kb[far][::37], kb[low][::3]])
        wt = np.r_[np.full(len(ka[far][::37]), 1 / len(ka[far][::37])), np.full(len(ka[low][::3]), 1 / len(ka[low][::3]))]
        o = np.empty_like(k)
        for i in range(3):
            g, h = np.polyfit(a[:, i], b[:, i], 1, w=np.sqrt(wt))
            if os.environ.get('DBG'):
                print(s.name, 'bgr'[i], round(g, 3), round(h, 1), 'skin', a[-900:, i].mean().round(), b[-900:, i].mean().round())
            o[..., i] = k[..., i] * g + h
        return np.clip(o, 0, 255)

    # ------------------------------------------------ eye
    def whites(s):
        """the sunlit eye white of every open cel brought to the plate's own tone; darker paint keeps its colour"""
        (px, py), box = s.c['lit'], lambda k, x, y: np.median(k[y - 7:y + 8, x - 9:x + 10].reshape(-1, 3), 0)
        want = box(s.crop, px, py)
        s.sun = {}
        for n, (x, y) in s.c['litk'].items():
            k = s.sun[n] = s.key[n]
            have = box(k, x, y)
            if os.environ.get('DBG'):
                print(s.name, n, 'white', have.round(), 'to', want.round())
            m = smooth(.62, .95, k.min(2) / have.min()) * s.op3
            s.key[n] = np.clip(k * (1 + (want / have - 1) * m[..., None]), 0, 255)

    def eyeball(s):
        c, w = s.c, s.key['white']
        L = w.max(2)
        s.Y, s.X = np.mgrid[0:2048, 0:1152].astype(np.float32)
        m = ((L > 84) & (s.op3 > .5)).astype(np.uint8)
        lab = cv2.connectedComponents(cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)))[1]
        ap = (lab == lab[c['seed'][1], c['seed'][0]]).astype(np.uint8)
        ap[(w[..., 2] - w[..., 1] > 52) & (s.X < 330)] = 0            # not over the tear duct
        ap = cv2.morphologyEx(ap, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (31, 31)))
        s.apraw = ap
        s.ap = blur(ap.astype(np.float32), 1.6)
        s.ink = smooth(40, 120, L)                                   # lashes and hair that cross the eye white
        x, y, r = c['iris']
        # the part of the iris hidden by the lid: the lower half mirrored, darkened as under a lid
        cut = y - r * c['cut']
        mir = cv2.remap(s.crop, s.X, 2 * y - s.Y, cv2.INTER_LINEAR) * A(.52, .44, .40)
        s.irisrgb = mix(s.crop, mir, 1 - smooth(cut - 4, cut + 10, s.Y))
        s.irisa = 1 - smooth(r - 2, r + 1, np.hypot(s.X - x, s.Y - y))

    def cel(s, n, sun):
        return s.key[n] * (1 - sun) + s.sun[n] * sun

    def eye(s, t, pup=1.0, jx=0, jy=0, sun=0):
        """open lids with the drawn iris at t (0 looks at the bell, 1 at us), the pupil scaled"""
        c = s.c
        x, y, r = c['iris']
        gx, gy = c['gaze']
        px, py, pr = c['pupil']
        dx, dy = (gx - x) * (1 - t) + jx, (gy - y) * (1 - t) + jy
        X, Y = s.X - dx, s.Y - dy
        if abs(pup - 1) > .01:                                       # the pupil's edge moves, the rim of the iris stays
            vx, vy = X - px, Y - py
            d = np.hypot(vx, vy) + 1e-3
            p = pr * 1.12
            q, rim = p * pup, r * .92
            nd = np.where(d < q, d * p / q, np.where(d < rim, p + (d - q) * (rim - p) / (rim - q), d))
            X, Y = px + vx * nd / d, py + vy * nd / d
        i = cv2.remap(s.irisrgb, X.astype(np.float32), Y.astype(np.float32), cv2.INTER_CUBIC)
        a = cv2.remap(s.irisa, s.X - np.float32(dx), s.Y - np.float32(dy), cv2.INTER_LINEAR)
        w, k = s.cel('white', sun), s.ink[..., None]
        return mix(w, np.clip(i, 0, 255) * k + w * (1 - k), a * s.ap)

    # ------------------------------------------------ cloth
    def flap(s):
        c = s.c
        e = s.edge = c['up'] / 3 + A(s.ox, s.oy)
        s.fm = poly((s.h, s.w), np.vstack([c['back'] + A((-90, -30), (0, 0)), c['right'], e[::-1] + A(0, c['line']), c['left'] - A(90, 0)]), .7)
        lx = np.interp(s.yy[:, 0], c['left'][::-1, 1], c['left'][::-1, 0]).astype(np.float32)[:, None]
        s.free = smooth(-1, 1.5, s.xx - lx)                          # right of the ribbon
        box = np.zeros((s.h, s.w), np.float32)
        box[s.oy + 4:s.oy + 679, s.ox + 4:s.ox + 380] = 1
        s.ftex = mix(s.plate, s.down(s.key['closed']), blur(box, 3))
        under = np.where(s.xx < lx + 5, 2 * (lx + 5) - s.xx, s.xx).astype(np.float32)
        s.ftex = cv2.remap(s.ftex, under, s.yy, cv2.INTER_CUBIC)     # cloth that lies under the ribbon
        x = np.arange(s.w, dtype=np.float32)
        b = c['back']
        s.ye = np.interp(x, e[:, 0], e[:, 1]).astype(np.float32)
        s.yb = np.minimum(b[0, 1] + (x - b[0, 0]) * (b[1, 1] - b[0, 1]) / (b[1, 0] - b[0, 0]), s.ye - 40).astype(np.float32)
        u = np.clip((x - e[0, 0]) / (e[-1, 0] - e[0, 0]), 0, 1)
        s.wx = c['wl'] * (1 - u) + c['wr'] * u
        s.side = poly((s.h, s.w), np.vstack([c['left'][::-1] - A(90, 0), e + A(0, 90), c['right'][::-1], c['back'][::-1]]))

    def lay_flap(s, im, D):
        """the panel is hinged on its back edge: every point drops in proportion to its distance from the hinge"""
        if D <= .02:
            return im
        d = (D * s.c['drop'] * s.wx)[None]
        ye, yb = s.ye[None], s.yb[None]
        k = (ye - yb + d) / (ye - yb)
        src = np.where(s.yy < yb, s.yy, yb + (s.yy - yb) / k).astype(np.float32)
        t = cv2.remap(s.ftex, s.xx, src, cv2.INTER_CUBIC)
        m = cv2.remap(s.fm, s.xx, src, cv2.INTER_LINEAR)
        m = m * s.free * np.maximum(s.side, s.fm) * np.where(s.yy > ye - 2, np.maximum(s.op, s.fm), 1)
        low = s.yy - (ye + d)
        sh = smooth(9.5, 8, low) * (low > -2) * s.op * (1 - m) * min(1, D * 3)
        im = im * (1 - sh[..., None] * (1 - A(.62, .48, .50)))
        return mix(im, np.clip(t, 0, 255), m)

    # ------------------------------------------------ loose parts
    def loose(s):
        c = s.c
        s.tl = [blur(grow(poly((s.h, s.w), p), 2), .7) for p in c['tails']]
        s.tg = blur(grow(poly((s.h, s.w), c['tag']), 3), .7)
        # clean wood and cloth behind the tails, colours matched locally
        hole = np.clip(sum(s.tl), 0, 1)
        ring = ((grow(hole, 26) > .5) & (grow(hole, 5) < .02)).astype(np.float32)
        g = blur((s.plate - s.bare) * ring[..., None], 30) / (blur(ring, 30)[..., None] + 1e-3)
        s.back = mix(s.plate, np.clip(s.bare + g, 0, 255), blur(grow(hole, 3), 1))
        flat = cv2.inpaint(s.plate.astype(np.uint8), (grow(hole, 3) > .05).astype(np.uint8) * 255, 7, cv2.INPAINT_TELEA).astype(np.float32)
        s.back = mix(s.back, flat, blur(grow(hole, 3), 1) * smooth(6, -6, s.yy - (1188 + (s.xx - 150) * .29)))
        # behind the tag only a thin rim is ever seen
        rim = (s.tg > .02).astype(np.uint8) * 255
        hole = cv2.subtract(grow(rim, 2), cv2.erode(rim, np.ones((25, 25), np.uint8)))
        fill = cv2.inpaint(s.back.clip(0, 255).astype(np.uint8), hole, 5, cv2.INPAINT_TELEA).astype(np.float32)
        s.back = mix(s.back, fill, blur(grow(s.tg, 2), .8))

    def rot(s, m, piv, deg, soft=0):
        """turn a part about its pivot; soft: the turn grows over that many pixels, so a ribbon keeps its root"""
        dx, dy = s.xx - piv[0], s.yy - piv[1]
        a = np.radians(deg) * (smooth(20, soft, np.hypot(dx, dy)) if soft else np.ones_like(dx))
        X = (piv[0] + dx * np.cos(a) + dy * np.sin(a)).astype(np.float32)
        Y = (piv[1] - dx * np.sin(a) + dy * np.cos(a)).astype(np.float32)
        return cv2.remap(s.plate, X, Y, cv2.INTER_CUBIC), cv2.remap(m, X, Y, cv2.INTER_LINEAR)

    # ------------------------------------------------ bell
    def bell(s):
        b = np.zeros((s.h, s.w), np.float32)
        cv2.ellipse(b, (38, 401), (52, 28), 0, 0, 360, 1, -1, cv2.LINE_AA)
        s.btn = blur(np.maximum(b, poly((s.h, s.w), A((20, 410), (53, 410), (53, 453), (21, 453)))), .6)
        s.body = blur(poly((s.h, s.w), A((-5, 370), (45, 372), (92, 395), (90, 420), (56, 432), (70, 458), (120, 470), (165, 515), (188, 580),
                                         (203, 612), (246, 660), (248, 715), (200, 765), (120, 795), (60, 803), (-5, 803))), 1.2)
        ref = (slice(330, 470), slice(95, 160))
        s.wood = np.clip(s.bare + (s.plate[ref].reshape(-1, 3).mean(0) - s.bare[ref].reshape(-1, 3).mean(0)), 0, 255)

    def lay_bell(s, im, down, q):
        if down:
            hole = blur(grow((s.btn > .02).astype(np.float32), 2), 1) * (s.yy < 440)
            b = mix(im, s.wood, hole)
            M = np.float32([[1, 0, 0], [0, 1, down]])
            m = cv2.warpAffine(s.btn, M, (s.w, s.h))
            m[454:] = 0
            im = mix(b, cv2.warpAffine(s.plate, M, (s.w, s.h), flags=cv2.INTER_CUBIC), m)
        if q:
            M = np.float32([[1, 0, q], [0, 1, 0]])
            t = cv2.warpAffine(im, M, (s.w, s.h), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
            im = mix(im, t, cv2.warpAffine(s.body, M, (s.w, s.h), borderMode=cv2.BORDER_REPLICATE))
        return im

    def glint(s, im, k):
        """the painted highlights of the brass flare for a moment"""
        if k <= 0:
            return im
        hl = smooth(120, 225, im[..., 1]) * s.body * (s.yy < 705)
        return im + (A(190, 240, 255) - im) * (hl * .75 * k)[..., None]

    # ------------------------------------------------ the shot, drawn on twos
    def frame(s, f):
        g = f - f % 2
        c = s.c
        at = lambda seq: seq[min(g // 2, len(seq) - 1)]
        #           f  0    2    4    6    8   10   12   14   16   18   20   22   24
        tail = at([2.4, 1.2, -.7, .3, 0])
        tagr = at([1.2, -.7, .35, 0])
        D = at([1.1, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, .62, .22, .05, 0])
        im = s.back.copy() if (tail or tagr) else s.plate.copy()
        lashes = g >= 24
        if g < 22:
            e = s.key['closed']
        elif g < 24:
            e = s.cel('half', .5)
        elif g < 34:
            e = s.cel('left', .75)                                   # light falls into the opened fold, and slowly leaves it
        elif g < 62:
            t = {34: .16, 36: .52, 38: .88}.get(g, 1.0)
            p = {34: 1.25, 36: 1.35, 48: 1.0, 50: .74, 52: .70, 54: .70, 56: .74, 58: .84, 60: .94}.get(g, 1.4)
            e = s.eye(t, p, *{44: (1.5, 0), 52: (-1.2, 0)}.get(g, (0, 0)), sun=.75 * (62 - g) / 28)
        else:
            e = None
        if e is not None:
            m = s.op3
            if lashes:                                               # open lashes stand a little over the cloth
                m = np.maximum(m, blur(grow(m, 26) * (s.Y < c['up'][:, 1].max()), 4))
            m = blur(m, 1.5)
            md = s.down(m)
            im = mix(im, s.down(e * m[..., None]) / np.maximum(md, 1e-3)[..., None], md)
        im = s.lay_flap(im, D)
        if tail or tagr:
            for i, m in enumerate(s.tl):
                im = mix(im, *s.rot(m, c['knot'], tail * (1 if i == 0 else -.8), 170))
            im = mix(im, *s.rot(s.tg, c['eyelet'], tagr))
        im = s.lay_bell(im, at([0, 0, 0, 0, 0, 10, 10, 4, 0]), {12: 1.6, 14: -1.4, 16: 1.1, 18: -.8, 20: .6, 22: -.4}.get(g, 0))
        im = s.glint(im, {10: .55, 12: 1.0, 14: .7, 16: .3}.get(g, 0))
        return np.clip(im, 0, 255)

    def finish(s, f):
        g = min(f - f % 2, 62)                                       # from 62 on the packet is the master frame, only dust moves
        if getattr(s, 'held', (None,))[0] != g:
            s.held = g, cv2.resize(s.frame(g), (1080, 1920), interpolation=cv2.INTER_AREA).round().astype(np.uint8)
        im = s.held[1]
        if not hasattr(s, 'lit'):
            s.lit = dl.light_map(im)
        return dl.comp(im, f, "dust_beam:0.8,dust_fine:0.6", lit=s.lit)


if __name__ == '__main__':
    r = Rig(sys.argv[1])
    if len(sys.argv) > 3:
        ims = [r.finish(int(f)) for f in sys.argv[2].split(',')]
        cv2.imwrite(sys.argv[3], np.hstack([cv2.resize(i, (540, 960), interpolation=cv2.INTER_AREA) for i in ims]))
        for f, i in zip(sys.argv[2].split(','), ims):
            cv2.imwrite(sys.argv[3].replace('.png', f'_f{f}.png'), i)
        sys.exit()
    p = dl._writer(sys.argv[2], 1080, 1920)
    for f in range(84):
        p.stdin.write(r.finish(f).tobytes())
    dl._close(p)
