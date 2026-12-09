# Choreography: every moving thing in the film is a function of time t (seconds), baked to keyframes.
import math
import json
import bpy
from mathutils import Vector, Matrix, Quaternion
from . import util as U
from . import laptop as LP
from . import room as RM
from . import city as CT
from .character import SIZE

FPS = 24
END = 84.0
SEED = 7


def F(t):
    return 1 + int(round(t * FPS))


T = dict(
    type1=1.2, enter1=2.55, out1=2.65, prompt2=2.75, type2=3.05, enter2=3.75, out2=4.15, prompt3=4.25,
    stand=5.0, walk=5.9, door=7.6,
    wake=11.0, look1=11.35, look2=11.75, press1=12.5, press2=13.35, pop=14.4, land=14.85,
    hop_h=18.6, hop_e=19.3, hop_l1=19.95, hop_l2=20.6, hop_o=21.05, hop_off=21.75, land_desk=22.25,
    mug_peek=24.0, startle=25.0, tap=26.1, backup=27.0, bump=27.6, edge=28.72, fall=28.95, clatter=29.35,
    climb=31.6, top=35.9, leap=39.4, sill=40.55, squeeze=42.3, out=43.3,
    jump=45.0, roofs=50.6, dawn=60.0, home=63.0, gap=67.45, inside=67.6, dive=69.2,
    door_open=69.8, sit=72.0, type3=73.0, enter3=74.3, out3=74.45, prompt4=74.6, wink=77.4,
    title=78.6,
)

SHOTS = [  # (name, start, end)
    ('S01_desk', 0.0, 7.8), ('S02_screen', 7.8, 10.5), ('S03_macro', 10.5, 14.75), ('S04_landing', 14.75, 18.4),
    ('S05_hops', 18.4, 20.25), ('S05b_text', 20.25, 21.45), ('S05c_off', 21.45, 22.0), ('S06_mug', 22.0, 27.05), ('S07_pen', 27.05, 31.6), ('S08_climb', 31.6, 35.9),
    ('S09_top', 35.9, 40.55), ('S10_gap', 40.55, 43.4), ('S11_ledge', 43.4, 50.0), ('S12_roofs', 50.0, 58.8),
    ('S13_dawn', 58.8, 63.0), ('S14_race', 63.0, 67.55), ('S15_home', 67.55, 69.95), ('S16_return', 69.95, 75.6),
    ('S17_wink', 75.6, 78.6), ('S18_title', 78.6, 84.0),
]

TERM_LINES = [
    (0, 'Last login: Wed Dec  9 23:41:07 on ttys001', 'txt_dim'),
    (2, '> blink@2.0.0 test', 'txt_out'),
    (3, '> node --test', 'txt_out'),
    (4, '# pass 42', 'txt_out'),
    (5, '# fail 0', 'txt_out'),
]
TERM_PROMPTS = [(1, 'npm test'), (6, 'git add .')]
HOME = (4, 12)


# ---------------------------------------------------------------- timed curve (Catmull-Rom + monotone timing)
class Path:
    def __init__(self, keys):
        self.t = [k[0] for k in keys]
        self.p = [Vector(k[1]) for k in keys]
        pts = [self.p[0] + (self.p[0] - self.p[1])] + self.p + [self.p[-1] + (self.p[-1] - self.p[-2])]
        self.dense = []
        self.dense_s = []
        s = 0.0
        prev = None
        self.wp_s = []
        n = 40
        for i in range(1, len(pts) - 2):
            p0, p1, p2, p3 = pts[i - 1], pts[i], pts[i + 1], pts[i + 2]
            for j in range(n):
                u = j / n
                q = 0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u * u * u)
                if prev is not None:
                    s += (q - prev).length
                if j == 0:
                    self.wp_s.append(s)
                self.dense.append(q)
                self.dense_s.append(s)
                prev = q
        s += (self.p[-1] - prev).length
        self.dense.append(self.p[-1].copy())
        self.dense_s.append(s)
        self.wp_s.append(s)
        self.s_of_t = monotone(self.t, self.wp_s)

    def pos(self, t):
        s = self.s_of_t(t)
        ds = self.dense_s
        lo, hi = 0, len(ds) - 1
        if s <= ds[0]:
            return self.dense[0].copy()
        if s >= ds[-1]:
            return self.dense[-1].copy()
        while hi - lo > 1:
            mid = (lo + hi) // 2
            if ds[mid] <= s:
                lo = mid
            else:
                hi = mid
        u = (s - ds[lo]) / max(1e-9, ds[hi] - ds[lo])
        return self.dense[lo].lerp(self.dense[hi], u)

    def vel(self, t, h=1 / 120):
        return (self.pos(t + h) - self.pos(t - h)) / (2 * h)


def monotone(xs, ys):
    n = len(xs)
    dx = [xs[i + 1] - xs[i] for i in range(n - 1)]
    m = [(ys[i + 1] - ys[i]) / dx[i] for i in range(n - 1)]
    c1 = [m[0]]
    for i in range(n - 2):
        a, b = m[i], m[i + 1]
        if a * b <= 0:
            c1.append(0.0)
        else:
            com = dx[i] + dx[i + 1]
            c1.append(3 * com / ((com + dx[i + 1]) / a + (com + dx[i]) / b))
    c1.append(m[-1])
    c2, c3 = [], []
    for i in range(n - 1):
        c, invd, com = c1[i], 1 / dx[i], c1[i] + c1[i + 1] - 2 * m[i]
        c2.append((m[i] - c - com) * invd)
        c3.append(com * invd * invd)

    def f(x):
        if x <= xs[0]:
            return ys[0]
        if x >= xs[-1]:
            return ys[-1]
        lo, hi = 0, n - 2
        while lo < hi:
            mid = (lo + hi + 1) // 2
            if xs[mid] <= x:
                lo = mid
            else:
                hi = mid - 1
        d = x - xs[lo]
        return ys[lo] + c1[lo] * d + c2[lo] * d * d + c3[lo] * d * d * d
    return f


