#!/bin/sh
# After v15: render the oath (main scene) and encode v16. Resumable.
cd "$(dirname "$0")/.." || exit 1
W="$1"
while kill -0 "$W" 2>/dev/null; do sleep 60; done
echo "RENDER v16 oath 1933-2028 $(date '+%H:%M')" >> out/pipeline.log
blender -b "$PWD/out/v16/vigil_v16.blend" -P "$PWD/render.py" -- --range=1933-2028 --samples=16 --out=out/v16/frames --resume >> out/v16/render.log 2>&1
if python3 tools/assemble.py v16 >> out/v16/finish.log 2>&1 && ./encode.sh v16 >> out/v16/finish.log 2>&1; then
  echo "FINISHED v16 $(date '+%H:%M') -> out/vigil_v16.mp4" >> out/pipeline.log
else
  echo "INCOMPLETE v16 $(date '+%H:%M') (see out/v16/finish.log)" >> out/pipeline.log
fi
