# Cameras: one per shot, each a function of time (position, target, lens, f-stop, focus point), bound to
# timeline markers so the film is cut before a frame is rendered. The end title has its own black set.
import math
import bpy
from mathutils import Vector
from . import util as U
from .anim import SHOTS, T, F, FPS
from . import drop as DR
from . import planet as PL
from . import pod as PD
from .walk import ground as WK_ground

SENSOR = 36.0
TITLE_SHOT = next(n for n, a, b in SHOTS if n.endswith('_title'))


def make_cam(name, coll):
    cd = bpy.data.cameras.new(name)
    cd.sensor_width = SENSOR
    cd.dof.use_dof = True
    cd.clip_start = 0.01
    cd.clip_end = 4000
    ob = bpy.data.objects.new(name, cd)
    U.link(ob, coll)
    return ob


def span(name):
    """(start, end) of a shot, wherever the edit has put it."""
    return next((a, b) for n, a, b in SHOTS if n == name)


def hand(t, amp, seed, freq=0.5):
    """Handheld drift: slow, small, never the same twice."""
    return Vector((U.fbm(t * freq, seed) * amp, U.fbm(t * freq, seed + 5) * amp, U.fbm(t * freq, seed + 9) * amp * 0.6))


def build(ch, FX, coll, rigB=None, rigC=None, st=None, ep=None, bt=None, cd=None):
    R = ch.R
    sc = bpy.context.scene
    spout = FX['spout']

    def joint_at(name, t):
        ch.apply_pose(t)
        bpy.context.view_layer.update()
        return R.J[name].matrix_world.copy()

    shots = {}

    def s01(t):
        u = U.smooth(U.inv(0.0, 4.5, t))
        pos = spout + Vector((2.6, -2.5, -0.9)).lerp(Vector((2.3, -2.2, -0.8)), u) + hand(t, 0.02, 1)
        tgt = spout + Vector((0.0, 0.35, -0.35))
        return pos, tgt, 50, 2.8, spout
    shots['S01_pour'] = s01

    def s02(t):
        u = U.smooth(U.inv(4.5, 9.5, t))
        pos = Vector((6.4, -12.6, 2.0)).lerp(Vector((5.3, -10.6, 2.25)), u) + hand(t, 0.04, 2, 0.3)
        tgt = Vector((-0.4, 0.8, 2.3))
        return pos, tgt, 38, 8.0, Vector((0, 0, 1.4))
    shots['S02_hall'] = s02

    def s03(t):
        u = U.smooth(U.inv(9.5, 12.4, t))
        up = U.smooth(U.inv(10.9, 12.2, t))
        pos = Vector((0.95, -1.75, 0.60)).lerp(Vector((0.72, -1.58, 0.72)), u) + hand(t, 0.008, 3)
        tgt = Vector((0.04, -0.06, 0.55)).lerp(Vector((0.04, -0.06, 1.0)), up)
        return pos, tgt, 40, 2.8, tgt
    shots['S03_boots'] = s03

    def s04(t):
        u = U.smooth(U.inv(12.4, 16.4, t))
        pos = Vector((-1.6, -2.6, 1.70)).lerp(Vector((-1.28, -2.28, 1.95)), u) + hand(t, 0.01, 4)
        tgt = Vector((0, 0, 1.72)).lerp(Vector((0, 0, 1.95)), u)
        return pos, tgt, 45, 4.0, tgt
    shots['S04_torso'] = s04

    def s05(t):
        u = U.smooth(U.inv(16.4, 19.4, t))
        sh = R.J['shoulder_L'].matrix_world.translation
        pos = Vector((1.60, -1.50, 2.78)).lerp(Vector((1.38, -1.30, 2.62)), u) + hand(t, 0.008, 5)
        tgt = sh + Vector((0.14, 0.0, -0.02))
        return pos, tgt, 60, 4.0, tgt
    shots['S05_shoulder'] = s05

    def s06(t):
        u = U.smooth(U.inv(19.4, 22.0, t))
        w = R.J['wrist_L'].matrix_world.translation
        pos = Vector((1.28, -1.28, 1.36)).lerp(Vector((1.16, -1.16, 1.42)), u) + hand(t, 0.006, 6)
        tgt = w + Vector((0.0, 0.0, -0.10))
        return pos, tgt, 55, 3.2, tgt
    shots['S06_hands'] = s06

    def s07(t):
        u = U.smooth(U.inv(22.0, 26.4, t))
        head = R.J['head'].matrix_world.translation
        pos = Vector((0.55, -2.30, 1.22)).lerp(Vector((0.42, -2.05, 1.30)), u) + hand(t, 0.008, 7)
        tgt = head + Vector((0, -0.05, 0.25 - 0.12 * U.smooth(U.inv(22.0, 24.4, t))))
        return pos, tgt, 35, 4.0, head
    shots['S07_helm'] = s07

    def s08(t):
        hm = joint_at('head', t)
        visor = hm @ Vector((0.0, -0.215, 0.14))
        face = (hm.to_3x3() @ Vector((0, -1, 0))).normalized()
        d = U.lerp(0.62, 0.46, U.smooth(U.inv(26.4, 30.0, t)))
        pos = visor + face * d + Vector((0.07, 0.0, -0.04)) + hand(t, 0.002, 8, 0.7)
        return pos, visor, 85, 2.0, visor
    shots['S08_visor'] = s08

    def s09(t):
        u = U.smooth(U.inv(30.0, 33.5, t))
        pos = Vector((0.28, -4.5, 0.92)).lerp(Vector((0.20, -3.7, 1.04)), u) + hand(t, 0.01, 9)
        tgt = Vector((0, 0, 1.72)).lerp(Vector((0, 0, 1.98)), u)
        return pos, tgt, 30, 4.0, Vector((0, 0, 1.9))
    shots['S09_lift'] = s09

    # ------------------------------------------------ Act II
    def shake(t, amp, seed, freq=9.0):
        return Vector((U.fbm(t * freq, seed) * amp, U.fbm(t * freq, seed + 3) * amp, U.fbm(t * freq, seed + 6) * amp))

    def ground(x, y, up):
        return PL.P0 + Vector((x, y, PL.height(x, y) + up))

    I = DR.impact_point()

    def s11(t):
        O = PD.CABIN
        u = U.smooth(U.inv(34.5, 38.5, t))
        k = 0.6 + 0.8 * u
        pos = O + Vector((0.22, -1.02, 1.92)).lerp(Vector((0.16, -0.86, 2.0)), u) + shake(t, 0.006 * k, 11, 14)
        tgt = O + Vector((0.0, -0.18, 2.12)) + shake(t, 0.004 * k, 12, 11)
        return pos, tgt, 24, 2.4, O + Vector((0, -0.2, 2.15))
    shots['S11_cabin'] = s11

    def s12(t):
        p, r = DR.pod_state(t)
        side = DR.PATH.cross(Vector((0, 0, 1))).normalized()
        pos = p + side * 17.0 - DR.PATH * 6.0 + Vector((0, 0, -2.0)) + shake(t, 0.12, 13, 6)
        tgt = p + DR.PATH * 1.5
        return pos, tgt, 35, 5.6, p

    shots['S12_descent'] = s12

    def s13(t):
        pos = ground(34.0, -60.0, 1.7)
        pod = DR.pod_state(min(t, DR.T2['impact']))[0]
        tgt = pod.lerp(I + Vector((0, 0, 4.0)), 0.55 + 0.45 * U.smooth(U.inv(45.3, 46.1, t)))
        k = math.exp(-max(0.0, t - DR.T2['impact']) * 2.5) * (1.0 if t > DR.T2['impact'] else 0.0)
        return pos + shake(t, 0.25 * k, 14, 12), tgt, 26, 8.0, I

    shots['S13_meteor'] = s13

    def s14(t):
        u = U.smooth(U.inv(46.2, 48.6, t))
        k = math.exp(-max(0.0, t - DR.T2['impact']) * 1.2)
        pos = ground(13.0, -25.0, 1.6).lerp(ground(12.0, -23.0, 1.7), u) + shake(t, 0.08 * k, 15, 10)
        return pos, I + Vector((0, 0, 1.8)), 35, 5.6, I

    shots['S14_dust'] = s14

    def s15(t):
        u = U.smooth(U.inv(48.6, 53.2, t))
        k = math.exp(-max(0.0, t - DR.T2['hatch']) * 2.0) * (1.0 if t > DR.T2['hatch'] else 0.0)
        pos = ground(2.4, -7.4, 1.25).lerp(ground(2.1, -6.6, 1.3), u) + shake(t, 0.05 * k, 16, 12)
        tgt = I + Vector((0, -1.0, 1.95))
        return pos, tgt, 40, 4.0, tgt

    shots['S15_hatch'] = s15

    def s16(t):
        u = U.smooth(U.inv(53.2, 59.0, t))
        pel = DR.pelvis(t)
        pos = ground(-2.1, -7.0, 0.55).lerp(ground(-2.3, -7.8, 0.6), u)
        tgt = pel + Vector((0, 0, 0.45))
        return pos, tgt, 28, 4.0, pel

    shots['S16_step'] = s16

    def s17(t):
        pel = DR.pelvis(t)
        pull = U.smooth(U.inv(59.6, 61.4, t))
        pos = pel + Vector((0.6, 2.05, 1.32)) + hand(t, 0.01, 17)
        far = PL.P0 + Vector((-30.0, -420.0, 8.0))
        focus = (pel + Vector((0.3, 0, 0.9))).lerp(far, pull)
        return pos, far, 40, 4.0, focus

    shots['S17_horizon'] = s17

    # ------------------------------------------------ Act III and IV
    if st is not None:
        from . import stand as SD
        hg1, hg2 = st.hero_g
        lead = st.stalks[0]

        def hero_pel(t):
            return (hg1 if t < SD.T3['charge'] - 0.2 else hg2).pelvis(t)

        def at(obj, t, local=(0, 0, 0)):
            sc.frame_set(F(t))
            return obj.matrix_world @ Vector(local)

        def s18(t):
            u = U.smooth(U.inv(64.0, 68.0, t))
            pos = ground(1.3, -9.8, 1.25).lerp(ground(1.0, -9.2, 1.3), u) + hand(t, 0.01, 18)
            head = hero_pel(t) + Vector((0, 0, 0.95))
            return pos, head + Vector((0, 0, 0.85)), 22, 4.0, head

        shots['S18_pods'] = s18

        def s19(t):
            u = U.smooth(U.inv(68.0, 74.0, t))
            pos = ground(2.6, -12.0, 0.75).lerp(ground(2.1, -11.2, 0.8), u) + hand(t, 0.012, 19)
            tgt = hero_pel(t) + Vector((0, 0.5, 0.55))
            return pos, tgt, 28, 4.0, hero_pel(t)

        shots['S19_squad'] = s19

        blade_track = {}

        def s20(t):
            mid = at(st.hero_blade.parent, t, (-0.095, 0.0, -0.80))
            el = at(st.hero_blade.parent, t, (0, 0, 0))
            pos = mid + Vector((-0.80, -0.62, 0.12)) + hand(t, 0.003, 20)
            return pos, mid.lerp(el, 0.25), 50, 2.8, mid

        shots['S20_blade'] = s20

        def s21(t):
            u = U.smooth(U.inv(77.0, 80.5, t))
            pos = ground(0.0, -18.0, 0.95).lerp(ground(0.0, -16.2, 1.05), u) + hand(t, 0.01, 21)
            tgt = ground(0.0, -7.0, 1.55)
            return pos, tgt, 30, 5.6, tgt

        shots['S21_line'] = s21

        def s22(t):
            pel = hero_pel(t)
            body, _ = lead.body(SD.machine_clock(t))
            pos = pel + Vector((0.95, 2.0, 0.95)) + hand(t, 0.01, 22)
            tgt = body.lerp(pel + Vector((0, -3.0, 1.0)), 0.35)
            return pos, tgt, 32, 4.0, body

        shots['S22_machines'] = s22

        def s23(t):
            pel = hero_pel(t)
            pos = pel + Vector((2.0, 0.6, 0.2)) + shake(t, 0.035, 23, 7)
            tgt = pel + Vector((0.0, -1.2, 0.9))
            return pos, tgt, 26, 4.0, pel

        shots['S23_charge'] = s23

        def s24(t):
            pel = hero_pel(t)
            body, _ = lead.body(SD.machine_clock(t))
            k = 0.4 + 2.0 * U.smooth(U.inv(SD.T3['swing'], SD.T3['flash'], t))
            pos = hero_pel(SD.T3['clash']) + Vector((0.75, 2.7, -0.55)) + shake(t, 0.03 * k, 24, 9)
            tgt = (pel + Vector((0, 0, 1.2))).lerp(body, 0.55)
            return pos, tgt, 24, 4.0, pel

        shots['S24_clash'] = s24

        def s25(t):
            u = U.smooth(U.inv(*span('S25_dawn'), t))
            pos = ground(5.2, -19.6, 1.05).lerp(ground(4.3, -18.2, 1.12), u)
            tgt = SD.KNEEL + Vector((0, 0, PL.height(0, SD.KNEEL.y) + 1.0))
            return pos, tgt, 40, 5.6, tgt

        shots['S25_dawn'] = s25

        def s26(t):
            hm = st.kneel.J['head']
            visor = at(hm, t, (0.0, -0.215, 0.14))
            face = (hm.matrix_world.to_3x3() @ Vector((0, -1, 0))).normalized()
            d = U.lerp(0.62, 0.5, U.smooth(U.inv(*span('S26_eye'), t)))
            pos = visor + face * d + Vector((0.06, 0.0, -0.10)) + hand(t, 0.002, 26, 0.6)
            return pos, visor, 85, 2.0, visor

        shots['S26_eye'] = s26

    # ------------------------------------------------ Act V
    if ep is not None:
        from . import epilogue as EP
        g5 = ep.gait
        kne = st.kneel

        def hero5(t):
            if t < EP.T5['walk']:
                return at(kne.J['pelvis'], t)
            return g5.pelvis(t)

        def s27(t):
            u = U.smooth(U.inv(*span('S27_rise'), t))
            base = SD.KNEEL
            pos = ground(2.4, -16.4, 0.95).lerp(ground(3.6, -16.6, 1.05), u) + hand(t, 0.008, 27)
            return pos, hero5(t) + Vector((0, 0, 0.45)), 32, 4.0, hero5(t)

        shots['S27_rise'] = s27

        def s28(t):
            u = U.smooth(U.inv(*span('S28_banner'), t))
            b = EP.BANNER
            pos = ground(b.x - PL.P0.x - 1.6, b.y - 6.6, 1.0).lerp(ground(b.x - PL.P0.x - 1.3, b.y - 6.0, 1.05), u) + hand(t, 0.008, 28)
            ban = at(ep.banner, t, (0, 0, 1.6))
            tgt = ban.lerp(g5.pelvis(t), 0.4)
            return pos, tgt, 28, 4.0, tgt

        shots['S28_banner'] = s28

        def s29(t):
            u = U.smooth(U.inv(*span('S29_wide'), t))
            b = EP.BANNER
            pos = ground(-46.0, -2.0, 2.4).lerp(ground(-44.0, -2.6, 2.5), u)
            tgt = Vector((b.x, b.y, WK_ground(b.x, b.y) + 2.6))
            return pos, tgt, 60, 8.0, tgt

        shots['S29_wide'] = s29

    # ------------------------------------------------ the battle (inserted)
    if bt is not None:
        from . import battle as BT

        def b1(t):
            u = U.smooth(U.inv(*span('B1_firstblood'), t))
            pos = BT.gp(3.6, -7.6) + Vector((0, 0, 1.2)) + Vector((0.3, -0.3, 0.05)) * u + shake(t, 0.03, 31, 6)
            return pos, BT.gp(10.8, -17.6) + Vector((0, 0, 3.2)), 24, 4.0, BT.gp(9.0, -15.5) + Vector((0, 0, 1.5))

        def b2(t):
            u = U.smooth(U.inv(*span('B2_beam'), t))
            pos = BT.gp(-5.4, -9.2) + Vector((0, 0, 1.45)) + Vector((0.2, 0.3, 0.0)) * u + shake(t, 0.04, 32, 7)
            tgt = BT.gp(-12.5, -16.5) + Vector((0, 0, 2.6))
            return pos, tgt, 30, 4.0, BT.gp(-7.8, -12.0) + Vector((0, 0, 1.6))

        def b3(t):
            u = U.smooth(U.inv(*span('B3_standard'), t))
            pos = BT.gp(-1.0, -16.4) + Vector((0, 0, 0.45)) + Vector((0.15, 0.1, 0)) * u + shake(t, 0.02, 33, 6)
            return pos, BT.BEARER + Vector((0, 0, 4.3)), 18, 4.0, BT.BEARER + Vector((0, 0, 2.0))

        def b4(t):
            u = U.smooth(U.inv(*span('B4_under'), t))
            k = math.exp(-max(0.0, t - BT.B['stomp_hero']) * 3.0) * (1.0 if t > BT.B['stomp_hero'] else 0.0)
            pos = BT.gp(-1.5, -14.5) + Vector((0, 0, 0.55)) + shake(t, 0.01 + 0.08 * k, 34, 11)
            return pos, BT.gp(0.5, -14.0) + Vector((0, 0, 6.2)), 18, 4.0, BT.HERO + Vector((0, 0, 1.4))

        def b5(t):
            u = U.smooth(U.inv(*span('B5_regroup'), t))
            pos = BT.gp(6.8, -10.4).lerp(BT.gp(6.2, -10.8), u) + Vector((0, 0, 1.3)) + hand(t, 0.01, 35)
            return pos, BT.gp(-0.6, -13.2) + Vector((0, 0, 3.0)), 24, 4.0, BT.HERO + Vector((0, 0, 1.4))

        def b6(t):
            # from the side: the standard high, the lead machine's foot coming down on him, and he is gone
            u = U.smooth(U.inv(*span('B6_strike'), t))
            k = math.exp(-max(0.0, t - BT.B['hit_b']) * 3.5) * (1.0 if t > BT.B['hit_b'] else 0.0)
            pos = BT.BEARER + Vector((3.4, -3.1, 1.2)) + Vector((-0.25, 0.15, 0.0)) * u + shake(t, 0.015 + 0.12 * k, 36, 11)
            return pos, BT.BEARER + Vector((-0.7, 0.7, 2.2)), 28, 4.0, BT.BEARER + Vector((0, 0, 1.6))

        def b7(t):
            # low in the ash beside the fallen standard
            u = U.smooth(U.inv(*span('B7_fallen'), t))
            L = bt.banner_land
            pos = L + Vector((1.25, -1.7, 0.42)).lerp(Vector((1.05, -1.45, 0.38)), u) + hand(t, 0.006, 37)
            return pos, L + Vector((0, 0, 0.06)), 40, 2.8, L

        shots.update({'B1_firstblood': b1, 'B2_beam': b2, 'B3_standard': b3, 'B4_under': b4, 'B5_regroup': b5, 'B6_strike': b6,
                      'B7_fallen': b7})

    # ------------------------------------------------ the machine falls (inserted after the white-out)
    if any(nm == 'X1_falls' for nm, a, b in SHOTS):
        from . import stand as SDx
        hp = st.hero_g[1].pelvis(SDx.T3['flash'])

        def x1(t):
            # low behind him: the light collapses, and the machine reared over him goes over backwards into the ash
            u = U.smooth(U.inv(*span('X1_falls'), t))
            pos = hp + Vector((3.3, 4.6, -0.35)).lerp(Vector((3.0, 4.2, -0.3)), u) + hand(t, 0.01, 71)
            return pos, hp + Vector((-1.2, -6.0, 3.6)), 24, 6.0, hp

        shots.update({'X1_falls': x1})

    # ------------------------------------------------ the cry (inserted where the charge begins)
    if any(nm == 'S23a_cry' for nm, a, b in SHOTS):
        a23, b23 = span('S23a_cry')
        sc.frame_set(F(a23))
        cr_head = bpy.data.objects['walker_head'].matrix_world.translation.copy()
        sc.frame_set(1)

        def s23a(t):
            # low in front of him, looking up: the blade thrown out at the machines, the visor flaring against the burning sky
            u = U.smooth(U.inv(a23, b23, t))
            p = cr_head + Vector((0.95, -2.7, 0.0))
            pos = Vector((p.x, p.y, WK_ground(p.x, p.y) + 0.95)) + Vector((-0.1, 0.25, 0.05)) * u + hand(t, 0.008, 70)
            return pos, cr_head + Vector((0.15, -0.4, 0.15)), 26, 4.0, cr_head

        shots.update({'S23a_cry': s23a})

    # ------------------------------------------------ the long night (inserted between the fall and the dawn)
    if any(nm == 'X2_night' for nm, a, b in SHOTS):
        ax2, bx2 = span('X2_night')
        sc.frame_set(F(ax2) + 1)
        nt_head = bpy.data.objects['kneel_head'].matrix_world.translation.copy()
        sc.frame_set(1)

        def x2(t):
            # low behind him to his right: his kneeling shape against the turning stars, the wreck beyond, the east greying
            u = U.smooth(U.inv(ax2, bx2, t))
            p = nt_head + Vector((2.4, 2.6, 0.0))
            pos = Vector((p.x, p.y, WK_ground(p.x, p.y) + 0.75)) + Vector((-0.15, -0.2, 0.05)) * u + hand(t, 0.004, 69)
            look = nt_head + Vector((-3.5, -9.0, 3.2))
            return pos, look, 22, 8.0, nt_head

        shots.update({'X2_night': x2})

    # ------------------------------------------------ the nod (inserted after the six)
    if any(nm == 'S29c_nod' for nm, a, b in SHOTS):
        a29c, b29c = span('S29c_nod')
        sc.frame_set(F(a29c))
        nd_head = bpy.data.objects['kneel_head'].matrix_world.translation.copy()
        nd_six = sum((bpy.data.objects[f'rein{k}_pelvis'].matrix_world.translation for k in range(6)), Vector()) / 6
        sc.frame_set(1)
        nd_d = Vector((nd_six.x - nd_head.x, nd_six.y - nd_head.y, 0)).normalized()
        nd_side = Vector((nd_d.y, -nd_d.x, 0))

        def s29c(t):
            # in front of him, between him and them, the low sun behind us gold on his helm: he turns to them and bows his head
            u = U.smooth(U.inv(a29c, b29c, t))
            pos = nd_head + nd_d * U.lerp(2.5, 2.2, u) - nd_side * 1.0 + Vector((0, 0, -0.3)) + hand(t, 0.005, 68)   # (the standard is on his other side)
            return pos, nd_head + Vector((0, 0, -0.05)), 60, 2.8, nd_head

        shots.update({'S29c_nod': s29c})

    # ------------------------------------------------ the six (inserted after the dawn wide, before the nightfall)
    if any(nm == 'S29b_six' for nm, a, b in SHOTS):
        a29, b29 = span('S29b_six')
        sc.frame_set(F(a29))
        sx_hero = bpy.data.objects['kneel_head'].matrix_world.translation.copy()
        sx_six = sum((bpy.data.objects[f'rein{k}_pelvis'].matrix_world.translation for k in range(6)), Vector()) / 6
        sc.frame_set(1)

        def s29b(t):
            # low beside him on the rim, a long lens: the six walk out of the sunrise towards him
            u = U.smooth(U.inv(a29, b29, t))
            d = Vector((sx_six.x - sx_hero.x, sx_six.y - sx_hero.y, 0)).normalized()
            side = Vector((d.y, -d.x, 0))
            p = sx_hero + d * 1.5 + side * 3.2
            pos = Vector((p.x, p.y, WK_ground(p.x, p.y) + 1.15)).lerp(Vector((p.x, p.y, WK_ground(p.x, p.y) + 1.2)) + d * 0.4, u) + hand(t, 0.006, 67)
            look = Vector((sx_six.x, sx_six.y, WK_ground(sx_six.x, sx_six.y) + 1.6))
            return pos, look, 60, 5.6, look

        shots.update({'S29b_six': s29b})

    # ------------------------------------------------ the final image (inserted after the seven, before the title)
    if any(nm == 'S36_final' for nm, a, b in SHOTS):
        a36, b36 = span('S36_final')
        sc.frame_set(F(a36))
        fl_heads = [bpy.data.objects['kneel_head'].matrix_world.translation.copy()] + \
            [bpy.data.objects[f'rein{k}_head'].matrix_world.translation.copy() for k in range(6)]
        sc.frame_set(1)
        fl_mid = sum(fl_heads, Vector()) / 7

        def s36(t):
            # behind the line, rising up and back into the night: the seven become seven small lights on the crater's edge,
            # and beyond them the plain fills with the red lights of the horde
            u = U.ease_in_out(U.inv(a36, b36, t))
            pos = (fl_mid + Vector((0.0, 9.0, 2.0))).lerp(fl_mid + Vector((3.0, 34.0, 40.0)), u) + hand(t, 0.03, 71)
            look = (fl_mid + Vector((0.0, -60.0, -3.0))).lerp(fl_mid + Vector((-2.0, -320.0, -12.0)), u)
            return pos, look, U.lerp(30, 26, u), 20.0, fl_mid

        shots.update({'S36_final': s36})

    # ------------------------------------------------ the seven (inserted after the last wide, before the title)
    if any(nm == 'S35_seven' for nm, a, b in SHOTS):
        a35, b35 = span('S35_seven')
        sc.frame_set(F(b35) - 1)
        sv = bpy.data.objects['kneel_head'].matrix_world.translation.copy()
        far = bpy.data.objects['rein5_head'].matrix_world.translation.copy()
        sc.frame_set(1)
        mid = (sv + far) / 2
        ax = Vector((far.x - sv.x, far.y - sv.y, 0)).normalized()
        nrm = Vector((ax.y, -ax.x, 0)) if ax.x > 0 else Vector((-ax.y, ax.x, 0))     # square to the line, on the plain side
        if nrm.y > 0:
            nrm = -nrm

        def s35(t):
            # square to the line from the plain side, at the height of their helms: the seven on the rim against the
            # night sky, the blades coming out one by one down the line to his
            u = U.smooth(U.inv(a35, b35, t))
            d = U.lerp(12.5, 11.3, u)
            p = mid + nrm * d
            pos = Vector((p.x, p.y, mid.z + 0.1)) + hand(t, 0.006, 66)
            look = mid + Vector((0, 0, -0.5))
            return pos, look, 26, 8.0, mid

        shots.update({'S35_seven': s35})

    # ------------------------------------------------ resolve (inserted between the battle and the blow)
    if any(nm == 'B8_resolve' for nm, a, b in SHOTS):
        sc.frame_set(F(span('B8_resolve')[0]))
        rv_helm = bpy.data.objects['walker_head'].matrix_world.translation.copy()
        rv_eye = bpy.data.objects['m0_eye0'].matrix_world.translation.copy()
        sc.frame_set(1)

        def b8(t):
            # low at his front-left: he stands under it with his blade lit, and lifts his head to it
            u = U.smooth(U.inv(*span('B8_resolve'), t))
            pos = rv_helm + Vector((1.75, -1.45, -1.0)).lerp(Vector((1.6, -1.3, -1.0)), u) + hand(t, 0.006, 64)
            return pos, rv_helm + Vector((0, 0, -0.15)), 28, 4.0, rv_helm

        def b8m(t):
            # low behind him, up into its face: its eyes flare back at him
            u = U.smooth(U.inv(*span('B8_machine'), t))
            pos = rv_helm + Vector((1.25, 1.45, -1.15)).lerp(Vector((1.1, 1.25, -1.1)), u) + hand(t, 0.008, 65)
            look = rv_eye.lerp(rv_helm, 0.22)
            return pos, look, 24, 4.0, rv_eye

        shots.update({'B8_resolve': b8, 'B8_machine': b8m})

    # ------------------------------------------------ the ranks (inserted before the oath)
    if any(nm == 'R1_ranks' for nm, a, b in SHOTS):
        from . import stand as SDr
        rx, ry = PL.P0.x, SDr.LINE_Y

        def r1(t):
            # in front of the line at the height of their helms, down it brother by brother, coming to rest on him
            u = U.ease_out(U.inv(*span('R1_ranks'), t), 2.2)
            x = U.lerp(rx + 5.9, rx + 0.3, u)
            pos = Vector((x, ry - 3.5, WK_ground(x, ry - 3.5) + 2.2)) + hand(t, 0.006, 63)
            look = Vector((x - 0.45, ry, WK_ground(x - 0.45, ry) + 2.15))
            return pos, look, 50, 2.2, look

        shots.update({'R1_ranks': r1})

    # ------------------------------------------------ the oath (inserted before the machines)
    if any(nm == 'O1_raise' for nm, a, b in SHOTS):
        from . import stand as SDo
        hx, ly = PL.P0.x, SDo.LINE_Y

        def gnd(x, y, z):
            return Vector((x, y, WK_ground(x, y) + z))

        def o1(t):
            # low behind the line: seven against the burning horizon, the blades going up together
            u = U.smooth(U.inv(*span('O1_raise'), t))
            pos = gnd(hx + 7.0, ly + 15.5, 1.0).lerp(gnd(hx + 6.6, ly + 14.4, 1.05), u) + hand(t, 0.02, 61)
            return pos, gnd(hx - 1.0, ly - 40.0, 6.5), 24, 8.0, gnd(hx, ly, 1.5)

        def o2(t):
            # in front of him, low, looking up: the blade high against the sky, then down to the ready
            u = U.smooth(U.inv(*span('O2_ready'), t))
            helm = gnd(hx, ly, 2.05)
            pos = gnd(hx + 1.15, ly - 3.3, 0.85).lerp(gnd(hx + 1.0, ly - 3.0, 0.9), u) + hand(t, 0.008, 62)
            return pos, helm + Vector((0, 0, 0.18)), 38, 2.8, helm

        shots.update({'O1_raise': o1, 'O2_ready': o2})

    # ------------------------------------------------ the fallen (inserted before the rise)
    if any(nm == 'F1_brother' for nm, a, b in SHOTS):
        from . import fallen as FL
        sc.frame_set(F(FL.AT) + 1)
        bpy.context.view_layer.update()
        h0 = bpy.data.objects['fallen0_head'].matrix_world.translation.copy()
        r0 = bpy.data.objects['fallen0_root'].matrix_world.translation.copy()
        hk = bpy.data.objects['kneel_head'].matrix_world.translation.copy()
        p0 = bpy.data.objects['fallen0_pelvis'].matrix_world.translation.copy()
        away = (h0 - p0)
        away.z = 0.0
        away.normalize()                                   # beyond the top of his head, away from his body
        side = away.cross(Vector((0, 0, 1)))

        # a soft cold light over him, only while these two shots last (nothing else is ever rendered at these times)
        key = U.area_light('fallen_key', 1.4, 0.0, (0.80, 0.86, 1.0), h0 + Vector((-0.6, -1.0, 1.6)), (0, 0, 0), coll, size_y=1.0)
        key.rotation_euler = (h0 - key.location).to_track_quat('-Z', 'Y').to_euler()
        a0, b0 = span('F1_brother')[0], span('F2_field')[1]
        for (tt, e) in ((a0 - 0.05, 0.0), (a0, 90.0), (b0, 90.0), (b0 + 0.05, 0.0)):
            key.data.energy = e
            key.data.keyframe_insert('energy', frame=F(tt))

        def f1(t):
            # close on him in the ash, from the side his visor faces, ash falling on him; a slow push
            u = U.smooth(U.inv(*span('F1_brother'), t))
            pos = h0 + Vector((-1.3, -2.5, 1.25)).lerp(Vector((-1.1, -2.15, 1.1)), u) + hand(t, 0.004, 51)
            return pos, h0 + Vector((0.3, -0.45, -0.1)), 35, 2.8, h0

        def f2(t):
            # low across the field from him to the kneeling one against the sun; the focus goes from the dead to the living
            u = U.smooth(U.inv(*span('F2_field'), t))
            a, b = span('F2_field')
            pull = U.smooth(U.inv(a + 0.5, a + 1.7, t))
            pos = r0 + Vector((-1.9, -1.5, 0.55)) + Vector((0.15, 0.1, 0.02)) * u + hand(t, 0.006, 52)
            focus = h0.lerp(hk, pull)
            return pos, hk + Vector((0, 0, -0.35)), 40, 2.2, focus

        shots.update({'F1_brother': f1, 'F2_field': f2})

    # ------------------------------------------------ the coda (inserted before the title)
    if cd is not None:
        yaw = cd.gait.yaw
        fwd = Vector((math.sin(yaw), -math.cos(yaw), 0.0))          # the way he faces at the rim: out over the plain
        right = Vector((-math.cos(yaw), -math.sin(yaw), 0.0))       # his right hand side
        base = Vector((cd.stop2.x, cd.stop2.y, WK_ground(cd.stop2.x, cd.stop2.y)))

        def c1(t):
            # low, from the west: him and the standard against the dying light, the six coming up behind them
            u = U.smooth(U.inv(*span('S31_dusk'), t))
            pos = base + Vector((-10.0, 9.0, 1.6)) + Vector((1.2, -0.9, 0.0)) * u + hand(t, 0.03, 41)
            return pos, base + Vector((10.0, -3.0, 2.5)), 26, 8.0, base + Vector((0, 0, 1.5))

        def c2(t):
            # over his right shoulder at the horizon, as the lights come back
            u = U.smooth(U.inv(*span('S32_lights'), t))
            pos = base - fwd * 1.7 + right * 0.8 + Vector((0, 0, 2.05)) + fwd * 0.25 * u + hand(t, 0.01, 42)
            return pos, base + fwd * 320.0 + Vector((60.0, 0, 2.0)), 50, 5.6, base + fwd * 320.0

        def c3(t):
            # the reverse: low in front of him, looking up; his visor flares, the blade comes out
            u = U.smooth(U.inv(*span('S33_watch'), t))
            k = U.smooth(U.inv(cd_C['blade'], cd_C['blade'] + 0.4, t)) * math.exp(-max(0.0, t - cd_C['blade'] - 0.3) * 4.0)
            pos = base + fwd * 2.9 + right * 0.9 + Vector((0, 0, 1.2)) - fwd * 0.3 * u + hand(t, 0.008, 43) + shake(t, 0.01 * k, 44, 9)
            helm = base + Vector((0, 0, 2.0))
            return pos, helm + Vector((0, 0, -0.32)), 30, 2.8, helm

        def c4(t):
            # the last of them: high behind the seven on the rim, rising, the plain of red lights to the end of the world
            u = U.smooth(U.inv(*span('S34_last'), t))
            pos = base - fwd * U.lerp(10.0, 15.0, u) + right * U.lerp(-5.5, -6.2, u) + Vector((0, 0, U.lerp(3.0, 6.0, u))) + hand(t, 0.03, 44)
            tgt = base - right * 5.0 + fwd * 300.0 + Vector((0, 0, U.lerp(-6.0, -15.0, u)))
            return pos, tgt, 26, 20.0, base

        from .coda import C as cd_C
        shots.update({'S31_dusk': c1, 'S32_lights': c2, 'S33_watch': c3, 'S34_last': c4})

    cams = {}
    for name, t0, t1 in SHOTS:
        if name.endswith('_title') or name == 'S10_black':
            continue
        cam = make_cam(name, coll)
        cams[name] = cam
        fn = shots[name]
        f0, f1 = max(1, F(t0) - 1), F(t1) + 1
        prev = None
        for f in range(f0, f1 + 1):
            t = (f - 1) / FPS
            pos, tgt, lens, fstop, focus = fn(t)
            d = tgt - pos
            cam.location = pos
            # angles continuous from frame to frame: a wrap through 180 degrees would spin the camera inside the motion blur
            e = d.to_track_quat('-Z', 'Y').to_euler('XYZ', prev) if prev is not None else d.to_track_quat('-Z', 'Y').to_euler()
            prev = e.copy()
            cam.rotation_euler = e
            cam.data.lens = lens
            cam.data.dof.aperture_fstop = fstop
            cam.data.dof.focus_distance = max(0.05, (focus - pos).dot(d.normalized()))
            cam.keyframe_insert('location', frame=f)
            cam.keyframe_insert('rotation_euler', frame=f)
            cam.data.keyframe_insert('lens', frame=f)
            cam.data.dof.keyframe_insert('aperture_fstop', frame=f)
            cam.data.dof.keyframe_insert('focus_distance', frame=f)
        m = sc.timeline_markers.new(name, frame=F(t0) if t0 > 0 else 1)
        m.camera = cam
    sc.camera = cams['S01_pour']
    ch.apply_pose(0.0)
    EXPOSURE = {'S01_pour': -0.4, 'S02_hall': 0.2, 'S03_boots': 0.2, 'S04_torso': 0.0, 'S05_shoulder': 0.1, 'S06_hands': 0.1,
                'S07_helm': 0.2, 'S08_visor': 0.0, 'S09_lift': 0.3, 'S10_black': 0.0, 'S11_cabin': 0.3, 'S12_descent': 0.0,
                'S13_meteor': 0.0, 'S14_dust': 1.7, 'S15_hatch': 0.6, 'S16_step': 0.55, 'S17_horizon': 0.2, 'S18_title': 0.0,
                'S18_pods': 0.3, 'S19_squad': 0.5, 'S20_blade': 0.3, 'S21_line': 0.5, 'S22_machines': 0.4, 'S23_charge': 0.4,
                'S24_clash': 0.4, 'S25_dawn': 0.5, 'S26_eye': 0.2, 'S27_title': 0.0,
                'S27_rise': 0.4, 'S28_banner': 0.5, 'S29_wide': -0.35, 'S30_title': 0.0,
                'B1_firstblood': 0.4, 'B2_beam': 0.4, 'B3_standard': 0.5, 'B4_under': 0.5, 'B5_regroup': 0.4,
                'S31_dusk': 0.3, 'S32_lights': 0.4, 'S33_watch': 0.5, 'F1_brother': 0.5, 'F2_field': 0.4, 'O1_raise': 0.4, 'O2_ready': 0.4, 'S34_last': 0.6, 'B6_strike': 0.4, 'B7_fallen': 0.5, 'X1_falls': 0.0, 'R1_ranks': 0.5, 'B8_resolve': 0.4, 'B8_machine': 0.4, 'S35_seven': 0.6, 'S29b_six': -0.55, 'S29c_nod': -0.35, 'X2_night': 0.35, 'S23a_cry': 0.4, 'S36_final': 0.7}
    EXPOSURE_END = {'S31_dusk': 1.2}
    vs = sc.view_settings
    for name, t0, t1 in SHOTS:
        vs.exposure = EXPOSURE[name]
        vs.keyframe_insert('exposure', frame=F(t0) if t0 > 0 else 1)
        vs.exposure = EXPOSURE_END.get(name, EXPOSURE[name])      # (the dusk opens up as the light goes)
        vs.keyframe_insert('exposure', frame=F(t1) - 1)
    if st is not None:   # the clash whites out, then the light dies to black before dawn (or before the machine falls)
        fl = SD.T3['flash']
        black = next((a for nm, a, b in SHOTS if nm == 'X1_falls'), SD.T3['dawn'])
        for (tt, e) in ((fl - 0.05, 0.4), (fl + 0.2, 2.6), (fl + 0.55, 2.6), (black - 0.25, -9.0), (black - 1 / FPS, -9.0)):
            vs.exposure = e
            vs.keyframe_insert('exposure', frame=F(tt))
        if black != SD.T3['dawn']:   # and the fall comes up out of the dark
            a, b = span('X1_falls')
            for (tt, e) in ((a, -9.0), (a + 0.25, -3.0), (a + 1.0, -0.1), (b - 1 / FPS, EXPOSURE['X1_falls'])):
                vs.exposure = e
                vs.keyframe_insert('exposure', frame=F(tt))
    sc.frame_set(1)
    return cams


