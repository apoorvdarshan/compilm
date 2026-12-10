#!/bin/sh
# After v28: render the six (main scene, 3709-3792) and encode v29. Resumable.
cd "$(dirname "$0")/.." || exit 1
W="$1"
while kill -0 "$W" 2>/dev/null; do sleep 60; done
echo "RENDER v29 the six 3709-3792 $(date '+%H:%M')" >> out/pipeline.log
blender -b "$PWD/out/v29/vigil_v29.blend" -P "$PWD/render.py" -- --range=3709-3792 --samples=16 --out=out/v29/frames --resume >> out/v29/render.log 2>&1
if python3 tools/assemble.py v29 >> out/v29/finish.log 2>&1 && ./encode.sh v29 >> out/v29/finish.log 2>&1; then
  echo "FINISHED v29 $(date '+%H:%M') -> out/vigil_v29.mp4" >> out/pipeline.log
else
  echo "INCOMPLETE v29 $(date '+%H:%M') (see out/v29/finish.log)" >> out/pipeline.log
fi
