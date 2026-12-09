#!/bin/sh
# After v13: render the horde (its own scene) and encode v14. Resumable.
cd "$(dirname "$0")/.." || exit 1
W="$1"
while kill -0 "$W" 2>/dev/null; do sleep 60; done
echo "RENDER v14 horde 1-168 $(date '+%H:%M')" >> out/pipeline.log
blender -b "$PWD/out/v14/horde_v14.blend" -P "$PWD/render.py" -- --range=1-168 --out=out/v14/horde --resume >> out/v14/render.log 2>&1
if python3 tools/assemble.py v14 >> out/v14/finish.log 2>&1 && ./encode.sh v14 >> out/v14/finish.log 2>&1; then
  echo "FINISHED v14 $(date '+%H:%M') -> out/vigil_v14.mp4" >> out/pipeline.log
else
  echo "INCOMPLETE v14 $(date '+%H:%M') (see out/v14/finish.log)" >> out/pipeline.log
fi
