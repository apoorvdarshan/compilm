#!/bin/sh
# After v29: render the nod (main scene, 3793-3864) and encode v30. Resumable.
cd "$(dirname "$0")/.." || exit 1
W="$1"
while kill -0 "$W" 2>/dev/null; do sleep 60; done
echo "RENDER v30 the nod 3793-3864 $(date '+%H:%M')" >> out/pipeline.log
blender -b "$PWD/out/v30/vigil_v30.blend" -P "$PWD/render.py" -- --range=3793-3864 --samples=16 --out=out/v30/frames --resume >> out/v30/render.log 2>&1
if python3 tools/assemble.py v30 >> out/v30/finish.log 2>&1 && ./encode.sh v30 >> out/v30/finish.log 2>&1; then
  echo "FINISHED v30 $(date '+%H:%M') -> out/vigil_v30.mp4" >> out/pipeline.log
else
  echo "INCOMPLETE v30 $(date '+%H:%M') (see out/v30/finish.log)" >> out/pipeline.log
fi
