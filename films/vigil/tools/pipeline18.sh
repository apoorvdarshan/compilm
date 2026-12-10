#!/bin/sh
# After v20: render the ranks (main scene) and encode v21. Resumable.
cd "$(dirname "$0")/.." || exit 1
W="$1"
while kill -0 "$W" 2>/dev/null; do sleep 60; done
echo "RENDER v21 the ranks 1933-2004 $(date '+%H:%M')" >> out/pipeline.log
blender -b "$PWD/out/v21/vigil_v21.blend" -P "$PWD/render.py" -- --range=1933-2004 --samples=16 --out=out/v21/frames --resume >> out/v21/render.log 2>&1
if python3 tools/assemble.py v21 >> out/v21/finish.log 2>&1 && ./encode.sh v21 >> out/v21/finish.log 2>&1; then
  echo "FINISHED v21 $(date '+%H:%M') -> out/vigil_v21.mp4" >> out/pipeline.log
else
  echo "INCOMPLETE v21 $(date '+%H:%M') (see out/v21/finish.log)" >> out/pipeline.log
fi
