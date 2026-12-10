#!/bin/sh
# After v21: render resolve (main scene) and encode v22. Resumable.
cd "$(dirname "$0")/.." || exit 1
W="$1"
while kill -0 "$W" 2>/dev/null; do sleep 60; done
echo "RENDER v22 resolve 2749-2820 $(date '+%H:%M')" >> out/pipeline.log
blender -b "$PWD/out/v22/vigil_v22.blend" -P "$PWD/render.py" -- --range=2749-2820 --samples=16 --out=out/v22/frames --resume >> out/v22/render.log 2>&1
if python3 tools/assemble.py v22 >> out/v22/finish.log 2>&1 && ./encode.sh v22 >> out/v22/finish.log 2>&1; then
  echo "FINISHED v22 $(date '+%H:%M') -> out/vigil_v22.mp4" >> out/pipeline.log
else
  echo "INCOMPLETE v22 $(date '+%H:%M') (see out/v22/finish.log)" >> out/pipeline.log
fi
