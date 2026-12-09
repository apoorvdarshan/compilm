# The armoured figure: an original design built entirely from code.
#   A faceted great-helm with one horizontal visor slit, a keeled cuirass, lamellar shoulders of stacked slats,
#   a back unit of glowing radiator fins, and a ribbed undersuit at every joint.
# It is a hierarchy of empties (joints); every plate is a separate object parented to a joint, so the
# choreography can bring plates in one by one and pose the body by rotating joints (functions of time).
import math
import bpy
from mathutils import Vector
from . import util as U
from .util import octo, rect, loft, frustum

HEIGHT = 2.36  # top of the helm, standing

# joint: (parent, rest offset in the parent's space)
SKELETON = {
    'root': (None, (0, 0, 0)),
    'pelvis': ('root', (0, 0, 1.12)),
    'spine': ('pelvis', (0, 0, 0.10)),
    'chest': ('spine', (0, 0, 0.30)),
    'neck': ('chest', (0, 0.015, 0.40)),
    'head': ('neck', (0, 0, 0.09)),
    'shoulder_L': ('chest', (0.40, 0.02, 0.28)), 'shoulder_R': ('chest', (-0.40, 0.02, 0.28)),
    'elbow_L': ('shoulder_L', (0.03, 0, -0.40)), 'elbow_R': ('shoulder_R', (-0.03, 0, -0.40)),
    'wrist_L': ('elbow_L', (0.01, 0, -0.36)), 'wrist_R': ('elbow_R', (-0.01, 0, -0.36)),
    'hip_L': ('pelvis', (0.155, 0, -0.03)), 'hip_R': ('pelvis', (-0.155, 0, -0.03)),
    'knee_L': ('hip_L', (0.0, -0.01, -0.48)), 'knee_R': ('hip_R', (0.0, -0.01, -0.48)),
    'ankle_L': ('knee_L', (0.0, 0.02, -0.50)), 'ankle_R': ('knee_R', (0.0, 0.02, -0.50)),
}


class Rig:
    def __init__(self, prefix, coll):
        self.prefix = prefix
        self.coll = coll
        self.J = {}
        self.plates = []      # (object, joint, assembly group)
        self.glows = []       # objects with a "glow" property: visor, vents
        for name, (parent, off) in SKELETON.items():
            e = bpy.data.objects.new(f'{prefix}_{name}', None)
            e.empty_display_size = 0.04
            e.rotation_mode = 'XYZ'
            U.link(e, coll)
            if parent:
                e.parent = self.J[parent]
            e.location = off
            self.J[name] = e

    def part(self, ob, joint, group, loc=(0, 0, 0), rot=(0, 0, 0), plate=True):
        ob.name = f'{self.prefix}_{ob.name}'
        ob.parent = self.J[joint]
        ob.location = loc
        ob.rotation_euler = rot
        ob['rest_loc'] = tuple(loc)
        ob['rest_rot'] = tuple(rot)
        if plate:
            self.plates.append((ob, joint, group))
        return ob

    def world(self, joint):
        return self.J[joint].matrix_world.translation.copy()


def _suit_limb(rig, M, name, joint, length, r0, r1, z0=0.0):
    ob = U.loft(name, [(z0, octo(r0 * 2, r0 * 2, 0.3)), (z0 - length * 0.5, octo(r0 * 1.9, r0 * 1.9, 0.3)),
                       (z0 - length, octo(r1 * 2, r1 * 2, 0.3))], mat=M['suit'], coll=rig.coll)
    U.bevel(ob, 0.02, 2)
    rig.part(ob, joint, 'suit', plate=False)
    # steel bands and artificial-muscle bundles, so the bare suit reads as machinery, not a mannequin
    for k in range(4):
        z = z0 - length * (0.18 + 0.2 * k)
        r = U.lerp(r0, r1, (z0 - z) / length) * 1.04
        band = U.lathe(f'{name}_band{k}', [(r, -0.008), (r + 0.010, -0.006), (r + 0.010, 0.006), (r, 0.008)], coll=rig.coll, mat=M['steel_dark'], segments=24)
        rig.part(band, joint, 'suit', loc=(0, 0, z), plate=False)
    for k in range(5):
        a = 2 * math.pi * k / 5 + 0.3
        rr = U.lerp(r0, r1, 0.5) * 0.98
        tube = U.curve_tube(f'{name}_muscle{k}', [Vector((math.cos(a) * r0 * 0.95, math.sin(a) * r0 * 0.95, z0 - 0.03)),
                                                   Vector((math.cos(a) * rr * 1.06, math.sin(a) * rr * 1.06, z0 - length * 0.5)),
                                                   Vector((math.cos(a) * r1 * 0.95, math.sin(a) * r1 * 0.95, z0 - length + 0.03))],
                            0.016, coll=rig.coll, mat=M['suit'], res=6)
        rig.part(tube, joint, 'suit', plate=False)
    return ob


