#!/usr/bin/env python3
"""Gather a version's frames from the versions that rendered them (unchanged acts are not rendered twice).

    python3 tools/assemble.py v3   ->  out/v3/all/f00001.png ... (symlinks), reports any missing frames
"""
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOURCES = {  # version: [(first frame, last frame, rendered in), ...]
    'v1': [(1, 912, 'v1')],
    'v2': [(1, 804, 'v1'), (805, 1644, 'v2')],
    'v3': [(1, 804, 'v1'), (805, 1536, 'v2'), (1537, 2580, 'v3')],
    'v4': [(1, 804, 'v1'), (805, 1536, 'v2'), (1537, 2472, 'v3'), (2473, 2940, 'v4')],
}


def main(v):
    out = os.path.join(ROOT, 'out', v, 'all')
    os.makedirs(out, exist_ok=True)
    missing = []
    for a, b, src in SOURCES[v]:
        for f in range(a, b + 1):
            p = os.path.join(ROOT, 'out', src, 'frames', f'f{f:05d}.png')
            dst = os.path.join(out, f'f{f:05d}.png')
            if os.path.lexists(dst):
                os.remove(dst)
            if os.path.exists(p):
                os.symlink(p, dst)
            else:
                missing.append(f)
    total = SOURCES[v][-1][1]
    print(f'{v}: {total - len(missing)}/{total} frames' + (f', missing {missing[:5]}...' if missing else ''))
    return 0 if not missing else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv[1]))
