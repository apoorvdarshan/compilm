#!/usr/bin/env python3
"""Look for frames that jump: how much each rendered frame differs from the one before, against what the film's own
clock says should be moving then (a blink, a glance, the door, the lamp). Prints the jumps nothing explains.

    python3 tools/qa.py [frames dir]        (needs ffmpeg; reads scene/story.py)
"""
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from scene import story as ST  # noqa: E402

frames = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'out', 'frames')
have = sorted(int(f[1:6]) for f in os.listdir(frames) if re.match(r'f\d{5}\.png$', f))
if not have:
    sys.exit('no frames')
first, last = have[0], have[-1]
n = 0
while n < len(have) and have[n] == first + n:
    n += 1
print(f'{len(have)} frames, {first}..{last}; checking the unbroken run {first}..{first + n - 1}')
cmd = ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-start_number', str(first), '-framerate', '24', '-i', os.path.join(frames, 'f%05d.png'),
       '-frames:v', str(n), '-vf', 'scale=480:-2,tblend=all_mode=difference,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-', '-f', 'null', '-']
out = subprocess.run(cmd, capture_output=True, text=True).stdout
diff = [float(m) for m in re.findall(r'YAVG=([0-9.]+)', out)]
avg = subprocess.run(cmd[:-5] + ['-vf', 'scale=480:-2,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-', '-f', 'null', '-'], capture_output=True, text=True).stdout
lum = [float(m) for m in re.findall(r'YAVG=([0-9.]+)', avg)]


def busy(t):
    """How much the film's clock says the picture is changing at time t (0 = nothing should move but breath and cloth)."""
    dt = 1.0 / ST.FPS
    g0, g1 = ST.gaze(t - dt), ST.gaze(t)
    look = abs(g1[0] - g0[0]) + abs(g1[1] - g0[1])
    lid = abs(ST.lid(t) - ST.lid(t - dt))
    lamp = abs(ST.hall(t) - ST.hall(t - dt))
    door = abs(ST.door(t) - ST.door(t - dt))
    car = 1.0 if (ST.car(t) is not None or ST.car(t - dt) is not None) else 0.0
    expo = abs(ST.exposure(t) - ST.exposure(t - dt))
    return look * 0.5 + lid * 40.0 + lamp * 40.0 + door * 0.5 + car * 0.6 + expo * 30.0


rows = []
for k, d in enumerate(diff):
    f = first + k                                    # tblend's frame k compares f with f-1
    t = (f - 1) / ST.FPS
    if t >= ST.T_CUT - 0.1:
        continue
    b = max(busy(t), busy(t + 1.0 / ST.FPS))
    rows.append((d / (1.0 + 2.5 * b), d, b, f, t))
rows.sort(reverse=True)
print('the biggest jumps that the clock does not explain (difference of mean brightness, 0-255):')
for score, d, b, f, t in rows[:25]:
    print(f'  frame {f:5d}  t={t:6.2f}s  jump {d:5.2f}  (expected movement {b:4.2f})  brightness {lum[f - first]:5.1f}')
quiet = [d for s, d, b, f, t in rows if b < 0.05]
if quiet:
    quiet.sort()
    print(f'still frames: median jump {quiet[len(quiet) // 2]:.3f}, 99th percentile {quiet[int(len(quiet) * 0.99)]:.3f}, most {quiet[-1]:.3f}')