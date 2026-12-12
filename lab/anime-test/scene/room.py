"""The room: a wall at night and a sliding door behind her, standing slightly open, with black beyond it.
Flat and graphic: a few rectangles, each one tone, ink lines for the frame."""
import numpy as np
from . import geo, look, nodes as N

WALL_Y = 1.55
FLOOR_Z, TOP_Z = -1.42, 0.66          # the floor and the top of the door, in the head's frame
GAP = (-0.640, -0.505)                # the opening: black
LEAF = (-0.505, 0.400)                # the door leaf, slid almost shut


def _quad(name, x0, x1, z0, z1, y, mat, col):
    return geo.mesh_object(name, [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], [[0, 1, 2, 3]], col,
                           smooth=False, materials=[mat])


def mat_wall(name, base, top, z0=0.25, z1=1.0):
    """A wall tone that deepens toward the ceiling."""
    m, g = N.material(name)
    _, _, z = g.position().xyz()
    d = base + (top - base) * N.linstep(z0, z1, z)
    look.finish(g, d)
    return m


def build(col):
    wall = mat_wall('wall', 0.30, 0.46)
    leaf = mat_wall('door_leaf', 0.06, 0.52, z0=-0.25, z1=0.66) if look.COLOUR else look.mat_flat('door_leaf', 0.16)
    wood = look.mat_flat('door_wood', 0.42)
    ink = look.mat_ink('room_ink')
    y = WALL_Y
    _quad('wall', -6.0, 6.0, FLOOR_Z, 3.0, y, wall, col)
    _quad('door_gap', GAP[0], GAP[1], FLOOR_Z, TOP_Z, y - 0.010, ink, col)
    _quad('door_leaf', LEAF[0], LEAF[1], FLOOR_Z, TOP_Z, y - 0.030, leaf, col)
    # the frame: two posts and the lintel, and a thin ink line on each edge
    posts = [(GAP[0] - 0.062, GAP[0]), (LEAF[1], LEAF[1] + 0.062)]
    for i, (a, b) in enumerate(posts):
        _quad(f'post{i}', a, b, FLOOR_Z, TOP_Z + 0.062, y - 0.040, wood, col)
    _quad('lintel', posts[0][0], posts[1][1], TOP_Z, TOP_Z + 0.062, y - 0.042, wood, col)
    lines = [posts[0][0], posts[0][1], posts[1][0], posts[1][1], LEAF[0], LEAF[0] + 0.022, LEAF[1] - 0.022]
    for i, x in enumerate(lines):
        w = 0.0032 if i < 5 else 0.0016
        _quad(f'line{i}', x - w, x + w, FLOOR_Z, TOP_Z + (0.062 if i < 4 else 0.0), y - 0.050, ink, col)
    # the finger pull of the door leaf, a small dark roundel at hand height
    ang = np.linspace(0.0, 2.0 * np.pi, 40, endpoint=False)
    cx, cz, r = LEAF[0] + 0.075, -0.40, 0.026
    ring = [[cx + r * np.cos(a), y - 0.052, cz + r * np.sin(a)] for a in ang]
    geo.mesh_object('pull', ring, [list(range(40))], col, smooth=False, materials=[ink])
