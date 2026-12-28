# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy==2.5.5", "opencv-python-headless==4.13.0.92", "pillow==12.0.0"]
# ///
"""When does the picture move? Reads every shots/sNN/X/pick.mp4 through its pick.json window and prints, per film frame,
where the drawing changes most, so the events in cues.toml can be put on the exact frames.
  uv run sound/mix_a/see.py s05 a        numbers for one pick, and a labelled sheet in sound/mix_a/look/
  uv run sound/mix_a/see.py              one line for every pick that exists"""
import json
import sys
import tomllib
from pathlib import Path

import cv2
import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
SHOTS = tomllib.loads((HERE / 'cues.toml').read_text())['shots']
ENDS = dict(zip(SHOTS, [*list(SHOTS.values())[1:], 1062]))


def window(shot, who):
    folder = ROOT / 'shots' / shot / who
    pick = json.loads((folder / 'pick.json').read_text())
    cap = cv2.VideoCapture(str(folder / 'pick.mp4'))
    fps = cap.get(cv2.CAP_PROP_FPS) or 24
    frames = []
    while True:
        ok, im = cap.read()
        if not ok:
            break
        frames.append(cv2.resize(im, (270, 480), interpolation=cv2.INTER_AREA))
    step, speed, out = int(pick.get('step', 1) or 1), float(pick.get('speed', 1) or 1), []
    for f in range(ENDS[shot] - SHOTS[shot]):
        g = f - f % step
        out.append(frames[min(len(frames) - 1, round((float(pick.get('in', 0)) + g / 24 * speed) * fps))])
    return out, pick


def main():
    want = sys.argv[1:]
    for pj in sorted(ROOT.glob('shots/s*/*/pick.json')):
        shot, who = pj.parts[-3], pj.parts[-2]
        if shot not in SHOTS or (want and shot != want[0]) or (len(want) > 1 and who != want[1]) or not pj.with_name('pick.mp4').exists():
            continue
        try:
            frames, pick = window(shot, who)
        except Exception as e:
            print(shot, who, 'unreadable:', e)
            continue
        g = [cv2.cvtColor(f, cv2.COLOR_BGR2GRAY).astype(np.float32) for f in frames]
        move = np.array([0] + [np.abs(b - a).mean() for a, b in zip(g, g[1:])])
        top = [i for i in np.argsort(-move) if move[i] > 1.3 * np.median(move) + .15][:10]
        print(f'{shot} {who}  film frames of the biggest changes: ' + ', '.join(f'{SHOTS[shot]}+{i}({move[i]:.1f})' for i in sorted(top)) + f'   median {np.median(move):.2f}')
        if want:
            print('  ' + ' '.join(f'{i}:{m:.1f}' for i, m in enumerate(move)))
            print('  why:', pick.get('why'), '| weak:', pick.get('weak'))
            every = max(1, round(len(frames) / 36))
            cells = []
            for i in range(0, len(frames), every):
                im = cv2.resize(frames[i], (216, 384))
                cv2.putText(im, f'+{i}', (4, 22), cv2.FONT_HERSHEY_SIMPLEX, .7, (0, 0, 0), 4)
                cv2.putText(im, f'+{i}', (4, 22), cv2.FONT_HERSHEY_SIMPLEX, .7, (80, 255, 255), 2)
                cells.append(im)
            cells += [np.zeros_like(cells[0])] * (-len(cells) % 12)
            sheet = np.vstack([np.hstack(cells[r:r + 12]) for r in range(0, len(cells), 12)])
            look = HERE / 'look'
            look.mkdir(exist_ok=True)
            n = 1
            while (p := look / f'{shot}{who}_{n}.jpg').exists():
                n += 1
            cv2.imwrite(str(p), sheet, [cv2.IMWRITE_JPEG_QUALITY, 82])
            print('  sheet', p.relative_to(ROOT))


main()