def build_title(M, fonts, coll, cue, t0):
    """End title on its own black set: a visor slit opens, then the name. Also the black for the cut after the forge."""
    sc = bpy.context.scene
    O = Vector((1000, 0, 0))
    U.box('title_room', (6, 6, 6), loc=O, coll=coll, mat=M['pure_black'])
    blk = make_cam('S10_black', coll)
    blk.location = O + Vector((0, -1.2, 0))
    blk.rotation_euler = (math.radians(90), 0, 0)
    blk.data.dof.use_dof = False
    mb = sc.timeline_markers.new('S10_black', frame=F(T['cut']))
    mb.camera = blk
    cam = make_cam(TITLE_SHOT, coll)
    cam.location = O + Vector((0, -1.2, 0))
    cam.rotation_euler = (math.radians(90), 0, 0)
    cam.data.lens = 50
    cam.data.dof.use_dof = False
    m = sc.timeline_markers.new(TITLE_SHOT, frame=F(t0))
    m.camera = cam
    # the slit: a thin bar that opens from the centre
    bar = U.box('title_slit', (1.0, 0.002, 0.0035), loc=O + Vector((0, 0, -0.045)), coll=coll, mat=M['title_ember'])
    for (tt, w, g) in ((t0, 0.001, 0.0), (t0 + 0.4, 0.001, 1.0), (t0 + 1.1, 0.36, 1.0), (t0 + 3.9, 0.36, 1.0), (t0 + 4.4, 0.36, 0.0)):
        bar.scale = (w, 1, 1)
        bar['glow'] = g
        bar.keyframe_insert('scale', frame=F(tt))
        bar.keyframe_insert('["glow"]', frame=F(tt))
    word = U.text('title_word', 'vigil', fonts['bold'], 0.13, loc=O + Vector((0, 0, -0.02)), rot=(math.radians(90), 0, 0), coll=coll,
                  mat=M['title_white'], align='CENTER')
    for (tt, g) in ((t0 + 1.0, 0.0), (t0 + 1.7, 1.0), (t0 + 3.9, 1.0), (t0 + 4.4, 0.0)):
        word['glow'] = g
        word.keyframe_insert('["glow"]', frame=F(tt))
    sub = U.text('title_sub', 'a Compilm film', fonts['regular'], 0.022, loc=O + Vector((0, 0, -0.095)), rot=(math.radians(90), 0, 0), coll=coll,
                 mat=M['title_grey'], align='CENTER')
    by = U.text('title_by', 'made entirely in code by Claude Opus 5.5', fonts['regular'], 0.022, loc=O + Vector((0, 0, -0.135)),
                rot=(math.radians(90), 0, 0), coll=coll, mat=M['title_grey'], align='CENTER')
    for ob, a in ((sub, 1.9), (by, 2.4)):
        for (tt, g) in ((t0 + a, 0.0), (t0 + a + 0.6, 1.0), (t0 + 3.9, 1.0), (t0 + 4.4, 0.0)):
            ob['glow'] = g
            ob.keyframe_insert('["glow"]', frame=F(tt))
    cue(t0 + 0.4, 'title_slit')