def build(M, coll, prefix='hero', emblem=True, crest=None):
    """Returns a Rig. Plates carry an assembly group: boots, legs, pelvis, torso, back, shoulders, arms, hands, helm."""
    R = Rig(prefix, coll)
    A, AW, ST, SD = M['armour'], M['armour_worn'], M['steel'], M['steel_dark']

    # ------------------------------------------------ undersuit (always present)
    core = U.loft('suit_core', [(-0.05, octo(0.34, 0.26, 0.35)), (0.20, octo(0.40, 0.30, 0.35)), (0.42, octo(0.30, 0.24, 0.35))],
                  mat=M['suit'], coll=coll)
    U.bevel(core, 0.03, 2)
    R.part(core, 'spine', 'suit', plate=False)
    hood = U.sphere('suit_hood', 0.115, coll=coll, mat=M['suit'], segs=32, rings=16)
    hood.scale = (0.95, 1.05, 1.15)
    R.part(hood, 'head', 'suit', loc=(0, 0.0, 0.10), plate=False)
    neck = U.cylinder('suit_neck', 0.085, 0.16, coll=coll, mat=M['suit'], verts=24)
    R.part(neck, 'neck', 'suit', loc=(0, 0, 0.0), plate=False)
    for s, side in ((1, 'L'), (-1, 'R')):
        _suit_limb(R, M, f'suit_thigh_{side}', f'hip_{side}', 0.50, 0.095, 0.080)
        _suit_limb(R, M, f'suit_shin_{side}', f'knee_{side}', 0.50, 0.078, 0.062)
        _suit_limb(R, M, f'suit_upper_{side}', f'shoulder_{side}', 0.40, 0.085, 0.072)
        _suit_limb(R, M, f'suit_fore_{side}', f'elbow_{side}', 0.36, 0.070, 0.058)
        R.part(U.sphere(f'suit_knee_{side}', 0.085, coll=coll, mat=M['suit']), f'knee_{side}', 'suit', plate=False)
        R.part(U.sphere(f'suit_elbow_{side}', 0.075, coll=coll, mat=M['suit']), f'elbow_{side}', 'suit', plate=False)
        R.part(U.sphere(f'suit_shoulder_{side}', 0.10, coll=coll, mat=M['suit']), f'shoulder_{side}', 'suit', plate=False)

    for s, side in ((1, 'L'), (-1, 'R')):
        # ------------------------------------------------ boots
        sole = U.loft(f'boot_{side}', [(-0.115, octo(0.23, 0.42, 0.22, 0, -0.07)), (-0.07, octo(0.24, 0.43, 0.22, 0, -0.075)),
                                        (0.00, octo(0.22, 0.34, 0.25, 0, -0.05)), (0.07, octo(0.20, 0.22, 0.3, 0, 0.0))],
                      mat=A, coll=coll)
        U.bevel(sole, 0.012, 2)
        R.part(sole, f'ankle_{side}', 'boots')
        toe = U.loft(f'toecap_{side}', [(-0.08, octo(0.21, 0.13, 0.3, 0, -0.23)), (-0.01, octo(0.19, 0.11, 0.3, 0, -0.20)),
                                         (0.04, octo(0.14, 0.05, 0.3, 0, -0.15))], mat=AW, coll=coll)
        U.bevel(toe, 0.008, 2)
        R.part(toe, f'ankle_{side}', 'boots')
        cuff = U.loft(f'anklecuff_{side}', [(0.03, octo(0.21, 0.23, 0.3)), (0.13, octo(0.22, 0.24, 0.3))], mat=SD, coll=coll)
        U.bevel(cuff, 0.008, 2)
        R.part(cuff, f'ankle_{side}', 'boots')

        # ------------------------------------------------ legs: greave, knee, thigh
        greave = U.loft(f'greave_{side}', [(-0.47, octo(0.20, 0.22, 0.3)), (-0.30, octo(0.25, 0.28, 0.3, front=0.03)),
                                           (-0.08, octo(0.28, 0.31, 0.3, front=0.05)), (-0.01, octo(0.26, 0.29, 0.3, front=0.04))],
                        mat=A, coll=coll)
        U.bevel(greave, 0.010, 2)
        R.part(greave, f'knee_{side}', 'legs')
        knee = U.loft(f'kneeguard_{side}', [(-0.13, octo(0.16, 0.05, 0.3, 0, -0.16)), (0.0, octo(0.22, 0.08, 0.3, 0, -0.18, front=0.05)),
                                             (0.11, octo(0.17, 0.05, 0.3, 0, -0.15))], mat=AW, coll=coll)
        U.bevel(knee, 0.008, 2)
        R.part(knee, f'knee_{side}', 'legs')
        thigh = U.loft(f'thigh_{side}', [(-0.42, octo(0.22, 0.23, 0.3, 0, -0.01)), (-0.22, octo(0.27, 0.28, 0.3, 0, -0.02, front=0.03)),
                                          (-0.05, octo(0.28, 0.29, 0.3, 0, -0.02, front=0.03))], mat=A, coll=coll)
        U.bevel(thigh, 0.010, 2)
        R.part(thigh, f'hip_{side}', 'legs')
        # ------------------------------------------------ pelvis: tassets hanging from the belt
        tas = U.loft(f'tasset_{side}', [(-0.30, octo(0.045, 0.26, 0.2)), (-0.12, octo(0.05, 0.29, 0.2)), (0.04, octo(0.05, 0.30, 0.2))], mat=A, coll=coll)
        U.bevel(tas, 0.008, 2)
        R.part(tas, 'pelvis', 'pelvis', loc=(s * 0.29, -0.01, 0.0), rot=(0, s * math.radians(-16), 0))
        ftas = U.loft(f'fronttasset_{side}', [(-0.24, octo(0.16, 0.04, 0.2)), (0.02, octo(0.19, 0.04, 0.2))], mat=A, coll=coll)
        U.bevel(ftas, 0.008, 2)
        R.part(ftas, 'pelvis', 'pelvis', loc=(s * 0.12, -0.19, 0.0), rot=(math.radians(-10), 0, s * math.radians(-8)))

        # ------------------------------------------------ shoulders: four stacked slats, the top one widest
        for i in range(4):
            w = 0.46 - 0.035 * i
            L = 0.30 - 0.02 * i
            slat = U.loft(f'slat{i}_{side}', [(0.0, rect(L, w)), (0.032, rect(L * 0.97, w * 0.97))], mat=A if i else AW, coll=coll)
            for v in slat.data.vertices:  # curve the slat down at its outer end
                v.co.z -= 0.10 * max(0.0, (v.co.x / L + 0.5)) ** 2
            U.bevel(slat, 0.008, 2)
            R.part(slat, f'shoulder_{side}', 'shoulders',
                   loc=(s * (0.09 + 0.040 * i), 0.0, 0.12 - 0.075 * i), rot=(0, math.radians(16 + 9 * i), 0 if s > 0 else math.pi))
            if i == 0 and s > 0:
                R.top_slat_L = slat
        # ------------------------------------------------ arms: rerebrace, couter, vambrace, gauntlet
        rere = U.loft(f'rerebrace_{side}', [(-0.36, octo(0.17, 0.18, 0.3)), (-0.10, octo(0.19, 0.20, 0.3))], mat=A, coll=coll)
        U.bevel(rere, 0.008, 2)
        R.part(rere, f'shoulder_{side}', 'arms', loc=(s * 0.015, 0, 0))
        couter = U.loft(f'couter_{side}', [(-0.07, octo(0.10, 0.06, 0.3, 0, 0.10)), (0.0, octo(0.15, 0.09, 0.3, 0, 0.12, back=0.03)),
                                            (0.07, octo(0.10, 0.06, 0.3, 0, 0.10))], mat=AW, coll=coll)
        U.bevel(couter, 0.008, 2)
        R.part(couter, f'elbow_{side}', 'arms')
        vamb = U.loft(f'vambrace_{side}', [(-0.04, octo(0.18, 0.19, 0.3)), (-0.20, octo(0.22, 0.23, 0.3)), (-0.33, octo(0.24, 0.25, 0.3))],
                      mat=A, coll=coll)
        U.bevel(vamb, 0.010, 2)
        R.part(vamb, f'elbow_{side}', 'arms')
        ridge = U.loft(f'vambridge_{side}', [(-0.30, octo(0.03, 0.12, 0.3)), (-0.06, octo(0.03, 0.10, 0.3))], mat=SD, coll=coll)
        U.bevel(ridge, 0.006, 2)
        R.part(ridge, f'elbow_{side}', 'arms', loc=(s * 0.105, 0, 0))
        fist = U.loft(f'gauntlet_{side}', [(-0.21, octo(0.12, 0.17, 0.4)), (-0.10, octo(0.15, 0.19, 0.3)), (-0.01, octo(0.14, 0.17, 0.3))],
                      mat=A, coll=coll)
        U.bevel(fist, 0.010, 2)
        R.part(fist, f'wrist_{side}', 'hands')
        knuck = U.loft(f'knuckles_{side}', [(-0.19, octo(0.03, 0.15, 0.3)), (-0.11, octo(0.035, 0.16, 0.3))], mat=AW, coll=coll)
        U.bevel(knuck, 0.006, 2)
        R.part(knuck, f'wrist_{side}', 'hands', loc=(s * 0.065, 0, 0))

    # ------------------------------------------------ pelvis belt and rear plate
    belt = U.loft('belt', [(-0.06, octo(0.50, 0.38, 0.3, front=0.03)), (0.06, octo(0.54, 0.40, 0.3, front=0.04)), (0.12, octo(0.50, 0.38, 0.3, front=0.03))], mat=A, coll=coll)
    U.bevel(belt, 0.008, 2)
    R.part(belt, 'pelvis', 'pelvis')
    rear = U.loft('rearplate', [(-0.20, octo(0.30, 0.04, 0.2)), (0.04, octo(0.36, 0.04, 0.2))], mat=A, coll=coll)
    U.bevel(rear, 0.008, 2)
    R.part(rear, 'pelvis', 'pelvis', loc=(0, 0.19, 0), rot=(math.radians(10), 0, 0))

    # ------------------------------------------------ torso: segmented abdomen, keeled cuirass, gorget, high collar
    for i in range(3):
        band = U.loft(f'abdomen{i}', [(0.0, octo(0.42 + 0.02 * i, 0.34, 0.3, front=0.02)), (0.10, octo(0.44 + 0.02 * i, 0.35, 0.3, front=0.025))],
                      mat=A, coll=coll)
        U.bevel(band, 0.008, 2)
        R.part(band, 'spine', 'torso', loc=(0, -0.005 * i, 0.02 + 0.085 * i))
    cuirass = U.loft('cuirass', [(-0.06, octo(0.50, 0.38, 0.28, front=0.03)), (0.10, octo(0.64, 0.46, 0.28, front=0.07)),
                                 (0.26, octo(0.70, 0.48, 0.28, front=0.07)), (0.36, octo(0.62, 0.44, 0.3, front=0.04)),
                                 (0.42, octo(0.46, 0.36, 0.3, front=0.02))], mat=A, coll=coll)
    U.bevel(cuirass, 0.012, 2)
    R.part(cuirass, 'chest', 'torso')
    chev = U.loft('chestplate', [(0.06, octo(0.56, 0.06, 0.3, 0, -0.24, front=0.075)), (0.30, octo(0.62, 0.06, 0.3, 0, -0.24, front=0.075))],
                  mat=AW, coll=coll)
    U.bevel(chev, 0.008, 2)
    R.part(chev, 'chest', 'torso', loc=(0, -0.012, 0))
    gorget = U.loft('gorget', [(0.30, octo(0.36, 0.32, 0.3)), (0.44, octo(0.30, 0.28, 0.3)), (0.50, octo(0.32, 0.30, 0.3))], mat=SD, coll=coll)
    U.bevel(gorget, 0.008, 2)
    R.part(gorget, 'chest', 'torso')
    collar = U.loft('collar', [(0.30, octo(0.50, 0.08, 0.3)), (0.62, octo(0.40, 0.07, 0.3))], mat=A, coll=coll)
    U.bevel(collar, 0.010, 2)
    R.part(collar, 'chest', 'back', loc=(0, 0.21, 0), rot=(math.radians(-12), 0, 0))

    # ------------------------------------------------ back unit: a housing with glowing radiator fins
    house = U.loft('backunit', [(0.0, octo(0.50, 0.20, 0.3)), (0.50, octo(0.54, 0.22, 0.3)), (0.62, octo(0.44, 0.18, 0.3))], mat=A, coll=coll)
    U.bevel(house, 0.012, 2)
    R.part(house, 'chest', 'back', loc=(0, 0.34, -0.04))
    for i in range(7):
        x = (i - 3) * 0.055
        fin = U.box(f'fin{i}', (0.012, 0.10, 0.40 - abs(i - 3) * 0.05), coll=coll, mat=SD, bevel=0.003)
        R.part(fin, 'chest', 'back', loc=(x, 0.46, 0.26))
    vent = U.box('ventglow', (0.40, 0.02, 0.36), coll=coll, mat=M['vent'])
    vent['glow'] = 0.0
    R.part(vent, 'chest', 'back', loc=(0, 0.446, 0.26))
    R.glows.append(vent)

    # ------------------------------------------------ the helm: faceted great-helm, keeled face, one visor slit
    helm = U.loft('helm', [(-0.06, octo(0.25, 0.28, 0.3, 0, 0.0, front=0.035)), (0.04, octo(0.29, 0.32, 0.3, 0, 0.0, front=0.07)),
                           (0.15, octo(0.29, 0.32, 0.28, 0, 0.0, front=0.07)), (0.24, octo(0.25, 0.29, 0.3, 0, 0.01, front=0.04)),
                           (0.30, octo(0.15, 0.20, 0.35, 0, 0.02))], mat=A, coll=coll)
    U.bevel(helm, 0.008, 2)
    R.part(helm, 'head', 'helm', loc=(0, 0, 0.02))
    crest_mat = crest or AW
    crest = U.loft('crest', [(0.0, octo(0.022, 0.30, 0.3)), (0.045, octo(0.014, 0.24, 0.3))], mat=crest_mat, coll=coll)
    U.bevel(crest, 0.004, 2)
    R.part(crest, 'head', 'helm', loc=(0, 0.02, 0.31))
    # visor: a slit along each of the two front facets of the keeled face, on a raised black band
    fx, fy = 0.0638, 0.07                      # facet: keel (0, -0.23) to corner (0.0638, -0.16), helm-local
    ang = math.atan2(fy, fx)
    nx, ny = math.sin(ang), -math.cos(ang)     # outward normal of the +x facet
    zc = 0.140
    for s in (1, -1):
        sd = 'L' if s > 0 else 'R'
        cx, cy = s * fx / 2, -0.23 + fy / 2
        band = U.box(f'visorband_{sd}', (0.092, 0.016, 0.034), coll=coll, mat=M['pure_black'])
        R.part(band, 'head', 'helm', loc=(cx + s * nx * 0.000, cy + ny * 0.000, zc), rot=(0, 0, s * ang))
        bar = U.box(f'visor_{sd}', (0.084, 0.006, 0.0068), coll=coll, mat=M['visor'])
        bar['glow'] = 0.0
        R.part(bar, 'head', 'helm', loc=(cx + s * nx * 0.008, cy + ny * 0.008, zc), rot=(0, 0, s * ang))
        R.glows.append(bar)
        for k in range(3):  # cheek vents
            v = U.box(f'cheekvent{k}_{sd}', (0.006, 0.07, 0.010), coll=coll, mat=SD)
            R.part(v, 'head', 'helm', loc=(s * 0.148, -0.06, 0.05 + 0.03 * k))

    # ------------------------------------------------ emblem: a vertical bar in a ring, silver inlay on the left shoulder
    if emblem:  # sits on the top left slat and moves with it
        ring = U.lathe('emblem_ring', [(0.050, -0.004), (0.058, -0.004), (0.058, 0.004), (0.050, 0.004), (0.050, -0.004)],
                       coll=coll, mat=M['inlay'], segments=48)
        barm = U.box('emblem_bar', (0.016, 0.050, 0.008), coll=coll, mat=M['inlay'], bevel=0.002)
        for ob in (ring, barm):
            ob.name = f'{prefix}_{ob.name}'
            ob.parent = R.top_slat_L
            ob.location = (0.0, 0.0, 0.012)
            ob.rotation_euler = (0, math.radians(17), 0)
    return R


def set_glow(R, value, frame=None):
    for ob in R.glows:
        ob['glow'] = value
        if frame is not None:
            ob.keyframe_insert('["glow"]', frame=frame)
