#!/bin/sh
# After v8: render the muster (its own scene) and encode v9. Resumable.
cd "$(dirname "$0")/.." || exit 1
W="$1"
while kill -0 "$W" 2>/dev/null; do sleep 60; done
echo "RENDER v9 muster 1-240 $(date '+%H:%M')" >> out/pipeline.log
blender -b "$PWD/out/v9/muster_v9.blend" -P "$PWD/render.py" -- --range=1-240 --samples=24 --out=out/v9/muster --resume >> out/v9/render.log 2>&1
if python3 tools/assemble.py v9 >> out/v9/finish.log 2>&1 && ./encode.sh v9 >> out/v9/finish.log 2>&1; then
  echo "FINISHED v9 $(date '+%H:%M') -> out/vigil_v9.mp4" >> out/pipeline.log
else
  echo "INCOMPLETE v9 $(date '+%H:%M') (see out/v9/finish.log)" >> out/pipeline.log
fi
