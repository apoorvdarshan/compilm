#!/bin/sh
# After v11: render the march (its own scene) and encode v12. Resumable.
cd "$(dirname "$0")/.." || exit 1
W="$1"
while kill -0 "$W" 2>/dev/null; do sleep 60; done
echo "RENDER v12 march 1-168 $(date '+%H:%M')" >> out/pipeline.log
blender -b "$PWD/out/v12/march_v12.blend" -P "$PWD/render.py" -- --range=1-168 --out=out/v12/march --resume >> out/v12/render.log 2>&1
if python3 tools/assemble.py v12 >> out/v12/finish.log 2>&1 && ./encode.sh v12 >> out/v12/finish.log 2>&1; then
  echo "FINISHED v12 $(date '+%H:%M') -> out/vigil_v12.mp4" >> out/pipeline.log
else
  echo "INCOMPLETE v12 $(date '+%H:%M') (see out/v12/finish.log)" >> out/pipeline.log
fi
