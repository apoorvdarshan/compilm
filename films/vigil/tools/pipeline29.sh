#!/bin/sh
# After v31: render the cry (main scene, 2209-2268) and encode v32. Resumable.
cd "$(dirname "$0")/.." || exit 1
W="$1"
while kill -0 "$W" 2>/dev/null; do sleep 60; done
echo "RENDER v32 the cry 2209-2268 $(date '+%H:%M')" >> out/pipeline.log
blender -b "$PWD/out/v32/vigil_v32.blend" -P "$PWD/render.py" -- --range=2209-2268 --samples=16 --out=out/v32/frames --resume >> out/v32/render.log 2>&1
if python3 tools/assemble.py v32 >> out/v32/finish.log 2>&1 && ./encode.sh v32 >> out/v32/finish.log 2>&1; then
  echo "FINISHED v32 $(date '+%H:%M') -> out/vigil_v32.mp4" >> out/pipeline.log
else
  echo "INCOMPLETE v32 $(date '+%H:%M') (see out/v32/finish.log)" >> out/pipeline.log
fi
