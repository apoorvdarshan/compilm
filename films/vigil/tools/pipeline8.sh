#!/bin/sh
# After v10: render the entry (its own scene) and encode v11. Resumable.
cd "$(dirname "$0")/.." || exit 1
W="$1"
while kill -0 "$W" 2>/dev/null; do sleep 60; done
echo "RENDER v11 entry 1-144 $(date '+%H:%M')" >> out/pipeline.log
blender -b "$PWD/out/v11/entry_v11.blend" -P "$PWD/render.py" -- --range=1-144 --out=out/v11/entry --resume >> out/v11/render.log 2>&1
if python3 tools/assemble.py v11 >> out/v11/finish.log 2>&1 && ./encode.sh v11 >> out/v11/finish.log 2>&1; then
  echo "FINISHED v11 $(date '+%H:%M') -> out/vigil_v11.mp4" >> out/pipeline.log
else
  echo "INCOMPLETE v11 $(date '+%H:%M') (see out/v11/finish.log)" >> out/pipeline.log
fi
