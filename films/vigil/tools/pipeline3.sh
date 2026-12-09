#!/bin/sh
# After the prologue: render v6's battle (the only new frames) and encode v6. Resumable.
cd "$(dirname "$0")/.." || exit 1
W="$1"
while kill -0 "$W" 2>/dev/null; do sleep 60; done
echo "RENDER v6 battle 2149-2484 $(date '+%H:%M')" >> out/pipeline.log
blender -b "$PWD/out/v6/vigil_v6.blend" -P "$PWD/render.py" -- --range=2149-2484 --samples=16 --out=out/v6/frames --resume >> out/v6/render.log 2>&1
echo "RENDER v6 dust shot 1110-1167 $(date '+%H:%M')" >> out/pipeline.log
blender -b "$PWD/out/v6/vigil_v6.blend" -P "$PWD/render.py" -- --range=1110-1167 --samples=24 --out=out/v6/frames --resume >> out/v6/render.log 2>&1
if python3 tools/assemble.py v6 >> out/v6/finish.log 2>&1 && ./encode.sh v6 >> out/v6/finish.log 2>&1; then
  echo "FINISHED v6 $(date '+%H:%M') -> out/vigil_v6.mp4" >> out/pipeline.log
else
  echo "INCOMPLETE v6 $(date '+%H:%M') (see out/v6/finish.log)" >> out/pipeline.log
fi