def orient(front, up=(0, 0, 1)):
    """Quaternion whose local -Y points along `front` and local +Z along `up`."""
    f = Vector(front).normalized()
    u = Vector(up)
    y = -f
    x = y.cross(u)
    if x.length < 1e-6:
        x = Vector((1, 0, 0))
    x.normalize()
    z = x.cross(y).normalized()
    return Matrix((x, y, z)).transposed().to_quaternion()


def yaw_front(deg):
    a = math.radians(deg)
    return Vector((math.sin(a), -math.cos(a), 0))


class Choreo:
    def __init__(self, L, R, Cty, Ch, M, fonts, coll):
        self.L, self.R, self.Cty, self.Ch, self.M, self.fonts, self.coll = L, R, Cty, Ch, M, fonts, coll
        self.cues = []
        self.n = LP.screen_normal(L)
        self.up_s = (L['term'].matrix_world.to_3x3() @ Vector((0, 1, 0))).normalized()
        self.key_of = {lab: L['keys'][lab][0] for lab in 'ASDFGHJKLQWERTYUIOP' if lab in L['keys']}
        self._terminal()
        self._paths()

    # ------------------------------------------------------------ helpers
    def cell_world(self, col, row, z=0.0):
        x, y = LP.cell_local(col, row)
        return LP.term_to_world(self.L, x, y, z)

    def key_top(self, label):
        k = self.key_of[label]
        return Vector((k['x'], k['y'], k['top']))

    def emerge_pivot(self, sy, sz, g):
        H, D = SIZE['h'], SIZE['d']
        return self.pop_from + self.n * (D * 0.5 * sy + 0.0003 + 0.004 * g) - self.up_s * (0.5 * H * sz)

    def climb_pivot(self, zl):
        return self.L['lid'].matrix_world @ Vector((0.10, -0.0008, zl)) + self.n * (SIZE['d'] * 0.5 + 0.0006)

    def cue(self, t, name, **kw):
        self.cues.append(dict(t=round(t, 3), name=name, **kw))

    # ------------------------------------------------------------ terminal text
    def _terminal(self):
        L, M, fonts, coll = self.L, self.M, self.fonts, self.coll
        self.texts = []  # (obj, t_on, t_off)
        for row, body, mat in TERM_LINES:
            o = LP.add_text_line(L, M, fonts, row, 0, body, mat, coll, f'tline_{row}')
            self.texts.append((o, -1, 1e9))
        def prompt(row, t_on):
            for col, ch, mat in ((0, '~', 'txt_tilde'), (2, '$', 'txt_dollar')):
                o = LP.add_text_line(L, M, fonts, row, col, ch, mat, coll, f'prompt_{row}_{col}')
                self.texts.append((o, t_on, 1e9))
        for row, cmd in TERM_PROMPTS:
            prompt(row, -1)
            o = LP.add_text_line(L, M, fonts, row, 4, cmd, 'txt_typed', coll, f'hist_{row}')
            self.texts.append((o, -1, 1e9))
        self.keys_typed = []  # times of person keystrokes
        def typed(row, col0, s, t0, cps, t_off=1e9, seed=1):
            t = t0
            times = []
            for i, ch in enumerate(s):
                if ch != ' ':
                    o = LP.add_text_line(L, M, fonts, row, col0 + i, ch, 'txt_typed', coll, f'ch_{row}_{col0 + i}')
                    self.texts.append((o, t, t_off))
                times.append(t)
                t += (1 / cps) * (0.55 + 0.9 * U.hash1(seed * 977 + i * 31))
            return times
        def out(row, body, t_on, mat='txt_out'):
            o = LP.add_text_line(L, M, fonts, row, 0, body, mat, coll, f'out_{row}')
            self.texts.append((o, t_on, 1e9))
        prompt(7, -1)
        k1 = typed(7, 4, 'git commit -m "fix"', T['type1'], 15.5, seed=1)
        out(8, '[main 3f9c2a1] fix', T['out1'])
        out(9, ' 1 file changed, 1 insertion(+)', T['out1'])
        prompt(10, T['prompt2'])
        k2 = typed(10, 4, 'git push', T['type2'], 13.0, seed=2)
        out(11, '   3f9c2a1..8b1e4d0  main -> main', T['out2'])
        prompt(12, T['prompt3'])
        # the cursor's hops type "hello"; it deletes them when it comes home
        self.hello_times = [19.0, 19.68, 20.35, 20.85, 21.3]
        self.hello_del = [69.36, 69.47, 69.58, 69.69, 69.8]
        for i, (ch, tn, td) in enumerate(zip('hello', self.hello_times, reversed(self.hello_del))):
            o = LP.add_text_line(L, M, fonts, 12, 4 + i, ch, 'txt_typed', coll, f'hello_{i}')
            self.texts.append((o, tn, td))
        k3 = typed(12, 4, 'git status', T['type3'], 9.5, seed=3)
        out(13, 'On branch main', T['out3'])
        out(14, 'Untracked files:', T['out3'])
        out(15, '        world/', T['out3'], 'txt_red')
        prompt(17, T['prompt4'])
        self.keystrokes = k1 + [T['enter1']] + k2 + [T['enter2']] + k3 + [T['enter3']]
        for i, t in enumerate(k1 + k2 + k3):
            pass
        self.cue(T['type1'], 'typing_a', dur=k1[-1] - k1[0] + 0.1)
        self.cue(T['enter1'], 'enter')
        self.cue(T['type2'], 'typing_b', dur=k2[-1] - k2[0] + 0.1)
        self.cue(T['enter2'], 'enter')
        self.cue(T['type3'], 'typing_c', dur=k3[-1] - k3[0] + 0.1)
        self.cue(T['enter3'], 'enter')
        # 2D block cursor + ripple
        from .character import make_block
        self.block, self.ripple = make_block(L, M, coll)

    def insertion(self, t):
        """(col, row) of the terminal insertion point at time t."""
        if t < T['type1']:
            return (4, 7)
        if t < T['enter1']:
            n = sum(1 for k in self.keystrokes[:19] if k <= t)
            return (4 + n, 7)
        if t < T['prompt2']:
            return (0, 8)
        if t < T['type2']:
            return (4, 10)
        if t < T['enter2']:
            n = sum(1 for k in self.keystrokes[20:28] if k <= t)
            return (4 + n, 10)
        if t < T['prompt3']:
            return (0, 11)
        if t < T['dive']:
            return HOME
        if t < self.hello_del[0]:
            return (9, 12)
        if t < T['type3']:
            n = sum(1 for d in self.hello_del if d <= t)
            return (9 - n, 12)
        if t < T['enter3']:
            n = sum(1 for k in self.keystrokes[29:39] if k <= t)
            return (4 + n, 12)
        if t < T['prompt4']:
            return (0, 13)
        return (4, 17)

    def last_key(self, t):
        ks = [k for k in self.keystrokes + [T['prompt2'], T['prompt3'], T['prompt4'], T['dive']] + self.hello_del if k <= t]
        return max(ks) if ks else -10

    def block_glow(self, t):
        if T['pop'] <= t < T['dive']:
            return 0.0
        if T['wake'] <= t < T['pop']:
            return 1.0
        since = t - self.last_key(t)
        if since < 0.53:
            g = 1.0
        else:
            ph = (since - 0.53) % 1.06
            g = 0.0 if ph < 0.53 else 1.0
        # the wink at the end: two quick blinks
        for tw in (T['wink'], T['wink'] + 0.26):
            if tw <= t < tw + 0.12:
                g = 0.0
        return g

    # ------------------------------------------------------------ paths
    def _paths(self):
        n = self.n
        self.pop_from = self.cell_world(*HOME, 0.0)
        self.land_A = self.key_top('A')
        # flight outside and back
        self.flight = Path([
            (T['jump'], (0.10, 0.70, 0.876)), (45.25, (0.10, 1.05, 0.985)), (45.70, (0.12, 1.85, 0.25)),
            (46.10, (0.20, 3.0, -2.6)), (46.70, (0.6, 4.4, -5.5)), (47.60, (1.5, 6.5, -8.6)), (48.60, (3.0, 9.5, -9.2)),
            (49.40, (4.0, 12.6, -7.2)), (50.10, (4.8, 15.0, -5.0)), (50.60, (5.2, 16.3, -3.7)), (51.40, (5.8, 19.5, -3.5)),
            (52.40, (6.6, 24.0, -3.4)), (53.30, (7.6, 29.0, -2.4)), (54.20, (9.5, 33.5, 4.0)), (55.40, (14.0, 40.0, 12.0)),
            (56.60, (22.0, 46.0, 22.0)), (57.80, (32.0, 49.0, 32.0)), (59.00, (41.0, 45.0, 40.0)), (60.00, (44.0, 39.5, 44.0)),
            (61.00, (44.5, 37.6, 44.4)), (62.20, (44.4, 37.2, 44.5)), (63.00, (43.4, 35.4, 43.0)), (63.80, (38.0, 28.0, 34.0)),
            (64.70, (28.0, 18.0, 22.0)), (65.60, (16.0, 9.0, 10.0)), (66.40, (6.0, 3.2, 3.0)), (66.95, (1.2, 1.15, 1.05)),
            (67.25, (0.12, 0.66, 0.902)), (T['gap'], (0.10, 0.51, 0.899)), (T['inside'], (0.10, 0.36, 0.905)),
            (68.05, (0.05, 0.20, 0.99)), (68.50, (-0.02, 0.03, 0.955)), (68.95, (-0.07, 0.06, 0.885)),
        ])
        self.dive_to = self.cell_world(9, 12, 0.0)

    # ------------------------------------------------------------ the cursor
    def cursor_state(self, t):
        """Returns (visible, location, quaternion, scale(Vector), glow, light_energy)."""
        H = SIZE['h']
        n, up_s = self.n, self.up_s
        one = Vector((1, 1, 1))
        if t < T['pop'] or t >= T['dive'] + 0.12:
            return (False, self.pop_from.copy(), orient(n, up_s), one * 0.3, 0.0, 0.0)
        # ---- emerging from the screen
        if t < T['pop'] + 0.15:
            u = U.inv(T['pop'], T['pop'] + 0.15, t)
            g = U.ease_out_back(u, 2.2)
            sx = U.lerp(LP.CHAR_W / SIZE['w'], 1.0, g)
            sz = U.lerp(LP.LINE_H / SIZE['h'], 1.0, g)
            sy = U.lerp(0.05, 1.0, g)
            base = self.emerge_pivot(sy, sz, g)
            return (True, base, orient(n, up_s), Vector((sx, sy, sz)), 1.0, 0.12 * g)
        # ---- popping out and falling onto the keyboard
        if t < T['land']:
            t0 = T['pop'] + 0.15
            u = U.inv(t0, T['land'], t)
            p0 = self.emerge_pivot(1.0, 1.0, 1.0)
            p1 = self.land_A
            arc = 4 * 0.018 * u * (1 - u)
            p = p0.lerp(p1, u) + Vector((0, 0, arc))
            q = orient(n, up_s).slerp(orient(yaw_front(-10)), U.smooth(u))
            st = 1 + 0.18 * math.sin(math.pi * u)
            return (True, p, q, Vector((1 / math.sqrt(st), 1 / math.sqrt(st), st)), 1.0, 0.12)
        # ---- on the keyboard: dazed, looks around, then hops "hello"
        if t < T['hop_off']:
            hops = [(T['hop_h'], 19.0, 'A', 'H', 0.022), (T['hop_e'], 19.68, 'H', 'E', 0.02), (T['hop_l1'], 20.35, 'E', 'L', 0.03),
                    (T['hop_l2'], 20.85, 'L', 'L', 0.012), (T['hop_o'], 21.3, 'L', 'O', 0.012)]
            pos = self.land_A.copy()
            yaw = -10.0
            sx = sz = 1.0
            lean = Vector((0, 0, 0))
            for (ta, tl, a, b, hgt) in hops:
                pa, pb = self.key_top(a), self.key_top(b)
                if t >= tl:
                    pos = pb.copy()
                elif t >= ta:
                    u = U.inv(ta, tl, t)
                    pos = pa.lerp(pb, u) + Vector((0, 0, 4 * hgt * u * (1 - u)))
                    d = pb - pa
                    if d.length > 1e-4:
                        yaw = math.degrees(math.atan2(d.x, -d.y)) * 0.35
                    s = 1 + 0.25 * math.sin(math.pi * u)
                    sx, sz = 1 / math.sqrt(s), s
                elif t >= ta - 0.1:
                    u = U.inv(ta - 0.1, ta, t)
                    sx, sz = 1 + 0.12 * U.smooth(u), 1 - 0.22 * U.smooth(u)
            # landing squashes
            for tl in [T['land']] + [h[1] for h in hops]:
                w = U.wobble(t - tl, 4.5, 7.0) * 0.28
                sz *= 1 - w
                sx *= 1 + w * 0.6
            # dazed wobble after landing, then looking around (lean = attention)
            if t < T['hop_h'] - 0.1:
                daze = math.exp(-(t - T['land']) * 1.2) * math.sin((t - T['land']) * 9) * 0.06 * U.inv(T['land'], T['land'] + 0.2, t)
                look = U.track([(15.6, (0.0, 0.0)), (16.1, (-1.0, 0.2)), (16.9, (-1.0, 0.2)), (17.3, (1.0, 0.0)), (17.8, (1.0, 0.0)),
                                (18.1, (0.0, -1.0)), (18.4, (0.0, -1.0)), (18.5, (0.0, 0.0))])(t)
                lean = Vector((look[0] * 0.22 + daze, 0.0, 0.0))
                yaw = -10 + look[0] * 25
                if 17.95 < t < 18.5:
                    lean = Vector((0.0, 0.22, 0.0))  # leans back: looks up at the screen
            q = orient(yaw_front(yaw)) @ Quaternion((0, 1, 0), lean.x) @ Quaternion((1, 0, 0), lean.y)
            return (True, pos, q, Vector((sx, sx, sz)), 1.0, 0.3)
        # ---- off the laptop onto the desk, to the mug
        if t < T['backup']:
            p_o = self.key_top('O')
            desk1 = Vector((0.19, -0.028, RM.DESK_TOP))
            mugside = [Vector((0.203, -0.016, RM.DESK_TOP)), Vector((0.2125, -0.007, RM.DESK_TOP))]
            back = Vector((0.200, -0.012, RM.DESK_TOP))
            touch = Vector((0.2175, -0.003, RM.DESK_TOP))
            seg = [
                (T['hop_off'], T['land_desk'], p_o, desk1, 0.035),
                (22.75, 23.15, desk1, mugside[0], 0.01),
                (23.35, 23.7, mugside[0], mugside[1], 0.008),
                (T['startle'], 25.35, mugside[1], back, 0.012),
                (25.9, T['tap'], back, touch, 0.006),
                (26.25, 26.55, touch, back, 0.006),
            ]
            pos = p_o.copy()
            sx = sz = 1.0
            for (ta, tb, a, b, hgt) in seg:
                if t >= tb:
                    pos = b.copy()
                elif t >= ta:
                    u = U.inv(ta, tb, t)
                    pos = a.lerp(b, u) + Vector((0, 0, 4 * hgt * u * (1 - u)))
                    s = 1 + 0.2 * math.sin(math.pi * u)
                    sx, sz = 1 / math.sqrt(s), s
                    break
            for tl in [T['land_desk'], 23.15, 23.7, 25.35, T['tap'], 26.55]:
                w = U.wobble(t - tl, 4.5, 7.0) * 0.25
                sz *= 1 - w
                sx *= 1 + w * 0.6
            # peeking at the reflection: lean in slowly
            lean = 0.0
            lean += 0.28 * U.smooth(U.inv(T['mug_peek'], 24.8, t)) * (1 - U.smooth(U.inv(T['startle'] - 0.05, T['startle'] + 0.1, t)))
            lean += 0.18 * U.smooth(U.inv(25.4, 25.85, t)) * (1 - U.smooth(U.inv(26.6, 26.9, t)))
            # happy wiggle after the "ding"
            wig = math.sin((t - 26.6) * 22) * 0.12 * U.inv(26.55, 26.6, t) * math.exp(-max(0, t - 26.6) * 3)
            yaw = U.lerp(-20, 90, U.smooth(U.inv(22.4, 23.3, t)))
            q = orient(yaw_front(yaw)) @ Quaternion((1, 0, 0), -lean) @ Quaternion((0, 0, 1), wig)
            if T['startle'] <= t < 25.35:
                sz *= 1 + 0.25 * math.sin(math.pi * U.inv(T['startle'], 25.35, t))
            return (True, pos, q, Vector((sx, sx, sz)), 1.0, 0.3)
        # ---- backing into the pen, the fall, the guilty freeze
        if t < T['climb'] + 0.6:
            back = Vector((0.200, -0.012, RM.DESK_TOP))
            p1 = Vector((0.199, -0.062, RM.DESK_TOP))
            p2 = Vector((0.199, -0.1178, RM.DESK_TOP))
            p3 = Vector((0.20, -0.105, RM.DESK_TOP))  # little jump forward after the bump
            seg = [(27.05, 27.32, back, p1, 0.008), (27.38, T['bump'], p1, p2, 0.008), (T['bump'] + 0.02, T['bump'] + 0.3, p2, p3, 0.016)]
            pos = back.copy()
            sx = sz = 1.0
            for (ta, tb, a, b, hgt) in seg:
                if t >= tb:
                    pos = b.copy()
                elif t >= ta:
                    u = U.inv(ta, tb, t)
                    pos = a.lerp(b, u) + Vector((0, 0, 4 * hgt * u * (1 - u)))
                    break
            for tl in [27.32, T['bump'], T['bump'] + 0.3]:
                w = U.wobble(t - tl, 4.5, 7.0) * 0.25
                sz *= 1 - w
                sx *= 1 + w * 0.6
            # watches the pen roll (turns towards -y), reaches out at the edge, winces at the clatter
            yaw = U.lerp(90, 10, U.smooth(U.inv(T['bump'] + 0.3, 28.1, t)))
            lean = 0.25 * U.smooth(U.inv(28.4, T['edge'] + 0.1, t)) * (1 - U.smooth(U.inv(T['fall'] + 0.1, T['fall'] + 0.4, t)))
            wince = U.smooth(U.inv(T['clatter'], T['clatter'] + 0.08, t)) * (1 - U.smooth(U.inv(29.9, 30.3, t)))
            sz *= 1 - 0.3 * wince
            sx *= 1 + 0.12 * wince
            # looks at the door (left), then a relieved breath
            yaw = U.lerp(yaw, -50, U.smooth(U.inv(30.2, 30.7, t)) * (1 - U.smooth(U.inv(31.15, 31.5, t))))
            breath = math.sin(math.pi * U.inv(31.0, 31.5, t)) * 0.08
            sz *= 1 + breath
            # turn around and hop back onto the laptop towards the screen
            pos2 = Vector((0.10, 0.052, self.L['top_z'] + 0.0017))
            q = orient(yaw_front(yaw)) @ Quaternion((1, 0, 0), -lean)
            if t >= T['climb']:
                u = U.inv(T['climb'], T['climb'] + 0.32, t)
                yaw2 = U.lerp(10, -180, U.smooth(U.inv(T['climb'] - 0.25, T['climb'], t)))
                pos = p3.lerp(pos2, u) + Vector((0, 0, 4 * 0.03 * u * (1 - u)))
                q = orient(yaw_front(yaw2))
                if t >= T['climb'] + 0.32:
                    v = U.inv(T['climb'] + 0.32, T['climb'] + 0.6, t)
                    pos = pos2.lerp(self.climb_pivot(0.018), U.smooth(v)) + Vector((0, 0, 4 * 0.008 * v * (1 - v)))
                    q = orient(yaw_front(-180)).slerp(orient(-self.n, self.up_s), U.smooth(v))
            elif t >= T['climb'] - 0.25:
                q = orient(yaw_front(U.lerp(yaw, -180, U.smooth(U.inv(T['climb'] - 0.25, T['climb'], t)))))
            g = 1.0 - 0.25 * wince
            return (True, pos, q, Vector((sx, sx, sz)), g, 0.3 * g)
        # ---- climbing the screen like a wall
        if t < T['top']:
            steps = 6
            t0, t1 = T['climb'] + 0.6, T['top'] - 0.35
            u = U.inv(t0, t1, t)
            k = u * steps
            i = min(steps - 1, int(k))
            f = k - i
            # inchworm: squash then reach
            zl = 0.018 + (0.195 - 0.018) * (i + U.smoother(U.inv(0.3, 1.0, f))) / steps
            sz = 1 - 0.25 * math.sin(math.pi * U.inv(0.0, 0.35, f)) + 0.2 * math.sin(math.pi * U.inv(0.3, 1.0, f))
            sx = 1 / math.sqrt(max(0.5, sz))
            if t >= t1:
                zl = 0.195 + 0.012 * U.smooth(U.inv(t1, T['top'], t))
            p = self.climb_pivot(zl)
            q = orient(-self.n, self.up_s)
            return (True, p, q, Vector((sx, sx, sz)), 1.0, 0.13)
        # ---- on top of the lid: awe, then the leap to the sill
        top = self.L['lid'].matrix_world @ Vector((0.10, 0.00275, self.L['lid_h']))
        sill = Vector((0.10, 0.40, RM.SILL_IN['z']))
        if t < T['sill']:
            if t < T['top'] + 0.35:
                u = U.inv(T['top'], T['top'] + 0.35, t)
                q = orient(-self.n, self.up_s).slerp(orient((0, 1, 0)), U.smooth(u))
                return (True, top.copy(), q, Vector((1, 1, 0.85 + 0.15 * u)), 1.0, 0.13)
            if t < T['leap']:
                rise = 0.12 * U.smooth(U.inv(36.3, 37.0, t)) * (1 - U.smooth(U.inv(38.4, 38.9, t)))
                crouch = U.smooth(U.inv(38.95, T['leap'], t))
                sz = 1 + rise - 0.28 * crouch
                sx = 1 / math.sqrt(sz)
                g = 1.0 - 0.95 * (math.sin(math.pi * U.inv(37.55, 37.85, t)) if 37.55 < t < 37.85 else 0)
                return (True, top.copy(), orient((0, 1, 0)), Vector((sx, sx, sz)), g, 0.13)
            u = U.inv(T['leap'], T['sill'], t)
            ue = u  # ballistic, in slow motion
            p = top.lerp(sill, ue) + Vector((0, 0, 4 * 0.055 * ue * (1 - ue)))
            s = 1 + 0.25 * math.sin(math.pi * u)
            q = orient((0, 1, -0.4 + 0.8 * u))
            return (True, p, q, Vector((1 / math.sqrt(s), 1 / math.sqrt(s), s)), 1.0, 0.13)
        # ---- along the sill and out under the sash
        if t < T['jump']:
            pts = [
                (T['sill'], sill), (41.2, Vector((0.10, 0.455, RM.SILL_IN['z']))), (42.1, Vector((0.10, 0.49, RM.SILL_IN['z'] + 0.012))),
                (42.9, Vector((0.10, 0.588, RM.SILL_IN['z'] + 0.012))), (T['out'], Vector((0.10, 0.655, RM.SILL_OUT['z']))),
            ]
            pos = pts[-1][1].copy()
            for (ta, a), (tb, b) in zip(pts, pts[1:]):
                if ta <= t < tb:
                    u = U.inv(ta, tb, t)
                    hop = 0.012 if (tb - ta) < 0.7 else 0.0
                    pos = a.lerp(b, U.smooth(u) if hop == 0 else u) + Vector((0, 0, 4 * hop * u * (1 - u)))
                    break
            sz = 1.0
            sx = 1.0
            sq = U.smooth(U.inv(42.15, 42.35, t)) * (1 - U.smooth(U.inv(42.85, 42.95, t)))
            sz *= 1 - 0.22 * sq
            sx *= 1 + 0.1 * sq
            for tl in (T['sill'], 41.2, 42.1, T['out']):
                w = U.wobble(t - tl, 4.5, 7) * 0.25
                sz *= 1 - w
                sx *= 1 + w * 0.6
            # pop when it gets through
            pop = U.wobble(t - 42.92, 5, 8) * 0.3
            sz *= 1 + pop
            lean = 0.2 * U.smooth(U.inv(41.4, 41.8, t)) * (1 - U.smooth(U.inv(41.9, 42.1, t)))
            lean += 0.35 * U.smooth(U.inv(43.7, 44.2, t)) * (1 - U.smooth(U.inv(44.35, 44.7, t)))
            lean -= 0.15 * U.smooth(U.inv(44.4, 44.7, t)) * (1 - U.smooth(U.inv(44.8, 44.95, t)))
            crouch = U.smooth(U.inv(44.75, T['jump'], t))
            sz *= 1 - 0.25 * crouch
            shiver = math.sin(t * 70) * 0.015 * U.inv(43.5, 43.6, t) * (1 - U.inv(44.0, 44.2, t))
            q = orient((0, 1, 0)) @ Quaternion((1, 0, 0), -lean) @ Quaternion((0, 0, 1), shiver)
            return (True, pos, q, Vector((sx, sx, sz)), 1.0, 0.13)
        # ---- flying
        if t < 68.95:
            p = self.flight.pos(t)
            v = self.flight.vel(t)
            sp = v.length
            a = (self.flight.vel(t + 1 / 60) - self.flight.vel(t - 1 / 60)) * 30
            f = v.normalized() if sp > 0.05 else Vector((0, 1, 0))
            right = f.cross(Vector((0, 0, 1)))
            if right.length < 1e-4:
                right = Vector((1, 0, 0))
            right.normalize()
            bank = U.clamp(-a.dot(right) * 0.02, -0.8, 0.8)
            q = Quaternion(f, bank) @ orient(f)
            st = 1 + U.clamp(sp / 18.0, 0, 1.2) * 0.6
            sc = Vector((1 / math.sqrt(st), st, 1 / math.sqrt(st)))
            # hover moment at dawn: face the sunrise (+y)
            hov = U.smooth(U.inv(60.3, 61.0, t)) * (1 - U.smooth(U.inv(62.6, 63.0, t)))
            q = q.slerp(orient((0.2, 1, 0)), hov)
            bob = Vector((0, 0, math.sin(t * 2.0) * 0.05 * hov))
            g = 1.0
            for tb in (61.4, 62.2):
                if tb < t < tb + 0.25:
                    g = 1 - 0.9 * math.sin(math.pi * (t - tb) / 0.25)
            energy = 0.13 + 1.5 * U.inv(T['jump'], 46.0, t) * (1 - U.inv(66.9, 67.4, t))
            if t < 45.9:
                sc = Vector((1, 1, 1))
            if T['gap'] - 0.12 < t < T['gap'] + 0.12:
                sc.z *= 0.78
            return (True, p + bob, q, sc, g, energy)
        # ---- turning to face out, backing into the screen
        u = U.inv(68.95, T['dive'] + 0.12, t)
        p0 = self.flight.pos(68.95)
        p = p0.lerp(self.dive_to + self.n * 0.001, U.smooth(u))
        v0 = self.flight.vel(68.94)
        q0 = orient(v0.normalized()) if v0.length > 0.01 else orient(self.n, self.up_s)
        q = q0.slerp(orient(self.n, self.up_s), U.smooth(U.inv(68.95, 69.08, t)))
        flat = U.smooth(U.inv(T['dive'] - 0.08, T['dive'] + 0.12, t))
        sx = U.lerp(1.0, LP.CHAR_W / SIZE['w'], flat)
        sz = U.lerp(1.0, LP.LINE_H / SIZE['h'], flat)
        sy = U.lerp(1.0, 0.05, flat)
        p = p - self.up_s * SIZE['h'] * 0.5 * sz
        return (True, p, q, Vector((sx, sy, sz)), 1.0, 0.13 * (1 - flat))

    # ------------------------------------------------------------ pen
    def pen_state(self, t):
        p0 = RM.PEN_POS.copy()
        rz = math.radians(8)
        if t < T['bump'] + 0.02:
            return p0, (0, 0, rz)
        r = 0.0046
        tr = t - (T['bump'] + 0.02)
        v0, acc = 0.16, 0.012
        edge_y = -0.30 + r * 0.5
        dist_edge = p0.y - edge_y
        t_edge = T['edge'] - (T['bump'] + 0.02)
        s = min(dist_edge, v0 * tr - 0.5 * acc * tr * tr) if t < T['edge'] else dist_edge
        if t < T['fall']:
            if t >= T['edge']:
                s = dist_edge + 0.004 * U.smooth(U.inv(T['edge'], T['fall'], t))
            roll = s / r
            return Vector((p0.x, p0.y - s, p0.z)), (-roll, 0, rz)
        # falling to the floor, tumbling
        tf = t - T['fall']
        z = p0.z - 0.5 * 9.81 * tf * tf
        if z < 0.006:
            z = 0.006
        y = p0.y - dist_edge - 0.03 * tf - 0.004
        return Vector((p0.x, y, z)), (-(dist_edge / r) - tf * 25, tf * 6, rz + tf * 2)

    # ------------------------------------------------------------ the person
    def person_state(self, t):
        seat = Vector((-0.05, -0.50, 0.70))
        away = Vector((-1.4, -0.9, 0.95))
        if t < T['stand']:
            return seat + Vector((0, 0, 0.004 * math.sin(t * 2.2))), True
        if t < T['walk']:
            u = U.smooth(U.inv(T['stand'], T['walk'], t))
            return seat + Vector((0.0, -0.15 * u, 0.32 * u)), True
        if t < 7.0:
            u = U.smooth(U.inv(T['walk'], 7.0, t))
            return (seat + Vector((0, -0.15, 0.32))).lerp(away, u), True
        if t < 70.2:
            return away + Vector((0, 0, -3)), False
        if t < T['sit']:
            u = U.smooth(U.inv(70.2, T['sit'], t))
            return (away).lerp(seat + Vector((0, -0.15, 0.32)), U.smooth(U.inv(70.2, 71.4, t))).lerp(seat, U.smooth(U.inv(71.4, T['sit'], t))), True
        return seat + Vector((0, 0, 0.004 * math.sin(t * 2.2))), True

    # ------------------------------------------------------------ bake everything
    def bake(self):
        sc = bpy.context.scene
        sc.frame_start, sc.frame_end = 1, F(END) - 1
        sc.render.fps = FPS
        cur, lamp = self.Ch['cursor'], self.Ch['lamp']
        blk, rip = self.block, self.ripple
        pen = self.R['pen']
        person = self.Ch['person']
        hall = self.R['hall']
        key_events = [('A', T['land'])] + [(lab, tl) for lab, tl in zip('HELLO', self.hello_times)]
        world = sc.world
        dawn_mix = world.node_tree.nodes['dawn_mix'].inputs[0]
        fill = bpy.data.objects['window_fill']
        n_frames = F(END)
        for f in range(1, n_frames):
            t = (f - 1) / FPS
            # cursor
            vis, p, q, s, g, e = self.cursor_state(t)
            cur.location = p
            cur.rotation_quaternion = q
            cur.scale = s if vis else Vector((0.001, 0.001, 0.001))
            cur['glow'] = g
            cur.keyframe_insert('location', frame=f)
            cur.keyframe_insert('rotation_quaternion', frame=f)
            cur.keyframe_insert('scale', frame=f)
            cur.keyframe_insert('["glow"]', frame=f)
            lamp.data.energy = e if vis else 0.0
            lamp.data.keyframe_insert('energy', frame=f)
            # 2D cursor
            col, row = self.insertion(t)
            x, y = LP.cell_local(col, row)
            if T['wake'] <= t < T['pop']:
                dx = (1 if T['look1'] <= t < T['look2'] else 0) * LP.CHAR_W
                x += dx
            blk.location = (x, y, 0.0002)
            press = 0.0
            for tp, amp in ((T['press1'], 0.6), (T['press2'], 1.0)):
                if tp <= t < tp + 0.45:
                    press = max(press, amp * math.sin(math.pi * (t - tp) / 0.45))
            blk.scale = (1 + 0.25 * press, 1 + 0.15 * press, 1)
            blk['glow'] = self.block_glow(t) * (1 + 0.8 * press)
            blk.keyframe_insert('location', frame=f)
            blk.keyframe_insert('scale', frame=f)
            blk.keyframe_insert('["glow"]', frame=f)
            # LCD ripple rings
            rg = 0.0
            rs = 0.2
            for tp, amp in ((T['press1'], 0.7), (T['press2'], 1.0), (T['pop'], 1.4), (T['dive'], 1.1)):
                if tp <= t < tp + 0.9:
                    k = (t - tp) / 0.9
                    rg = max(rg, amp * (1 - k) ** 1.5)
                    rs = max(rs, 0.25 + 1.6 * k)
            hx, hy = LP.cell_local(*(HOME if t < T['dive'] else (9, 12)))
            rip.location = (hx, hy, 0.0003)
            rip.scale = (rs, rs, 1)
            rip['glow'] = rg
            rip.keyframe_insert('location', frame=f)
            rip.keyframe_insert('scale', frame=f)
            rip.keyframe_insert('["glow"]', frame=f)
            # keys pressed by the cursor's landings
            # (handled sparsely below)
            # pen
            pp, pr = self.pen_state(t)
            pen.location = pp
            pen.rotation_euler = pr
            pen.keyframe_insert('location', frame=f)
            pen.keyframe_insert('rotation_euler', frame=f)
            # the person
            loc, visible = self.person_state(t)
            person.location = loc
            person.keyframe_insert('location', frame=f)
            # hallway light: on while the door is open
            on = 1.0 - U.smooth(U.inv(T['door'] - 0.15, T['door'] + 0.05, t)) + U.smooth(U.inv(T['door_open'], T['door_open'] + 0.5, t))
            hall.data.energy = 22.0 * U.clamp(on)
            hall.data.keyframe_insert('energy', frame=f)
            # dawn
            dm = 0.75 * U.smooth(U.inv(59.5, 66.5, t))
            dawn_mix.default_value = dm
            dawn_mix.keyframe_insert('default_value', frame=f)
            fill.data.energy = 6.0 + 18.0 * dm
            # LCD sub-pixels only show in the extreme close-ups
            sc['subpx'] = 1.0 if (10.5 <= t < 14.75) else 0.0
            sc.keyframe_insert('["subpx"]', frame=f)
            fill.data.keyframe_insert('energy', frame=f)
        # sparse keys: text visibility
        for (o, t_on, t_off) in self.texts:
            o['glow'] = 0.0 if t_on > 0 else 1.0
            o.keyframe_insert('["glow"]', frame=1)
            if t_on > 0:
                o['glow'] = 0.0
                o.keyframe_insert('["glow"]', frame=F(t_on) - 1)
                o['glow'] = 1.0
                o.keyframe_insert('["glow"]', frame=F(t_on))
            if t_off < 1e8:
                o['glow'] = 1.0
                o.keyframe_insert('["glow"]', frame=F(t_off) - 1)
                o['glow'] = 0.0
                o.keyframe_insert('["glow"]', frame=F(t_off))
        # key presses and backlight
        for lab, tl in key_events:
            k = self.key_of[lab]
            obj = k['obj']
            z0 = obj.location.z
            items = [obj, k['ring']] + ([k['legend']] if k['legend'] else [])
            for (dt, dz, gl) in ((-0.05, 0.0, 0.0), (0.0, -0.0008, 1.0), (0.18, -0.0006, 1.0), (0.45, 0.0, 0.7), (2.0, 0.0, 0.0)):
                fr = F(tl + dt)
                for it in items:
                    it['glow'] = gl
                    it.keyframe_insert('["glow"]', frame=fr)
                obj.location.z = z0 + dz
                obj.keyframe_insert('location', index=2, frame=fr)
                if k['legend']:
                    k['legend'].location.z = k['legend'].location.z + 0  # legends sit on the key; keep simple
            obj.location.z = z0
        # cars
        for c in self.Cty['cars']:
            o = c['obj']
            o.rotation_euler = (0, 0, 0 if c['dir'] > 0 else math.pi)
            x0 = c['offset'] - 70.0
            for f in (1, n_frames):
                t = (f - 1) / FPS
                o.location = (x0 + c['dir'] * c['speed'] * (t - 47.0), c['lane_y'], CT.STREET_Z + 0.05)
                o.keyframe_insert('location', frame=f)
        # beacons blink
        for i, b in enumerate(self.Cty['beacons']):
            ph = U.hash1(i * 7) * 1.5
            t = ph
            while t < END:
                b['glow'] = 0.05; b.keyframe_insert('["glow"]', frame=F(t))
                b['glow'] = 1.0; b.keyframe_insert('["glow"]', frame=F(t + 0.05))
                b['glow'] = 1.0; b.keyframe_insert('["glow"]', frame=F(t + 0.2))
                b['glow'] = 0.05; b.keyframe_insert('["glow"]', frame=F(t + 0.35))
                t += 1.5
        # city lights switch off at dawn
        for i, b in enumerate(self.Cty['buildings']):
            to = 60.6 + U.hash1(i * 31 + 3) * 6.0
            b['lights_off'] = 0.0
            b.keyframe_insert('["lights_off"]', frame=1)
            b.keyframe_insert('["lights_off"]', frame=F(to))
            b['lights_off'] = 1.0 if U.hash1(i * 17) > 0.25 else 0.4
            b.keyframe_insert('["lights_off"]', frame=F(to + 0.3))
        for head, li in self.Cty['lamps']:
            for (tt, v) in ((0.0, 1.0), (64.4, 1.0), (64.5, 0.0)):
                head['glow'] = v
                head.keyframe_insert('["glow"]', frame=F(tt))
                li.data.energy = 900.0 * v
                li.data.keyframe_insert('energy', frame=F(tt))
        # constant interpolation for on/off style keys is fine as-is (keys are one frame apart)
        self._sound_cues()

    def _sound_cues(self):
        c = self.cue
        c(T['stand'], 'chair_stand'); c(5.7, 'footsteps_away', dur=1.9); c(T['door'], 'door_close')
        c(T['wake'], 'chirp_curious'); c(T['press1'], 'lcd_press'); c(T['press2'], 'lcd_press_hard')
        c(T['pop'], 'pop'); c(T['land'], 'tiny_land')
        c(16.2, 'chirp_dazed'); c(17.95, 'chirp_wow')
        for tl in self.hello_times:
            c(tl, 'key_click')
        c(21.35, 'chirp_happy'); c(T['hop_off'], 'tiny_whoosh'); c(T['land_desk'], 'tiny_land_wood')
        c(T['startle'], 'chirp_startle'); c(T['tap'], 'mug_ding'); c(26.6, 'chirp_giggle')
        c(T['bump'], 'pen_bump'); c(T['bump'] + 0.05, 'pen_roll', dur=1.3); c(T['fall'], 'chirp_uhoh')
        c(T['clatter'], 'pen_clatter'); c(30.25, 'chirp_worried'); c(31.0, 'chirp_sigh')
        c(32.2, 'climb_scramble', dur=3.5); c(36.4, 'chirp_awe'); c(T['leap'], 'leap_whoosh'); c(T['sill'], 'tiny_land_wood')
        c(41.0, 'window_draft', dur=2.5); c(T['squeeze'], 'squeeze'); c(42.92, 'pop_small'); c(T['out'], 'tiny_land')
        c(43.4, 'city_ambience', dur=24.0); c(44.0, 'chirp_gulp'); c(T['jump'], 'leap_whoosh'); c(46.1, 'fly_whoosh')
        c(47.4, 'car_pass'); c(50.4, 'fly_whoosh'); c(54.0, 'fly_whoosh'); c(57.6, 'fly_whoosh')
        c(60.8, 'birds_dawn', dur=6.0); c(61.6, 'chirp_alarm'); c(T['home'], 'fly_whoosh'); c(65.6, 'fly_whoosh'); c(T['gap'] - 0.25, 'squeeze_fast')
        c(T['dive'], 'screen_dive'); c(69.36, 'backspace', count=5, gap=0.11)
        c(T['door_open'], 'door_open'); c(70.3, 'footsteps_return', dur=1.6); c(T['sit'], 'chair_sit')
        c(T['wink'], 'chirp_wink')
        c(0.0, 'rain_room', dur=43.4); c(67.6, 'rain_room', dur=11.0)
