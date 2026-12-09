#!/bin/sh
# Re-render v2's descent (S12) and the wrapped S13 frame from a copy of the v2 blend whose camera and pod angles are
# continuous (a 180-degree wrap between frames spun the camera inside the motion blur), then swap them into v2's frames
# once v2's own render is past them. Every later version reuses these frames.
cd "$(dirname "$0")/.." || exit 1
echo "FIX v2 S12 render $(date '+%H:%M')" >> out/pipeline.log
blender -b "$PWD/out/v2/vigil_v2_fix.blend" -P "$PWD/render.py" -- --range=925-1044 --samples=16 --out=out/v2/fix --resume >> out/v2/fix.log 2>&1
blender -b "$PWD/out/v2/vigil_v2_fix.blend" -P "$PWD/render.py" -- --frames=1104,1105,1106 --samples=16 --out=out/v2/fix --resume >> out/v2/fix.log 2>&1
while [ ! -f out/v2/frames/f01110.png ]; do sleep 60; done
sleep 30
n=0
for f in out/v2/fix/f*.png; do cp "$f" out/v2/frames/ && n=$((n + 1)); done
echo "FIX v2 S12 swapped in $n frames $(date '+%H:%M')" >> out/pipeline.log
