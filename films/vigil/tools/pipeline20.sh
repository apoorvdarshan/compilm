#!/bin/sh
# After v22: render the seven (main scene) and encode v23. Resumable.
cd "$(dirname "$0")/.." || exit 1
W="$1"
while kill -0 "$W" 2>/dev/null; do sleep 60; done
echo "RENDER v23 the seven 4033-4140 $(date '+%H:%M')" >> out/pipeline.log
blender -b "$PWD/out/v23/vigil_v23.blend" -P "$PWD/render.py" -- --range=4033-4140 --samples=16 --out=out/v23/frames --resume >> out/v23/render.log 2>&1
if python3 tools/assemble.py v23 >> out/v23/finish.log 2>&1 && ./encode.sh v23 >> out/v23/finish.log 2>&1; then
  echo "FINISHED v23 $(date '+%H:%M') -> out/vigil_v23.mp4" >> out/pipeline.log
else
  echo "INCOMPLETE v23 $(date '+%H:%M') (see out/v23/finish.log)" >> out/pipeline.log
fi
