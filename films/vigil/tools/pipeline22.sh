#!/bin/sh
# After v24: render the standard (in the march's blend, frames 169-264) and encode v25. Resumable.
cd "$(dirname "$0")/.." || exit 1
W="$1"
while kill -0 "$W" 2>/dev/null; do sleep 60; done
echo "RENDER v25 the standard 169-264 $(date '+%H:%M')" >> out/pipeline.log
blender -b "$PWD/out/v25/march_v25.blend" -P "$PWD/render.py" -- --range=169-264 --out=out/v25/march --resume >> out/v25/render.log 2>&1
if python3 tools/assemble.py v25 >> out/v25/finish.log 2>&1 && ./encode.sh v25 >> out/v25/finish.log 2>&1; then
  echo "FINISHED v25 $(date '+%H:%M') -> out/vigil_v25.mp4" >> out/pipeline.log
else
  echo "INCOMPLETE v25 $(date '+%H:%M') (see out/v25/finish.log)" >> out/pipeline.log
fi
