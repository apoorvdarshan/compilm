"""The lift at night: the back wall with its mirror, the side walls, a handrail and the floor display;
and the door wall, built twice: in front of her (seen in the mirror) and behind her (for the shots taken
from the mirror's side).  Flat and graphic: rectangles, each one tone, with a few ink lines."""
import bpy
from . import geo, look

BACK_Y = 0.55                              # the mirror wall, behind her
DOOR_Y = 0.95                              # how far the doors are from her
HALF_W = 0.95                              # the lift is 1.9 m wide
FLOOR_Z, CEIL_Z = -1.45, 0.80
MIRROR = (-0.70, 0.48, -0.22, 0.54)        # x0, x1, z0, z1 of the glass on the back wall
DISPLAY = (0.60, 0.17)                     # the middle of the floor display on the back wall (x, z)
DOOR_HALF, DOOR_TOP = 0.46, 0.62
SEGMENTS = {'0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc',
            '7': 'abc', '8': 'abcdefg', '9': 'abfgcd', ' ': ''}


def _quad(name, x0, x1, z0, z1, y, mat, col):
    return geo.mesh_object(name, [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], [[0, 1, 2, 3]], col,
                           smooth=False, materials=[mat])


class Lift:
    def __init__(self):
        self.col = geo.collection('lift')
        self.groups = {'back': [], 'sides': [], 'doorA': [], 'doorB': []}
        self.segs = {}
        self.leaves = {'doorA': [], 'doorB': []}

    def build(self):
        col, g = self.col, self.groups
        wall = look.mat_grad('lift_wall', 0.42, 0.10, -0.6, 0.75)
        side = look.mat_grad('lift_side', 0.62, 0.30, -0.6, 0.75)
        rail = look.mat_flat('lift_rail', 0.25)
        ink = look.mat_flat('lift_ink', 1.0)
        hole = look.mat_holdout('mirror_hole')
        panel = look.mat_flat('panel', 0.3)
        self.on = look.mat_glow('seg_on', '#FF3B30')
        self.off = look.mat_flat('seg_off', 0.0)
        y = BACK_Y
        x0, x1, z0, z1 = MIRROR
        g['back'].append(_quad('back_wall', -HALF_W, HALF_W, FLOOR_Z, CEIL_Z, y, wall, col))
        g['back'].append(_quad('mirror', x0, x1, z0, z1, y - 0.006, hole, col))
        f = 0.014                                                   # the mirror's frame
        for i, (a, b, c, d) in enumerate([(x0 - f, x0, z0 - f, z1 + f), (x1, x1 + f, z0 - f, z1 + f),
                                          (x0, x1, z1, z1 + f), (x0, x1, z0 - f, z0)]):
            g['back'].append(_quad(f'frame{i}', a, b, c, d, y - 0.008, ink, col))
        g['back'].append(_quad('rail', -HALF_W, HALF_W, -0.335, -0.300, y - 0.050, rail, col))
        g['back'].append(_quad('rail_line', -HALF_W, HALF_W, -0.342, -0.335, y - 0.051, ink, col))
        for i, x in enumerate((-0.82, 0.52, 0.70)):                # seams between the wall panels
            g['back'].append(_quad(f'seam{i}', x - 0.003, x + 0.003, FLOOR_Z, CEIL_Z, y - 0.004, ink, col))
        # the floor display: a dark plate, a digit of seven segments, an arrow
        cx, cz = DISPLAY
        g['back'].append(_quad('plate', cx - 0.062, cx + 0.062, cz - 0.085, cz + 0.085, y - 0.010, panel, col))
        w, h, k = 0.056, 0.108, 0.0135
        dx = cx + 0.012
        seg = dict(a=(-w / 2 + k * 0.6, w / 2 - k * 0.6, h / 2 - k, h / 2), d=(-w / 2 + k * 0.6, w / 2 - k * 0.6, -h / 2, -h / 2 + k),
                   g=(-w / 2 + k * 0.6, w / 2 - k * 0.6, -k / 2, k / 2), b=(w / 2 - k, w / 2, k * 0.6, h / 2 - k * 0.6),
                   c=(w / 2 - k, w / 2, -h / 2 + k * 0.6, -k * 0.6), f=(-w / 2, -w / 2 + k, k * 0.6, h / 2 - k * 0.6),
                   e=(-w / 2, -w / 2 + k, -h / 2 + k * 0.6, -k * 0.6))
        for name, (a, b, c, d) in seg.items():
            ob = _quad('seg_' + name, dx + a, dx + b, cz + c, cz + d, y - 0.014, self.off, col)
            self.segs[name] = ob
            g['back'].append(ob)
        ax = cx - 0.040                                             # the arrow: going up
        self.arrow = geo.mesh_object('arrow', [[ax - 0.011, y - 0.014, cz - 0.012], [ax + 0.011, y - 0.014, cz - 0.012],
                                               [ax, y - 0.014, cz + 0.016]], [[0, 1, 2]], col, smooth=False, materials=[self.on])
        g['back'].append(self.arrow)
        for i, x in enumerate((-HALF_W, HALF_W)):
            g['sides'].append(geo.mesh_object(f'side{i}', [[x, -DOOR_Y, FLOOR_Z], [x, DOOR_Y, FLOOR_Z], [x, DOOR_Y, CEIL_Z],
                                                           [x, -DOOR_Y, CEIL_Z]], [[0, 1, 2, 3]], col, smooth=False, materials=[side]))
        self._doors('doorA', -DOOR_Y, +1.0)        # in front of her; its inner face looks toward +y
        self._doors('doorB', +DOOR_Y, -1.0)        # behind her, for the shots from the mirror's side
        self.show('back', 'sides')
        self.digit('1')
        return self

    def _doors(self, key, y, toward):
        col, g = self.col, self.groups[key]
        wall = look.mat_grad('ldoor_wall', 0.55, 0.20, -0.6, 0.75)
        leaf = look.mat_grad('ldoor', 0.55, 0.12, -0.9, 0.62)
        gap = look.mat_flat('ldoor_gap', 1.0)
        ink = look.mat_flat('lift_ink', 1.0)
        g.append(_quad(key + '_wall', -HALF_W, HALF_W, FLOOR_Z, CEIL_Z, y, wall, col))
        g.append(_quad(key + '_gap', -DOOR_HALF, DOOR_HALF, FLOOR_Z, DOOR_TOP, y + toward * 0.006, gap, col))
        for i, (a, b) in enumerate([(-DOOR_HALF, 0.0), (0.0, DOOR_HALF)]):
            ob = _quad(f'{key}_leaf{i}', a, b, FLOOR_Z, DOOR_TOP, y + toward * 0.012, leaf, col)
            edge = _quad(f'{key}_edge{i}', (b - 0.004) if i == 0 else a, b if i == 0 else (a + 0.004), FLOOR_Z, DOOR_TOP,
                         y + toward * 0.014, ink, col)
            edge.parent = ob
            self.leaves[key].append(ob)
            g.extend([ob, edge])
        f = 0.022
        for i, (a, b, c, d) in enumerate([(-DOOR_HALF - f, -DOOR_HALF, FLOOR_Z, DOOR_TOP + f), (DOOR_HALF, DOOR_HALF + f, FLOOR_Z, DOOR_TOP + f),
                                          (-DOOR_HALF, DOOR_HALF, DOOR_TOP, DOOR_TOP + f)]):
            g.append(_quad(f'{key}_frame{i}', a, b, c, d, y + toward * 0.016, ink, col))

    def show(self, *keys):
        for k, obs in self.groups.items():
            for ob in obs:
                ob.hide_render = k not in keys

    def digit(self, ch):
        lit = SEGMENTS.get(ch, '')
        for name, ob in self.segs.items():
            ob.data.materials[0] = self.on if name in lit else self.off
        self.arrow.data.materials[0] = self.on if ch != ' ' else self.off

    def doors(self, k):
        """k: 0 shut .. 1 open."""
        for key in ('doorA', 'doorB'):
            l, r = self.leaves[key]
            l.location.x = -DOOR_HALF * 0.96 * k
            r.location.x = +DOOR_HALF * 0.96 * k
